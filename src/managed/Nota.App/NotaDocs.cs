// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Links into the user manual: Help ▸ Documentation, the start window's first-track tutorial
// and each device card's "Documentation" item. Device pages come from DeviceSlugs (shared with
// the Assistant's Show me anchors).
// Modified for Agent DAW: the manual is the project's own docs/manual (built from FEATURES.md by
// scripts/agentdaw/manual.py, rendered by GitHub), in English; a page is <slug>.md and the home
// page README.md (ManualPages). The smoke test checks that every page the app links to exists.

using System;
using Avalonia.Controls;
using Nota.Application.Localization;
using Nota.Presentation.Assistant;

namespace Nota.App;

internal static class NotaDocs
{
    /// <summary>The manual's address for a page ("" = the home page), in the UI's language.</summary>
    public static string Url(string page = "")
        => ManualPages.BaseUrl + ManualLanguage.Folder(Loc.Language) + ManualPages.File(page);

    /// <summary>The start window's tutorial.</summary>
    public const string FirstTrack = ManualPages.FirstTrack;

    /// <summary>A page in a given manual language ("en", "ru", …) with an optional heading
    /// fragment — the Assistant's quotes link to the language they were found in (specs/098).</summary>
    public static string Url(string lang, string page, string fragment)
        => ManualPages.BaseUrl + ManualLanguage.Folder(lang) + ManualPages.File(page)
           + (fragment.Length > 0 ? "#" + Uri.EscapeDataString(fragment.TrimStart('#')) : "");

    /// <summary>The page for a built-in device, or the plug-ins page for anything else.</summary>
    public static string DevicePage(DeviceChainView.ChainKind kind, int engineKind)
    {
        var group = kind switch
        {
            DeviceChainView.ChainKind.Instrument => DeviceGroup.Instrument,
            DeviceChainView.ChainKind.Midi => DeviceGroup.MidiEffect,
            _ => DeviceGroup.AudioEffect,
        };
        return DeviceSlugs.PageOf(group, engineKind) is { Length: > 0 } page ? page : "plugins";
    }

    /// <summary>Open a manual page in the default browser.</summary>
    public static void Open(Control anchor, string page = "")
    {
        var launcher = TopLevel.GetTopLevel(anchor)?.Launcher;
        if (launcher != null) _ = launcher.LaunchUriAsync(new Uri(Url(page)));
    }
}
