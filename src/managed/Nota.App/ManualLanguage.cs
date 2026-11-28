// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Which language of the user manual the app opens. The manual is English at its root, with a
// translation under <code>/ for each language listed here.
// Modified for Agent DAW: the manual is docs/manual (scripts/agentdaw/manual_index.py), with its
// French and Russian translations under docs/manual/fr/ and docs/manual/ru/. The choice
// follows the language the interface runs in (Loc.Language), never the OS language
// (spec 068 FR-006). Pure, no Avalonia, so the smoke test can walk it.

using System;

namespace Nota.App;

internal static class ManualLanguage
{
    // The translations that exist in docs/manual/<code>/. Add a code here when one lands there.
    // A page a translation lacks falls back to English (the smoke test checks the English pages).
    private static readonly string[] Translated = { "fr", "ru" };

    /// <summary>The manual's folder for an interface language code: "fr/", "ru/", or "" (the
    /// English root) for English and for any language the manual does not have. A regional code
    /// ("fr-CA") reads as its language.</summary>
    public static string Folder(string? uiLanguage) => Folder(uiLanguage, Translated);

    /// <summary><see cref="Folder(string?)"/> against a given list of translations.</summary>
    public static string Folder(string? uiLanguage, string[] translated)
    {
        if (string.IsNullOrWhiteSpace(uiLanguage)) return "";
        int cut = uiLanguage.AsSpan().IndexOfAny('-', '_');
        string code = (cut < 0 ? uiLanguage : uiLanguage[..cut]).Trim().ToLowerInvariant();
        return Array.IndexOf(translated, code) >= 0 ? code + "/" : "";
    }
}
