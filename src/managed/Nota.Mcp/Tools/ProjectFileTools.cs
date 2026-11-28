// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: the File menu for agents — what is open, Save, Open and New.
//
// The user's work is never lost to an agent: Open and New are refused while the project has
// unsaved changes (the agent saves first, or asks the person), and nothing happens while a take
// is recording. save_project_as (TransportTools) names a new project and never overwrites.

using System.ComponentModel;
using ModelContextProtocol.Server;
using Nota.Application;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class ProjectFileTools(IAudioEngine engine, IEngineDispatch dispatch, IArrangementRefresh refresh,
    IProjectVersionsAccess project) : EngineTools(engine, dispatch, refresh)
{
    private readonly IEngineDispatch _dispatch = dispatch;

    public sealed record ProjectInfo(
        [property: Description("The open project bundle, or null while it has never been saved")] string? Path,
        [property: Description("The project's name: the bundle's name, or \"Untitled\"")] string Name,
        bool UnsavedChanges, bool VersionHistory, double Bpm, int Tracks, bool Playing, bool Recording);

    [McpServerTool(Name = "get_project_info"), Description(
        "What is open: the project's path and name (null and \"Untitled\" before its first save), whether it has unsaved " +
        "changes, whether version history is on, the tempo, the track count, and whether it is playing or recording.")]
    public Task<ProjectInfo> GetProjectInfo() => _dispatch.InvokeAsync(() => Explain(() =>
    {
        var path = project.ProjectPath;
        return new ProjectInfo(path, path is null ? "Untitled" : Path.GetFileNameWithoutExtension(path),
            project.HasUnsavedChanges, project.HistoryEnabled, E.Bpm, E.TrackCount, E.IsPlaying, E.IsRecording);
    }));

    private void RefuseWhileRecording()
    {
        if (E.IsRecording) throw ToolGuards.Refuse("A take is recording; stop the transport first.");
    }

    [McpServerTool(Name = "save_project"), Description(
        "Save the open project in place, as File → Save (a version is recorded when version history is on). A project that " +
        "was never saved has no place yet: use save_project_as with a full path. Returns the saved path.")]
    public async Task<string> SaveProject()
    {
        var path = await _dispatch.InvokeAsync(() => Explain(() =>
        {
            RefuseWhileRecording();
            return project.ProjectPath
                ?? throw ToolGuards.Refuse("This project has never been saved; use save_project_as with a full path such as /Users/me/Music/Song.agentdaw.");
        }));
        var saved = await await _dispatch.InvokeAsync(() => project.SaveAsync());
        if (!saved) throw ToolGuards.Refuse($"Saving {path} failed; the status bar says why.");
        return path;
    }

    private void RefuseUnsaved(string action)
    {
        RefuseWhileRecording();
        if (project.HasUnsavedChanges)
            throw ToolGuards.Refuse($"The open project has unsaved changes, so {action} is refused: save_project (or save_project_as) " +
                                    "first, or ask the person whether to discard them.");
    }

    [McpServerTool(Name = "open_project"), Description(
        "Open an .agentdaw (or older .nota) project at a full path, as File → Open. Refused while the open project has unsaved " +
        "changes or a take is recording. Returns the opened path.")]
    public async Task<string> OpenProject(string path)
    {
        var dir = ToolGuards.FullPath(path, "path");
        if (!ProjectBundle.IsBundle(dir)) throw ToolGuards.Refuse($"{dir} is not a project; projects end in {ProjectBundle.Extension}.");
        if (!Directory.Exists(dir)) throw ToolGuards.Refuse($"There is no project at {dir}.");
        await _dispatch.InvokeAsync(() => Explain(() => { RefuseUnsaved("opening another project"); return 0; }));
        var opened = await await _dispatch.InvokeAsync(() => project.OpenAsync(dir));
        if (!opened) throw ToolGuards.Refuse($"{dir} could not be opened; the status bar says why.");
        return dir;
    }

    [McpServerTool(Name = "new_project"), Description(
        "Start a new, untitled project from the default template (an instrument and an audio track, Reverb and Delay " +
        "returns), as File → New. Refused while the open project has unsaved changes or a take is recording.")]
    public async Task<bool> NewProject()
    {
        await _dispatch.InvokeAsync(() => Explain(() => { RefuseUnsaved("starting a new project"); return 0; }));
        var made = await await _dispatch.InvokeAsync(() => project.NewAsync());
        if (!made) throw ToolGuards.Refuse("A new project could not be started.");
        return true;
    }
}
