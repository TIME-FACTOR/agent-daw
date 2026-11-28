// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Base for every MCP tool group: holds the shared engine + dispatch + refresh, and gives two
// helpers so a tool body stays one line — Read (query on the UI thread) and Mutate (edit on the
// UI thread, then refresh the UI). Exceptions are turned into a readable string rather than
// thrown across the transport. A Mutate is one undo group, so a tool call undoes as one step
// whatever it changed (specs/016); parameter writes go through DevParam / MidiParam /
// PlugParam so a plain value change lands in that step too.
// Modified for Agent DAW: a failing call reaches the agent with its reason (see Explain), and
// RequireTrack / RequireClip refuse an id that names nothing instead of letting it pass silently.

using ModelContextProtocol;
using Nota.Application;
using Nota.Application.Editing;

namespace Nota.Mcp;

public abstract class EngineTools(IAudioEngine engine, IEngineDispatch dispatch, IArrangementRefresh refresh)
{
    protected readonly IAudioEngine E = engine;
    private readonly IEngineDispatch _d = dispatch;
    private readonly IArrangementRefresh _r = refresh;

    /// <summary>Run a read on the engine's UI thread and return the value.</summary>
    protected Task<T> Read<T>(Func<T> func) => _d.InvokeAsync(() => Explain(func));

    /// <summary>Run an edit on the UI thread, then refresh the arrangement/device panel.</summary>
    protected Task Mutate(Action action) => _d.InvokeAsync(() =>
    {
        E.BeginUndoGroup();
        try { Explain(() => { action(); return 0; }); }
        finally { E.EndUndoGroup(); }
        _r.Refresh();
    });

    /// <summary>Run an edit that returns a value on the UI thread, then refresh.</summary>
    protected Task<T> Mutate<T>(Func<T> func) => _d.InvokeAsync(() =>
    {
        T v;
        E.BeginUndoGroup();
        try { v = Explain(func); }
        finally { E.EndUndoGroup(); }
        _r.Refresh();
        return v;
    });

    /// <summary>Runs <paramref name="func"/>, turning a failure into an <see cref="McpException"/>:
    /// the MCP library shows the agent only that exception's message and replaces any other with
    /// "An error occurred", which leaves the agent nothing to correct.</summary>
    public static T Explain<T>(Func<T> func)
    {
        try { return func(); }
        catch (McpException) { throw; }
        catch (OperationCanceledException) { throw; }
        catch (Exception e)
        {
            var why = string.IsNullOrWhiteSpace(e.Message) ? e.GetType().Name : e.Message;
            throw new McpException(why, e);
        }
    }

    /// <summary>Refuses a track id that names no track. UI thread.</summary>
    protected void RequireTrack(int trackId)
    {
        if (IndexOfTrack(trackId) < 0)
            throw ToolGuards.Refuse($"There is no track with id {trackId}; get_overview lists the tracks and their ids.");
    }

    /// <summary>Refuses a clip that is not there and returns its geometry. UI thread.</summary>
    protected NotaClipInfo RequireClip(int trackId, int clipIndex)
    {
        RequireTrack(trackId);
        if (clipIndex < 0 || !E.TryGetClipInfo(trackId, clipIndex, out var info))
            throw ToolGuards.Refuse($"Track {trackId} has no Arrangement clip {clipIndex}; get_overview lists each track's clips.");
        return info;
    }

    /// <summary>Refuses a clip that is not a MIDI clip.</summary>
    protected NotaClipInfo RequireMidiClip(int trackId, int clipIndex)
    {
        var info = RequireClip(trackId, clipIndex);
        if (!info.IsMidi) throw ToolGuards.Refuse($"Clip {clipIndex} on track {trackId} is an audio clip; this tool edits MIDI clips.");
        return info;
    }

    /// <summary>Set a built-in audio effect's parameter as an undoable value change.</summary>
    protected void DevParam(int trackId, int deviceIndex, int paramIndex, float value)
        => MixEdit.Step(E, () => E.DeviceSetParam(trackId, deviceIndex, paramIndex, value), MixTarget.DeviceParam(trackId, deviceIndex, paramIndex));

    /// <summary>Set a MIDI effect's parameter as an undoable value change.</summary>
    protected void MidiParam(int trackId, int index, int paramIndex, float value)
        => MixEdit.Step(E, () => E.MidiEffectSetParam(trackId, index, paramIndex, value), MixTarget.MidiDeviceParam(trackId, index, paramIndex));

    /// <summary>Set a normalized plug-in / instrument parameter (deviceIndex -1 = the instrument)
    /// as an undoable value change.</summary>
    protected void PlugParam(int trackId, int deviceIndex, int paramIndex, float value)
        => MixEdit.Step(E, () => E.PluginParamSet(trackId, deviceIndex, paramIndex, value), MixTarget.PluginParam(trackId, deviceIndex, paramIndex));

    /// <summary>Resolve a track id to its enumeration index (0..TrackCount-1), or -1. UI thread.</summary>
    protected int IndexOfTrack(int trackId)
    {
        int n = E.TrackCount;
        for (int i = 0; i < n; i++) if (E.TryGetTrackInfo(i, out var ti) && ti.Id == trackId) return i;
        return -1;
    }

    protected static string TypeName(int type) => type switch { 1 => "instrument", 2 => "return", 3 => "group", _ => "audio" };
}
