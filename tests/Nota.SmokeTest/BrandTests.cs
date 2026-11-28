// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW brand pass: the data move, the settings rewrite, project bundles and translations.

using Nota.Application;
using Nota.Application.Localization;
using Nota.Infrastructure;

namespace Nota.SmokeTest;

internal static class BrandTests
{
    public static IEnumerable<(bool Ok, string Label)> Run()
    {
        yield return (ProjectBundle.IsBundle("/a/Song.agentdaw") && ProjectBundle.IsBundle("/a/Old.NOTA")
                      && !ProjectBundle.IsBundle("/a/Song.wav") && !ProjectBundle.IsBundle(null),
            "brand: .agentdaw and older .nota bundles are both projects");

        string tmp = Directory.CreateTempSubdirectory("agentdaw-brand-").FullName;
        try
        {
            // The data folder moves once; the moved settings wear Agent One's skins.
            string legacy = Path.Combine(tmp, "Nota"), root = Path.Combine(tmp, "Agent DAW");
            Directory.CreateDirectory(legacy);
            File.WriteAllText(Path.Combine(legacy, "settings.json"),
                "{\"ColourTheme\": \"\", \"SystemDarkTheme\": \"studio-dark\", \"SystemLightTheme\": \"studio-light\"}");
            string got = BrandMigration.DataRoot(root, legacy);
            string moved = File.ReadAllText(Path.Combine(root, "settings.json"));
            yield return (got == root && !Directory.Exists(legacy) && moved.Contains("\"agent-one\"") && moved.Contains("\"daylight\""),
                "brand: the Nota data folder moves to Agent DAW and the default themes become Agent One / Daylight");
            yield return (BrandMigration.DataRoot(root, legacy) == root, "brand: a second start leaves the data folder alone");
            yield return (BrandMigration.DefaultThemes("{\"ColourTheme\": \"ember-paper\"}") == "{\"ColourTheme\": \"ember-paper\"}",
                "brand: a theme the person picked is kept");

            // Library folders: moved, a link left where files were, the settings pointed at the new place.
            string docs = Path.Combine(tmp, "Documents"), music = Path.Combine(tmp, "Music");
            Directory.CreateDirectory(Path.Combine(docs, "Nota Projects"));
            Directory.CreateDirectory(Path.Combine(music, "Nota Samples"));
            File.WriteAllText(Path.Combine(music, "Nota Samples", "kick.wav"), "x");
            string settings = Path.Combine(root, "settings.json");
            // The path goes through the JSON encoder: on Windows it is full of backslashes.
            File.WriteAllText(settings, $"{{\"SamplesFolder\": {System.Text.Json.JsonSerializer.Serialize(Path.Combine(music, "Nota Samples"))}, \"RecentInstruments\": [{{\"Name\": \"Nota Keys\"}}]}}");
            BrandMigration.UserFolders(settings, docs, music);
            string after = File.ReadAllText(settings);
            yield return (Directory.Exists(Path.Combine(docs, "Agent DAW Projects")) && !Directory.Exists(Path.Combine(docs, "Nota Projects")),
                "brand: an empty Nota Projects folder becomes Agent DAW Projects, no link left");
            yield return (File.Exists(Path.Combine(music, "Agent DAW Samples", "kick.wav"))
                          && File.Exists(Path.Combine(music, "Nota Samples", "kick.wav")),
                "brand: Nota Samples moves with its files, and the old path still reaches them");
            yield return (after.Contains("Agent DAW Samples") && !after.Contains("Nota Samples") && after.Contains("\"Name\": \"Keys\""),
                "brand: the settings name the new folder and the instrument without the old prefix");
        }
        finally
        {
            try { Directory.Delete(tmp, true); } catch { /* temp */ }
        }

        // Downloaded translations: the product name follows the English, a word meaning "note" does not.
        yield return (Brand.Translate("Über Nota", "About Agent DAW") == "Über Agent DAW",
            "brand: a translation of a text naming the product says Agent DAW");
        yield return (Brand.Translate("Pista Nota Volt", "Volt track") == "Pista Volt",
            "brand: a translated device name loses the old prefix");
        yield return (Brand.Translate("Nota", "Note") == "Nota", "brand: 'nota' meaning a note is left alone");
    }
}
