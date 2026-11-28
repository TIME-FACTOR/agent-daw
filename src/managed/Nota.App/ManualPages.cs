// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: the pages of docs/manual the app links to (NotaDocs), Avalonia-free so the smoke
// test can check that each one exists. The slugs follow scripts/agentdaw/manual.py.

using System.Collections.Generic;

namespace Nota.App;

internal static class ManualPages
{
    public const string BaseUrl = "https://github.com/TIME-FACTOR/agent-daw/blob/develop/docs/manual/";

    /// <summary>The start window's tutorial.</summary>
    public const string FirstTrack = "start-here/first-track";

    // Engine kind ids → page slug (devices/<group>/<slug>).
    public static readonly string[] Instruments =
    {
        "instruments/synth", "instruments/sampler", "instruments/physical", "racks/instrument-rack",
        "racks/drum-rack", "instruments/aurora", "instruments/volt", "instruments/bass",
        "instruments/pendulum", "instruments/operator", "instruments/grain", "instruments/flux",
        "instruments/rhythm", "instruments/monolith", "instruments/pentad", "instruments/consort",
        "instruments/keys", "instruments/mosaic", "instruments/twin",
    };
    public static readonly string[] AudioEffects =
    {
        "eq-8", "compressor", "reverb", "delay", "utility", "", "valve", "auto-filter", "vintage",
        "orbit", "auto-shift", "beat-repeat", "crush", "dynamic-eq", "ceiling", "strata", "eq-3",
        "forge", "level", "shutter", "chamber", "prism", "lens", "flanger", "phaser", "chorus", "vocoder",
    };
    public static readonly string[] MidiEffects = { "arp", "chord", "scale", "length", "velocity", "random" };

    /// <summary>The page's file inside docs/manual ("" = README.md).</summary>
    public static string File(string page = "") => page.Length > 0 ? page.Trim('/') + ".md" : "README.md";

    /// <summary>Every page the app links to.</summary>
    public static IEnumerable<string> Linked()
    {
        yield return "";
        yield return FirstTrack;
        yield return "plugins";
        foreach (var s in Instruments) yield return "devices/" + s;
        foreach (var s in AudioEffects) if (s.Length > 0) yield return "devices/audio-effects/" + s;
        foreach (var s in MidiEffects) yield return "devices/midi-effects/" + s;
        yield return "devices/racks/midi-effect-rack";
        yield return "devices/racks/audio-effect-rack";
    }
}
