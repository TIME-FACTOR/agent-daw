#!/usr/bin/env bash
# Website screenshots of Agent DAW: builds the demo song in a scratch app instance over MCP and
# renders the live window offscreen in the Agent One (dark) and Daylight (light) skins, at 2x.
# usage: website_shots.sh <scratch dir> <out dir>
set -euo pipefail
SCR="$1"; OUT="$2"; mkdir -p "$SCR/demo" "$OUT"
BR="$(cd "$(dirname "$0")" && pwd)"; NOTA="$BR/../nota"; T="$NOTA/src/managed/Nota.App/Theme/Themes"
export DOTNET_ROOT=~/Developer/agent-daw/dotnet PATH=~/Developer/agent-daw/dotnet:$PATH
rm -rf "$SCR/demo/recovery" "$SCR/Night Drive.agentdaw"
echo '{"McpEnabled":true,"McpPort":3911,"ShowWelcomeOnStartup":false,"LastSeenVersion":"0.60.1","CheckForUpdates":false,"OpenDetailOnSelect":true,"ColourTheme":"agent-one"}' > "$SCR/demo/settings.json"
(cd "$NOTA" && NOTA_DATA_DIR="$SCR/demo" AGENTDAW_SHOT_SCALE=2 nohup dotnet src/managed/Nota.App/bin/Release/net10.0/Nota.App.dll > "$SCR/app.log" 2>&1 < /dev/null &)
for i in $(seq 1 60); do sleep 2; [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:3911/ || true)" != "000" ] && break; done
sleep 4
cd "$BR"
python3 demo_song.py 3911 > /dev/null
LEAD=$(python3 mcp.py 3911 call get_overview | python3 -c "import json,sys; print([t['id'] for t in json.load(sys.stdin)['tracks'] if t['name']=='Lead'][0])")
for k in 25 3 2; do python3 mcp.py 3911 call add_device "{\"trackId\":$LEAD,\"kind\":$k}" > /dev/null; done
python3 mcp.py 3911 call save_project_as "{\"path\":\"$SCR/Night Drive.agentdaw\"}"
python3 mcp.py 3911 call select_track "{\"trackId\":$LEAD}" > /dev/null; sleep 1
python3 mcp.py 3911 call fit_arrangement > /dev/null
for pair in "agent-one:dark" "daylight:light"; do
  id="${pair%%:*}"; kind="${pair##*:}"
  python3 mcp.py 3911 call apply_theme "{\"id\":\"$id\"}" > /dev/null; sleep 2
  python3 shoot.py 3911 "$T/$id.json" "$OUT/agent-daw-$kind" overview top-bar mixer device-rack piano-roll | grep wrote
done
python3 mcp.py 3911 call apply_theme '{"id":"agent-one"}' > /dev/null
