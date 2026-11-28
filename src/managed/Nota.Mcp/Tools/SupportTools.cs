// SPDX-License-Identifier: AGPL-3.0-only
// Agent DAW: report_problem — the agent's way to Help → Report a problem.
//
// It only opens the Agent One desktop app's Support in a new conversation with the report in
// the composer. The person reads and sends it; nothing leaves this computer from here.

using System.ComponentModel;
using ModelContextProtocol.Server;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class SupportTools(ISupportAccess support)
{
    [McpServerTool(Name = "report_problem"), Description(
        "Report a problem with Agent DAW through Agent One's support: opens the Agent One desktop app's Support in a new " +
        "conversation with a report in the message box — your summary, then the Agent DAW version and the system (no " +
        "project names, paths or audio). Nothing is sent: the person reads it and sends it. summary: what went wrong and " +
        "how to make it happen again, plain text, up to 1600 characters. Returns what happened.")]
    public async Task<string> ReportProblem(string summary)
    {
        string said = Nota.Application.Support.AgentOneSupport.Clean(summary);
        if (said.Length == 0) throw ToolGuards.Refuse("summary is empty; say what went wrong and how to make it happen again.");
        return await support.ReportProblemAsync(said) switch
        {
            "opened" => "Agent One's Support is open with the report in the message box. It has not been sent: ask the person to read it and send it.",
            "no-agent-one" => "The Agent One desktop app isn't installed (or has never been opened), so nothing was opened or sent. " +
                              "Tell the person Agent DAW's support goes through Agent One: artistagent.one/download.",
            _ => "Agent One didn't open, and nothing was sent. Ask the person to open the Agent One desktop app and try again.",
        };
    }
}
