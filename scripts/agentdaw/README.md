# Agent DAW brand tools

- `themes.py <agent-one app dir> src/managed/Nota.App/Theme/Themes <out>` — regenerates the
  Agent One skins and looks as Agent DAW themes from Agent One's `src/styles.css` and
  `server/themes/looks/*.ts`, repairing every readability and accent rule the smoke test holds.
  Copy `<out>/*.json` into `Theme/Themes/` and keep `NotaThemes.BuiltInOrder` in step with
  `<out>/order.txt`.
- `rebrand.py [--dry] <files>` — rewrites the product name inside string literals only (never
  comments, identifiers or resource URIs); "Nota <Device>" loses the prefix.
- `website_shots.sh <scratch dir> <out dir>` — builds the demo song in a scratch app instance
  over MCP (`demo_song.py`) and renders the live window at 2x in Agent One and Daylight
  (`shoot.py`). Uses its own data folder, so a person's real settings are never touched.
