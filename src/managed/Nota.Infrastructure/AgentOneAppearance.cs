// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: what Agent One is wearing, as Agent One tells it.
//
// Agent One (the desktop app) writes agent-one-appearance.json into Agent DAW's data folder
// whenever its skin or look changes, and only when that folder already exists (so Agent DAW is
// installed). The file is tiny and untrusted: it is read with a size cap, and its ids must look
// like ids before they are matched against the built-in themes.
//
//   { "version": 1, "skin": "midnight", "look": "neon-arcade" }   // look: null when none is worn

using System.Text.Json;
using System.Text.RegularExpressions;

namespace Nota.Infrastructure;

public sealed record AgentOneAppearance(string Skin, string? Look)
{
    public const string FileName = "agent-one-appearance.json";

    /// <summary>The largest file read; the real one is under 100 bytes.</summary>
    public const int MaxBytes = 4096;

    private static readonly Regex IdPattern = new("^[a-z0-9][a-z0-9-]{0,47}$", RegexOptions.CultureInvariant);

    /// <summary>Where Agent One writes it: Agent DAW's data folder.</summary>
    public static string PathIn(string dataDir) => Path.Combine(dataDir, FileName);

    /// <summary>The appearance in <paramref name="json"/>, or null when it is not a valid one.</summary>
    public static AgentOneAppearance? Parse(string? json)
    {
        if (string.IsNullOrWhiteSpace(json) || json.Length > MaxBytes) return null;
        try
        {
            using var doc = JsonDocument.Parse(json, new JsonDocumentOptions { MaxDepth = 4 });
            var root = doc.RootElement;
            if (root.ValueKind != JsonValueKind.Object) return null;
            if (!root.TryGetProperty("skin", out var skinEl) || skinEl.ValueKind != JsonValueKind.String) return null;
            var skin = skinEl.GetString();
            if (skin is null || !IdPattern.IsMatch(skin)) return null;
            string? look = null;
            if (root.TryGetProperty("look", out var lookEl) && lookEl.ValueKind == JsonValueKind.String)
            {
                look = lookEl.GetString();
                if (look is not null && !IdPattern.IsMatch(look)) look = null;
            }
            return new AgentOneAppearance(skin, look);
        }
        catch (JsonException) { return null; }
    }

    /// <summary>Reads the file in <paramref name="dataDir"/>; null when absent, too big or invalid.</summary>
    public static AgentOneAppearance? Read(string dataDir)
    {
        try
        {
            var path = PathIn(dataDir);
            var info = new FileInfo(path);
            if (!info.Exists || info.Length > MaxBytes) return null;
            return Parse(File.ReadAllText(path));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return null; }
    }

    /// <summary>The Agent DAW theme to wear: the look when Agent DAW has it built in, else the skin,
    /// else null (a skin Agent DAW does not carry changes nothing).</summary>
    public string? ThemeId(Func<string, bool> isBuiltIn)
    {
        if (Look is { } l && isBuiltIn(l)) return l;
        return isBuiltIn(Skin) ? Skin : null;
    }
}
