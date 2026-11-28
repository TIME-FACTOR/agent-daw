#!/usr/bin/env bash
# Start a scratch Agent DAW with MCP on 3911 (never the owner's data). usage: launch.sh <data dir> [ENV=VAL ...]
set -uo pipefail
D="$1"; shift; mkdir -p "$D"
export DOTNET_ROOT=~/Developer/agent-daw/dotnet PATH=~/Developer/agent-daw/dotnet:$PATH
pkill -9 -f "Nota.App.dll" 2>/dev/null; sleep 1
rm -rf "$D/recovery"
[ -f "$D/settings.json" ] || echo '{"McpEnabled":true,"McpPort":3911,"ShowWelcomeOnStartup":false,"LastSeenVersion":"9.9.9","CheckForUpdates":false,"ColourTheme":"agent-one"}' > "$D/settings.json"
NOTA="$(cd "$(dirname "$0")/../nota" && pwd)"
(cd "$NOTA" && env NOTA_DATA_DIR="$D" "$@" nohup dotnet src/managed/Nota.App/bin/Release/net10.0/Nota.App.dll > "$D/app.log" 2>&1 < /dev/null &)
for i in $(seq 1 60); do sleep 2; [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:3911/ || true)" != "000" ] && { sleep 3; echo up; exit 0; }; done
echo "did not start"; exit 1
