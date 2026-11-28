#!/usr/bin/env python3
"""Tiny MCP (streamable HTTP) client for driving a running Agent DAW.

usage: mcp.py <port> list                      -> tool names
       mcp.py <port> call <tool> '<json args>'  -> result text
       mcp.py <port> script <file.json>         -> runs [[tool, args], ...], prints each result
"""
import json
import sys
import urllib.request

PORT = int(sys.argv[1])
URL = f"http://127.0.0.1:{PORT}/"
SESSION = None
_id = 0


def rpc(method, params=None, notify=False):
    global SESSION, _id
    body = {"jsonrpc": "2.0", "method": method}
    if params is not None:
        body["params"] = params
    if not notify:
        _id += 1
        body["id"] = _id
    req = urllib.request.Request(URL, data=json.dumps(body).encode(), method="POST", headers={
        "Content-Type": "application/json", "Accept": "application/json, text/event-stream",
        **({"Mcp-Session-Id": SESSION} if SESSION else {})})
    with urllib.request.urlopen(req, timeout=120) as r:
        SESSION = r.headers.get("Mcp-Session-Id") or SESSION
        raw = r.read().decode()
    if notify or not raw.strip():
        return None
    if raw.lstrip().startswith("{"):
        return json.loads(raw)
    for line in raw.splitlines():
        if line.startswith("data:"):
            msg = json.loads(line[5:])
            if msg.get("id") == body.get("id"):
                return msg
    return None


def init():
    rpc("initialize", {"protocolVersion": "2025-03-26", "capabilities": {}, "clientInfo": {"name": "brand-demo", "version": "1"}})
    rpc("notifications/initialized", notify=True)


def call(tool, args):
    r = rpc("tools/call", {"name": tool, "arguments": args})
    if r is None:
        return "(no reply)"
    if "error" in r:
        return "ERROR " + json.dumps(r["error"])
    res = r["result"]
    text = " ".join(c.get("text", "") for c in res.get("content", []) if c.get("type") == "text")
    if res.get("structuredContent") is not None:
        text = json.dumps(res["structuredContent"])
    return ("ERROR " if res.get("isError") else "") + text


def main():
    init()
    cmd = sys.argv[2]
    if cmd == "list":
        r = rpc("tools/list", {})
        for t in r["result"]["tools"]:
            print(t["name"], "—", (t.get("description") or "")[:150].replace("\n", " "))
    elif cmd == "schema":
        r = rpc("tools/list", {})
        for t in r["result"]["tools"]:
            if t["name"] == sys.argv[3]:
                print(json.dumps(t, indent=1)[:4000])
    elif cmd == "call":
        print(call(sys.argv[3], json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}))
    elif cmd == "script":
        for tool, args in json.load(open(sys.argv[3])):
            out = call(tool, args)
            print(f"{tool}: {out[:300]}")


if __name__ == "__main__":
    main()
