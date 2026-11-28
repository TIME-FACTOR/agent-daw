#!/usr/bin/env bash
# Splash review: renders the launch screen for several release versions (each picks its own
# layout) in Agent One (dark) and Daylight (light), at 2x. usage: splash_shots.sh <scratch> <out> <version>...
set -uo pipefail
SCR="$1"; OUT="$2"; shift 2; mkdir -p "$SCR/splash" "$OUT"
BR="$(cd "$(dirname "$0")" && pwd)"; NOTA="$BR/../nota"; T="$NOTA/src/managed/Nota.App/Theme/Themes"
export DOTNET_ROOT=~/Developer/agent-daw/dotnet PATH=~/Developer/agent-daw/dotnet:$PATH
for v in "$@"; do
  pkill -9 -f "Nota.App.dll" 2>/dev/null; sleep 1
  rm -rf "$SCR/splash/recovery"
  echo '{"McpEnabled":true,"McpPort":3911,"ShowWelcomeOnStartup":false,"LastSeenVersion":"9.9.9","CheckForUpdates":false,"ColourTheme":"agent-one"}' > "$SCR/splash/settings.json"
  (cd "$NOTA" && NOTA_DATA_DIR="$SCR/splash" AGENTDAW_SHOT_SCALE=${SHOT_SCALE:-2} AGENTDAW_SPLASH_VERSION="$v" nohup dotnet src/managed/Nota.App/bin/Release/net10.0/Nota.App.dll > "$SCR/splash.log" 2>&1 < /dev/null &)
  for i in $(seq 1 60); do sleep 2; [ "$(curl -s -o /dev/null -w '%{http_code}' -X POST http://127.0.0.1:3911/ || true)" != "000" ] && break; done
  sleep 3
  cd "$BR"
  for id in agent-one daylight; do
    python3 mcp.py 3911 call apply_theme "{\"id\":\"$id\"}" > /dev/null; sleep 1
    python3 shoot.py 3911 "$T/$id.json" "$OUT/splash-$v-$id" splash | grep wrote
  done
done
pkill -9 -f "Nota.App.dll" 2>/dev/null; true
