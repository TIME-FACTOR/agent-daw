// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Links into the user manual: Help ▸ Documentation, the start window's first-track tutorial
// and each device card's "Documentation" item.
// Modified for Agent DAW: the manual is the project's own docs/manual (built from FEATURES.md by
// scripts/agentdaw/manual.py, rendered by GitHub), in English; a page is <slug>.md and the home
// page README.md. The smoke test checks that every page the app links to exists.

using System;
using Avalonia.Controls;
using Nota.Application.Localization;

namespace Nota.App;

internal static class NotaDocs
{
    /// <summary>The manual's address for a page ("" = the home page).</summary>
    public static string Url(string page = "") => ManualPages.BaseUrl + ManualLanguage.Folder(Loc.Language) + ManualPages.File(page);

    /// <summary>The start window's tutorial.</summary>
    public const string FirstTrack = ManualPages.FirstTrack;

    /// <summary>The page for a built-in device, or the plug-ins page for anything else.</summary>
    public static string DevicePage(DeviceChainView.ChainKind kind, int engineKind)
    {
        string slug = kind switch
        {
            DeviceChainView.ChainKind.Instrument => Pick(ManualPages.Instruments, engineKind),
            DeviceChainView.ChainKind.Midi => engineKind == 6 ? "racks/midi-effect-rack"
                : Pick(ManualPages.MidiEffects, engineKind) is { Length: > 0 } m ? "midi-effects/" + m : "",
            _ => engineKind == 5 ? "racks/audio-effect-rack"
                : Pick(ManualPages.AudioEffects, engineKind) is { Length: > 0 } a ? "audio-effects/" + a : "",
        };
        return slug.Length > 0 ? "devices/" + slug : "plugins";
    }

    private static string Pick(string[] map, int i) => i >= 0 && i < map.Length ? map[i] : "";

    /// <summary>Open a manual page in the default browser.</summary>
    public static void Open(Control anchor, string page = "")
    {
        var launcher = TopLevel.GetTopLevel(anchor)?.Launcher;
        if (launcher != null) _ = launcher.LaunchUriAsync(new Uri(Url(page)));
    }
}
