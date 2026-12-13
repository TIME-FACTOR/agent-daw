// SPDX-License-Identifier: AGPL-3.0-only
// VCV Rack v2 JSON (.vcv / patch.json) bidirectional compatibility & 16-bit Stereo WAV Encoder
// Preserves full open-source interoperability with VCV Rack Fundamental/Core patches
// without using any VCV trademarks or restricted CC-BY-NC/ND graphics.
// [impl->req~ao-dec-1227~1]

import {
  CABLE_PALETTE,
  defaultParamsFor,
  MODULE_LIST,
  MODULE_SPECS,
} from "./modules-spec.js";

const VCV_SLUG_TO_AGENT_TYPE = {
  VCO: "vco",
  "VCO-1": "vco",
  VCO2: "vco",
  WTVCO: "wavetable",
  VCF: "vcf",
  ADSR: "adsr",
  LFO: "lfo",
  "LFO-1": "lfo",
  LFO2: "lfo",
  "VCA-1": "vca",
  VCA: "vca",
  VCMixer: "mixer",
  Mixer: "mixer",
  SEQ3: "seq8",
  Quantizer: "quantizer",
  Noise: "noise",
  Random: "noise",
  Delay: "delay",
  Reverb: "reverb",
  Plateau: "reverb",
  Scope: "scope",
  MIDIToCVInterface: "midi",
  "MIDI-CV": "midi",
  AudioInterface2: "output",
  AudioInterface: "output",
  AudioInterface8: "output",
  "Audio-2": "output",
  "Audio-8": "output",
  Clock: "clock",
  Clocked: "clock",
  Euclid: "euclid",
  Wavefolder: "wavefolder",
  Drums: "drum",
};

const AGENT_TYPE_TO_VCV = {
  vco: { plugin: "Fundamental", model: "VCO" },
  wavetable: { plugin: "Fundamental", model: "WTVCO" },
  vcf: { plugin: "Fundamental", model: "VCF" },
  adsr: { plugin: "Fundamental", model: "ADSR" },
  lfo: { plugin: "Fundamental", model: "LFO" },
  vca: { plugin: "Fundamental", model: "VCA-1" },
  mixer: { plugin: "Fundamental", model: "VCMixer" },
  seq8: { plugin: "Fundamental", model: "SEQ3" },
  quantizer: { plugin: "Fundamental", model: "Quantizer" },
  noise: { plugin: "Fundamental", model: "Noise" },
  delay: { plugin: "Fundamental", model: "Delay" },
  reverb: { plugin: "AgentRack", model: "ShimmerSpace" },
  scope: { plugin: "Fundamental", model: "Scope" },
  midi: { plugin: "Core", model: "MIDIToCVInterface" },
  output: { plugin: "Core", model: "AudioInterface2" },
  clock: { plugin: "AgentRack", model: "MasterClock" },
  euclid: { plugin: "AgentRack", model: "Euclidean" },
  wavefolder: { plugin: "AgentRack", model: "Wavefolder" },
  drum: { plugin: "AgentRack", model: "AnalogDrums" },
};

/** Exports current Agent Rack state as a VCV Rack v2 compatible JSON patch document. */
export function exportToVcvJson(state) {
  return {
    version: "2.5.2",
    format: "agent-rack-vcv-compat",
    generator: "Agent Rack by Agent One (AGPL-3.0-only)",
    name: state.patchName || "Untitled Agent Rack Patch",
    modules: state.modules.map((m) => {
      const mapping = AGENT_TYPE_TO_VCV[m.type] || { plugin: "AgentRack", model: m.type };
      return {
        id: m.id,
        plugin: mapping.plugin,
        model: mapping.model,
        agentRackType: m.type,
        version: "1.0.0",
        pos: [Math.round(m.hpX || 0), Math.round(m.row || 0)],
        params: (m.params || []).map((value, id) => ({ id, value })),
        // Per-module faceplate finish (Agent Rack only); VCV keeps module extras in `data`.
        ...(m.finish ? { data: { agentRackFinish: m.finish } } : {}),
      };
    }),
    cables: state.cables.map((c) => ({
      id: c.id,
      outputModuleId: c.srcModule,
      outputId: c.srcPort,
      inputModuleId: c.dstModule,
      inputId: c.dstPort,
      color: c.color || CABLE_PALETTE[0],
    })),
  };
}

