#!/usr/bin/env python3
"""Agent DAW brand pass: rewrite the visible brand inside string literals only.

Comments, identifiers, namespaces, file names and resource URIs are left alone.
Usage: rebrand.py [--dry] <file>...   (prints a per-file count of changed literals)
"""
import re
import sys

# Not devices: these keep the brand ("Nota Remote" -> "Agent DAW Remote").
NOT_DEVICES = "Remote|Out|Samples|Projects|Export|In|ASIO|Render|Command|Clip|Session|Preview|X|Kits|Pentad VST3"
# "Nota <Capitalised word>" is a built-in device name: the prefix goes ("Nota Volt" -> "Volt").
DEVICE_PREFIX = re.compile(r"\bNota (?!(?:" + NOT_DEVICES + r")\b)(?=[A-Z][A-Za-z0-9-]*)")
POSSESSIVE = re.compile(r"\bNota('|’)s\b")
APP_BUNDLE = re.compile(r"\bNota\.app\b")
PLAIN = re.compile(r"\bNota\b(?!\.[A-Za-z_])")
# Literals that are code, not text: the old prefix strippers and exact identifiers.
SKIP_EXACT = {"Nota ", "Nota", "Nota-Setup-"}


def brand(text: str) -> str:
    if text in SKIP_EXACT or "avares://" in text:
        return text
    text = DEVICE_PREFIX.sub("", text)
    text = POSSESSIVE.sub(lambda m: "Agent DAW" + m.group(1) + "s", text)
    text = APP_BUNDLE.sub("Agent DAW.app", text)
    text = PLAIN.sub("Agent DAW", text)
    return text


def rewrite_code(src: str, lang: str) -> tuple[str, int]:
    """Walk the source, copying comments and code verbatim and passing string bodies through brand()."""
    out = []
    i, n, changed = 0, len(src), 0
    while i < n:
        c = src[i]
        two = src[i:i + 2]
        if two == "//":
            j = src.find("\n", i)
            j = n if j < 0 else j
            out.append(src[i:j]); i = j; continue
        if two == "/*":
            j = src.find("*/", i + 2)
            j = n if j < 0 else j + 2
            out.append(src[i:j]); i = j; continue
        if lang == "xml" and src.startswith("<!--", i):
            j = src.find("-->", i)
            j = n if j < 0 else j + 3
            out.append(src[i:j]); i = j; continue
        if c == "'" and lang in ("cs", "cpp"):
            # char literal
            m = re.match(r"'(?:\\.|[^'\\])'", src[i:])
            if m:
                out.append(m.group(0)); i += len(m.group(0)); continue
        if lang == "cs" and src.startswith('"""', i):
            j = src.find('"""', i + 3)
            j = n if j < 0 else j + 3
            body = src[i:j]
            nb = brand(body)
            changed += nb != body
            out.append(nb); i = j; continue
        if c == '"' or (c in "'`" and lang == "ts"):
            q = c
            verbatim = lang == "cs" and i > 0 and src[i - 1] == "@" or (lang == "cs" and i > 1 and src[i - 2:i] in ("@$", "$@"))
            j = i + 1
            while j < n:
                if src[j] == "\\" and not verbatim and lang != "xml":
                    j += 2; continue
                if src[j] == q:
                    if verbatim and j + 1 < n and src[j + 1] == q:
                        j += 2; continue
                    break
                if src[j] == "\n" and not verbatim and q != "`" and lang != "xml":
                    break
                j += 1
            body = src[i + 1:j]
            nb = brand(body)
            changed += nb != body
            out.append(q + nb + (src[j] if j < n else "")); i = j + 1; continue
        out.append(c); i += 1
    return "".join(out), changed


def lang_of(path: str) -> str:
    if path.endswith(".cs"):
        return "cs"
    if path.endswith((".cpp", ".h", ".mm", ".hpp")):
        return "cpp"
    if path.endswith((".axaml", ".xml", ".html", ".plist")):
        return "xml"
    return "ts"


def main() -> None:
    args = sys.argv[1:]
    dry = "--dry" in args
    files = [a for a in args if a != "--dry"]
    total = 0
    for f in files:
        with open(f, encoding="utf-8") as h:
            src = h.read()
        new, changed = rewrite_code(src, lang_of(f))
        if changed:
            total += changed
            print(f"{changed:5d}  {f}")
            if not dry:
                with open(f, "w", encoding="utf-8") as h:
                    h.write(new)
    print(f"total literals changed: {total}")


if __name__ == "__main__":
    main()
