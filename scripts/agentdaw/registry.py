#!/usr/bin/env python3
"""Agent DAW's plug-in and sample lists, built from the authors' own GitHub pages.

Agent DAW reads two lists: the free plug-ins it can install (Settings > Downloads > Plug-ins)
and the free sample packs (> Samples). They are served from artistagentone/agent-daw-downloads,
never from the Nota project's servers. Every download in them is the author's own release file
on GitHub; this script checks each one against what GitHub reports for that file:

  - the address must be a release asset of the entry's repository, at the version listed;
  - its size must match, and so must its SHA-256 whenever GitHub publishes one (GitHub computes
    a digest for release files; older uploads may have none, and those keep the listed hash,
    which the app checks again on every download);
  - the description, licence, topics and archived state come from the repository itself, in
    the author's words.

An entry whose file is gone or differs is dropped and reported, so the lists never offer a
download that would fail its check.

usage: python3 scripts/agentdaw/registry.py <seed-dir> <out-dir> [--latest]
  seed-dir  holds plugins.json and samples.json to check (the current published lists)
  out-dir   gets the checked plugins.json and samples.json
  --latest  also reports entries whose author has published a newer release (not applied:
            a new version's bundle paths have to be looked at before it is listed)
Needs: an authenticated `gh` (GitHub CLI).
"""
import datetime
import json
import os
import re
import subprocess
import sys

ASSET = re.compile(r"^https://github\.com/([^/]+)/([^/]+)/releases/download/([^/]+)/([^/?#]+)$")
ARCHIVE = re.compile(r"^https://github\.com/([^/]+)/([^/]+)/archive/([0-9a-f]{40})\.(?:zip|tar\.gz)$")
REPO = re.compile(r"^https://github\.com/([^/]+)/([^/]+?)/?$")
MAX_DESCRIPTION = 200


def gh_json(args, stdin=None):
    out = subprocess.run(["gh", *args], input=stdin, capture_output=True, text=True)
    try:
        data = json.loads(out.stdout) if out.stdout.strip() else None
    except json.JSONDecodeError:
        return None
    if out.returncode != 0 and not (args[:2] == ["api", "graphql"] and isinstance(data, dict) and "data" in data):
        return None   # a GraphQL batch with one missing repository still answers for the others
    return data


def repos_info(slugs):
    """owner/name -> {description, archived, license, topics, homepage} via batched GraphQL."""
    info = {}
    slugs = sorted(set(slugs))
    for i in range(0, len(slugs), 40):
        batch = slugs[i:i + 40]
        parts = []
        for j, slug in enumerate(batch):
            owner, name = slug.split("/", 1)
            parts.append(f'r{j}: repository(owner: {json.dumps(owner)}, name: {json.dumps(name)}) '
                         '{ nameWithOwner description isArchived homepageUrl licenseInfo { spdxId } '
                         'repositoryTopics(first: 20) { nodes { topic { name } } } }')
        data = gh_json(["api", "graphql", "-f", "query={ " + " ".join(parts) + " }"])
        nodes = (data or {}).get("data") or {}
        for j, slug in enumerate(batch):
            n = nodes.get(f"r{j}")
            if not n:
                continue
            info[slug.lower()] = {
                "description": (n.get("description") or "").strip(),
                "archived": bool(n.get("isArchived")),
                "license": ((n.get("licenseInfo") or {}).get("spdxId") or ""),
                "topics": [t["topic"]["name"] for t in (n.get("repositoryTopics") or {}).get("nodes", [])],
                "homepage": (n.get("homepageUrl") or "").strip(),
            }
    return info


_releases = {}


def release_assets(owner, repo, tag):
    key = (owner.lower(), repo.lower(), tag)
    if key not in _releases:
        rel = gh_json(["api", f"repos/{owner}/{repo}/releases/tags/{tag}"])
        _releases[key] = {a["name"]: a for a in (rel or {}).get("assets", [])} if rel else None
    return _releases[key]


