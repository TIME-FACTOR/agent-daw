// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// MCP tools — transport & tempo. Thin adapters over IAudioEngine, marshalled to the UI thread.

using System.ComponentModel;
using ModelContextProtocol.Server;
using Nota.Application;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class TransportTools(IAudioEngine engine, IEngineDispatch dispatch, IArrangementRefresh refresh)
    : EngineTools(engine, dispatch, refresh)
{
    private readonly IArrangementRefresh _fit = refresh;
    public sealed record TransportState(bool Playing, double PositionBeats, double Bpm, bool LoopEnabled, double LoopStart, double LoopEnd,
                                        bool LoopRecordReplace);

    [McpServerTool(Name = "get_transport"), Description("Current transport state: playing, playhead position (beats), tempo (BPM), loop region, and loop record mode (LoopRecordReplace: false = overdub, true = replace).")]
    public Task<TransportState> GetTransport()
        => Read(() => new TransportState(E.IsPlaying, E.PositionBeats, E.Bpm, E.LoopEnabled, E.LoopStart, E.LoopEnd, E.LoopRecordReplace));

    [McpServerTool(Name = "play"), Description("Start playback from the current playhead position.")]
    public Task Play() => Mutate(() => E.Play());

    [McpServerTool(Name = "fit_arrangement"), Description("Zoom the Arrangement so the whole song fits the window, as a double-click on the overview strip does. Changes only the view, never the project.")]
    public Task FitArrangement() => Read(() => { _fit.FitSong(); return true; });

    [McpServerTool(Name = "select_track"), Description("Select a track as a click on its header does: the device panel and the other views follow. Changes only the view, never the project.")]
    public Task SelectTrack([Description("Track id")] int trackId) => Read(() => { RequireTrack(trackId); _fit.SelectTrack(trackId); return true; });

    [McpServerTool(Name = "save_project_as"), Description("Save the open project as a new .agentdaw project at a full path the user named (the extension is added when missing). Never overwrites: a path that already exists is refused. Returns the saved path, or an error.")]
    public async Task<string> SaveProjectAs([Description("Full path of the new project, e.g. /Users/me/Music/Song.agentdaw")] string path)
    {
        var full = ToolGuards.FullPath(path, "path");
        if (!full.EndsWith(ProjectBundle.Extension, StringComparison.OrdinalIgnoreCase)) full += ProjectBundle.Extension;
        if (Directory.Exists(full) || File.Exists(full))
            throw ToolGuards.Refuse($"{full} already exists; save_project_as never overwrites. Pick another name.");
        if (Path.GetDirectoryName(full) is not { Length: > 0 } dir || !Directory.Exists(dir))
            throw ToolGuards.Refuse($"The folder {Path.GetDirectoryName(full)} does not exist.");
        await Read(() => { if (E.IsRecording) throw ToolGuards.Refuse("A take is recording; stop the transport first."); return 0; });
        return await await Read(() => _fit.SaveProjectAs(full)) ?? throw ToolGuards.Refuse($"{full} could not be saved; the status bar says why.");
    }

    [McpServerTool(Name = "stop"), Description("Stop playback (a second stop returns the playhead to the start).")]
    public Task StopTransport() => Mutate(() => E.StopTransport());

    public sealed record RetryTakeOutcome(string Result);

    [McpServerTool(Name = "retry_take"), Description("Discard the take being recorded and record it again, leaving no undo step: an Arrangement take restarts from where the transport was started (counting in again if it did); a Session slot take records again into the same slot from the next launch quantum while other clips keep playing. Result: none (nothing was recording), arrangement, session, or failed (discarded but recording could not restart).")]
    public Task<RetryTakeOutcome> RetryTake()
        => Mutate(() => new RetryTakeOutcome(E.RetryTake() switch
        {
            RetryTakeResult.Arrangement => "arrangement",
            RetryTakeResult.Session => "session",
            RetryTakeResult.Failed => "failed",
            _ => "none",
        }));

    [McpServerTool(Name = "seek"), Description("Move the playhead to a beat position (0 = bar 1).")]
    public Task Seek([Description("Target position in beats")] double beat) => Mutate(() => E.Seek(ToolGuards.Beat(beat, "beat")));

    [McpServerTool(Name = "set_tempo"), Description("Set the project tempo in beats per minute (20..300). Fails while the tempo is "
        + "automated (the master track's Tempo lane has points): edit that lane with set_automation_points instead.")]
    public Task SetTempo([Description("Tempo in BPM (e.g. 120)")] double bpm) => Mutate(() =>
    {
        if (E.IsTempoAutomated)
            throw ToolGuards.State("Tempo is automated on the master track; edit its Tempo lane with set_automation_points");
        E.SetBpm(ToolGuards.InRange(bpm, 20, 300, "bpm"));
    });

    [McpServerTool(Name = "set_time_signature"), Description("Set the time signature, e.g. numerator=4 denominator=4.")]
    public Task SetTimeSignature([Description("Beats per bar")] int numerator, [Description("Beat unit (1,2,4,8,16)")] int denominator)
        => Mutate(() =>
        {
            ToolGuards.InRange(numerator, 1, 32, "numerator");
            if (denominator is not (1 or 2 or 4 or 8 or 16 or 32))
                throw ToolGuards.Refuse($"denominator must be 1, 2, 4, 8, 16 or 32 (got {denominator}).");
            E.SetTimeSignature(numerator, denominator);
        });

    [McpServerTool(Name = "set_loop"), Description("Enable/disable the loop region and set its start/end in beats.")]
    public Task SetLoop([Description("Loop on/off")] bool enabled, [Description("Loop start beat")] double startBeat, [Description("Loop end beat")] double endBeat)
        => Mutate(() =>
        {
            ToolGuards.Beat(startBeat, "startBeat");
            ToolGuards.Beat(endBeat, "endBeat");
            if (enabled && endBeat - startBeat < ToolGuards.MinLength)
                throw ToolGuards.Refuse($"endBeat ({endBeat}) must be after startBeat ({startBeat}).");
            E.SetLoop(enabled, startBeat, Math.Max(startBeat, endBeat));
        });

    [McpServerTool(Name = "set_loop_record_mode"), Description("Loop record mode for MIDI recorded with the loop on: replace=false overdubs (every pass adds to the take), replace=true keeps only the latest pass you play on. Applies from the next pass; an app preference.")]
    public Task SetLoopRecordMode([Description("true = replace, false = overdub")] bool replace) => Mutate(() => E.SetLoopRecordMode(replace));

    [McpServerTool(Name = "set_metronome"), Description("Turn the metronome click on or off.")]
    public Task SetMetronome([Description("Metronome on/off")] bool enabled) => Mutate(() => E.SetMetronome(enabled));

    [McpServerTool(Name = "set_master_volume"), Description("Set the master output volume (0..1 linear).")]
    public Task SetMasterVolume([Description("Linear gain 0..1")] float volume) => Mutate(() => E.SetMasterVolume(Math.Clamp(volume, 0f, 1f)));

    [McpServerTool(Name = "set_master_pan"), Description("Set the master pan (−1 left .. 0 centre .. 1 right), applied after the master devices, before the master fader.")]
    public Task SetMasterPan([Description("Pan −1..1")] float pan) => Mutate(() => E.SetMasterPan(Math.Clamp(pan, -1f, 1f)));
}
