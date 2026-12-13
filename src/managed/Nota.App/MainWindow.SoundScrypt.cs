// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt & Agent Rack window lifecycles + unified AgentDawBridgeServer inside AGENT DAW.
// Bandmate is a separate standalone product and is intentionally not inside AGENT DAW.
// [impl->req~ao-dec-1217~1] [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1] [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1] [impl->req~ao-dec-1229~1]

using System;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Interactivity;
using Avalonia.Styling;
using Avalonia.Threading;
using Microsoft.Extensions.DependencyInjection;
using Nota.Application;

namespace Nota.App;

public partial class MainWindow
{
    private AgentDawBridgeServer AgentDawBridge => App.Services.GetRequiredService<AgentDawBridgeServer>();
    private volatile object _cachedThemeSnapshot = new { id = "agent-one", kind = "dark", accent = string.Empty };

    private void InitAgentDawStudio()
    {
        var bridge = AgentDawBridge;
        var settings = App.Services.GetRequiredService<ISettingsService>();
        _cachedThemeSnapshot = BuildCurrentThemeSnapshot();
        bridge.ThemeSnapshotProvider = () => _cachedThemeSnapshot;
        bridge.McpPortProvider = () => settings.Current.McpPort;
        bridge.OnOpenAgentRack = () => Dispatcher.UIThread.Post(ShowAgentRack);
        bridge.OnOpenSoundScrypt = () => Dispatcher.UIThread.Post(ShowSoundScrypt);
        bridge.OnFocusDaw = () => Dispatcher.UIThread.Post(FocusDaw);
        bridge.Start();
        NotaThemeService.Changed += OnStudioThemeChanged;
    }

    private void OnStudioThemeChanged()
    {
        void Refresh()
        {
            try
            {
                var snap = BuildCurrentThemeSnapshot();
                _cachedThemeSnapshot = snap;
                AgentDawBridge.BroadcastTheme(snap);
            }
            catch { }
        }
        if (Dispatcher.UIThread.CheckAccess()) Refresh();
        else Dispatcher.UIThread.Post(Refresh);
    }

    private static object BuildCurrentThemeSnapshot()
    {
        var isLight = Avalonia.Application.Current?.ActualThemeVariant == ThemeVariant.Light;
        var accent = NotaPalette.Accent.Color;
        var accentHex = $"#{accent.R:X2}{accent.G:X2}{accent.B:X2}";
        return new
        {
            id = NotaThemeService.Choice.Single ?? "agent-one",
            kind = isLight ? "light" : "dark",
            accent = accentHex,
        };
    }

    private void DisposeAgentDawStudio()
    {
        NotaThemeService.Changed -= OnStudioThemeChanged;
        SoundScryptWebView.Close();
        AgentRackWebView.Close();
        AgentDawBridge.Dispose();
    }

    private void OnSoundScryptClick(object? sender, RoutedEventArgs e) => ShowSoundScrypt();
    private void OnAgentRackClick(object? sender, RoutedEventArgs e) => ShowAgentRack();

    internal void ShowSoundScrypt()
    {
        var log = App.Services.GetService<ILogSink>();
        var bridge = AgentDawBridge;
        if (!bridge.IsRunning)
            bridge.Start();
        log?.Info($"Opening SoundScrypt ({bridge.SoundScryptUrl})");
        SoundScryptWebView.Show(bridge.SoundScryptUrl);
    }

    // Bring the main AGENT DAW window forward (the studio windows' switcher asks for it).
    internal void FocusDaw()
    {
        if (WindowState == WindowState.Minimized)
            WindowState = WindowState.Normal;
        Show();
        Activate();
    }

    internal void ShowAgentRack()
    {
        var log = App.Services.GetService<ILogSink>();
        var bridge = AgentDawBridge;
        if (!bridge.IsRunning)
            bridge.Start();
        log?.Info($"Opening Agent Rack ({bridge.AgentRackUrl})");
        AgentRackWebView.Show(bridge.AgentRackUrl);
    }
}