def check_asset(asset, problems, where):
    """True when the asset is the author's release file as listed (size, and digest if any)."""
    a_url = asset.get("url", "")
    pinned = ARCHIVE.match(a_url)
    if pinned:
        # A source archive of one exact commit: the commit must exist; GitHub states no size or
        # digest for these, so the listed SHA-256 stands (the app checks it on download).
        owner, repo, sha = pinned.groups()
        if gh_json(["api", f"repos/{owner}/{repo}/commits/{sha}", "--jq", "{sha: .sha}"]) is None:
            problems.append(f"{where}: commit {sha[:7]} is not on {owner}/{repo}")
            return False, False
        return True, False
    m = ASSET.match(a_url)
    if not m:
        problems.append(f"{where}: not a GitHub release file or pinned commit archive: {a_url}")
        return False, False
    owner, repo, tag, name = m.groups()
    from urllib.parse import unquote
    assets = release_assets(owner, repo, unquote(tag))
    if assets is None:
        problems.append(f"{where}: release {tag} not found on {owner}/{repo}")
        return False, False
    a = assets.get(unquote(name))
    if not a:
        problems.append(f"{where}: {name} is not in release {tag}")
        return False, False
    if asset.get("size") is not None and a.get("size") != asset["size"]:
        problems.append(f"{where}: size {a.get('size')} on GitHub, {asset['size']} listed")
        return False, False
    digest = a.get("digest") or ""
    if digest.startswith("sha256:"):
        if digest[7:].lower() != str(asset.get("sha256", "")).lower():
            problems.append(f"{where}: SHA-256 on GitHub differs from the listed one")
            return False, False
        return True, True
    return True, False


def own_words(entry, repo_info, kind_word):
    d = repo_info.get("description") if repo_info else ""
    if d:
        d = re.sub(r"\s+", " ", d)
        return d if len(d) <= MAX_DESCRIPTION else d[:MAX_DESCRIPTION - 1].rstrip() + "…"
    who = entry.get("developer") or entry.get("author") or ""
    return f"{kind_word} by {who}." if who else f"{kind_word}."


def build(seed, key, repo_field, kind_word, latest):
    entries = seed[key]
    slugs = []
    for e in entries:
        m = REPO.match(e.get(repo_field, ""))
        if m:
            slugs.append(f"{m.group(1)}/{m.group(2)}")
    info = repos_info(slugs)
    out, problems, verified, listed_only = [], [], 0, 0
    for e in entries:
        m = REPO.match(e.get(repo_field, ""))
        ri = info.get(f"{m.group(1)}/{m.group(2)}".lower()) if m else None
        if not ri:
            problems.append(f"{e['id']}: repository {e.get(repo_field)} is not reachable")
            continue
        e = json.loads(json.dumps(e))
        e["description"] = own_words(e, ri, kind_word)
        if ri["license"] and ri["license"] != "NOASSERTION":
            e["license"] = ri["license"]
        if key == "plugins" and ri["topics"]:
            e["tags"] = ri["topics"]
        if ri["homepage"].startswith("https://"):
            e["homepage"] = ri["homepage"]
        e.pop("notes", None)
        if ri["archived"]:
            e["notes"] = "The author has archived this project, so this is its last release."
        ok_versions = []
        for v in e.get("versions", []):
            assets = v.get("assets") if "assets" in v else {"": v.get("asset")}
            good = {}
            for plat, a in assets.items():
                if not a:
                    continue
                ok, digest = check_asset(a, problems, f"{e['id']} {v.get('version')} {plat}".strip())
                if ok:
                    good[plat] = a
                    verified += digest
                    listed_only += not digest
            if not good:
                continue
            if "assets" in v:
                v["assets"] = good
            ok_versions.append(v)
        if not ok_versions:
            problems.append(f"{e['id']}: no download left, dropped")
            continue
        e["versions"] = ok_versions
        if latest:
            rel = gh_json(["api", f"repos/{m.group(1)}/{m.group(2)}/releases/latest"])
            newest = (rel or {}).get("tag_name", "").lstrip("vV")
            if newest and newest != str(ok_versions[0].get("version", "")).lstrip("vV"):
                problems.append(f"{e['id']}: the author has released {newest} (listed: {ok_versions[0].get('version')})")
        out.append(e)
    return out, problems, verified, listed_only


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    latest = "--latest" in sys.argv
    if len(args) != 2:
        print(__doc__)
        sys.exit(2)
    seed_dir, out_dir = args
    os.makedirs(out_dir, exist_ok=True)
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for file, key, field, word in (("plugins.json", "plugins", "repo", "Plug-in"),
                                   ("samples.json", "packs", "source", "Sample pack")):
        seed = json.load(open(os.path.join(seed_dir, file), encoding="utf-8"))
        entries, problems, verified, listed_only = build(seed, key, field, word, latest)
        doc = {"schema": 1, "generated": now, key: entries}
        with open(os.path.join(out_dir, file), "w", encoding="utf-8") as h:
            json.dump(doc, h, ensure_ascii=False, indent=1)
            h.write("\n")
        print(f"{file}: {len(entries)} of {len(seed[key])} kept · {verified} files match GitHub's SHA-256, "
              f"{listed_only} match by size (GitHub has no digest for them)")
        for p in problems:
            print("  -", p)


if __name__ == "__main__":
    main()
