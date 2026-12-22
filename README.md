<p align="center">
  <img src="assets/icons/logo.png" alt="Agent DAW" width="128" height="128">
</p>

<h1 align="center">Agent DAW</h1>

<p align="center">
  <b>The music studio of Agent One, for macOS, Windows and Linux.</b><br>
  Free and open source. Open it and make music — alone, or with your agents and collaborators.
</p>

<p align="center">
  <a href="https://github.com/artistagentone/agent-daw/releases/latest"><img src="https://img.shields.io/badge/Download-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-2F63ED?style=for-the-badge" alt="Download for macOS, Windows and Linux"></a>
</p>

<p align="center">
  <a href="LICENSES/"><img src="https://img.shields.io/badge/license-AGPL--3.0-2F63ED" alt="License: AGPL-3.0"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-2F63ED" alt="Platforms: macOS, Windows, Linux">
</p>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="assets/screenshots/agent-daw-light.png">
  <img alt="Agent DAW playing a song in the Arrangement view, in the Agent One skin" src="assets/screenshots/agent-daw-dark.png">
</picture>

## Why Agent DAW

- **Free, for good.** Open source (AGPL-3.0-only), no paid edition, no "upgrade to unlock".
- **Three built-in creative engines in one studio.**
  - **AGENT DAW** — linear **Arrangement** timeline, **Session** clip-launching grid, **Mixer**, and **Modular** track view.
  - **SoundScrypt** — live-code drums, synths, chords, and arrangements in JavaScript on a local Rust/WASM audio engine (open from the transport bar or `View ▸ SoundScrypt`).
  - **Agent Rack** — ultra-lightweight (~308 KB), sample-accurate 19-module Eurorack modular studio on a zero-GC Rust/WASM AudioWorklet engine with physics patch cables, live oscilloscope, Euclidean rhythms, analog ladder filter, shimmer reverb, WAV bounce, and VCV `.vcv` JSON compatibility (open from the transport bar or `View ▸ Agent Rack`).
- **Live Producer Bot control across all three.** Connect Agent One's Producer Bot to watch modules drop in, patch cables fly across jacks, knobs sweep smoothly, SoundScrypt code stream live, and DAW tracks update in real time.
- **A full kit out of the box.** ~35 built-in instruments and effects: subtractive,
  wavetable, FM, granular and physical-modelling synths, a drum machine, EQ, compressors,
  reverbs, delays, saturation, arpeggiator, chord and scale tools, racks with macros.
- **Your plugins too.** VST3 on every platform, Audio Units on macOS. Popular free plugins
  (Surge XT, Dexed, Dragonfly Reverb …) install in one click from Settings.
- **Your phone is a controller.** Scan a QR code and play pads, keys and an XY pad, or ride
  the mixer — over Wi-Fi or USB, nothing to install.
- **Agent One's look, everywhere.** It wears every Agent One skin — Agent One and Daylight by
  default, plus Midnight, Atelier, Catppuccin, Nord and the rest — and all of Agent One's looks,
  from 90s Terminal and Synthwave Sunset to Mixing Desk and Newspaper, each with its own type
  and corners. Or a theme of your own — and your phone follows along.
- **Works where you do.** The same app on macOS, Windows and Linux, on Intel/AMD and ARM.

## Screenshots

<table>
  <tr>
    <td width="50%"><img src="assets/screenshots/agent-daw-dark.png" alt="Agent DAW in the Agent One skin: a song in the Arrangement with the Lead track's Aurora, Chorus and Delay below"><br><sub><b>Agent One</b> — the default dark skin</sub></td>
    <td width="50%"><img src="assets/screenshots/agent-daw-light.png" alt="The same song in the Daylight skin"><br><sub><b>Daylight</b> — the default light skin</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/agent-daw-skins.webp" alt="The song in each of Agent One's skins"><br><sub><b>Skins</b> — every Agent One skin</sub></td>
    <td width="50%"><img src="assets/screenshots/agent-daw-looks.webp" alt="The song in each of Agent One's looks"><br><sub><b>Looks</b> — Terminal, Synthwave, Newspaper, Mixing Desk and more</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/agent-daw-mixer.png" alt="Mixer channel strips"><br><sub><b>Mixer</b> — faders, sends and live meters</sub></td>
    <td width="50%"><img src="assets/screenshots/agent-daw-piano-roll.png" alt="Piano roll in Daylight"><br><sub><b>Piano roll</b> — draw, then arpeggiate, strum or ornament in one click</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="assets/screenshots/agent-rack-dark.png" alt="Agent Rack Eurorack modular studio in the Agent One dark skin"><br><sub><b>Agent Rack</b> — 19-module Rust/WASM Eurorack studio with physics cables &amp; live phosphor scope</sub></td>
    <td width="50%"><img src="assets/screenshots/agent-rack-producer-live.png" alt="Producer Bot patching Agent Rack live"><br><sub><b>Producer Live</b> — watch Producer patch cables, sweep knobs &amp; build modular rigs in real time</sub></td>
  </tr>
