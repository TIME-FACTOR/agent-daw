// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt MCP Tool Suite — gives Producer Bot full live control of SoundScrypt
// inside AGENT DAW (read/write live code, playback transport, intensity, compositions,
// stem mute/solo, and WAV/JSON export) with real-time visual feedback.
// [impl->req~ao-dec-1226~1]

using System.ComponentModel;
using System.Text.Json;
using ModelContextProtocol.Server;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class SoundScryptTools(IAgentStudioAccess studio)
{
    [McpServerTool(Name = "soundscrypt_get_state"), Description(
        "Read the current live state of SoundScrypt inside AGENT DAW (active live-code script, playback state, intensity, and tracks).")]
    public string GetState() => studio.GetSoundScryptStateJson();

    [McpServerTool(Name = "soundscrypt_open_window"), Description(
        "Open and focus the SoundScrypt live-code workstation window inside AGENT DAW.")]
    public string OpenWindow()
    {
        studio.OpenSoundScrypt();
        return JsonSerializer.Serialize(new { ok = true, url = $"{studio.BridgeUrl}/soundscrypt/" });
    }

    [McpServerTool(Name = "soundscrypt_set_code"), Description(
        "Write or update the live JavaScript song code inside SoundScrypt while the artist watches line-by-line. " +
        "Set autoPlay=true to start/restart playback immediately after updating.")]
    public Task<string> SetCode(string code, bool autoPlay = true, bool animate = true, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_code", code, autoPlay, animate });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "soundscrypt_transport"), Description(
        "Control SoundScrypt playback live: mode must be 'play', 'restart', or 'stop'.")]
    public Task<string> Transport(string mode, CancellationToken ct = default)
    {
        var normalized = mode.Trim().ToLowerInvariant();
        if (normalized is not ("play" or "restart" or "stop"))
            throw ToolGuards.Refuse("mode must be 'play', 'restart', or 'stop'.");
        var json = JsonSerializer.Serialize(new { action = normalized });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "soundscrypt_set_intensity"), Description(
        "Smoothly sweep SoundScrypt's live Intensity dial (0.0 to 1.0, or 0 to 100) while the artist watches.")]
    public Task<string> SetIntensity(double value, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_intensity", value });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "soundscrypt_load_composition"), Description(
        "Open SoundScrypt's built-in Compositions drawer and load a composition matching name.")]
    public Task<string> LoadComposition(string name, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "load_composition", name });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "soundscrypt_set_track"), Description(
        "Toggle mute or solo on a SoundScrypt stem/track live. mode: 'mute' or 'solo'.")]
    public Task<string> SetTrack(string track, string mode = "mute", CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_track", track, mode });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "soundscrypt_export"), Description(
        "Trigger a WAV or JSON export directly from SoundScrypt. format: 'wav' or 'json'.")]
    public Task<string> Export(string format = "wav", CancellationToken ct = default)
    {
        var action = format.Trim().ToLowerInvariant() == "json" ? "export_json" : "export_wav";
        var json = JsonSerializer.Serialize(new { action });
        return studio.SendSoundScryptCommandAsync(json, autoOpen: true, ct);
    }
}
