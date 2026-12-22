#!/usr/bin/env python3
"""Agent DAW's interface languages: rebrand a checkout of artistagentone/agent-daw-translations.

That repository is a fork of nota-translations (AGPL-3.0), kept so Agent DAW downloads its
languages from its own server. This script brings its language files in line with Agent DAW's
English, entry by entry, as the app does when it loads a language (Nota.Application/
Localization/Brand.cs):

  - where Agent DAW's English for a key names "Agent DAW", the old product name in the
    translation becomes "Agent DAW" (in French with elision: "d'Agent DAW", "qu'Agent DAW");
  - where the English names a built-in device without the old family prefix ("Volt"), the
    translation's "Nota Volt" loses the prefix too;
  - a translation whose English does not name the product is left alone, so "nota" meaning a
    musical note is never touched.

It also points the repository's tools at artistagentone/agent-daw. Idempotent: run it again after
merging new translations from upstream.
usage: python3 scripts/agentdaw/translations.py <agent-daw-translations checkout>
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
EN = os.path.join(ROOT, "src", "managed", "Nota.Application", "Localization", "en.json")
NAME = "Agent DAW"
WORD = re.compile(r"\bNota\b(?!\.[A-Za-z]|[-/])")
DEVICE = re.compile(r"\bNota ([A-Z][A-Za-z0-9-]*)")
FRENCH = [  # elision before the vowel of "Agent"
    (re.compile(r"\b([Dd])e Agent DAW"), r"\1’Agent DAW"),
    (re.compile(r"\b([Qq])ue Agent DAW"), r"\1u’Agent DAW"),
    (re.compile(r"\b([Ll])e Agent DAW"), r"\1’Agent DAW"),
    (re.compile(r"\b([Jj])usque Agent DAW"), r"\1usqu’Agent DAW"),
    (re.compile(r"\b([Pp])uisque Agent DAW"), r"\1uisqu’Agent DAW"),
    (re.compile(r"\b([Ll])orsque Agent DAW"), r"\1orsqu’Agent DAW"),
]


def english_texts(value):
    if isinstance(value, dict):
        return " ".join(v for v in value.values() if isinstance(v, str))
    return value if isinstance(value, str) else ""


# Languages where "Nota" is no word of their own, so it can only be the product's name.
NAME_ONLY = {"fr", "ru", "zh", "ja", "ko", "uk", "de", "es", "pt", "pt-br"}
# Elsewhere (Czech and Indonesian have "nota"), a capitalised Nota inside a sentence is the name.
MID_SENTENCE = re.compile(r"(?<=[^\s.!?…:] )Nota\b(?!\.[A-Za-z]|[-/])")


def brand(text, english, lang):
    if "Nota" not in text and ".notamap" not in text:
        return text
    text = text.replace(".notamap", ".agentdawmap").replace("Nota.app", NAME + ".app")
    text = DEVICE.sub(lambda m: m.group(1)
                      if m.group(1) in english and f"{NAME} {m.group(1)}" not in english else m.group(0), text)
    if NAME in english or lang in NAME_ONLY or text == "Nota":
        text = WORD.sub(NAME, text)
    else:
        text = MID_SENTENCE.sub(NAME, text)
    if lang == "fr":
        for pat, rep in FRENCH:
            text = pat.sub(rep, text)
    return text


KEY_LINE = re.compile(r'^\s*"([a-z0-9_]+(?:\.[a-z0-9_]+)+)"\s*:')


def lit(s):
    return json.dumps(s, ensure_ascii=False)


def rebrand_file(path, english):
    """Edits the file's text in place, entry by entry, so its hand-kept layout (one-line plural
    objects, key order) stays exactly as it is and only the changed words show in a diff."""
    lang = os.path.splitext(os.path.basename(path))[0]
    raw = open(path, encoding="utf-8", newline="").read()
    doc = json.loads(raw)
    swaps = {}   # key -> [(old literal, new literal)]
    for key, value in doc.get("strings", {}).items():
        en = english_texts(english.get(key, ""))
        olds = [value] if isinstance(value, str) else [v for v in value.values() if isinstance(v, str)] if isinstance(value, dict) else []
        pairs = [(lit(o), lit(brand(o, en, lang))) for o in olds if brand(o, en, lang) != o]
        if pairs:
            swaps[key] = pairs
    lines, current = raw.split("\n"), None   # a "\r" stays on its line
    for i, line in enumerate(lines):
        m = KEY_LINE.match(line)
        if m and m.group(1) in doc.get("strings", {}):
            current = m.group(1)
        for old, new in swaps.get(current, []):
            lines[i] = lines[i].replace(old, new)
        if line.lstrip().startswith('"notes"') and current is None:
            lines[i] = re.sub(r"\bNota\b", NAME, line)
    text = "\n".join(lines)
    check = json.loads(text)   # still valid, and every planned change landed
    for key, pairs in swaps.items():
        v = check["strings"][key]
        got = [v] if isinstance(v, str) else list(v.values())
        assert all(json.loads(new) in got for _, new in pairs), f"{path}: {key} not rewritten"
    if text != raw:
        open(path, "w", encoding="utf-8", newline="").write(text)
    return len(swaps)


def main():
    if len(sys.argv) != 2:
        print(__doc__)
        sys.exit(2)
    repo = sys.argv[1]
    english = json.load(open(EN, encoding="utf-8"))
    english = english.get("strings", english)
    langs = os.path.join(repo, "languages")
    for f in sorted(os.listdir(langs)):
        if f.endswith(".json"):
            p = os.path.join(langs, f)
            left = len(WORD.findall(open(p, encoding="utf-8", newline="").read()))
            n = rebrand_file(p, english)
            after = len(WORD.findall(open(p, encoding="utf-8", newline="").read()))
            print(f"{f}: {n} entries rebranded; the old name {left} -> {after} times")
    # The tools pull the English references from Agent DAW's repository.
    sync = os.path.join(repo, "tools", "sync_references.py")
    s = open(sync, encoding="utf-8").read()
    s = s.replace('os.environ.get("NOTA_REPO", "nota-daw/nota")', 'os.environ.get("NOTA_REPO", "artistagentone/agent-daw")')
    open(sync, "w", encoding="utf-8").write(s)


if __name__ == "__main__":
    main()