</table>

## Features

A quick digest — see [`FEATURES.md`](FEATURES.md) for the full, categorised list.

- **Three views** — **Arrangement** timeline, **Session** clip grid, and a **Modular**
  signal-graph editor with **CV modulation** (LFO / envelope follower / MIDI→CV / ADSR /
  Macro / Math, patched onto any parameter).
- **Tracks & mixer** — audio, MIDI, group (nestable), return and master tracks; sends;
  MIDI routing between tracks; peak/RMS and true-peak meters.
- **MIDI** — piano roll with quantize and velocity; play from a MIDI keyboard, the computer
  keyboard, a **gamepad** (macOS) or your **phone**; drag in `.mid` files; turn audio into
  MIDI (melody / harmony / drums / slice).
- **Audio** — record from inputs and internal buses; import WAV/AIFF/FLAC/MP3; fades, gain
  and per-clip envelopes; **warp / time-stretch**.
- **Automation & MIDI Learn** — draw or record automation on any parameter; map hardware
  knobs to almost anything.
- **Browser** — preview presets, drum kits, effects and samples before you load them.
- **Version history** — every save is kept; go back to any earlier version of a song, or
  branch off from it.
- **Export** — the master or stems to WAV (16/24-bit or 32-bit float), with true-peak
  normalize and dither.
- **Colour themes and looks** — Agent One's 18 skins (**Agent One** and **Daylight** by
  default) and its 19 looks, the earlier **Studio** and **Ember** themes, or follow the system's
  dark / light mode; an accent colour
  and a text size of your own; the **Classic** look of earlier versions; and **your own
  themes** — a theme file sets the colours, a typeface and the corner roundness. Agent DAW Remote
  on your phone wears the same theme.
- **AI control (optional)** — a local MCP server lets an AI assistant such as Claude work
  in the open project. Off by default.

## Install

