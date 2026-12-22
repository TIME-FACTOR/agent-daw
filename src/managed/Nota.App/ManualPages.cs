// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: where the manual lives (docs/manual) and how a page maps to its file, Avalonia-free
// so the smoke test can check that every page the app links to exists (with DeviceSlugs).

namespace Nota.App;

internal static class ManualPages
{
    public const string BaseUrl = "https://github.com/artistagentone/agent-daw/blob/develop/docs/manual/";

    /// <summary>The start window's tutorial.</summary>
    public const string FirstTrack = "start-here/first-track";

    /// <summary>The page's file inside docs/manual ("" = README.md).</summary>
    public static string File(string page = "") => page.Length > 0 ? page.Trim('/') + ".md" : "README.md";
}
