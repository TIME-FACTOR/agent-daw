// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack WebAudio + AudioWorklet + WebMIDI Host
// Hosts agent-rack-engine.wasm on the real-time audio thread with zero GC overhead.
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

import { MODULE_SPECS } from "./modules-spec.js";
import { encodeStereoWav } from "./vcv-compat.js";

export class AgentRackAudioHost {
  constructor({ onTelemetry, onStatus, onRecordingComplete, onMidiStatus }) {
    this.onTelemetry = onTelemetry;
    this.onStatus = onStatus;
    this.onRecordingComplete = onRecordingComplete;
    this.onMidiStatus = onMidiStatus;

    this.ctx = null;
    this.node = null;
    this.wasmBytes = null;
    this.ready = false;
    this.running = false;
    this.sampleRate = 48000;
    this.pendingGraph = null;
    this.midiDevices = [];
  }

  async ensureStarted(graphSnapshot) {
    if (graphSnapshot) this.pendingGraph = graphSnapshot;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: "interactive" });
      this.sampleRate = this.ctx.sampleRate || 48000;
    }

    if (this.ctx.state === "suspended") {
      await this.ctx.resume();
    }

    if (!this.node) {
      this.onStatus?.("Loading DSP engine…");
      if (!this.wasmBytes) {
        const res = await fetch("./engine/agent-rack-engine.wasm", { cache: "no-cache" });
        if (!res.ok) throw new Error(`Failed to fetch DSP WASM (${res.status})`);
        this.wasmBytes = await res.arrayBuffer();
      }

      await this.ctx.audioWorklet.addModule("./engine/worklet.js");
      this.node = new AudioWorkletNode(this.ctx, "agent-rack-processor", {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: {
          wasmBytes: this.wasmBytes.slice(0),
        },
      });

      this.node.port.onmessage = (ev) => this.handleWorkletMessage(ev.data);
      this.node.connect(this.ctx.destination);
    }

    this.running = this.ctx.state === "running";
    if (this.ready && this.pendingGraph) {
      this.syncGraph(this.pendingGraph);
    }
    this.initWebMidi();
    return this.running;
  }

  async suspend() {
    if (this.ctx && this.ctx.state === "running") {
      await this.ctx.suspend();
    }
    this.running = false;
    this.onStatus?.("Audio paused");
  }

  handleWorkletMessage(msg) {
    if (!msg) return;
    if (msg.type === "ready") {
      this.ready = true;
      this.sampleRate = msg.sampleRate || this.sampleRate;
      this.onStatus?.(`Engine live · ${(this.sampleRate / 1000).toFixed(1)} kHz`);
      if (this.pendingGraph) {
        this.syncGraph(this.pendingGraph);
      }
      return;
    }
    if (msg.type === "error") {
      this.onStatus?.(`DSP error: ${msg.message}`);
      return;
    }
    if (msg.type === "telemetry") {
      this.onTelemetry?.(msg);
      return;
    }
    if (msg.type === "recording_complete") {
      const wavBlob = encodeStereoWav(msg.left, msg.right, msg.sampleRate || this.sampleRate);
      this.onRecordingComplete?.(wavBlob, msg.left.length / (msg.sampleRate || this.sampleRate));
    }
  }

  post(payload) {
    if (!this.node || !this.ready) return;
    this.node.port.postMessage(payload);
  }

  syncGraph(state) {
    this.pendingGraph = state;
    if (!this.ready) return;
    this.post({
      type: "sync_graph",
      modules: state.modules.map((m) => ({
        id: m.id,
        kind: MODULE_SPECS[m.type]?.kind ?? 0,
        params: m.params,
      })),
      cables: state.cables.map((c) => ({
        id: c.id,
        srcModule: c.srcModule,
        srcPort: c.srcPort,
        dstModule: c.dstModule,
        dstPort: c.dstPort,
      })),
    });
  }

  addModule(m) {
    const kind = MODULE_SPECS[m.type]?.kind;
    if (kind === undefined) return;
    this.post({ type: "add_module", id: m.id, kind, params: m.params });
  }

  removeModule(id) {
    this.post({ type: "remove_module", id });
  }

  setParam(id, param, value) {
    this.post({ type: "set_param", id, param, value });
  }

  addCable(c) {
    this.post({
      type: "add_cable",
      id: c.id,
      srcModule: c.srcModule,
      srcPort: c.srcPort,
      dstModule: c.dstModule,
      dstPort: c.dstPort,
    });
  }

  removeCable(id) {
    this.post({ type: "remove_cable", id });
  }

  clearCables() {
    this.post({ type: "clear_cables" });
  }

  midiNoteOn(note, velocity = 0.9) {
    this.post({ type: "midi_note_on", note, velocity });
  }

  midiNoteOff(note) {
    this.post({ type: "midi_note_off", note });
  }

  loadEprom(id, bytes, format = 0) {
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    this.post({ type: "load_eprom", id, bytes: arr, format });
  }

  startRecording() {
    this.post({ type: "start_record" });
  }

  stopRecording() {
    this.post({ type: "stop_record" });
  }

  async initWebMidi() {
    if (this._midiInited || typeof navigator.requestMIDIAccess !== "function") return;
    this._midiInited = true;
    try {
      const access = await navigator.requestMIDIAccess();
      const bindInputs = () => {
        this.midiDevices = [];
        for (const input of access.inputs.values()) {
          this.midiDevices.push(input.name || "MIDI Device");
          input.onmidimessage = (ev) => {
            const [status, data1, data2] = ev.data;
            const cmd = status & 0xf0;
            if (cmd === 0x90 && data2 > 0) {
              this.midiNoteOn(data1, data2 / 127);
            } else if (cmd === 0x80 || (cmd === 0x90 && data2 === 0)) {
              this.midiNoteOff(data1);
            }
          };
        }
        this.onMidiStatus?.(this.midiDevices);
      };
      bindInputs();
      access.onstatechange = bindInputs;
    } catch {
      this.onMidiStatus?.([]);
    }
  }
}
