// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack AudioWorkletProcessor — hosts agent-rack-engine.wasm on the dedicated audio thread.
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

class AgentRackWorkletProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.wasm = null;
    this.memory = null;
    this.ready = false;
    this.moduleSlots = new Map(); // moduleId -> slotIndex
    this.telemetryCounter = 0;
    this.dspAvg = 0;
    this.recording = false;
    this.recChunksL = [];
    this.recChunksR = [];
    this.recSamples = 0;
    this.maxRecSamples = Math.floor(sampleRate * 180); // 3 min safety cap

    this.port.onmessage = (ev) => this.handleMessage(ev.data);

    const wasmBytes = options?.processorOptions?.wasmBytes;
    if (wasmBytes) {
      this.initWasm(wasmBytes);
    }
  }

  async initWasm(wasmBytes) {
    try {
      const { instance } = await WebAssembly.instantiate(wasmBytes, {});
      this.wasm = instance.exports;
      this.memory = this.wasm.memory;
      this.wasm.rack_init(sampleRate);
      this.ready = true;
      this.port.postMessage({ type: "ready", sampleRate });
    } catch (err) {
      this.port.postMessage({
        type: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  handleMessage(msg) {
    if (!msg || typeof msg !== "object") return;
    if (msg.type === "init_wasm" && msg.wasmBytes) {
      this.initWasm(msg.wasmBytes);
      return;
    }
    if (!this.ready || !this.wasm) return;

    switch (msg.type) {
      case "sync_graph": {
        this.wasm.rack_reset();
        this.moduleSlots.clear();
        for (const m of msg.modules || []) {
          const slot = this.wasm.rack_add_module(m.id >>> 0, m.kind >>> 0);
          if (slot >= 0) {
            this.moduleSlots.set(m.id >>> 0, slot);
            if (Array.isArray(m.params)) {
              for (let i = 0; i < m.params.length; i++) {
                this.wasm.rack_set_param(m.id >>> 0, i >>> 0, Number(m.params[i]) || 0);
              }
            }
          }
        }
        for (const c of msg.cables || []) {
          this.wasm.rack_add_cable(
            c.id >>> 0,
            c.srcModule >>> 0,
            c.srcPort >>> 0,
            c.dstModule >>> 0,
            c.dstPort >>> 0
          );
        }
        break;
      }
      case "add_module": {
        const slot = this.wasm.rack_add_module(msg.id >>> 0, msg.kind >>> 0);
        if (slot >= 0) {
          this.moduleSlots.set(msg.id >>> 0, slot);
          if (Array.isArray(msg.params)) {
            for (let i = 0; i < msg.params.length; i++) {
              this.wasm.rack_set_param(msg.id >>> 0, i >>> 0, Number(msg.params[i]) || 0);
            }
          }
        }
        break;
      }
      case "remove_module": {
        this.wasm.rack_remove_module(msg.id >>> 0);
        this.moduleSlots.delete(msg.id >>> 0);
        break;
      }
      case "set_param": {
        this.wasm.rack_set_param(msg.id >>> 0, msg.param >>> 0, Number(msg.value) || 0);
        break;
      }
      case "add_cable": {
        this.wasm.rack_add_cable(
          msg.id >>> 0,
          msg.srcModule >>> 0,
          msg.srcPort >>> 0,
          msg.dstModule >>> 0,
          msg.dstPort >>> 0
        );
        break;
      }
      case "remove_cable": {
        this.wasm.rack_remove_cable(msg.id >>> 0);
        break;
      }
      case "clear_cables": {
        this.wasm.rack_clear_cables();
        break;
      }
      case "midi_note_on": {
        this.wasm.rack_midi_note_on(msg.note | 0, Number(msg.velocity ?? 0.9));
        break;
      }
      case "midi_note_off": {
        this.wasm.rack_midi_note_off(msg.note | 0);
        break;
      }
      case "load_eprom": {
        if (msg.bytes && this.wasm.rack_eprom_staging_ptr && this.wasm.rack_load_eprom) {
          const src = msg.bytes instanceof Uint8Array ? msg.bytes : new Uint8Array(msg.bytes);
          const cap = this.wasm.rack_eprom_staging_cap ? this.wasm.rack_eprom_staging_cap() : 65536;
          const len = Math.min(src.length, cap);
          const ptr = this.wasm.rack_eprom_staging_ptr();
          new Uint8Array(this.memory.buffer, ptr, len).set(src.subarray(0, len));
          this.wasm.rack_load_eprom(msg.id >>> 0, len >>> 0, (msg.format ?? 0) >>> 0);
        }
        break;
      }
      case "start_record": {
        this.recChunksL = [];
        this.recChunksR = [];
        this.recSamples = 0;
        this.recording = true;
        break;
      }
      case "stop_record": {
        this.recording = false;
        const total = this.recSamples;
        const mergedL = new Float32Array(total);
        const mergedR = new Float32Array(total);
        let offset = 0;
        for (let i = 0; i < this.recChunksL.length; i++) {
          mergedL.set(this.recChunksL[i], offset);
          mergedR.set(this.recChunksR[i], offset);
          offset += this.recChunksL[i].length;
        }
        this.recChunksL = [];
        this.recChunksR = [];
        this.recSamples = 0;
        this.port.postMessage(
          { type: "recording_complete", sampleRate, left: mergedL, right: mergedR },
          [mergedL.buffer, mergedR.buffer]
        );
        break;
      }
    }
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const chL = out[0];
    const chR = out[1] || out[0];
    const frames = chL.length;

    if (!this.ready || !this.wasm || !this.memory) {
      chL.fill(0);
      if (chR !== chL) chR.fill(0);
      return true;
    }

    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    this.wasm.rack_process(frames >>> 0);
    const t1 = typeof performance !== "undefined" ? performance.now() : 0;

    const budgetMs = (frames / sampleRate) * 1000;
    const load = budgetMs > 0 ? Math.min(1, Math.max(0, (t1 - t0) / budgetMs)) : 0;
    this.dspAvg = this.dspAvg * 0.92 + load * 0.08;

    const ptrL = this.wasm.rack_out_l_ptr();
    const ptrR = this.wasm.rack_out_r_ptr();
    const viewL = new Float32Array(this.memory.buffer, ptrL, frames);
    const viewR = new Float32Array(this.memory.buffer, ptrR, frames);

    chL.set(viewL);
    if (chR !== chL) chR.set(viewR);

    if (this.recording) {
      if (this.recSamples + frames <= this.maxRecSamples) {
        this.recChunksL.push(new Float32Array(viewL));
        this.recChunksR.push(new Float32Array(viewR));
        this.recSamples += frames;
      } else {
        this.handleMessage({ type: "stop_record" });
      }
    }

    // Push ~45 fps telemetry frames (every 8 render quanta @ 48 kHz = ~21ms)
    this.telemetryCounter++;
    if (this.telemetryCounter >= 8) {
      this.telemetryCounter = 0;
      const scopePtr = this.wasm.rack_scope_ptr();
      const scopeCopy = new Float32Array(512);
      scopeCopy.set(new Float32Array(this.memory.buffer, scopePtr, 512));

      const telPtr = this.wasm.rack_telemetry_ptr();
      const telView = new Float32Array(this.memory.buffer, telPtr, 256);
      const modulesTel = {};
      for (const [id, slot] of this.moduleSlots.entries()) {
        const base = slot * 4;
        modulesTel[id] = [
          telView[base],
          telView[base + 1],
          telView[base + 2],
          telView[base + 3],
        ];
      }

      this.port.postMessage(
        {
          type: "telemetry",
          meterL: this.wasm.rack_meter_l(),
          meterR: this.wasm.rack_meter_r(),
          limiterGR: this.wasm.rack_limiter_gr(),
          dspLoad: this.dspAvg,
          recording: this.recording,
          recSeconds: this.recSamples / sampleRate,
          scope: scopeCopy,
          modules: modulesTel,
        },
        [scopeCopy.buffer]
      );
    }

    return true;
  }
}

registerProcessor("agent-rack-processor", AgentRackWorkletProcessor);
