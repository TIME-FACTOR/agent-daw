// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Agent DAW hardening and the tools added with it: the loopback server refuses web pages, every
// tool error reaches the agent with its reason, ids, beats, notes and paths are checked before
// the engine sees them, exports never overwrite by accident, the project tools never discard
// unsaved work, the clip tools edit a real engine, Agent One's appearance file is read safely,
// and every manual page the app links to exists.

using ModelContextProtocol;
using Nota.Application;
using Nota.Infrastructure;
using Nota.Mcp;
using Nota.Mcp.Tools;

namespace Nota.SmokeTest;

internal static class AgentDawHardeningTests
{
    public static IEnumerable<(bool, string)> Run()
    {
        var r = new List<(bool, string)>();
        Guard(r);
        Guards(r);
        Tools(r).GetAwaiter().GetResult();
        Appearance(r);
        Manual(r);
        Downloads(r);
        Support(r).GetAwaiter().GetResult();
        return r;
    }

    private static void Guard(List<(bool, string)> r)
    {
        string? C(string host, string? origin = null, string method = "POST", string? type = "application/json", long? len = 100)
            => LoopbackGuard.Check(method, host, origin, type, len);
        r.Add((C("127.0.0.1:3911") is null && C("localhost:3911") is null && C("[::1]:3911") is null && C("localhost") is null,
            "guard: loopback hosts pass (127.0.0.1, localhost, [::1], with or without a port)"));
        r.Add((C("evil.example:3911") is not null && C("127.0.0.1.evil.example") is not null && C("") is not null
               && C("localhost:39x1") is not null && C("[::2]:3911") is not null,
            "guard: a rebound domain, a look-alike host, a bad port or no Host is refused"));
        r.Add((C("127.0.0.1:3911", "https://evil.example") is not null && C("127.0.0.1:3911", "null") is not null,
            "guard: a request from a web page (any non-loopback Origin, or \"null\") is refused"));
        r.Add((C("127.0.0.1:3911", "http://localhost:5173") is null, "guard: a page served from this machine may call"));
        r.Add((C("127.0.0.1:3911", type: "text/plain") is not null && C("127.0.0.1:3911", type: null) is not null,
            "guard: a POST that is not application/json is refused (no simple cross-site form post)"));
        r.Add((C("127.0.0.1:3911", method: "GET", type: null) is null, "guard: GET (the event stream, /audio/tap) needs no body type"));
        r.Add((C("127.0.0.1:3911", len: LoopbackGuard.MaxBodyBytes + 1) is { } big && big.StartsWith("request body"),
            "guard: a body over the cap is refused before it is read"));
    }

    private static bool Refuses(Action a, string contains)
    {
        try { a(); return false; }
        catch (McpException e) { return e.Message.Contains(contains, StringComparison.OrdinalIgnoreCase); }
    }

    private static async Task<bool> RefusesAsync(Func<Task> a, string contains)
    {
        try { await a(); return false; }
        catch (McpException e) { return e.Message.Contains(contains, StringComparison.OrdinalIgnoreCase); }
    }

