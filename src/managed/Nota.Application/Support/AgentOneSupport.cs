// SPDX-License-Identifier: AGPL-3.0-only
// Agent DAW: Report a problem goes through Agent One's own support.
//
// The report is handed to the Agent One desktop app as agentone://support?from=agent-daw&text=…;
// Agent One opens its Support desk in a new conversation with the report in the composer, and
// the person reads, edits and sends it there (a support case then goes through Agent One's own
// preview and confirmation). Agent DAW sends nothing itself and holds no Agent One account.
//
// The report holds plain facts only: the versions and the system's name and chip. No project
// name, file path, user name or audio.

using System.Runtime.InteropServices;
using System.Text;
using Nota.Application.Localization;

namespace Nota.Application.Support;

public static class AgentOneSupport
{
    /// <summary>The link Agent One opens Support from (its chat-link handler).</summary>
    public const string LinkPrefix = "agentone://support?from=agent-daw&text=";

    /// <summary>Where to get the Agent One desktop app when it is not installed.</summary>
    public const string DownloadPage = "https://artistagent.one/download";

    /// <summary>Longest report Agent One takes (its support case message limit).</summary>
    public const int MaxReport = 2000;

    /// <summary>Longest summary an agent may hand in (the rest of the report needs room).</summary>
    public const int MaxSummary = 1600;

    /// <summary>The report: a title, the summary (or blank lines to describe the problem), and
    /// the versions and system.</summary>
    public static string Report(string? summary, string appVersion, string engineVersion, string system)
    {
        var sb = new StringBuilder();
        sb.Append(Loc.T("support.report.title")).Append("\n\n");
        string said = Clean(summary);
        if (said.Length > 0) sb.Append(said).Append("\n\n");
        else sb.Append(Loc.T("support.report.what_happened")).Append("\n\n")
               .Append(Loc.T("support.report.what_expected")).Append("\n\n");
        sb.Append(Loc.F("support.report.facts", Short(appVersion), Short(engineVersion), Short(system)));
        string text = sb.ToString();
        return text.Length <= MaxReport ? text : text[..MaxReport];
    }

    /// <summary>The agentone:// link that carries <paramref name="report"/>.</summary>
    public static string Link(string report) =>
        LinkPrefix + Uri.EscapeDataString(report.Length <= MaxReport ? report : report[..MaxReport]);

    /// <summary>The system in a few words: "macOS 14.6 (Apple silicon)", "Windows 10.0.22631
    /// (x64)", "Linux (arm64)". No machine or user name.</summary>
    public static string System()
    {
        var arch = RuntimeInformation.OSArchitecture;
        string chip = arch switch { Architecture.Arm64 => "arm64", Architecture.X64 => "x64", _ => arch.ToString().ToLowerInvariant() };
        var v = Environment.OSVersion.Version;
        if (OperatingSystem.IsMacOS())
            return $"macOS {v.Major}.{v.Minor} ({(arch == Architecture.Arm64 ? "Apple silicon" : "Intel")})";
        if (OperatingSystem.IsWindows()) return $"Windows {v.Major}.{v.Minor}.{v.Build} ({chip})";
        return $"Linux ({chip})";
    }

    /// <summary>A summary as the report takes it: line breaks and tabs kept, other control
    /// characters dropped, trimmed, at most <see cref="MaxSummary"/> characters.</summary>
    public static string Clean(string? summary)
    {
        if (string.IsNullOrWhiteSpace(summary)) return "";
        var sb = new StringBuilder(summary.Length);
        foreach (char c in summary.Replace("\r\n", "\n").Replace('\r', '\n'))
            if (c is '\n' or '\t' || !char.IsControl(c)) sb.Append(c);
        string s = sb.ToString().Trim();
        return s.Length <= MaxSummary ? s : s[..MaxSummary].TrimEnd() + "…";
    }

    private static string Short(string s)
    {
        s = Clean(s).Replace('\n', ' ');
        return s.Length <= 60 ? s : s[..60];
    }
}
