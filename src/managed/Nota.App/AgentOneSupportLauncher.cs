// SPDX-License-Identifier: AGPL-3.0-only
// Agent DAW: hands a problem report to the Agent One desktop app (AgentOneSupport).
//
// Opens agentone://support?… with the system's own handler, without a shell: macOS `open`,
// Windows' registered agentone: protocol, Linux xdg-open. When no app takes agentone: links,
// it says so, and the caller offers Agent One's download page. Nothing is sent from here.

using System;
using System.Diagnostics;
using System.IO;
using Nota.Application.Support;

namespace Nota.App;

internal enum SupportOpened { Opened, NoAgentOne, Failed }

internal static class AgentOneSupportLauncher
{
    /// <summary>Opens Agent One's Support with <paramref name="report"/> in its composer. Blocks
    /// for at most a few seconds; call it off the UI thread.</summary>
    public static SupportOpened Open(string report)
    {
        string link = AgentOneSupport.Link(report);
        try
        {
            if (OperatingSystem.IsMacOS())
                // open exits non-zero when no application takes agentone: links.
                return Run("/usr/bin/open", link) == 0 ? SupportOpened.Opened : SupportOpened.NoAgentOne;
            if (OperatingSystem.IsWindows())
            {
                if (!WindowsHandlesAgentOne()) return SupportOpened.NoAgentOne;
                Process.Start(new ProcessStartInfo(link) { UseShellExecute = true })?.Dispose();
                return SupportOpened.Opened;
            }
            if (Output("xdg-mime", "query", "default", "x-scheme-handler/agentone").Trim().Length == 0)
                return SupportOpened.NoAgentOne;
            return Run("xdg-open", link) == 0 ? SupportOpened.Opened : SupportOpened.Failed;
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or InvalidOperationException or IOException)
        {
            return OperatingSystem.IsWindows() || OperatingSystem.IsMacOS() ? SupportOpened.Failed : SupportOpened.NoAgentOne;
        }
    }

    [System.Runtime.Versioning.SupportedOSPlatform("windows")]
    private static bool WindowsHandlesAgentOne()
    {
        using var user = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(@"Software\Classes\agentone\shell\open\command");
        if (user is not null) return true;
        using var machine = Microsoft.Win32.Registry.ClassesRoot.OpenSubKey(@"agentone\shell\open\command");
        return machine is not null;
    }

    private static int Run(string file, params string[] args)
    {
        var psi = new ProcessStartInfo(file) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardError = true, RedirectStandardOutput = true };
        foreach (var a in args) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi) ?? throw new InvalidOperationException(file + " did not start");
        if (!p.WaitForExit(TimeSpan.FromSeconds(8))) { try { p.Kill(); } catch (InvalidOperationException) { } return -1; }
        return p.ExitCode;
    }

    private static string Output(string file, params string[] args)
    {
        var psi = new ProcessStartInfo(file) { UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true, RedirectStandardError = true };
        foreach (var a in args) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi) ?? throw new InvalidOperationException(file + " did not start");
        string text = p.StandardOutput.ReadToEnd();
        p.WaitForExit(TimeSpan.FromSeconds(5));
        return text;
    }
}