    private static void Guards(List<(bool, string)> r)
    {
        r.Add((ToolGuards.Beat(0, "b") == 0 && ToolGuards.Beat(ToolGuards.MaxBeat, "b") == ToolGuards.MaxBeat
               && Refuses(() => ToolGuards.Beat(-1, "startBeat"), "startBeat") && Refuses(() => ToolGuards.Beat(double.NaN, "b"), "beat")
               && Refuses(() => ToolGuards.Beat(double.PositiveInfinity, "b"), "beat") && Refuses(() => ToolGuards.Beat(1e300, "b"), "beat"),
            "guards: a beat is finite and within 0..1,000,000, and a refusal names the argument"));
        r.Add((Refuses(() => ToolGuards.Length(0, "len"), "len") && ToolGuards.Length(0.25, "len") == 0.25,
            "guards: a length is above zero"));
        r.Add((ToolGuards.Name("  Lead  ", "n") == "Lead" && Refuses(() => ToolGuards.Name("a\nb", "name"), "control")
               && Refuses(() => ToolGuards.Name(new string('x', 300), "name"), "256"),
            "guards: names are trimmed, single-line and at most 256 characters"));
        r.Add((Refuses(() => ToolGuards.FullPath("song.wav", "path"), "full path") && Refuses(() => ToolGuards.FullPath("", "path"), "empty")
               && Refuses(() => ToolGuards.FullPath("/tmp/a\0b", "path"), "NUL"),
            "guards: a relative, empty or NUL path is refused"));
        var home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
        r.Add((ToolGuards.FullPath("~/Music/x.wav", "p") == Path.Combine(home, "Music", "x.wav")
               && ToolGuards.FullPath(Path.Combine(Path.TrimEndingDirectorySeparator(Path.GetTempPath()), "a", "b", "..", "c.wav"), "p") == Path.Combine(Path.TrimEndingDirectorySeparator(Path.GetTempPath()), "a", "c.wav"),
            "guards: ~/ is the home folder and .. is resolved"));

        string dir = Path.Combine(Path.GetTempPath(), "agentdaw-guards-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            string wav = Path.Combine(dir, "a.wav"), txt = Path.Combine(dir, "a.txt");
            File.WriteAllText(wav, "x"); File.WriteAllText(txt, "x");
            r.Add((ToolGuards.ExistingFile(wav, "p", ToolGuards.AudioFiles) == wav
                   && Refuses(() => ToolGuards.ExistingFile(txt, "path", ToolGuards.AudioFiles), ".wav")
                   && Refuses(() => ToolGuards.ExistingFile(Path.Combine(dir, "none.wav"), "path"), "does not exist")
                   && Refuses(() => ToolGuards.ExistingFile(dir, "path"), "folder"),
                "guards: an input file must exist, be a file, and be audio where audio is read"));
            r.Add((Refuses(() => ToolGuards.NewFile(wav, ".wav", false, "path"), "overwrite=true")
                   && ToolGuards.NewFile(wav, ".wav", true, "path") == wav
                   && ToolGuards.NewFile(Path.Combine(dir, "mix"), ".wav", false, "path") == Path.Combine(dir, "mix.wav")
                   && Refuses(() => ToolGuards.NewFile(Path.Combine(dir, "no", "mix.wav"), ".wav", false, "path"), "does not exist"),
                "guards: an output file gets its extension, needs its folder, and replaces a file only with overwrite=true"));
            r.Add((ToolGuards.OutputFolder(Path.Combine(dir, "stems"), "folder") is var made && Directory.Exists(made)
                   && Refuses(() => ToolGuards.OutputFolder(wav, "folder"), "is a file"),
                "guards: an output folder is made when missing, never over a file"));
        }
        finally { try { Directory.Delete(dir, true); } catch (IOException) { } }

        r.Add((Refuses(() => EngineTools.Explain<int>(() => throw new ArgumentException("pitch 200 is out of range")), "pitch 200")
               && Refuses(() => EngineTools.Explain<int>(() => throw new InvalidOperationException("")), "InvalidOperationException"),
            "errors: any failure inside a tool reaches the agent with its reason (an McpException), never a bare \"An error occurred\""));
    }

