// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: one-time move of a person's data from the folders the app used under its
// earlier name, so nothing they made is left behind and no folder carries the old name.
//
//   <app data>/Nota            -> <app data>/Agent DAW      (settings, logs, kits, themes…)
//   ~/Documents/Nota Projects  -> ~/Documents/Agent DAW Projects
//   ~/Music/Nota Samples       -> ~/Music/Agent DAW Samples
//
// A folder moves only when the new one does not exist yet. Settings that name an old folder
// are rewritten to the new place. A moved folder that held files leaves a link at the old
// path, so a project that points into it by its full path still finds its audio. Every step
// is best-effort: a failure leaves the old folder in use rather than losing anything.

using System.Text;

namespace Nota.Infrastructure;

public static class BrandMigration
{
    public const string DataFolder = "Agent DAW";
    public const string LegacyDataFolder = "Nota";
    public const string ProjectsFolder = "Agent DAW Projects";
    public const string LegacyProjectsFolder = "Nota Projects";
    public const string SamplesFolder = "Agent DAW Samples";
    public const string LegacySamplesFolder = "Nota Samples";

    /// <summary>The data root to use: <paramref name="root"/>, after moving the legacy one into it.
    /// Returns the legacy root when it exists and the move failed.</summary>
    public static string DataRoot(string root, string legacyRoot)
    {
        if (Directory.Exists(root) || !Directory.Exists(legacyRoot)) return root;
        if (!TryMove(legacyRoot, root, linkBack: false)) return legacyRoot;
        WearAgentOne(Path.Combine(root, "settings.json"));
        return root;
    }

    /// <summary>Moves the default library folders to their new names and points the settings
    /// file at them. Call once, before the settings are read.</summary>
    public static void UserFolders(string settingsPath, string documentsDir, string musicDir)
    {
        var moves = new List<(string From, string To)>();
        Move(Path.Combine(documentsDir, LegacyProjectsFolder), Path.Combine(documentsDir, ProjectsFolder), moves);
        Move(Path.Combine(musicDir, LegacySamplesFolder), Path.Combine(musicDir, SamplesFolder), moves);
        if (!File.Exists(settingsPath)) return;
        try
        {
            string text = File.ReadAllText(settingsPath, Encoding.UTF8);
            string updated = Rewrite(text, moves);
            if (!ReferenceEquals(updated, text) && updated != text) File.WriteAllText(settingsPath, updated, Encoding.UTF8);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* keep the old text */ }
    }

    /// <summary>The settings text with every moved folder renamed, and the old brand prefix taken
    /// off remembered built-in instrument names ("Nota Keys" → "Keys"). Pure, for the tests.</summary>
    public static string Rewrite(string settingsJson, IReadOnlyList<(string From, string To)> moves)
    {
        string text = settingsJson;
        foreach (var (from, to) in moves)
        {
            text = text.Replace(Json(from), Json(to), StringComparison.Ordinal);
        }
        return System.Text.RegularExpressions.Regex.Replace(text, "(\"Name\"\\s*:\\s*\")Nota (?=[A-Z])", "$1");
    }

    // Once, with the move: a person still on the default Studio themes gets Agent One's skins
    // (Agent One / Daylight). A theme they picked themselves is kept.
    private static void WearAgentOne(string settingsPath)
    {
        try
        {
            if (!File.Exists(settingsPath)) return;
            string text = File.ReadAllText(settingsPath, Encoding.UTF8);
            string updated = DefaultThemes(text);
            if (updated != text) File.WriteAllText(settingsPath, updated, Encoding.UTF8);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { /* keep the old text */ }
    }

    /// <summary>The Studio defaults in a settings text swapped for Agent One's. Pure, for the tests.</summary>
    public static string DefaultThemes(string settingsJson) =>
        System.Text.RegularExpressions.Regex.Replace(
            System.Text.RegularExpressions.Regex.Replace(settingsJson,
                "(\"(?:ColourTheme|SystemDarkTheme)\"\\s*:\\s*\")studio-dark\"", "$1agent-one\""),
            "(\"(?:ColourTheme|SystemLightTheme)\"\\s*:\\s*\")studio-light\"", "$1daylight\"");

    // A path as it appears inside a JSON string (backslashes doubled on Windows).
    private static string Json(string path) => path.Replace("\\", "\\\\", StringComparison.Ordinal);

    private static void Move(string from, string to, List<(string, string)> moves)
    {
        if (!Directory.Exists(from) || Directory.Exists(to)) return;
        if (TryMove(from, to, linkBack: true)) moves.Add((from, to));
    }

    private static bool TryMove(string from, string to, bool linkBack)
    {
        try
        {
            bool hadFiles = Directory.EnumerateFileSystemEntries(from).Any();
            Directory.Move(from, to);
            if (linkBack && hadFiles)
            {
                try { Directory.CreateSymbolicLink(from, to); } catch { /* a link is a convenience only */ }
            }
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }
}
