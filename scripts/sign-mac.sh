#!/usr/bin/env bash
# SPDX-License-Identifier: AGPL-3.0-only
#
# Signs Agent DAW for macOS. Two modes:
#   sign-mac.sh app "<Agent DAW.app>"   before the .dmg is built
#   sign-mac.sh dmg "<file.dmg>"        after; also has Apple notarize and staple it
# With MACOS_SIGN_IDENTITY unset the app is signed ad hoc (macOS then asks the user to
# confirm the first launch) and the dmg step does nothing. See docs/signing.md.
set -euo pipefail
cd "$(dirname "$0")/.."
kind="${1:?app|dmg}"; target="${2:?path}"
identity="${MACOS_SIGN_IDENTITY:-}"

if [ -z "$identity" ]; then
  if [ -f assets/macos/signed-releases ]; then
    echo "error: assets/macos/signed-releases says releases are signed, but MACOS_SIGN_IDENTITY is not set" >&2
    exit 1
  fi
  if [ "$kind" = app ]; then codesign --force --deep --sign - "$target"; fi
  exit 0
fi

# A release must not say "Open Anyway" once it is signed, so the switch is one committed file.
[ -f assets/macos/signed-releases ] || { echo "error: add assets/macos/signed-releases (docs/signing.md)" >&2; exit 1; }

case "$kind" in
  app)
    flags=(--force --timestamp --options runtime --entitlements packaging/macos/entitlements.plist --sign "$identity")
    # Inside out: every nested binary first, then the bundle.
    while IFS= read -r -d '' file; do
      if file -b "$file" | grep -q 'Mach-O'; then codesign "${flags[@]}" "$file"; fi
    done < <(find "$target/Contents" -type f -print0)
    codesign "${flags[@]}" "$target"
    codesign --verify --deep --strict "$target"
    ;;
  dmg)
    codesign --force --timestamp --sign "$identity" "$target"
    xcrun notarytool submit "$target" --wait \
      --apple-id "${MACOS_NOTARY_APPLE_ID:?}" --team-id "${MACOS_NOTARY_TEAM_ID:?}" \
      --password "${MACOS_NOTARY_PASSWORD:?}"
    xcrun stapler staple "$target"
    spctl --assess --type open --context context:primary-signature -v "$target"
    ;;
  *) echo "usage: $0 app|dmg <path>" >&2; exit 2 ;;
esac
