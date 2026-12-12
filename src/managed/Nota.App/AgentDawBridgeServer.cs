// SPDX-License-Identifier: AGPL-3.0-only
// Local loopback HTTP server (127.0.0.1:18940) serving AGENT DAW's handshake and
// the bundled SoundScrypt workstation UI (built from MIT Walzer + Rust/WASM engine).
// [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1]

using System;
using System.Collections.Generic;
using System.IO;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Threading;
using System.Threading.Tasks;

namespace Nota.App;

internal sealed class AgentDawBridgeServer : IDisposable
{
    public const int DefaultPort = 18940;
    private HttpListener? _listener;
    private CancellationTokenSource? _cts;
    private int _port = DefaultPort;

    private static readonly Dictionary<string, string> MimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".html"] = "text/html; charset=utf-8",
        [".js"] = "application/javascript; charset=utf-8",
        [".mjs"] = "application/javascript; charset=utf-8",
        [".css"] = "text/css; charset=utf-8",
        [".wasm"] = "application/wasm",
        [".json"] = "application/json; charset=utf-8",
        [".svg"] = "image/svg+xml",
        [".ico"] = "image/x-icon",
        [".png"] = "image/png",
        [".txt"] = "text/plain; charset=utf-8",
        [".flac"] = "audio/flac",
        [".wav"] = "audio/wav",
    };

    public bool IsRunning => _listener?.IsListening == true;
    public string BaseUrl => $"http://127.0.0.1:{_port}";
    public string SoundScryptUrl => $"{BaseUrl}/soundscrypt/";

    public void Start()
    {
        if (_listener is not null) return;
        for (int candidate = DefaultPort; candidate < DefaultPort + 10; candidate++)
        {
            try
            {
                var listener = new HttpListener();
                listener.Prefixes.Add($"http://127.0.0.1:{candidate}/");
                listener.Start();
                _port = candidate;
                _listener = listener;
                _cts = new CancellationTokenSource();
                _ = Task.Run(() => ServeLoopAsync(listener, _cts.Token));
                return;
            }
            catch
            {
                // Try next loopback port if busy.
            }
        }
    }

    private static string ResolveSoundScryptRoot()
    {
        var baseDir = AppContext.BaseDirectory;
        var direct = Path.Combine(baseDir, "Assets", "SoundScrypt");
        if (Directory.Exists(direct)) return Path.GetFullPath(direct);
        var macResources = Path.GetFullPath(Path.Combine(baseDir, "..", "Resources", "Assets", "SoundScrypt"));
        if (Directory.Exists(macResources)) return macResources;
        return Path.GetFullPath(direct);
    }

    private static async Task ServeLoopAsync(HttpListener listener, CancellationToken ct)
    {
        var soundScryptRoot = ResolveSoundScryptRoot();
        var rootPrefix = soundScryptRoot.EndsWith(Path.DirectorySeparatorChar)
            ? soundScryptRoot
            : soundScryptRoot + Path.DirectorySeparatorChar;

        while (!ct.IsCancellationRequested && listener.IsListening)
        {
            HttpListenerContext ctx;
            try { ctx = await listener.GetContextAsync().ConfigureAwait(false); }
            catch { break; }

            _ = Task.Run(async () =>
            {
                try
                {
                    var path = ctx.Request.Url?.AbsolutePath ?? "/";
                    if (path == "/v1/handshake")
                    {
                        var body = JsonSerializer.Serialize(new
                        {
                            app = "agent-daw",
                            protocolVersion = "1.0.0",
                            dawVersion = "1.0.0",
                            features = new[] { "soundscrypt" },
                        });
                        await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", body).ConfigureAwait(false);
                        return;
                    }

                    if (path == "/soundscrypt")
                    {
                        ctx.Response.StatusCode = 302;
                        ctx.Response.RedirectLocation = "/soundscrypt/";
                        ctx.Response.Close();
                        return;
                    }

                    if (path.StartsWith("/soundscrypt/", StringComparison.Ordinal))
                    {
                        var relative = Uri.UnescapeDataString(path["/soundscrypt/".Length..]);
                        if (string.IsNullOrEmpty(relative)) relative = "index.html";
                        relative = relative.Replace('/', Path.DirectorySeparatorChar);
                        var fullPath = Path.GetFullPath(Path.Combine(soundScryptRoot, relative));
                        if (!fullPath.StartsWith(rootPrefix, StringComparison.Ordinal) || !File.Exists(fullPath))
                        {
                            await WriteTextAsync(ctx.Response, 404, "text/plain; charset=utf-8", "Not found").ConfigureAwait(false);
                            return;
                        }

                        var ext = Path.GetExtension(fullPath);
                        var mime = MimeTypes.TryGetValue(ext, out var known) ? known : "application/octet-stream";
                        var bytes = await File.ReadAllBytesAsync(fullPath, ct).ConfigureAwait(false);
                        ctx.Response.StatusCode = 200;
                        ctx.Response.ContentType = mime;
                        ctx.Response.Headers["Cache-Control"] = ext == ".html" ? "no-cache" : "public, max-age=3600";
                        ctx.Response.ContentLength64 = bytes.Length;
                        await ctx.Response.OutputStream.WriteAsync(bytes, ct).ConfigureAwait(false);
                        ctx.Response.Close();
                        return;
                    }

                    await WriteTextAsync(ctx.Response, 404, "application/json; charset=utf-8", "{\"error\":\"not_found\"}").ConfigureAwait(false);
                }
                catch
                {
                    try { ctx.Response.Close(); } catch { }
                }
            }, ct);
        }
    }

    private static async Task WriteTextAsync(HttpListenerResponse res, int status, string contentType, string body)
    {
        var bytes = Encoding.UTF8.GetBytes(body);
        res.StatusCode = status;
        res.ContentType = contentType;
        res.ContentLength64 = bytes.Length;
        await res.OutputStream.WriteAsync(bytes).ConfigureAwait(false);
        res.Close();
    }

    public void Dispose()
    {
        try { _cts?.Cancel(); } catch { }
        try { _listener?.Stop(); _listener?.Close(); } catch { }
        _listener = null;
    }
}
