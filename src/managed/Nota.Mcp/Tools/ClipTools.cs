// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: the Arrangement clip edits a person makes from the clip menu and the keyboard,
// for agents — delete, duplicate, split, rename, deactivate, gain, pitch, reverse, move to
// another track, an audio file on the timeline, time ranges, and quantise / transpose.
//
// Every tool checks that the track and clip exist and that beats are finite and in range
// before the engine sees them, and each call is one undo step.

using System.ComponentModel;
using ModelContextProtocol.Server;
using Nota.Application;
using static Nota.Mcp.ToolGuards;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class ClipTools(IAudioEngine engine, IEngineDispatch dispatch, IArrangementRefresh refresh)
    : EngineTools(engine, dispatch, refresh)
{
    public sealed record ClipDetail(int TrackId, int ClipIndex, string Kind, double StartBeat, double LengthBeats, string Name,
        bool Active, [property: Description("Audio clips: linear gain (1 = unchanged)")] float? Gain,
        [property: Description("Audio clips: transpose in semitones")] float? PitchSemitones,
        [property: Description("Audio clips: whether warping is on")] bool? Warp,
        [property: Description("MIDI clips: how many notes")] int? NoteCount);

    private int TrackType(int trackId)
    {
        int i = IndexOfTrack(trackId);
        if (i < 0 || !E.TryGetTrackInfo(i, out var ti))
            throw Refuse($"There is no track with id {trackId}; get_overview lists the tracks and their ids.");
        return ti.Type;
    }

    private ClipDetail Detail(int trackId, int clipIndex)
    {
        var c = RequireClip(trackId, clipIndex);
        if (c.IsMidi)
            return new ClipDetail(trackId, clipIndex, "midi", c.StartBeat, c.LengthBeats, E.GetClipName(trackId, clipIndex), c.IsActive,
                null, null, null, E.GetClipNotes(trackId, clipIndex).Length);
        bool audio = E.TryGetAudioClipInfo(trackId, clipIndex, out var a);
        return new ClipDetail(trackId, clipIndex, "audio", c.StartBeat, c.LengthBeats, E.GetClipName(trackId, clipIndex), c.IsActive,
            audio ? a.Gain : null, audio ? a.PitchSemitones : null, audio ? a.WarpEnabled != 0 : null, null);
    }

    [McpServerTool(Name = "get_clip_info"), Description(
        "One Arrangement clip in detail: kind (midi/audio), start and length in beats, name, whether it plays (deactivated " +
        "clips stay on the timeline, silent), and for audio its gain, transpose and warp; for MIDI its note count.")]
    public Task<ClipDetail> GetClipInfo(int trackId, int clipIndex) => Read(() => Detail(trackId, clipIndex));

    [McpServerTool(Name = "delete_clip"), Description(
        "Delete one Arrangement clip (its track automation stays). The clips after it on that track move down one index: " +
        "read get_overview again before using other clip indices on the track.")]
    public Task DeleteClip(int trackId, int clipIndex) => Mutate(() =>
    {
        RequireClip(trackId, clipIndex);
        if (!E.TryDeleteClip(trackId, clipIndex)) throw Refuse($"Clip {clipIndex} on track {trackId} could not be deleted.");
    });

    [McpServerTool(Name = "duplicate_clip"), Description(
        "Duplicate a clip, as Cmd+D does: the copy goes right after it on the same track. Returns the copy's clip index.")]
    public Task<int> DuplicateClip(int trackId, int clipIndex) => Mutate(() =>
    {
        RequireClip(trackId, clipIndex);
        int i = E.DuplicateClip(trackId, clipIndex);
        if (i < 0) throw Refuse($"Clip {clipIndex} on track {trackId} could not be duplicated (no room after it?).");
        return i;
    });

    [McpServerTool(Name = "split_clip"), Description(
        "Split a clip in two at a song beat strictly inside it. Returns the index of the right-hand part; the left keeps the clip's index.")]
    public Task<int> SplitClip(int trackId, int clipIndex, double atBeat) => Mutate(() =>
    {
        var c = RequireClip(trackId, clipIndex);
        Beat(atBeat, "atBeat");
        if (atBeat <= c.StartBeat || atBeat >= c.StartBeat + c.LengthBeats)
            throw Refuse($"atBeat {atBeat} is not inside the clip ({c.StartBeat} to {c.StartBeat + c.LengthBeats}).");
        int i = E.SplitClip(trackId, clipIndex, atBeat);
        if (i < 0) throw Refuse("The clip could not be split there.");
        return i;
    });

    [McpServerTool(Name = "rename_clip"), Description("Name a clip (empty clears the name; at most 256 characters).")]
    public Task RenameClip(int trackId, int clipIndex, string name) => Mutate(() =>
    {
        var n = Name(name, "name");
        RequireClip(trackId, clipIndex);
        E.SetClipName(trackId, clipIndex, n);
    });

    [McpServerTool(Name = "set_clip_active"), Description(
        "Deactivate or reactivate a clip (key 0): a deactivated clip stays on the timeline, greyed, and is not heard.")]
    public Task SetClipActive(int trackId, int clipIndex, bool active) => Mutate(() =>
    {
        RequireClip(trackId, clipIndex);
        E.SetClipActive(trackId, clipIndex, active);
    });

    private void RequireAudioClip(int trackId, int clipIndex)
    {
        if (RequireClip(trackId, clipIndex).IsMidi)
            throw Refuse($"Clip {clipIndex} on track {trackId} is a MIDI clip; this tool edits audio clips.");
    }

    [McpServerTool(Name = "set_clip_gain"), Description("An audio clip's gain in dB (-70..+24; 0 = unchanged).")]
    public Task SetClipGain(int trackId, int clipIndex, double gainDb) => Mutate(() =>
    {
        InRange(gainDb, -70, 24, "gainDb");
        RequireAudioClip(trackId, clipIndex);
        E.SetClipGain(trackId, clipIndex, (float)Math.Pow(10, gainDb / 20));
    });

    [McpServerTool(Name = "set_clip_pitch"), Description("Transpose an audio clip in semitones (-48..+48; fractions are cents).")]
    public Task SetClipPitch(int trackId, int clipIndex, double semitones) => Mutate(() =>
    {
        InRange(semitones, -48, 48, "semitones");
        RequireAudioClip(trackId, clipIndex);
        E.SetClipPitch(trackId, clipIndex, (float)semitones);
    });

    [McpServerTool(Name = "set_clip_reverse"), Description("Play an audio clip backwards, or forwards again.")]
    public Task SetClipReverse(int trackId, int clipIndex, bool reversed) => Mutate(() =>
    {
        RequireAudioClip(trackId, clipIndex);
        E.SetClipReverse(trackId, clipIndex, reversed);
    });

    [McpServerTool(Name = "move_clip_to_track"), Description(
        "Move a clip to another track of the same kind (MIDI to an instrument track, audio to an audio track) at a new start " +
        "beat. Use move_clip to move it along its own track.")]
    public Task MoveClipToTrack(int trackId, int clipIndex, int destTrackId, double newStartBeat) => Mutate(() =>
    {
        var c = RequireClip(trackId, clipIndex);
        Beat(newStartBeat, "newStartBeat");
        int dest = TrackType(destTrackId);
        bool fits = c.IsMidi ? dest == 1 : dest == 0;
        if (!fits)
            throw Refuse(c.IsMidi ? $"Track {destTrackId} is not an instrument track; a MIDI clip moves only to one."
                                  : $"Track {destTrackId} is not an audio track; an audio clip moves only to one.");
        E.MoveClipToTrack(trackId, clipIndex, destTrackId, newStartBeat);
    });

    [McpServerTool(Name = "add_audio_clip"), Description(
        "Put an audio file (WAV, AIFF, FLAC or MP3, full path) on an audio track's timeline at startBeat. Returns the new clip index.")]
    public Task<int> AddAudioClip(int trackId, string path, double startBeat) => Mutate(() =>
    {
        var file = ExistingFile(path, "path", AudioFiles);
        Beat(startBeat, "startBeat");
        if (TrackType(trackId) != 0) throw Refuse($"Track {trackId} is not an audio track; add_audio_track makes one.");
        int i = E.AddAudioClip(trackId, file, startBeat);
        if (i < 0) throw Refuse($"{Path.GetFileName(file)} could not be read as audio.");
        return i;
    });

    private int[] Tracks(int[]? trackIds)
    {
        if (trackIds is not { Length: > 0 }) throw Refuse("trackIds is empty; name at least one track.");
        foreach (var id in trackIds) RequireTrack(id);
        return trackIds.Distinct().ToArray();
    }

    private static void Range(double startBeat, double endBeat)
    {
        Beat(startBeat, "startBeat");
        Beat(endBeat, "endBeat");
        if (endBeat - startBeat < MinLength) throw Refuse($"endBeat ({endBeat}) must be after startBeat ({startBeat}).");
    }

    [McpServerTool(Name = "delete_range"), Description(
        "Clear [startBeat, endBeat) on the given tracks: clips are cut at the edges and the part inside is removed. Nothing " +
        "after it moves. Returns whether anything changed.")]
    public Task<bool> DeleteRange(int[] trackIds, double startBeat, double endBeat) => Mutate(() =>
    {
        Range(startBeat, endBeat);
        return E.DeleteClipsInRange(Tracks(trackIds), startBeat, endBeat);
    });

    [McpServerTool(Name = "duplicate_range"), Description(
        "Copy [startBeat, endBeat) of the given tracks to right after it (endBeat onwards), as Cmd+D on a time selection. " +
        "Returns the length copied in beats (0 when there was nothing there).")]
    public Task<double> DuplicateRange(int[] trackIds, double startBeat, double endBeat) => Mutate(() =>
    {
        Range(startBeat, endBeat);
        return E.DuplicateRange(Tracks(trackIds), startBeat, endBeat);
    });

    [McpServerTool(Name = "insert_time"), Description(
        "Open a gap of lengthBeats at atBeat across the whole song: clips crossing it are cut, and everything after it " +
        "(clips, automation) moves right. duplicate=true fills the gap with a copy of the lengthBeats before it. Returns " +
        "whether anything moved.")]
    public Task<bool> InsertTime(double atBeat, double lengthBeats, bool duplicate = false) => Mutate(() =>
    {
        Beat(atBeat, "atBeat");
        Length(lengthBeats, "lengthBeats");
        if (duplicate && lengthBeats > atBeat) throw Refuse("duplicate needs lengthBeats of song before atBeat to copy.");
        return E.InsertTime(atBeat, lengthBeats, duplicate);
    });

    [McpServerTool(Name = "quantize_notes"), Description(
        "Quantise a MIDI clip's notes to a grid on the song's beats. grid in beats (1 = quarter note, 0.25 = 16th, 1/3 = " +
        "triplet 8th, 0.5 = 8th), strength 0..1 (1 = exactly on the grid, 0.5 = halfway there), ends=true also snaps the " +
        "note ends. Returns how many notes moved.")]
    public Task<int> QuantizeNotes(int trackId, int clipIndex, double grid = 0.25, double strength = 1, bool ends = false) => Mutate(() =>
    {
        InRange(grid, 1.0 / 64, 16, "grid");
        InRange(strength, 0, 1, "strength");
        var c = RequireMidiClip(trackId, clipIndex);
        var notes = E.GetClipNotes(trackId, clipIndex);
        int moved = 0;
        var outNotes = new NotaNote[notes.Length];
        for (int i = 0; i < notes.Length; i++)
        {
            var n = notes[i];
            double abs = c.StartBeat + n.StartBeat;
            double start = Math.Max(0, n.StartBeat + (Math.Round(abs / grid) * grid - abs) * strength);
            double length = n.LengthBeats;
            if (ends)
            {
                double endAbs = c.StartBeat + start + length;
                double snapped = endAbs + (Math.Round(endAbs / grid) * grid - endAbs) * strength;
                length = Math.Max(grid * 0.25, snapped - c.StartBeat - start);
            }
            if (start != n.StartBeat || length != n.LengthBeats) moved++;
            outNotes[i] = new NotaNote(n.Pitch, start, length, n.Velocity) { ArticulationId = n.ArticulationId };
        }
        if (moved > 0) E.SetClipNotes(trackId, clipIndex, outNotes);
        return moved;
    });

    [McpServerTool(Name = "transpose_notes"), Description(
        "Move every note of a MIDI clip up or down by semitones (-48..+48). Refused, with nothing changed, when a note would " +
        "leave the MIDI range 0..127. Returns how many notes moved.")]
    public Task<int> TransposeNotes(int trackId, int clipIndex, int semitones) => Mutate(() =>
    {
        InRange(semitones, -48, 48, "semitones");
        RequireMidiClip(trackId, clipIndex);
        var notes = E.GetClipNotes(trackId, clipIndex);
        if (semitones == 0 || notes.Length == 0) return 0;
        int lo = notes.Min(n => n.Pitch) + semitones, hi = notes.Max(n => n.Pitch) + semitones;
        if (lo < 0 || hi > 127)
            throw Refuse($"Transposing by {semitones} would put notes at {lo}..{hi}, outside 0..127; nothing was changed.");
        E.SetClipNotes(trackId, clipIndex, Array.ConvertAll(notes,
            n => new NotaNote(n.Pitch + semitones, n.StartBeat, n.LengthBeats, n.Velocity) { ArticulationId = n.ArticulationId }));
        return notes.Length;
    });
}
