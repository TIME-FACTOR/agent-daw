// SPDX-License-Identifier: AGPL-3.0-only
// Loopback HTTP + SSE Studio Bridge for AGENT DAW (127.0.0.1:18940).
// Serves SoundScrypt (/soundscrypt/) and Agent Rack (/agent-rack/), streams live
// Producer Bot commands via SSE (/v1/events), syncs Agent One skins (/v1/theme),
// and receives stereo WAV bounces (/v1/bounce).
// [impl->req~ao-dec-1219~1] [impl->req~ao-dec-1226~1] [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;
using System.Threading;
using System.Threading.Tasks;
using Nota.Infrastructure;
using Nota.Mcp;

namespace Nota.App;

public sealed class AgentDawBridgeServer : IAgentStudioAccess, IDisposable
{
    public const int DefaultPort = 18940;
    private const int MaxBodyBytes = 64 * 1024 * 1024; // 64 MB cap for stereo WAV bounces

    private HttpListener? _listener;
    private CancellationTokenSource? _cts;
    private int _port = DefaultPort;

    private readonly ConcurrentDictionary<Guid, SseClient> _sseClients = new();
    private readonly ConcurrentDictionary<string, TaskCompletionSource<string>> _pendingAcks = new();
    private readonly ChipVaultService _chipVault = new();

    public ChipVaultService ChipVault => _chipVault;

    private string _rackStateJson = "{\"connected\":false,\"modules\":[],\"cables\":[]}";
    private string _soundScryptStateJson = "{\"connected\":false,\"code\":\"\"}";
    private long _rackLastSeenTicks;
    private long _soundScryptLastSeenTicks;

    public Func<object>? ThemeSnapshotProvider { get; set; }
    public Func<int>? McpPortProvider { get; set; }
    public Action? OnOpenAgentRack { get; set; }
    public Action? OnOpenSoundScrypt { get; set; }
    public Action? OnFocusDaw { get; set; }

    public int Port => _port;
    public bool IsRunning => _listener?.IsListening == true;
    public string BridgeUrl => $"http://127.0.0.1:{_port}";
    public string SoundScryptUrl => $"http://127.0.0.1:{_port}/soundscrypt/";
    public string AgentRackUrl => $"http://127.0.0.1:{_port}/agent-rack/";

    public bool RackWindowConnected => HasClient("rack");

    public bool SoundScryptWindowConnected => HasClient("soundscrypt");

    private bool HasClient(string kind) =>
        _sseClients.Values.Any(c => string.Equals(c.ClientKind, kind, StringComparison.OrdinalIgnoreCase));

    private sealed class SseClient(HttpListenerResponse response, string clientKind)
    {
        public HttpListenerResponse Response { get; } = response;
        public string ClientKind { get; } = clientKind;
        public SemaphoreSlim WriteLock { get; } = new(1, 1);
    }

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
        [".jpg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".txt"] = "text/plain; charset=utf-8",
        [".woff2"] = "font/woff2",
        [".wav"] = "audio/wav",
        [".flac"] = "audio/flac",
        [".mp3"] = "audio/mpeg",
        [".ogg"] = "audio/ogg",
    };

