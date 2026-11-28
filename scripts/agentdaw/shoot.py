#!/usr/bin/env python3
"""shoot.py <port> <theme.json> <out-prefix> [surface ...] — render surfaces of the live app in a theme."""
import base64, json, sys
port, theme_path, prefix = sys.argv[1], sys.argv[2], sys.argv[3]
surfaces = sys.argv[4:] or ["overview"]
sys.argv = [sys.argv[0], port, "noop"]
import mcp
mcp.init()
r = mcp.rpc("tools/call", {"name": "preview_theme", "arguments": {"theme": open(theme_path).read(), "surfaces": surfaces, "accent": "theme"}})
content = r["result"]["content"]
name = None
for c in content:
    if c["type"] == "text":
        t = c["text"]
        if t.startswith("{"):
            print(t[:400])
        else:
            name = t.split(" — ")[0]
    elif c["type"] == "image":
        out = f"{prefix}-{name}.png"
        open(out, "wb").write(base64.b64decode(c["data"]))
        print("wrote", out)
