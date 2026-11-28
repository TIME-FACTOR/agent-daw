// SPDX-License-Identifier: AGPL-3.0-only
// Agent DAW: Help → Report a problem… — Agent One's Support opens with the report ready.

using Microsoft.Extensions.DependencyInjection;
using System;
using System.Threading.Tasks;
using Nota.Application;
using Nota.Application.Localization;
using Nota.Application.Support;

namespace Nota.App;

public partial class MainWindow
{
    /// <summary>The report Agent DAW hands Agent One: <paramref name="summary"/> (or blank lines
    /// to fill in), then the versions and the system.</summary>
    internal static string ProblemReport(string? summary) =>
        AgentOneSupport.Report(summary, AppInfo.Version,
            App.Services.GetService<EngineBuildInfo>()?.Version ?? "?", AgentOneSupport.System());

    /// <summary>Opens Agent One's Support with a report; without Agent One, offers its download page.</summary>
    internal async Task<SupportOpened> ReportProblemAsync(string? summary = null)
    {
        string report = ProblemReport(summary);
        var opened = await Task.Run(() => AgentOneSupportLauncher.Open(report));
        if (opened == SupportOpened.Opened) return opened;
        string message = opened == SupportOpened.NoAgentOne ? Loc.T("support.no_agent_one") : Loc.T("support.couldnt_open");
        bool get = await new ConfirmWindow(Loc.T("support.report_problem_title"), message,
            Loc.T("support.get_agent_one"), Loc.T("common.cancel")).ShowDialog<bool>(this);
        if (get) _ = Launcher.LaunchUriAsync(new Uri(AgentOneSupport.DownloadPage));
        return opened;
    }
}
