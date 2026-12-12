// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt window lifecycle & local loopback server inside AGENT DAW.
// Bandmate is a separate standalone product and is intentionally not inside AGENT DAW.
// [impl->req~ao-dec-1217~1] [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1]

using Avalonia.Interactivity;

namespace Nota.App;

public partial class MainWindow
{
    private readonly AgentDawBridgeServer _agentDawBridge = new();

    private void InitAgentDawStudio()
    {
        _agentDawBridge.Start();
    }

    private void DisposeAgentDawStudio()
    {
        SoundScryptWebView.Close();
        _agentDawBridge.Dispose();
    }

    private void OnSoundScryptClick(object? sender, RoutedEventArgs e) => ShowSoundScrypt();

    internal void ShowSoundScrypt()
    {
        if (!_agentDawBridge.IsRunning)
            _agentDawBridge.Start();
        SoundScryptWebView.Show(_agentDawBridge.SoundScryptUrl);
    }
}
