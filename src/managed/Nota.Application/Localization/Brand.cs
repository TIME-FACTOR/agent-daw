// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: translations are downloaded from a catalogue written under the app's earlier
// name. Where the English text names Agent DAW, or a device without the old family prefix,
// a translated text that still says the old name is brought in line when it is loaded.

using System.Text.RegularExpressions;

namespace Nota.Application.Localization;

public static partial class Brand
{
    public const string Name = "Agent DAW";

    /// <summary><paramref name="translated"/> with the old product name replaced, judged against
    /// the English text of the same key. Text whose English does not name the product (where
    /// the word may simply mean "note") is returned as it is.</summary>
    public static string Translate(string translated, string english)
    {
        if (!translated.Contains("Nota", StringComparison.Ordinal)) return translated;
        // "Nota Volt" in a language where the English is now just "Volt".
        string text = DevicePrefix().Replace(translated, m =>
            english.Contains(m.Groups[1].Value, StringComparison.Ordinal) && !english.Contains("Agent DAW " + m.Groups[1].Value, StringComparison.Ordinal)
                ? m.Groups[1].Value : m.Value);
        if (english.Contains(Name, StringComparison.Ordinal))
            text = Word().Replace(text, Name);
        return text;
    }

    /// <summary>The same for a translation entry and its English reference.</summary>
    public static Translation Translate(Translation translated, Translation english) =>
        translated with
        {
            One = translated.One is { } one ? Translate(one, english.One ?? english.Other) : null,
            Other = Translate(translated.Other, english.Other),
        };

    [GeneratedRegex(@"\bNota ([A-Z][A-Za-z0-9-]*)")]
    private static partial Regex DevicePrefix();

    [GeneratedRegex(@"\bNota\b(?!\.[A-Za-z_])")]
    private static partial Regex Word();
}