/** Imports either an Agent Rack (.arack) JSON or a VCV Rack v2 JSON patch. */
export function importFromPatchJson(raw) {
  const doc = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!doc || typeof doc !== "object") {
    throw new Error("Invalid patch JSON document.");
  }

  const rawModules = Array.isArray(doc.modules) ? doc.modules : [];
  const rawCables = Array.isArray(doc.cables) ? doc.cables : [];

  const modules = [];
  const idSet = new Set();
  const rowCursor = [0, 0];

  for (const rm of rawModules) {
    let type = rm.agentRackType || rm.type;
    if (!type || !MODULE_SPECS[type]) {
      type = VCV_SLUG_TO_AGENT_TYPE[rm.model] || null;
    }
    if (!type || !MODULE_SPECS[type]) continue;
    const spec = MODULE_SPECS[type];
    const id = Number(rm.id) > 0 ? Math.floor(Number(rm.id)) : modules.length + 1;
    if (idSet.has(id)) continue;
    idSet.add(id);

    let row = 0;
    let hpX = 0;
    if (Array.isArray(rm.pos) && rm.pos.length >= 2) {
      hpX = Math.max(0, Math.round(Number(rm.pos[0]) || 0));
      row = Math.max(0, Math.min(2, Math.round(Number(rm.pos[1]) || 0)));
    } else if (typeof rm.row === "number" && typeof rm.hpX === "number") {
      row = Math.max(0, Math.min(2, Math.round(rm.row)));
      hpX = Math.max(0, Math.round(rm.hpX));
    } else {
      row = rowCursor[0] <= 84 ? 0 : 1;
      hpX = rowCursor[row];
      rowCursor[row] += spec.hp;
    }

    const params = defaultParamsFor(type);
    if (Array.isArray(rm.params)) {
      if (rm.params.length > 0 && typeof rm.params[0] === "object") {
        for (const entry of rm.params) {
          const idx = Number(entry.id);
          if (idx >= 0 && idx < params.length && Number.isFinite(Number(entry.value))) {
            params[idx] = Number(entry.value);
          }
        }
      } else {
        for (let i = 0; i < Math.min(params.length, rm.params.length); i++) {
          if (Number.isFinite(Number(rm.params[i]))) params[i] = Number(rm.params[i]);
        }
      }
    }

    const finishRaw = rm.data?.agentRackFinish ?? rm.finish;
    const finish = typeof finishRaw === "string" && /^[a-z][a-z0-9-]{1,23}$/.test(finishRaw) ? finishRaw : undefined;
    modules.push({ id, type, row, hpX, params, ...(finish ? { finish } : {}) });
  }

  const cables = [];
  let nextCableId = 1;
  for (const rc of rawCables) {
    const srcModule = Number(rc.srcModule ?? rc.outputModuleId);
    const dstModule = Number(rc.dstModule ?? rc.inputModuleId);
    const srcPort = Number(rc.srcPort ?? rc.outputId);
    const dstPort = Number(rc.dstPort ?? rc.inputId);
    if (!idSet.has(srcModule) || !idSet.has(dstModule)) continue;
    const srcSpec = MODULE_SPECS[modules.find((m) => m.id === srcModule)?.type];
    const dstSpec = MODULE_SPECS[modules.find((m) => m.id === dstModule)?.type];
    if (!srcSpec || !dstSpec) continue;
    if (srcPort < 0 || srcPort >= srcSpec.outputs.length) continue;
    if (dstPort < 0 || dstPort >= dstSpec.inputs.length) continue;

    cables.push({
      id: Number(rc.id) > 0 ? Math.floor(Number(rc.id)) : nextCableId++,
      srcModule,
      srcPort,
      dstModule,
      dstPort,
      color: rc.color || CABLE_PALETTE[cables.length % CABLE_PALETTE.length],
    });
  }

  return {
    patchName: doc.name || "Imported Patch",
    modules,
    cables,
    importedCount: modules.length,
    skippedCount: rawModules.length - modules.length,
    supportedTypes: MODULE_LIST.map((m) => m.type),
  };
}

/** Encodes stereo Float32 arrays into a standard 16-bit PCM WAV Blob. */
export function encodeStereoWav(left, right, sampleRate) {
  const numFrames = Math.min(left.length, right.length);
  const bytesPerSample = 2;
  const numChannels = 2;
  const dataBytes = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, Math.round(sampleRate), true);
  view.setUint32(28, Math.round(sampleRate) * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }
  return new Blob([buffer], { type: "audio/wav" });
}
