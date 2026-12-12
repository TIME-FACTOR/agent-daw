// SPDX-License-Identifier: AGPL-3.0-only
// Local loopback IPC server (127.0.0.1:18940) exposing AGENT DAW handshake to Agent One
// and serving an embedded live Studio Camera + WebAudio SoundScrypt companion view on localhost.

using System;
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

    public bool IsRunning => _listener?.IsListening == true;
    public string BaseUrl => $"http://127.0.0.1:{DefaultPort}";

    public void Start()
    {
        if (_listener is not null) return;
        try
        {
            var listener = new HttpListener();
            listener.Prefixes.Add($"http://127.0.0.1:{DefaultPort}/");
            listener.Start();
            _listener = listener;
            _cts = new CancellationTokenSource();
            _ = Task.Run(() => ServeLoopAsync(listener, _cts.Token));
        }
        catch
        {
            // Port busy or restricted — keep DAW startup unaffected.
        }
    }

    private static async Task ServeLoopAsync(HttpListener listener, CancellationToken ct)
    {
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
                            features = new[] { "ai-bandmate", "soundscrypt" },
                        });
                        await WriteAsync(ctx.Response, 200, "application/json", body).ConfigureAwait(false);
                    }
                    else if (path == "/camera")
                    {
                        await WriteAsync(ctx.Response, 200, "text/html; charset=utf-8", StudioCameraHtml).ConfigureAwait(false);
                    }
                    else
                    {
                        await WriteAsync(ctx.Response, 404, "application/json", "{\"error\":\"not_found\"}").ConfigureAwait(false);
                    }
                }
                catch { }
            }, ct);
        }
    }

    private static async Task WriteAsync(HttpListenerResponse res, int status, string contentType, string body)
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

    private const string StudioCameraHtml = """
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>AI Bandmate by Agent One — Live Studio Camera</title>
<style>
  body { margin:0; background:#0d0e11; color:#eceef2; font-family:-apple-system,BlinkMacSystemFont,sans-serif; display:grid; place-items:center; min-height:100vh; }
  .card { width:min(860px,94vw); background:#15171c; border:1px solid #2b2f3a; border-radius:18px; padding:20px; box-shadow:0 24px 60px rgba(0,0,0,.55); }
  .top { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; flex-wrap:wrap; }
  .kicker { font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#ff7a33; font-weight:700; }
  select, button { background:#1e2129; color:#eceef2; border:1px solid #353b48; border-radius:9px; padding:7px 12px; font-size:12.5px; cursor:pointer; }
  button.rec { background:#e53935; border-color:#e53935; color:#fff; font-weight:600; }
  .stage { position:relative; aspect-ratio:16/9; background:#07080a; border-radius:14px; overflow:hidden; border:1px solid #2a2e38; }
  video { width:100%; height:100%; object-fit:cover; transform:scaleX(-1); }
  .pill { position:absolute; top:12px; left:12px; background:rgba(0,0,0,.72); padding:4px 10px; border-radius:999px; font-size:11px; font-weight:700; display:flex; align-items:center; gap:6px; }
  .dot { width:8px; height:8px; border-radius:50%; background:#3ee0b0; }
</style>
</head>
<body>
<div class="card">
  <div class="top">
    <div><div class="kicker">AI Bandmate by Agent One · AGENT DAW</div><strong>Live Studio Camera</strong></div>
    <div style="display:flex;gap:8px;align-items:center;">
      <select id="cam"></select>
      <button id="mirror">Mirror: On</button>
      <button id="start" class="rec">Enable Camera</button>
    </div>
  </div>
  <div class="stage">
    <video id="v" autoplay playsinline muted></video>
    <div class="pill"><span class="dot" id="dot"></span><span id="st">STANDBY</span></div>
  </div>
</div>
<script>
const v = document.getElementById('v'), cam = document.getElementById('cam'), st = document.getElementById('st');
let stream = null, mirrored = true;
document.getElementById('mirror').onclick = () => { mirrored = !mirrored; v.style.transform = mirrored ? 'scaleX(-1)' : 'none'; document.getElementById('mirror').textContent = 'Mirror: ' + (mirrored ? 'On' : 'Off'); };
async function list() {
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  cam.innerHTML = devs.map((d,i) => `<option value="${d.deviceId}">${d.label || 'Studio Camera ' + (i+1)}</option>`).join('');
}
async function start(id) {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { ideal: id } } : true, audio: false });
  v.srcObject = stream; st.textContent = 'LIVE CAMERA'; await list();
}
document.getElementById('start').onclick = () => start(cam.value);
cam.onchange = () => { if (stream) start(cam.value); };
list();
</script>
</body>
</html>
""";
}
