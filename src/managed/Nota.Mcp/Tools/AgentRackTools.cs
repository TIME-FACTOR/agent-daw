// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack MCP Tool Suite — gives Producer Bot full live access to every module, knob,
// patch cable, sequencer step, preset, transport, MIDI note, and VCV patch in Agent Rack.
// Every command animates live in the open Agent Rack window so the artist watches Producer work.
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

using System.ComponentModel;
using System.Text.Json;
using ModelContextProtocol.Server;

namespace Nota.Mcp.Tools;

[McpServerToolType]
public sealed class AgentRackTools(IAgentStudioAccess studio)
{
    [McpServerTool(Name = "rack_get_state"), Description(
        "Read the full live state of Agent Rack inside AGENT DAW: all active Eurorack modules, every parameter/knob value, " +
        "all patch cables, BPM, audio state, DSP load, available module types, and factory presets.")]
    public string GetState() => studio.GetAgentRackStateJson();

    [McpServerTool(Name = "rack_open_window"), Description(
        "Open and focus the live Agent Rack Eurorack modular window inside AGENT DAW so the artist can watch.")]
    public string OpenWindow()
    {
        studio.OpenAgentRack();
        return JsonSerializer.Serialize(new { ok = true, url = $"{studio.BridgeUrl}/agent-rack/" });
    }

    [McpServerTool(Name = "rack_load_preset"), Description(
        "Load a factory studio patch into Agent Rack live. Presets: midnight-berlin-pulse, acid-303-squelch, " +
        "celestial-generative-shimmer, sub-zero-dub-chords, playable-mono-lead, init-clean-canvas.")]
    public Task<string> LoadPreset(string presetId, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "load_preset", presetId });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_clear"), Description(
        "Clear all modules and patch cables from the Agent Rack canvas so you can build a custom modular patch from scratch.")]
    public Task<string> ClearRack(string? name = null, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "clear_rack", name = name ?? "Producer Custom Patch" });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_add_module"), Description(
        "Add a Eurorack module to Agent Rack live (animated). Supported types: clock, vco, wavetable, noise, vcf, adsr, " +
        "lfo, vca, seq8, euclid, quantizer, drum, wavefolder, delay, reverb, mixer, scope, midi, output.")]
    public Task<string> AddModule(
        string type,
        int? row = null,
        int? hpX = null,
        string? paramsJson = null,
        CancellationToken ct = default)
    {
        object? parsedParams = null;
        if (!string.IsNullOrWhiteSpace(paramsJson))
            parsedParams = JsonSerializer.Deserialize<JsonElement>(paramsJson);
        var json = JsonSerializer.Serialize(new { action = "add_module", type, row, hpX, params_ = parsedParams })
            .Replace("\"params_\"", "\"params\"");
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_remove_module"), Description("Remove a module (and its attached cables) from Agent Rack live.")]
    public Task<string> RemoveModule(int moduleId, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "remove_module", moduleId });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_set_param"), Description(
        "Turn any knob, switch, or parameter on an Agent Rack module live with smooth real-time animation. " +
        "param accepts the parameter id (e.g. 'cutoff', 'res', 'bpm', 'morph', 'decay', 'mix') or numeric index.")]
    public Task<string> SetParam(
        int moduleId,
        string param,
        double value,
        int durationMs = 240,
        CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_param", moduleId, param, value, durationMs });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_patch_cable"), Description(
        "Patch a virtual Eurorack cable from an output jack to an input jack live — the artist watches the glowing cable fly across " +
        "the rack and snap in. srcPort/dstPort accept port ids (e.g. 'saw' -> 'in', 'env' -> 'cv1_in', 'voct' -> 'voct') or indices.")]
    public Task<string> PatchCable(
        int srcModule,
        string srcPort,
        int dstModule,
        string dstPort,
        string? color = null,
        CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "patch_cable", srcModule, srcPort, dstModule, dstPort, color });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_unpatch_cable"), Description("Unplug a specific patch cable by its cableId live.")]
    public Task<string> UnpatchCable(int cableId, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "unpatch_cable", cableId });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_set_sequencer_step"), Description(
        "Edit a step on an A1-SEQ8 sequencer module live. step: 0..7, pitch: semitones -24..24, mode: 0=off, 1=gate, 2=accent, 3=slide.")]
    public Task<string> SetSequencerStep(
        int moduleId,
        int step,
        double? pitch = null,
        int? mode = null,
        CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_step", moduleId, step, pitch, mode });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_set_transport"), Description(
        "Control Agent Rack's real-time WASM audio engine and master clock BPM live.")]
    public Task<string> SetTransport(bool? playing = null, double? bpm = null, bool? run = null, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = "set_transport", playing, bpm, run });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_play_note"), Description(
        "Send a live MIDI note on/off to A1-KEY (MIDI & Keys CV) modules in Agent Rack. note: 0..127 (60 = C4).")]
    public Task<string> PlayNote(int note, bool on = true, double velocity = 0.9, CancellationToken ct = default)
    {
        var json = JsonSerializer.Serialize(new { action = on ? "note_on" : "note_off", note, velocity });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_build_patch"), Description(
        "Choreograph and build an entire custom modular patch live step-by-step so the artist watches modules rack in, " +
        "cables fly between jacks, and knobs sweep into place. patchJson is a JSON object with { name, clear?, autoPlay?, " +
        "modules: [{ ref, type, row?, hpX?, params? }], cables: [{ srcModule, srcPort, dstModule, dstPort, color? }], " +
        "tweaks?: [{ moduleId, param, value }] }.")]
    public Task<string> BuildPatch(string patchJson, CancellationToken ct = default)
    {
        using var doc = JsonDocument.Parse(patchJson);
        var dict = new Dictionary<string, object?> { ["action"] = "build_patch" };
        foreach (var prop in doc.RootElement.EnumerateObject())
            dict[prop.Name] = prop.Value.Clone();
        var json = JsonSerializer.Serialize(dict);
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }

    [McpServerTool(Name = "rack_import_vcv"), Description(
        "Import a VCV Rack v2 compatible JSON patch into Agent Rack live.")]
    public Task<string> ImportVcv(string vcvPatchJson, CancellationToken ct = default)
    {
        using var doc = JsonDocument.Parse(vcvPatchJson);
        var json = JsonSerializer.Serialize(new { action = "import_vcv", patch = doc.RootElement.Clone() });
        return studio.SendAgentRackCommandAsync(json, autoOpen: true, ct);
    }
}
