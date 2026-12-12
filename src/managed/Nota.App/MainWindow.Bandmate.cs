// SPDX-License-Identifier: AGPL-3.0-only
// Window management & local loopback bridge lifecycle for AI Bandmate by Agent One
// and SoundScrypt by Agent One inside AGENT DAW.

using Avalonia.Interactivity;

namespace Nota.App;

public partial class MainWindow
{
    private AiBandmateWindow? _aiBandmateWindow;
    private SoundScryptWindow? _soundScryptWindow;
    private readonly AgentDawBridgeServer _agentDawBridge = new();

    private void InitAgentDawStudio()
    {
        _agentDawBridge.Start();
    }

    private void DisposeAgentDawStudio()
    {
        _agentDawBridge.Dispose();
    }

    private void OnAiBandmateClick(object? sender, RoutedEventArgs e) => ShowAiBandmate();

    private void OnSoundScryptClick(object? sender, RoutedEventArgs e) => ShowSoundScrypt();

    internal void ShowAiBandmate()
    {
        if (_aiBandmateWindow is { IsVisible: true } open)
        {
            open.Activate();
            return;
        }
        var win = new AiBandmateWindow(ShowSoundScrypt, () => _agentDawBridge.BaseUrl);
        win.Closed += (_, _) => _aiBandmateWindow = null;
        _aiBandmateWindow = win;
        win.Show(this);
    }

    internal void ShowSoundScrypt()
    {
        if (_soundScryptWindow is { IsVisible: true } open)
        {
            open.Activate();
            return;
        }
        var win = new SoundScryptWindow(ShowAiBandmate);
        win.Closed += (_, _) => _soundScryptWindow = null;
        _soundScryptWindow = win;
        win.Show(this);
    }
}