    public void Start(int preferredPort = DefaultPort)
    {
        if (IsRunning) return;

        for (var offset = 0; offset < 12; offset++)
        {
            var candidate = preferredPort + offset;
            var listener = new HttpListener();
            listener.Prefixes.Add($"http://127.0.0.1:{candidate}/");
            try
            {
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

    public void OpenAgentRack() => OnOpenAgentRack?.Invoke();
    public void OpenSoundScrypt() => OnOpenSoundScrypt?.Invoke();

    public string GetAgentRackStateJson() => _rackStateJson;
    public string GetSoundScryptStateJson() => _soundScryptStateJson;

    public void BroadcastTheme(object themeSnapshot)
    {
        var payload = JsonSerializer.Serialize(themeSnapshot);
        _ = BroadcastSseAsync("theme", payload);
    }

    public Task<string> SendAgentRackCommandAsync(string commandJson, bool autoOpen = true, CancellationToken ct = default)
        => DispatchLiveCommandAsync("rack_command", commandJson, autoOpen, isRack: true, ct);

    public Task<string> SendSoundScryptCommandAsync(string commandJson, bool autoOpen = true, CancellationToken ct = default)
        => DispatchLiveCommandAsync("soundscrypt_command", commandJson, autoOpen, isRack: false, ct);

    private async Task<string> DispatchLiveCommandAsync(
        string eventName,
        string commandJson,
        bool autoOpen,
        bool isRack,
        CancellationToken ct)
    {
        if (autoOpen)
        {
            if (isRack) OpenAgentRack();
            else OpenSoundScrypt();
        }

        // Wait briefly for the target studio WebView window to connect to /v1/events
        var targetKind = isRack ? "rack" : "soundscrypt";
        var deadline = DateTime.UtcNow.AddSeconds(5);
        while (!HasClient(targetKind) && DateTime.UtcNow < deadline && !ct.IsCancellationRequested)
        {
            await Task.Delay(120, ct).ConfigureAwait(false);
        }

        var ackId = Guid.NewGuid().ToString("N");
        JsonObject cmdObj;
        try
        {
            cmdObj = JsonNode.Parse(commandJson)?.AsObject() ?? new JsonObject();
        }
        catch
        {
            return "{\"ok\":false,\"error\":\"invalid_command_json\"}";
        }
        cmdObj["ackId"] = ackId;

        var tcs = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        _pendingAcks[ackId] = tcs;

        try
        {
            await BroadcastSseAsync(eventName, cmdObj.ToJsonString()).ConfigureAwait(false);
            using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeoutCts.CancelAfter(TimeSpan.FromSeconds(25));
            using var reg = timeoutCts.Token.Register(() => tcs.TrySetCanceled());
            return await tcs.Task.ConfigureAwait(false);
        }
        catch (OperationCanceledException)
        {
            var connected = HasClient(targetKind);
            return JsonSerializer.Serialize(new
            {
                ok = connected,
                dispatched = true,
                windowConnected = connected,
                note = connected
                    ? "dispatched_animating"
                    : "queued_window_closed",
            });
        }
        finally
        {
            _pendingAcks.TryRemove(ackId, out _);
        }
    }

    private async Task BroadcastSseAsync(string eventName, string jsonData)
    {
        var singleLine = jsonData.Replace("\r", "").Replace("\n", " ");
        var frame = Encoding.UTF8.GetBytes(string.Concat("event:", " ", eventName, "\ndata:", " ", singleLine, "\n\n"));
        foreach (var (id, client) in _sseClients)
        {
            try
            {
                await client.WriteLock.WaitAsync().ConfigureAwait(false);
                try
                {
                    await client.Response.OutputStream.WriteAsync(frame).ConfigureAwait(false);
                    await client.Response.OutputStream.FlushAsync().ConfigureAwait(false);
                }
                finally
                {
                    client.WriteLock.Release();
                }
            }
            catch
            {
                if (_sseClients.TryRemove(id, out var dead))
                {
                    try { dead.Response.Close(); } catch { }
                    dead.WriteLock.Dispose();
                }
            }
        }
    }

    private static string ResolveAssetRoot(string folderName)
    {
        var baseDir = AppContext.BaseDirectory;
        var direct = Path.Combine(baseDir, "Assets", folderName);
        if (Directory.Exists(direct)) return Path.GetFullPath(direct);
        var macResources = Path.GetFullPath(Path.Combine(baseDir, "..", "Resources", "Assets", folderName));
        if (Directory.Exists(macResources)) return macResources;
        return Path.GetFullPath(direct);
    }

    private static bool IsAllowedOrigin(HttpListenerRequest req)
    {
        var origin = req.Headers["Origin"];
        if (string.IsNullOrEmpty(origin)) return true;
        // Compare the host exactly: a prefix test would also admit http://127.0.0.1.example.com.
        return Uri.TryCreate(origin, UriKind.Absolute, out var uri)
            && uri.Scheme == Uri.UriSchemeHttp
            && (uri.Host == "127.0.0.1" || string.Equals(uri.Host, "localhost", StringComparison.OrdinalIgnoreCase));
    }

    private async Task ServeLoopAsync(HttpListener listener, CancellationToken ct)
    {
        var soundScryptRoot = ResolveAssetRoot("SoundScrypt");
        var agentRackRoot = ResolveAssetRoot("AgentRack");

        while (!ct.IsCancellationRequested && listener.IsListening)
        {
            HttpListenerContext ctx;
            try { ctx = await listener.GetContextAsync().ConfigureAwait(false); }
            catch { break; }

            _ = Task.Run(() => HandleRequestAsync(ctx, soundScryptRoot, agentRackRoot, ct), ct);
        }
    }

    private async Task HandleRequestAsync(
        HttpListenerContext ctx,
        string soundScryptRoot,
        string agentRackRoot,
        CancellationToken ct)
    {
        try
        {
            if (!IsAllowedOrigin(ctx.Request))
            {
                await WriteTextAsync(ctx.Response, 403, "application/json; charset=utf-8", "{\"error\":\"forbidden_origin\"}").ConfigureAwait(false);
                return;
            }

            var path = ctx.Request.Url?.AbsolutePath ?? "/";
            var method = ctx.Request.HttpMethod.ToUpperInvariant();

            if (path == "/v1/handshake" && method == "GET")
            {
                var body = JsonSerializer.Serialize(new
                {
                    app = "agent-daw",
                    protocolVersion = "2.0.0",
                    dawVersion = AppInfo.Version,
                    bridgeUrl = BridgeUrl,
                    mcpPort = McpPortProvider?.Invoke() ?? 3900,
                    features = new[] { "soundscrypt", "agent-rack", "daw-mcp", "producer-live-control", "chip-vault" },
                    chipVaultCount = _chipVault.ListAll().Count,
                    rackConnected = RackWindowConnected,
                    soundScryptConnected = SoundScryptWindowConnected,
                    theme = ThemeSnapshotProvider?.Invoke(),
                });
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", body).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/theme" && method == "GET")
            {
                var themeObj = ThemeSnapshotProvider?.Invoke() ?? new { id = "agent-one", kind = "dark", accent = string.Empty };
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", JsonSerializer.Serialize(themeObj)).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/events" && method == "GET")
            {
                await HandleSseAsync(ctx, ct).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/rack/state")
            {
                if (method == "GET")
                {
                    await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", _rackStateJson).ConfigureAwait(false);
                    return;
                }
                if (method == "POST")
                {
                    var raw = await ReadBodyTextAsync(ctx.Request, 4 * 1024 * 1024, ct).ConfigureAwait(false);
                    HandleStatePost(raw, isRack: true);
                    await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", "{\"ok\":true}").ConfigureAwait(false);
                    return;
                }
            }

            if (path == "/v1/rack/command" && method == "POST")
            {
                var raw = await ReadBodyTextAsync(ctx.Request, 4 * 1024 * 1024, ct).ConfigureAwait(false);
                var autoOpen = !string.Equals(ctx.Request.QueryString["autoOpen"], "false", StringComparison.OrdinalIgnoreCase);
                var result = await SendAgentRackCommandAsync(raw, autoOpen, ct).ConfigureAwait(false);
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", result).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/soundscrypt/state")
            {
                if (method == "GET")
                {
                    await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", _soundScryptStateJson).ConfigureAwait(false);
                    return;
                }
                if (method == "POST")
                {
                    var raw = await ReadBodyTextAsync(ctx.Request, 4 * 1024 * 1024, ct).ConfigureAwait(false);
                    HandleStatePost(raw, isRack: false);
                    await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", "{\"ok\":true}").ConfigureAwait(false);
                    return;
                }
            }

            if (path == "/v1/soundscrypt/command" && method == "POST")
            {
                var raw = await ReadBodyTextAsync(ctx.Request, 4 * 1024 * 1024, ct).ConfigureAwait(false);
                var autoOpen = !string.Equals(ctx.Request.QueryString["autoOpen"], "false", StringComparison.OrdinalIgnoreCase);
                var result = await SendSoundScryptCommandAsync(raw, autoOpen, ct).ConfigureAwait(false);
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", result).ConfigureAwait(false);
                return;
            }

            // The studio windows' switcher: bring AGENT DAW, SoundScrypt or Agent Rack forward.
            // A JSON body is required so a page on another origin cannot send it without a preflight.
            if (path == "/v1/open" && method == "POST")
            {
                var contentType = ctx.Request.ContentType ?? string.Empty;
                if (!contentType.StartsWith("application/json", StringComparison.OrdinalIgnoreCase))
                {
                    await WriteTextAsync(ctx.Response, 415, "application/json; charset=utf-8", "{\"error\":\"json_required\"}").ConfigureAwait(false);
                    return;
                }
                var raw = await ReadBodyTextAsync(ctx.Request, 4 * 1024, ct).ConfigureAwait(false);
                string? target = null;
                try
                {
                    using var doc = JsonDocument.Parse(raw);
                    if (doc.RootElement.ValueKind == JsonValueKind.Object
                        && doc.RootElement.TryGetProperty("target", out var t)
                        && t.ValueKind == JsonValueKind.String)
                        target = t.GetString();
                }
                catch (JsonException) { }
                Action? open = target switch
                {
                    "daw" => OnFocusDaw,
                    "soundscrypt" => OnOpenSoundScrypt,
                    "agent-rack" => OnOpenAgentRack,
                    _ => null,
                };
                if (open is null)
                {
                    await WriteTextAsync(ctx.Response, 400, "application/json; charset=utf-8", "{\"error\":\"unknown_target\"}").ConfigureAwait(false);
                    return;
                }
                open();
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", "{\"ok\":true}").ConfigureAwait(false);
                return;
            }

            if (path == "/v1/bounce" && method == "POST")
            {
                await HandleBounceUploadAsync(ctx, ct).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/chips" && method == "GET")
            {
                var chips = _chipVault.ListAll();
                var payload = JsonSerializer.Serialize(new
                {
                    ok = true,
                    byoRomPolicy = "strict-local-only",
                    vaultDir = _chipVault.VaultDirectory,
                    count = chips.Count,
                    chips,
                }, new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
                await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", payload).ConfigureAwait(false);
                return;
            }

            if (path == "/v1/chips/import" && method == "POST")
            {
                await HandleChipImportAsync(ctx, ct).ConfigureAwait(false);
                return;
            }

            if (path.StartsWith("/v1/chips/", StringComparison.Ordinal))
            {
                var tail = path["/v1/chips/".Length..];
                if (method == "GET" && tail.EndsWith("/raw", StringComparison.Ordinal))
                {
                    var chipId = Uri.UnescapeDataString(tail[..^"/raw".Length]);
                    var bytes = _chipVault.ReadRawBytes(chipId);
                    if (bytes is null)
                    {
                        await WriteTextAsync(ctx.Response, 404, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"chip_not_found\"}").ConfigureAwait(false);
                        return;
                    }
                    ctx.Response.StatusCode = 200;
                    ctx.Response.ContentType = "application/octet-stream";
                    ctx.Response.Headers["Cache-Control"] = "no-store";
                    ctx.Response.ContentLength64 = bytes.Length;
                    await ctx.Response.OutputStream.WriteAsync(bytes, ct).ConfigureAwait(false);
                    ctx.Response.Close();
                    return;
                }
                if (method == "DELETE" && !tail.Contains('/'))
                {
                    var chipId = Uri.UnescapeDataString(tail);
                    var deleted = _chipVault.DeleteUserChip(chipId);
                    await WriteTextAsync(ctx.Response, deleted ? 200 : 404, "application/json; charset=utf-8",
                        deleted ? "{\"ok\":true}" : "{\"ok\":false,\"error\":\"cannot_delete_or_not_found\"}").ConfigureAwait(false);
                    return;
                }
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
                await ServeStaticFileAsync(ctx.Response, soundScryptRoot, path["/soundscrypt/".Length..], ct).ConfigureAwait(false);
                return;
            }

            if (path == "/agent-rack")
            {
                ctx.Response.StatusCode = 302;
                ctx.Response.RedirectLocation = "/agent-rack/";
                ctx.Response.Close();
                return;
            }

            if (path.StartsWith("/agent-rack/", StringComparison.Ordinal))
            {
                await ServeStaticFileAsync(ctx.Response, agentRackRoot, path["/agent-rack/".Length..], ct).ConfigureAwait(false);
                return;
            }

            await WriteTextAsync(ctx.Response, 404, "application/json; charset=utf-8", "{\"error\":\"not_found\"}").ConfigureAwait(false);
        }
        catch
        {
            try { ctx.Response.Close(); } catch { }
        }
    }

    private async Task HandleSseAsync(HttpListenerContext ctx, CancellationToken ct)
    {
        var id = Guid.NewGuid();
        var res = ctx.Response;
        res.StatusCode = 200;
        res.ContentType = "text/event-stream; charset=utf-8";
        res.Headers["Cache-Control"] = "no-cache";
        res.Headers["Connection"] = "keep-alive";
        res.SendChunked = true;

        var clientKind = ctx.Request.QueryString["client"] ?? string.Empty;
        var client = new SseClient(res, clientKind);
        _sseClients[id] = client;
        try
        {
            var hello = Encoding.UTF8.GetBytes("event: connected\ndata: {\"ok\":true}\n\n");
            await res.OutputStream.WriteAsync(hello, ct).ConfigureAwait(false);
            await res.OutputStream.FlushAsync(ct).ConfigureAwait(false);

            while (!ct.IsCancellationRequested && _sseClients.ContainsKey(id))
            {
                await Task.Delay(TimeSpan.FromSeconds(15), ct).ConfigureAwait(false);
                var ping = Encoding.UTF8.GetBytes(": keepalive\n\n");
                await client.WriteLock.WaitAsync(ct).ConfigureAwait(false);
                try
                {
                    await res.OutputStream.WriteAsync(ping, ct).ConfigureAwait(false);
                    await res.OutputStream.FlushAsync(ct).ConfigureAwait(false);
                }
                finally
                {
                    client.WriteLock.Release();
                }
            }
        }
        catch
        {
            // Client disconnected
        }
        finally
        {
            _sseClients.TryRemove(id, out _);
            try { res.Close(); } catch { }
            client.WriteLock.Dispose();
        }
    }

    private void HandleStatePost(string raw, bool isRack)
    {
        try
        {
            using var doc = JsonDocument.Parse(raw);
            var root = doc.RootElement;
            if (root.TryGetProperty("state", out var stateEl))
            {
                var serialized = stateEl.GetRawText();
                if (isRack)
                {
                    _rackStateJson = serialized;
                    Interlocked.Exchange(ref _rackLastSeenTicks, DateTime.UtcNow.Ticks);
                }
                else
                {
                    _soundScryptStateJson = serialized;
                    Interlocked.Exchange(ref _soundScryptLastSeenTicks, DateTime.UtcNow.Ticks);
                }
            }
            if (root.TryGetProperty("ackId", out var ackEl) && ackEl.ValueKind == JsonValueKind.String)
            {
                var ackId = ackEl.GetString();
                if (!string.IsNullOrEmpty(ackId) && _pendingAcks.TryRemove(ackId, out var tcs))
                {
                    var ackPayload = root.TryGetProperty("ackResult", out var resEl)
                        ? resEl.GetRawText()
                        : "{\"ok\":true}";
                    tcs.TrySetResult(ackPayload);
                }
            }
        }
        catch { /* ignore malformed telemetry */ }
    }

    private async Task HandleBounceUploadAsync(HttpListenerContext ctx, CancellationToken ct)
    {
        var rawName = ctx.Request.QueryString["name"] ?? $"agent-rack-bounce-{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}.wav";
        var safeName = Path.GetFileName(rawName);
        foreach (var c in Path.GetInvalidFileNameChars()) safeName = safeName.Replace(c, '-');
        if (!safeName.EndsWith(".wav", StringComparison.OrdinalIgnoreCase)) safeName += ".wav";

        using var ms = new MemoryStream();
        var buffer = new byte[65536];
        int read;
        long total = 0;
        while ((read = await ctx.Request.InputStream.ReadAsync(buffer, ct).ConfigureAwait(false)) > 0)
        {
            total += read;
            if (total > MaxBodyBytes)
            {
                await WriteTextAsync(ctx.Response, 413, "application/json; charset=utf-8", "{\"error\":\"bounce_too_large\"}").ConfigureAwait(false);
                return;
            }
            ms.Write(buffer, 0, read);
        }

        var bouncesDir = Path.Combine(NotaPaths.DataDir, "Bounces");
        Directory.CreateDirectory(bouncesDir);
        var fullPath = Path.Combine(bouncesDir, safeName);
        await File.WriteAllBytesAsync(fullPath, ms.ToArray(), ct).ConfigureAwait(false);

        var resp = JsonSerializer.Serialize(new { ok = true, file = safeName, path = fullPath, bytes = total });
        await WriteTextAsync(ctx.Response, 200, "application/json; charset=utf-8", resp).ConfigureAwait(false);
    }

    private async Task HandleChipImportAsync(HttpListenerContext ctx, CancellationToken ct)
    {
        var contentType = ctx.Request.ContentType ?? "";
        string fileName = ctx.Request.QueryString["name"] ?? "user-chip.bin";
        byte[] rawBytes;

        if (contentType.Contains("application/json", StringComparison.OrdinalIgnoreCase))
        {
            var body = await ReadBodyTextAsync(ctx.Request, ChipVaultService.MaxImportBytes * 2, ct).ConfigureAwait(false);
            try
            {
                using var doc = JsonDocument.Parse(body);
                var root = doc.RootElement;
                if (root.TryGetProperty("filename", out var fnEl) && fnEl.ValueKind == JsonValueKind.String)
                    fileName = fnEl.GetString() ?? fileName;
                if (root.TryGetProperty("base64", out var b64El) && b64El.ValueKind == JsonValueKind.String)
                    rawBytes = Convert.FromBase64String(b64El.GetString() ?? "");
                else
                {
                    await WriteTextAsync(ctx.Response, 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"missing_base64\"}").ConfigureAwait(false);
                    return;
                }
            }
            catch (Exception ex)
            {
                var errJson = JsonSerializer.Serialize(new { ok = false, error = ex.Message });
                await WriteTextAsync(ctx.Response, 400, "application/json; charset=utf-8", errJson).ConfigureAwait(false);
                return;
            }
        }
        else
        {
            using var ms = new MemoryStream();
            var buf = new byte[65536];
            int n;
            long total = 0;
            while ((n = await ctx.Request.InputStream.ReadAsync(buf, ct).ConfigureAwait(false)) > 0)
            {
                total += n;
                if (total > ChipVaultService.MaxImportBytes)
                {
                    await WriteTextAsync(ctx.Response, 413, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"chip_too_large\"}").ConfigureAwait(false);
                    return;
                }
                ms.Write(buf, 0, n);
            }
            rawBytes = ms.ToArray();
        }

        var (ok, error, imported) = _chipVault.ImportPayload(fileName, rawBytes);
        var respJson = JsonSerializer.Serialize(new { ok, error, imported },
            new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
        if (ok && imported.Count > 0)
        {
            _ = BroadcastSseAsync("chip_vault_updated", JsonSerializer.Serialize(new { count = _chipVault.ListAll().Count, imported },
                new JsonSerializerOptions { PropertyNamingPolicy = JsonNamingPolicy.CamelCase }));
        }
        await WriteTextAsync(ctx.Response, ok ? 200 : 400, "application/json; charset=utf-8", respJson).ConfigureAwait(false);
    }

    private static async Task ServeStaticFileAsync(HttpListenerResponse res, string rootDir, string rawRelative, CancellationToken ct)
    {
        var rootPrefix = rootDir.EndsWith(Path.DirectorySeparatorChar) ? rootDir : rootDir + Path.DirectorySeparatorChar;
        var relative = Uri.UnescapeDataString(rawRelative);
        if (string.IsNullOrEmpty(relative)) relative = "index.html";
        relative = relative.Replace('/', Path.DirectorySeparatorChar);
        var fullPath = Path.GetFullPath(Path.Combine(rootDir, relative));
        if (!fullPath.StartsWith(rootPrefix, StringComparison.Ordinal) || !File.Exists(fullPath))
        {
            await WriteTextAsync(res, 404, "text/plain; charset=utf-8", "not_found").ConfigureAwait(false);
            return;
        }

        var ext = Path.GetExtension(fullPath);
        var mime = MimeTypes.TryGetValue(ext, out var known) ? known : "application/octet-stream";
        var bytes = await File.ReadAllBytesAsync(fullPath, ct).ConfigureAwait(false);
        res.StatusCode = 200;
        res.ContentType = mime;
        res.Headers["Cache-Control"] = ext is ".html" or ".js" or ".css" ? "no-cache" : "public, max-age=3600";
        res.ContentLength64 = bytes.Length;
        await res.OutputStream.WriteAsync(bytes, ct).ConfigureAwait(false);
        res.Close();
    }

    private static async Task<string> ReadBodyTextAsync(HttpListenerRequest req, int maxBytes, CancellationToken ct)
    {
        using var ms = new MemoryStream();
        var buf = new byte[16384];
        int n;
        int total = 0;
        while ((n = await req.InputStream.ReadAsync(buf, ct).ConfigureAwait(false)) > 0)
        {
            total += n;
            if (total > maxBytes) throw new InvalidOperationException("Request body too large.");
            ms.Write(buf, 0, n);
        }
        return Encoding.UTF8.GetString(ms.ToArray());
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
        foreach (var (_, client) in _sseClients)
        {
            try { client.Response.Close(); } catch { }
            client.WriteLock.Dispose();
        }
        _sseClients.Clear();
        try { _listener?.Stop(); _listener?.Close(); } catch { }
        _listener = null;
    }
}
