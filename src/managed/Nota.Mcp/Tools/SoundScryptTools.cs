// SPDX-License-Identifier: AGPL-3.0-only
// SoundScrypt MCP Tool Suite — gives Producer Bot full live control of SoundScrypt
// inside AGENT DAW (read/write live code, playback transport, intensity, compositions,
// stem mute/solo, and WAV/JSON export) with real-time visual feedback.
// [impl->req~ao-dec-1228~1]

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

    [McpServerTool(Name = "soundscrypt_reference"), Description(
        "The SoundScrypt language in short, with every song, sound, chip and What-if move by name. Read it before writing code.")]
    public Task<string> Reference(CancellationToken ct = default) =>
        studio.SendSoundScryptCommandAsync(JsonSerializer.Serialize(new { action = "reference" }), autoOpen: true, ct);

    [McpServerTool(Name = "soundscrypt_add_part"), Description(
        "Add one part to the open song without touching the rest, e.g. name 'hats', code 'sound(\"hh*8\").gain(1.4)'. " +
        "say is one plain sentence the artist reads above the code. The answer reports whether the song compiles.")]
    public Task<string> AddPart(string name, string code, string say, CancellationToken ct = default) =>
        studio.SendSoundScryptCommandAsync(JsonSerializer.Serialize(new { action = "add_part", name, code, say }), autoOpen: true, ct);

    [McpServerTool(Name = "soundscrypt_what_if"), Description(
        "Press one of the artist's What-if moves on a part (faster, slower, echo, darker, ...; soundscrypt_get_state lists each part's moves). on=false takes it off.")]
    public Task<string> WhatIf(string track, string move, bool on = true, CancellationToken ct = default) =>
        studio.SendSoundScryptCommandAsync(JsonSerializer.Serialize(new { action = "what_if", track, move, on }), autoOpen: true, ct);

    [McpServerTool(Name = "soundscrypt_send_to_daw"), Description(
        "Render the open loop at its present Intensity and put the WAV in AGENT DAW's Bounces.")]
    public Task<string> SendToDaw(CancellationToken ct = default) =>
        studio.SendSoundScryptCommandAsync(JsonSerializer.Serialize(new { action = "send_to_daw" }), autoOpen: true, ct);

    [McpServerTool(Name = "soundscrypt_set_code"), Description(
        "Write or update the live JavaScript song code inside SoundScrypt while the artist watches line-by-line. " +
        "say is one plain sentence the artist reads above the code. The answer reports whether the code compiles, with the error if not.")]
    public Task<string> SetCode(string code, string say = "Writing the song", bool autoPlay = true, bool animate = true, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_code", code, say, autoPlay, animate });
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
        "Open one of SoundScrypt's songs by title or style, e.g. 'Rooftop' or 'techno'.")]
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
