# Signing the Mac build

Until this is done, macOS asks each person to confirm the first launch. The installer window,
the release page, the README and the manual all say how.

## Once the Apple Developer account is active

1. **Certificate.** In Xcode (Settings > Accounts > Manage Certificates) or on
   developer.apple.com, create a **Developer ID Application** certificate. Export it from
   Keychain Access as a `.p12` with a password. Only the account holder can create it.
2. **App-specific password.** On account.apple.com, Sign-In and Security > App-Specific
   Passwords, create one for notarization.
3. **Secrets.** In the repository: Settings > Secrets and variables > Actions.

   | Secret | Value |
   |---|---|
   | `MACOS_CERT_P12` | `base64 -i certificate.p12` |
   | `MACOS_CERT_PASSWORD` | the `.p12` password |
   | `MACOS_NOTARY_APPLE_ID` | the account's Apple ID |
   | `MACOS_NOTARY_TEAM_ID` | the 10-character team ID |
   | `MACOS_NOTARY_PASSWORD` | the app-specific password |

4. **Switch.** In one commit: add the empty file `assets/macos/signed-releases`, and take the
   "Opening Agent DAW on macOS" steps out of `README.md` and the manual's install page. The
   file removes the note from the installer window and the warning from the release page.
5. **Release** a new version. The build stops if the file and the secrets disagree.

Check on a Mac that downloaded it: it opens with only the usual "downloaded from the internet"
question, and plug-ins and audio input still work.

Windows SmartScreen needs a separate Windows code-signing certificate.