    private static async Task Tools(List<(bool, string)> r)
    {
        string dir = Path.Combine(Path.GetTempPath(), "agentdaw-tools-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            using var e = new NotaEngine();
            e.SetBpm(120);
            var d = new SyncDispatch(); var nr = new NoRefresh();
            var clips = new ClipTools(e, d, nr);
            var midi = new MidiTools(e, d, nr);
            var tracks = new TrackTools(e, d, nr);
            var transport = new TransportTools(e, d, nr);
            int keys = e.AddInstrumentTrack();
            int audio = e.AddAudioTrack();
            int c = await midi.AddMidiClip(keys, 0, 4);

            // Notes: checked before they reach the engine.
            r.Add((await RefusesAsync(() => midi.SetClipNotes(keys, c, new[] { new MidiTools.Note(200, 0, 1, 1f) }), "0..127")
                   && await RefusesAsync(() => midi.AddNotes(keys, c, new[] { new MidiTools.Note(60, -1, 1, 1f) }), "start")
                   && await RefusesAsync(() => midi.AddNotes(keys, c, new[] { new MidiTools.Note(60, 0, 0, 1f) }), "length")
                   && await RefusesAsync(() => midi.AddNotes(keys, c, new[] { new MidiTools.Note(60, 0, 1, 2f) }), "velocity")
                   && e.GetClipNotes(keys, c).Length == 0,
                "notes: a pitch outside 0..127, a negative start, a zero length or a velocity over 1 is refused, and nothing is written"));
            r.Add((await RefusesAsync(() => midi.MoveClip(keys, 9, 4), "no Arrangement clip 9")
                   && await RefusesAsync(() => midi.GetClipNotes(999, 0), "no track with id 999")
                   && await RefusesAsync(() => midi.AddMidiClip(keys, double.MaxValue, 4), "startBeat"),
                "clips: a clip or track that is not there, or a beat out of range, is refused by name"));

            // Quantise and transpose.
            await midi.SetClipNotes(keys, c, new[] { new MidiTools.Note(60, 0.1, 0.5, 0.8f), new MidiTools.Note(64, 1.9, 0.5, 0.8f) });
            int moved = await clips.QuantizeNotes(keys, c, grid: 0.5);
            var q = e.GetClipNotes(keys, c);
            r.Add((moved == 2 && Math.Abs(q[0].StartBeat - 0) < 1e-9 && Math.Abs(q[1].StartBeat - 2) < 1e-9,
                "quantize_notes: notes snap to the grid on the song's beats"));
            await midi.SetClipNotes(keys, c, new[] { new MidiTools.Note(60, 0.25, 0.5, 0.8f) });
            await clips.QuantizeNotes(keys, c, grid: 1, strength: 0.5);
            r.Add((Math.Abs(e.GetClipNotes(keys, c)[0].StartBeat - 0.125) < 1e-9, "quantize_notes: strength 0.5 moves a note halfway"));
            r.Add((await clips.TransposeNotes(keys, c, 12) == 1 && e.GetClipNotes(keys, c)[0].Pitch == 72
                   && await clips.TransposeNotes(keys, c, -48) == 1 && e.GetClipNotes(keys, c)[0].Pitch == 24
                   && await RefusesAsync(() => clips.TransposeNotes(keys, c, -48), "outside 0..127") && e.GetClipNotes(keys, c)[0].Pitch == 24,
                "transpose_notes: moves every note, and refuses (changing nothing) when a note would leave 0..127"));

            // Split, duplicate, rename, deactivate, delete.
            int right = await clips.SplitClip(keys, c, 2);
            r.Add((right >= 0 && e.TryGetClipInfo(keys, c, out var left) && Math.Abs(left.LengthBeats - 2) < 1e-9
                   && await RefusesAsync(() => clips.SplitClip(keys, c, 3.5), "not inside"),
                "split_clip: cuts a clip in two at a beat inside it, and refuses a beat outside it"));
            int copy = await clips.DuplicateClip(keys, c);
            await clips.RenameClip(keys, copy, "Hook");
            await clips.SetClipActive(keys, copy, false);
            var info = await clips.GetClipInfo(keys, copy);
            r.Add((info.Name == "Hook" && !info.Active && info.Kind == "midi", "duplicate_clip, rename_clip, set_clip_active: the copy is named and silent"));
            int before = e.TryGetTrackInfo(0, out _) ? ClipCount(e, keys) : -1;
            await clips.DeleteClip(keys, copy);
            r.Add((ClipCount(e, keys) == before - 1, "delete_clip: one clip fewer"));
            r.Add((await RefusesAsync(() => clips.SetClipGain(keys, c, 0), "MIDI clip")
                   && await RefusesAsync(() => clips.MoveClipToTrack(keys, c, audio, 0), "not an instrument track"),
                "clip tools refuse the wrong kind of clip or track"));

            // Audio on the timeline.
            string wav = Path.Combine(dir, "tone.wav");
            WavWriter.WriteSine(wav, seconds: 0.5, freq: 440, sampleRate: 44100);
            int a = await clips.AddAudioClip(audio, wav, 4);
            await clips.SetClipGain(audio, a, -6);
            var ai = await clips.GetClipInfo(audio, a);
            r.Add((a >= 0 && ai.Kind == "audio" && ai.Gain is { } g && Math.Abs(g - 0.501f) < 0.01f,
                "add_audio_clip + set_clip_gain: a WAV lands on the audio track and its gain is set in dB"));
            r.Add((await RefusesAsync(() => clips.AddAudioClip(keys, wav, 0), "not an audio track")
                   && await RefusesAsync(() => clips.AddAudioClip(audio, "tone.wav", 0), "full path")
                   && await RefusesAsync(() => clips.AddAudioClip(audio, Path.Combine(dir, "missing.wav"), 0), "does not exist"),
                "add_audio_clip refuses an instrument track, a relative path and a missing file"));

            // Ranges.
            r.Add((await clips.DeleteRange(new[] { keys }, 0, 1) && await RefusesAsync(() => clips.DeleteRange(Array.Empty<int>(), 0, 1), "trackIds")
                   && await RefusesAsync(() => clips.DeleteRange(new[] { keys }, 4, 2), "after"),
                "delete_range clears a span and refuses no tracks or an inverted span"));

            // Tracks and transport.
            int dup = await tracks.DuplicateTrack(keys);
            r.Add((dup > 0 && dup != keys, "duplicate_track returns the copy's id"));
            r.Add((await RefusesAsync(() => tracks.SetTrackColor(keys, 99), "-1..28") && await RefusesAsync(() => tracks.RenameTrack(999, "x"), "999"),
                "set_track_color and rename_track refuse an index or track that is not there"));
            r.Add((await RefusesAsync(() => transport.SetTempo(1000), "bpm") && await RefusesAsync(() => transport.SetTimeSignature(4, 3), "denominator")
                   && await RefusesAsync(() => transport.SetLoop(true, 8, 4), "after") && await RefusesAsync(() => transport.Seek(-4), "beat"),
                "transport: tempo, time signature, loop and seek out of range are refused rather than silently clamped"));
            r.Add((await RefusesAsync(() => transport.SaveProjectAs("relative/song"), "full path")
                   && await RefusesAsync(() => transport.SaveProjectAs(Path.Combine(dir, "no-folder", "song")), "does not exist"),
                "save_project_as refuses a relative path and a missing folder with a reason"));

            // Export: never overwrites by accident.
            var export = new ExportTools(e, d, nr, new Nota.Infrastructure.AudioExporter());
            File.WriteAllText(Path.Combine(dir, "mix.wav"), "keep");
            r.Add((await RefusesAsync(() => export.ExportMaster(Path.Combine(dir, "mix"), 4), "overwrite=true")
                   && File.ReadAllText(Path.Combine(dir, "mix.wav")) == "keep"
                   && await RefusesAsync(() => export.ExportMaster(Path.Combine(dir, "long.wav"), 1e9), "totalBeats")
                   && await RefusesAsync(() => export.ExportStems(dir, 4), "overwrite=true"),
                "export_master / export_stems never replace existing audio without overwrite=true, and cap the render length"));

            // Project tools: unsaved work is never discarded.
            var project = new FakeProjectVersions(e, new ProjectHistory("0.0.0-test")) { HasUnsavedChanges = true };
            var files = new ProjectFileTools(e, d, nr, project);
            string other = Path.Combine(dir, "Other.agentdaw");
            Directory.CreateDirectory(other);
            var pinfo = await files.GetProjectInfo();
            r.Add((pinfo.Name == "Untitled" && pinfo.UnsavedChanges && pinfo.Path is null, "get_project_info: an untitled project with unsaved changes"));
            r.Add((await RefusesAsync(() => files.SaveProject(), "save_project_as")
                   && await RefusesAsync(() => files.OpenProject(other), "unsaved changes")
                   && await RefusesAsync(() => files.NewProject(), "unsaved changes")
                   && await RefusesAsync(() => files.OpenProject(Path.Combine(dir, "x.txt")), "not a project"),
                "project tools: an untitled project saves only by save_project_as; open and new are refused over unsaved changes"));
            project.ProjectPath = Path.Combine(dir, "Song.agentdaw");
            r.Add((await files.SaveProject() == project.ProjectPath && !project.HasUnsavedChanges, "save_project saves a named project in place"));
        }
        finally { try { Directory.Delete(dir, true); } catch (IOException) { } }
    }

