// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Modified for Agent DAW: projects are saved as .agentdaw bundles; .nota bundles still open.

namespace Nota.Application;

/// <summary>The project bundle's folder extension.</summary>
public static class ProjectBundle
{
    /// <summary>What a new project is saved as.</summary>
    public const string Extension = ".agentdaw";

    /// <summary>Projects saved before the Agent DAW name. They open and save in place.</summary>
    public const string LegacyExtension = ".nota";

    /// <summary>Whether <paramref name="path"/> names a project bundle of either kind.</summary>
    public static bool IsBundle(string? path) =>
        path is not null
        && (path.EndsWith(Extension, StringComparison.OrdinalIgnoreCase)
            || path.EndsWith(LegacyExtension, StringComparison.OrdinalIgnoreCase));
}
