// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: wear what Agent One wears.
//
// Agent One writes its skin and look to agent-one-appearance.json in this app's data folder (see
// AgentOneAppearance). With Preferences → Appearance → Match Agent One on (the default), the file
// is read at launch and again whenever it changes, and the matching built-in theme is worn and
// stored, as a pick on its card would be: closing Agent One leaves the DAW in that skin. Picking a
// card or another mode in Preferences, or an agent's apply_theme, turns matching off.

using System;
using System.IO;
using Avalonia.Threading;
using Microsoft.Extensions.DependencyInjection;
using Nota.Application;
using Nota.Infrastructure;

namespace Nota.App;

internal static class AgentOneLink
{
    private static FileSystemWatcher? _watcher;
    private static DispatcherTimer? _settle;

    /// <summary>What Agent One last said, or null when it has said nothing readable.</summary>
    public static AgentOneAppearance? Current => AgentOneAppearance.Read(NotaPaths.DataDir);

    /// <summary>Raised on the UI thread after a matched theme was worn (Preferences redraws its note).</summary>
    public static event Action? Matched;

    private static ISettingsService Settings => App.Services.GetRequiredService<ISettingsService>();

    public static bool Enabled => Settings.Current.MatchAgentOne;

    /// <summary>Starts watching and wears Agent One's look once. Call once, on the UI thread.</summary>
    public static void Start()
    {
        Apply();
        if (_watcher is not null) return;
        try
        {
            _watcher = new FileSystemWatcher(NotaPaths.DataDir, AgentOneAppearance.FileName)
            {
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size | NotifyFilters.CreationTime,
            };
            _watcher.Changed += OnFile;
            _watcher.Created += OnFile;
            _watcher.Renamed += OnFile;   // an atomic write lands by rename
            _watcher.EnableRaisingEvents = true;
        }
        catch (Exception e) when (e is IOException or ArgumentException or PlatformNotSupportedException or UnauthorizedAccessException)
        {
            _watcher = null;   // no watching on this system: the launch read still applies
        }
    }

    // Writes come in bursts (truncate, write, rename): wait for quiet before reading.
    private static void OnFile(object? sender, FileSystemEventArgs e) => Dispatcher.UIThread.Post(() =>
    {
        _settle ??= new DispatcherTimer(TimeSpan.FromMilliseconds(150), DispatcherPriority.Background, (_, _) => { _settle!.Stop(); Apply(); });
        _settle.Stop();
        _settle.Start();
    });

    /// <summary>Turn matching on or off (Preferences); on wears Agent One's look at once.</summary>
    public static void SetEnabled(bool on)
    {
        var s = Settings;
        if (s.Current.MatchAgentOne == on) { if (on) Apply(); return; }
        s.Current.MatchAgentOne = on;
        s.Save();
        if (on) Apply();
    }

    /// <summary>Wear the theme matching Agent One's skin or look, when matching is on. UI thread.</summary>
    public static void Apply()
    {
        if (!Enabled || Current is not { } a) return;
        var id = a.ThemeId(NotaThemes.IsBuiltIn);
        if (id is null) return;
        var c = NotaThemeService.Choice;
        if (!c.FollowSystem && c.Single == id && NotaThemeService.WornTheme?.Id == id) return;
        PreferencesWindow.PickTheme(id, singleMode: true);
        Matched?.Invoke();
    }
}