Download the file for your system from the
**[latest release](https://github.com/artistagentone/agent-daw/releases/latest)**:

| System | File | Notes |
|---|---|---|
| **macOS 12+**, Apple Silicon (M1 and later) | `Agent-DAW-<version>-arm64.dmg` | |
| **macOS 12+**, Intel | `Agent-DAW-<version>-x86_64.dmg` | |
| **Windows 10/11**, most PCs | `Agent-DAW-Setup-<version>-x64.exe` | |
| **Windows 11** on ARM | `Agent-DAW-Setup-<version>-arm64.exe` | |
| **Linux**, most PCs | `Agent-DAW-<version>-x86_64.AppImage` | |
| **Linux** on ARM | `Agent-DAW-<version>-aarch64.AppImage` | |
| **NixOS** (or Nix on Linux) | `nix run github:artistagentone/agent-daw` | builds once, then cached |

### First launch

Agent DAW isn't signed with a paid Apple or Microsoft certificate yet, so the system asks you to
confirm the first time:

- **macOS** — see [Opening Agent DAW on macOS](#opening-agent-daw-on-macos) below.
- **Windows** — if SmartScreen shows "Windows protected your PC", click **More info →
  Run anyway**.
- **Linux** — make the AppImage executable (`chmod +x Agent-DAW-*.AppImage`, or Properties →
  Permissions in your file manager) and run it.

### Opening Agent DAW on macOS

1. Open the downloaded `.dmg` and drag **Agent DAW** into **Applications**.
2. Open Agent DAW from Applications. The first time, macOS stops it with
   *"Agent DAW" Not Opened — Apple could not verify "Agent DAW" is free of malware…*
   (older macOS: *"Agent DAW" can't be opened because Apple cannot check it for malicious
   software*). Click **Done** — not *Move to Trash*.
3. Open **System Settings → Privacy & Security** and scroll down to **Security**. You'll see
   *"Agent DAW" was blocked to protect your Mac*. Click **Open Anyway**, confirm with your
   password or Touch ID, then click **Open Anyway** once more.

That's it — from now on Agent DAW opens like any other app.

<details>
<summary>Still won't open, or macOS says Agent DAW "is damaged"?</summary>

That message is the same check with scarier wording — the download isn't actually broken.
Open **Terminal** (Applications → Utilities) and run:

```bash
xattr -dr com.apple.quarantine "/Applications/Agent DAW.app"
```

This removes the "downloaded from the internet" mark from Agent DAW only. Then open Agent DAW
normally.

On **macOS 12–14** there's also a shortcut for step 3: in Finder, **right-click** (or
Control-click) Agent DAW in Applications → **Open** → **Open**.
</details>

Why the extra step? Signing an app so macOS trusts it right away needs a paid Apple
developer certificate, which Agent DAW doesn't have yet. Agent DAW is open source and built in public by
GitHub Actions from the code in this repository.

Agent DAW checks for updates itself and shows what's new after each update.

## Status

New to Agent DAW? The [user manual](docs/manual/README.md) (English, French and Russian) walks
through every view and device; **Help → Documentation** opens it too.

Agent DAW follows [semantic versioning](https://semver.org): **1.0.0** is its first release, built
on Nota 0.61.1. A patch release (1.0.1) only fixes things; a minor release (1.1.0) adds features,
including what comes in from Nota; a major release (2.0.0) is kept for a change that older
projects or agent tools can't follow. Every release is in the [changelog](CHANGELOG.md).

Found a problem? Choose **Help → Report a problem…**: Agent One's Support opens with a report
ready for you to finish and send, and the Support agent takes it from there. (It needs the
[Agent One desktop app](https://artistagent.one/download).) Pull requests are welcome too.

Development here is spec-driven: non-trivial changes start as a written spec in
[`specs/`](specs/) — requirements, plan and tasks before any code — following the
[Spec Kit](https://github.com/github/spec-kit)
[workflow](CONTRIBUTING.md#spec-driven-workflow) in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## For plugin developers

The open-source VST3 plugins Agent DAW installs from **Settings → Downloads** are listed in
**[artistagentone/agent-daw-downloads](https://github.com/artistagentone/agent-daw-downloads)**
(`plugins.json`). Each entry is the author's own GitHub release, checked by
[`scripts/agentdaw/registry.py`](scripts/agentdaw/registry.py) against what GitHub reports for
the file. To add yours, open a pull request there with your plugin's entry.

## Building from source

The audio engine and DSP are a portable C++20 core; the UI is .NET 10 / Avalonia 12 (C#);
plugin hosting runs through JUCE, isolated in its own module so the engine core stays
JUCE-free.

```bash
git clone https://github.com/artistagentone/agent-daw.git
cd nota
scripts/build.sh            # Build on macOS.
scripts/build-linux.sh      # Build on Linux (on NixOS: `nix develop` first).
scripts/build-win.ps1       # Build on Windows.
dotnet run --project src/managed/Nota.App
```

- [`BUILD.md`](BUILD.md) — prerequisites per platform, manual builds, packaging installers
  and AppImages.
- [`ARCHITECTURE.md`](ARCHITECTURE.md) — how the engine, the C ABI and the app fit together.
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — contributing, licensing your work, and the
  real-time rules.
- [`specs/`](specs/) — the spec-driven development workflow for non-trivial changes;
  see [`CONTRIBUTING.md`](CONTRIBUTING.md#spec-driven-workflow) and the worked example
  in [`specs/000-example/`](specs/000-example/).

## About

Agent DAW is made by **Egor Khindikaynen** aka **Ambertape**
([music](https://soundcloud.com/ambertape)). It started as a tool I built for my own
music and was later opened up as open source. Most of the code was written with AI
assistance, with every design decision, the sound and the workflow guided and shaped
by me.

## License

Licensed under **AGPL-3.0-only** — see [`LICENSES/`](LICENSES/) for the terms, and
[`LICENSES/third-party.md`](LICENSES/third-party.md) for the dependency register.

Agent DAW links JUCE, which is AGPLv3, so the open build is AGPL rather than GPL — see
[`LICENSES/README.md`](LICENSES/README.md#why-agpl-and-not-gpl).

[![Greptile: The War on Bugs](https://www.greptile.com/badge.svg)](https://www.greptile.com/?utm_source=oss_badge&utm_medium=readme&utm_campaign=greptile_for_open_source)


## Credits

Agent DAW is a modified version of Nota, the free desktop DAW by Egor Khindikaynen
(Ambertape) and contributors (<https://github.com/nota-daw/nota>), released under the
GNU AGPL v3. Agent One's changes — the Agent DAW name and marks, the Agent One skins and
looks, and the collaboration layer described in [`COLLABORATION.md`](COLLABORATION.md) —
are under the same licence. Every source file keeps its original copyright notice.
