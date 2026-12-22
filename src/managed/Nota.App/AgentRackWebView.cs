// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack's window: the modular studio served by AgentDawBridgeServer.
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

using Nota.Application.Localization;

namespace Nota.App;

internal static class AgentRackWebView
{
    private static readonly StudioWebWindow Window = new(() => Loc.T("main.agent_rack_window_title"), 1460, 880);

    public static void Show(string url) => Window.Show(url);

    public static void Close() => Window.Close();
}
