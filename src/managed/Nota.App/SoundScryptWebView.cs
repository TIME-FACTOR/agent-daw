// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt's window: the Walzer-derived studio served by AgentDawBridgeServer.
// [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1]

using Nota.Application.Localization;

namespace Nota.App;

internal static class SoundScryptWebView
{
    private static readonly StudioWebWindow Window = new(() => Loc.T("main.soundscrypt_window_title"), 1340, 840);

    public static void Show(string url) => Window.Show(url);

    public static void Close() => Window.Close();
}
