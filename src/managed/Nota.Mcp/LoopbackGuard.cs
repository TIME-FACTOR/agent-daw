// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: keeps web pages out of the loopback server.
//
// Binding to 127.0.0.1 keeps other machines out, but not a web page open in the user's own
// browser: the page can send requests to 127.0.0.1 itself, or rebind its own domain name to
// 127.0.0.1 (DNS rebinding) and then read the answers, which would let it drive the DAW and
// listen to /audio/tap. The MCP specification asks servers to check Origin for exactly this.
// A local MCP client (Claude Code, Claude Desktop, Agent One) sends a loopback Host and no Origin;
// a browser always sends its page's Origin on such a request, and a rebound page sends its
// own domain as Host. Both are refused here before any tool or stream runs.

using Microsoft.AspNetCore.Http;

namespace Nota.Mcp;

public static class LoopbackGuard
{
    /// <summary>The largest request body accepted: a long note list or a theme file fits many
    /// times over; anything bigger is refused before it is read.</summary>
    public const long MaxBodyBytes = 8 * 1024 * 1024;

    /// <summary>Why a request is refused, or null when it may pass.</summary>
    public static string? Check(string method, string? host, string? origin, string? contentType, long? contentLength)
    {
        if (!IsLoopbackHost(host)) return "Host must be 127.0.0.1, localhost or [::1]";
        if (!string.IsNullOrEmpty(origin) && !IsLoopbackOrigin(origin)) return "requests from web pages are not accepted";
        if (contentLength is > MaxBodyBytes) return $"request body over {MaxBodyBytes / (1024 * 1024)} MB";
        if (string.Equals(method, "POST", StringComparison.OrdinalIgnoreCase)
            && !(contentType ?? "").TrimStart().StartsWith("application/json", StringComparison.OrdinalIgnoreCase))
            return "POST bodies must be application/json";
        return null;
    }

    /// <summary>"127.0.0.1", "localhost" or "[::1]", with or without a port.</summary>
    public static bool IsLoopbackHost(string? host)
    {
        if (string.IsNullOrWhiteSpace(host)) return false;
        var h = host.Trim().ToLowerInvariant();
        if (h.StartsWith('['))
        {
            int close = h.IndexOf(']');
            if (close < 0) return false;
            var rest = h[(close + 1)..];
            return h[1..close] == "::1" && (rest.Length == 0 || IsPort(rest));
        }
        int colon = h.IndexOf(':');
        var name = colon < 0 ? h : h[..colon];
        if (colon >= 0 && !IsPort(h[colon..])) return false;
        return name is "127.0.0.1" or "localhost";
    }

    /// <summary>An Origin of a page served from this machine (http(s)://loopback[:port]).
    /// "null" (a sandboxed page or a file) is not loopback.</summary>
    public static bool IsLoopbackOrigin(string origin)
    {
        if (!Uri.TryCreate(origin.Trim(), UriKind.Absolute, out var u)) return false;
        if (u.Scheme is not ("http" or "https")) return false;
        return IsLoopbackHost(u.IsDefaultPort ? u.Host : $"{u.Host}:{u.Port}");
    }

    private static bool IsPort(string s) =>
        s.Length is > 1 and <= 6 && s[0] == ':' && s.AsSpan(1).IndexOfAnyExceptInRange('0', '9') < 0;

    /// <summary>The middleware: refuses with 403 (or 413 for an oversized body) before routing.</summary>
    public static RequestDelegate Middleware(RequestDelegate next) => async ctx =>
    {
        var r = ctx.Request;
        var why = Check(r.Method, r.Headers.Host.ToString(), r.Headers.Origin.ToString(), r.ContentType, r.ContentLength);
        if (why is not null)
        {
            ctx.Response.StatusCode = why.StartsWith("request body", StringComparison.Ordinal) ? 413 : 403;
            ctx.Response.ContentType = "text/plain; charset=utf-8";
            await ctx.Response.WriteAsync("Agent DAW: " + why);
            return;
        }
        // A chunked body has no length up front: cap what is read instead.
        if (ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } max)
            max.MaxRequestBodySize = MaxBodyBytes;
        await next(ctx);
    };
}