    private static int ClipCount(NotaEngine e, int trackId)
    {
        for (int i = 0; i < e.TrackCount; i++)
            if (e.TryGetTrackInfo(i, out var ti) && ti.Id == trackId) return ti.ClipCount;
        return -1;
    }

    private static void Appearance(List<(bool, string)> r)
    {
        var a = AgentOneAppearance.Parse("{\"version\":1,\"skin\":\"midnight\",\"look\":\"neon-arcade\"}");
        r.Add((a is { Skin: "midnight", Look: "neon-arcade" }, "Agent One appearance: skin and look are read"));
        r.Add((AgentOneAppearance.Parse("{\"skin\":\"../../etc\"}") is null && AgentOneAppearance.Parse("[]") is null
               && AgentOneAppearance.Parse("{") is null && AgentOneAppearance.Parse(new string(' ', 5000)) is null
               && AgentOneAppearance.Parse("{\"skin\":\"midnight\",\"look\":\"Bad Look\"}") is { Look: null },
            "Agent One appearance: a malformed, oversized or odd-id file is ignored (a bad look falls back to the skin)"));
        var builtIn = new HashSet<string> { "midnight", "neon-arcade", "daylight" };
        r.Add((a!.ThemeId(builtIn.Contains) == "neon-arcade"
               && new AgentOneAppearance("daylight", "made-by-me").ThemeId(builtIn.Contains) == "daylight"
               && new AgentOneAppearance("halloween", null).ThemeId(builtIn.Contains) is null,
            "Agent One appearance: the look is worn when built in, else the skin, else nothing changes"));
    }

    private static void Manual(List<(bool, string)> r)
    {
        string root = AppContext.BaseDirectory;
        while (root != null && !File.Exists(Path.Combine(root, "VERSION"))) root = Path.GetDirectoryName(root)!;
        var linked = new[] { "", Nota.App.ManualPages.FirstTrack, "plugins" }
            .Concat(Nota.Presentation.Assistant.DeviceSlugs.All().Select(d => d.Page));
        var missing = linked
            .Where(p => !File.Exists(Path.Combine(root!, "docs", "manual", Nota.App.ManualPages.File(p)))).ToList();
        r.Add((missing.Count == 0, missing.Count == 0 ? "manual: every page the app links to exists in docs/manual"
            : "manual pages missing: " + string.Join(", ", missing)));
        r.Add((Nota.App.ManualPages.BaseUrl.StartsWith("https://github.com/artistagentone/agent-daw/", StringComparison.Ordinal),
            "manual: Help → Documentation opens the Agent DAW manual"));
        var fr = new[] { "", Nota.App.ManualPages.FirstTrack }.Where(p => !File.Exists(Path.Combine(root!, "docs", "manual", "fr", Nota.App.ManualPages.File(p)))
                                                                         || !File.Exists(Path.Combine(root!, "docs", "manual", "ru", Nota.App.ManualPages.File(p)))).ToList();
        r.Add((fr.Count == 0, "manual: the French and Russian home and first-track pages exist"));
        using (var gz = new System.IO.Compression.GZipStream(File.OpenRead(Path.Combine(root!, "assets", "manual", "manual-index.json.gz")), System.IO.Compression.CompressionMode.Decompress))
        using (var rd = new StreamReader(gz))
        {
            var text = rd.ReadToEnd();
            r.Add((!System.Text.RegularExpressions.Regex.IsMatch(text, @"\bNota\b"), "manual index: the Assistant quotes the manual in Agent DAW's words (no \"Nota\")"));
        }
    }
    // Every address the app downloads from is Agent DAW's own (artistagentone) or the author's of
    // what it fetches; none is the Nota project's.
    private static void Downloads(List<(bool, string)> r)
    {
        var urls = new List<string> { PluginStore.DefaultIndexUrl, SampleStore.DefaultIndexUrl, LanguageCatalog.DefaultBase };
        foreach (var m in ModelCatalog.Models)
        {
            urls.Add(m.Asset.Url);
            urls.AddRange(m.Asset.Extras.Select(e => e.Url));
        }
        foreach (var rid in new[] { "osx-arm64", "osx-x86_64", "win-x64", "win-arm64", "linux-x64", "linux-aarch64" })
            if (ModelCatalog.RuntimeFor(rid) is { } rt)
            {
                urls.Add(rt.Asset.Url);
                urls.AddRange(rt.Asset.Extras.Select(e => e.Url));
            }
        var upstream = urls.Where(u => u.Contains("nota-daw", StringComparison.OrdinalIgnoreCase)).ToList();
        r.Add((upstream.Count == 0 && urls.Count >= 12,
            $"downloads: none of the {urls.Count} download addresses is the Nota project's" + (upstream.Count > 0 ? $" ({string.Join(", ", upstream)})" : "")));
        r.Add((PluginStore.DefaultIndexUrl.StartsWith("https://raw.githubusercontent.com/artistagentone/agent-daw-downloads/", StringComparison.Ordinal)
               && SampleStore.DefaultIndexUrl.StartsWith("https://raw.githubusercontent.com/artistagentone/agent-daw-downloads/", StringComparison.Ordinal)
               && LanguageCatalog.DefaultBase == "https://raw.githubusercontent.com/artistagentone/agent-daw-translations"
               && ModelCatalog.RuntimeFor("osx-arm64")!.Asset.Url.StartsWith("https://github.com/artistagentone/agent-daw-downloads/releases/", StringComparison.Ordinal),
            "downloads: plug-in and sample lists, languages and the AI runtime come from Agent DAW's own repositories"));
    }
    // Help → Report a problem and report_problem: a report for Agent One's Support, never sent from here.
    private static async Task Support(List<(bool, string)> r)
    {
        string blank = Nota.Application.Support.AgentOneSupport.Report(null, "1.0.0", "0.39.1", "macOS 14.6 (Apple silicon)");
        r.Add((blank.StartsWith("Problem report from Agent DAW\n\nWhat happened:", StringComparison.Ordinal)
               && blank.Contains("What I expected:") && blank.EndsWith("Agent DAW 1.0.0 · engine 0.39.1 · macOS 14.6 (Apple silicon)", StringComparison.Ordinal),
            "support: the report has room for what happened and what was expected, then the versions and the system"));
        string link = Nota.Application.Support.AgentOneSupport.Link(blank);
        r.Add((link.StartsWith("agentone://support?from=agent-daw&text=", StringComparison.Ordinal)
               && Uri.UnescapeDataString(link["agentone://support?from=agent-daw&text=".Length..]) == blank && !link.Contains(' ') && !link.Contains('\n'),
            "support: the link Agent One opens carries the report exactly, encoded"));
        string said = Nota.Application.Support.AgentOneSupport.Report("Export\u0007 stops\r\nat 80 %" + new string('x', 5000), "1.0.0", "e", "s");
        r.Add((said.Length <= Nota.Application.Support.AgentOneSupport.MaxReport && said.Contains("Export stops\nat 80 %") && !said.Contains('\u0007')
               && said.EndsWith("Agent DAW 1.0.0 · engine e · s", StringComparison.Ordinal),
            "support: a summary keeps its lines, loses control characters, and is cut so the report fits a support case"));
        string system = Nota.Application.Support.AgentOneSupport.System();
        r.Add((system.Length is > 4 and < 60 && !system.Contains(Environment.UserName, StringComparison.OrdinalIgnoreCase)
               && !system.Contains(Environment.MachineName, StringComparison.OrdinalIgnoreCase),
            $"support: the system is named without the user's or computer's name ({system})"));

        var fake = new FakeSupport();
        var tools = new SupportTools(fake);
        string reply = await tools.ReportProblem("  The mixer froze after undo.  ");
        r.Add((fake.Summary == "The mixer froze after undo." && reply.Contains("has not been sent") && await RefusesAsync(() => tools.ReportProblem(" \n "), "summary"),
            "support: report_problem opens Support with the agent's summary, says it isn't sent, and refuses an empty one"));
        fake.Result = "no-agent-one";
        r.Add(((await tools.ReportProblem("x")).Contains("artistagent.one/download"), "support: without Agent One the agent is told where to get it"));
    }

    private sealed class FakeSupport : ISupportAccess
    {
        public string? Summary;
        public string Result = "opened";
        public Task<string> ReportProblemAsync(string summary) { Summary = summary; return Task.FromResult(Result); }
    }
}
