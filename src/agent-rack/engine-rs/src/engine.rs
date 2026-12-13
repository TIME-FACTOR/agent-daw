// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Graph Engine — 1-sample-delay cable propagation (VCV Rack v2 semantics),
// zero heap allocation during process(), bounded pools for duress safety.
// [impl->req~ao-dec-1225~1]

use crate::dsp::{clamp_rail, fast_tanh, sanitize};
use crate::eprom::{EpromFormat, MAX_EPROM_BYTES};
use crate::modules::{
    ModuleKind, ModuleSlot, ModuleState, MAX_INPUTS, MAX_OUTPUTS, MAX_PARAMS, SCOPE_SAMPLES,
};

pub const MAX_MODULES: usize = 64;
pub const MAX_CABLES: usize = 256;
pub const MAX_BLOCK_FRAMES: usize = 1024;

#[derive(Clone, Copy, Default)]
pub struct Cable {
    pub active: bool,
    pub id: u32,
    pub src_slot: usize,
    pub src_port: usize,
    pub dst_slot: usize,
    pub dst_port: usize,
}

pub struct RackEngine {
    pub sample_rate: f32,
    pub modules: Vec<ModuleSlot>,
    pub cables: Vec<Cable>,
    pub out_l: [f32; MAX_BLOCK_FRAMES],
    pub out_r: [f32; MAX_BLOCK_FRAMES],
    /// Exported interleaved scope frame: ch1[256] followed by ch2[256] (512 floats total).
    pub scope_buf: [f32; SCOPE_SAMPLES * 2],
    /// Exported telemetry: MAX_MODULES * 4 floats.
    pub telemetry_buf: [f32; MAX_MODULES * 4],
    pub master_meter_l: f32,
    pub master_meter_r: f32,
    pub master_limiter_gr: f32,
    /// Fixed staging buffer for WASM EPROM byte transfers from the JS AudioWorklet host.
    pub eprom_staging: Vec<u8>,
}

impl RackEngine {
    pub fn new(sample_rate: f32) -> Self {
        let mut modules = Vec::with_capacity(MAX_MODULES);
        for _ in 0..MAX_MODULES {
            modules.push(ModuleSlot::empty());
        }
        Self {
            sample_rate: sample_rate.clamp(8000.0, 192_000.0),
            modules,
            cables: vec![Cable::default(); MAX_CABLES],
            out_l: [0.0; MAX_BLOCK_FRAMES],
            out_r: [0.0; MAX_BLOCK_FRAMES],
            scope_buf: [0.0; SCOPE_SAMPLES * 2],
            telemetry_buf: [0.0; MAX_MODULES * 4],
            master_meter_l: 0.0,
            master_meter_r: 0.0,
            master_limiter_gr: 0.0,
            eprom_staging: vec![0u8; MAX_EPROM_BYTES],
        }
    }

    pub fn load_eprom_from_staging(&mut self, module_id: u32, len: usize, format_u32: u32) -> i32 {
        let clamped = len.min(self.eprom_staging.len());
        if clamped == 0 {
            return -1;
        }
        let Some(slot) = self.find_slot(module_id) else {
            return -2;
        };
        let fmt = EpromFormat::from_u32(format_u32);
        let copy = self.eprom_staging[..clamped].to_vec();
        if self.modules[slot].load_eprom_bytes(&copy, fmt) {
            clamped as i32
        } else {
            -3
        }
    }

    pub fn set_sample_rate(&mut self, sr: f32) {
        self.sample_rate = sr.clamp(8000.0, 192_000.0);
    }

    pub fn clear(&mut self) {
        for m in &mut self.modules {
            *m = ModuleSlot::empty();
        }
        for c in &mut self.cables {
            *c = Cable::default();
        }
        self.out_l.fill(0.0);
        self.out_r.fill(0.0);
        self.scope_buf.fill(0.0);
        self.telemetry_buf.fill(0.0);
        self.master_meter_l = 0.0;
        self.master_meter_r = 0.0;
        self.master_limiter_gr = 0.0;
    }

    fn find_slot(&self, id: u32) -> Option<usize> {
        self.modules.iter().position(|m| m.active && m.id == id)
    }

    pub fn add_module(&mut self, id: u32, kind_u32: u32) -> i32 {
        let Some(kind) = ModuleKind::from_u32(kind_u32) else {
            return -1;
        };
        if let Some(existing) = self.find_slot(id) {
            self.modules[existing] = ModuleSlot::new(id, kind, self.sample_rate);
            self.rebuild_input_connected();
            return existing as i32;
        }
        let Some(slot) = self.modules.iter().position(|m| !m.active) else {
            return -2;
        };
        self.modules[slot] = ModuleSlot::new(id, kind, self.sample_rate);
        slot as i32
    }

    pub fn remove_module(&mut self, id: u32) -> bool {
        let Some(slot) = self.find_slot(id) else {
            return false;
        };
        for c in &mut self.cables {
            if c.active && (c.src_slot == slot || c.dst_slot == slot) {
                *c = Cable::default();
            }
        }
        self.modules[slot] = ModuleSlot::empty();
        self.rebuild_input_connected();
        true
    }

    pub fn set_param(&mut self, id: u32, param_idx: u32, value: f32) -> bool {
        let idx = param_idx as usize;
        if idx >= MAX_PARAMS {
            return false;
        }
        let Some(slot) = self.find_slot(id) else {
            return false;
        };
        self.modules[slot].params[idx] = sanitize(value);
        true
    }

    pub fn get_param(&self, id: u32, param_idx: u32) -> f32 {
        let idx = param_idx as usize;
        if idx >= MAX_PARAMS {
            return 0.0;
        }
        let Some(slot) = self.find_slot(id) else {
            return 0.0;
        };
        self.modules[slot].params[idx]
    }

    pub fn add_cable(
        &mut self,
        cable_id: u32,
        src_module_id: u32,
        src_port: u32,
        dst_module_id: u32,
        dst_port: u32,
    ) -> i32 {
        let (Some(src_slot), Some(dst_slot)) =
            (self.find_slot(src_module_id), self.find_slot(dst_module_id))
        else {
            return -1;
        };
        let sp = src_port as usize;
        let dp = dst_port as usize;
        if sp >= MAX_OUTPUTS || dp >= MAX_INPUTS {
            return -2;
        }
        // Replace existing cable with same id, or use first free slot
        let idx = if let Some(pos) = self.cables.iter().position(|c| c.active && c.id == cable_id) {
            pos
        } else if let Some(pos) = self.cables.iter().position(|c| !c.active) {
            pos
        } else {
            return -3;
        };
        self.cables[idx] = Cable {
            active: true,
            id: cable_id,
            src_slot,
            src_port: sp,
            dst_slot,
            dst_port: dp,
        };
        self.rebuild_input_connected();
        idx as i32
    }

    pub fn remove_cable(&mut self, cable_id: u32) -> bool {
        let Some(pos) = self.cables.iter().position(|c| c.active && c.id == cable_id) else {
            return false;
        };
        self.cables[pos] = Cable::default();
        self.rebuild_input_connected();
        true
    }

    pub fn clear_cables(&mut self) {
        for c in &mut self.cables {
            *c = Cable::default();
        }
        self.rebuild_input_connected();
    }

    pub fn midi_note_on(&mut self, note: i32, velocity: f32) {
        let sr = self.sample_rate;
        for m in &mut self.modules {
            if m.active && m.kind == ModuleKind::MidiCv {
                m.midi_note_on(note, velocity, sr);
            }
        }
    }

    pub fn midi_note_off(&mut self, note: i32) {
        for m in &mut self.modules {
            if m.active && m.kind == ModuleKind::MidiCv {
                m.midi_note_off(note);
            }
        }
    }

    fn rebuild_input_connected(&mut self) {
        for m in &mut self.modules {
            m.input_connected.fill(false);
        }
        for c in &self.cables {
            if c.active && c.dst_slot < MAX_MODULES && c.dst_port < MAX_INPUTS {
                self.modules[c.dst_slot].input_connected[c.dst_port] = true;
            }
        }
    }

    pub fn process_block(&mut self, frames: usize) {
        let n = frames.min(MAX_BLOCK_FRAMES);
        let sr = self.sample_rate;
        let dt = 1.0 / sr;

        for frame in 0..n {
            // 1. Clear module input accumulators
            for m in &mut self.modules {
                if m.active {
                    m.inputs.fill(0.0);
                }
            }

            // 2. Propagate cables (1-sample delay double buffer — supports arbitrary feedback loops!)
            for c in &self.cables {
                if !c.active {
                    continue;
                }
                let v = self.modules[c.src_slot].outputs[c.src_port];
                let acc = self.modules[c.dst_slot].inputs[c.dst_port] + v;
                self.modules[c.dst_slot].inputs[c.dst_port] = clamp_rail(acc);
            }

            // 3. Step every active module
            let mut master = (0.0_f32, 0.0_f32);
            for m in &mut self.modules {
                if m.active {
                    m.step(sr, dt, &mut master);
                }
            }

            // 4. Commit next_outputs -> outputs
            for m in &mut self.modules {
                if m.active {
                    m.outputs = m.next_outputs;
                }
            }

            // 5. Final hard master bus safety envelope
            self.out_l[frame] = fast_tanh(sanitize(master.0)).clamp(-0.99, 0.99);
            self.out_r[frame] = fast_tanh(sanitize(master.1)).clamp(-0.99, 0.99);
        }

        // Export telemetry + first active Scope snapshot for 60fps UI canvas
        let mut ml = 0.0_f32;
        let mut mr = 0.0_f32;
        let mut gr = 0.0_f32;
        let mut copied_scope = false;
        for (slot_idx, m) in self.modules.iter().enumerate() {
            let base = slot_idx * 4;
            if m.active {
                self.telemetry_buf[base..base + 4].copy_from_slice(&m.telemetry);
                if m.kind == ModuleKind::AudioOut {
                    ml = ml.max(m.telemetry[0]);
                    mr = mr.max(m.telemetry[1]);
                    gr = gr.max(m.telemetry[2]);
                }
                if !copied_scope {
                    if let ModuleState::Scope {
                        buf_ch1, buf_ch2, ..
                    } = &m.state
                    {
                        self.scope_buf[..SCOPE_SAMPLES].copy_from_slice(buf_ch1);
                        self.scope_buf[SCOPE_SAMPLES..].copy_from_slice(buf_ch2);
                        copied_scope = true;
                    }
                }
            } else {
                self.telemetry_buf[base..base + 4].fill(0.0);
            }
        }
        self.master_meter_l = ml;
        self.master_meter_r = mr;
        self.master_limiter_gr = gr;
    }

    pub fn module_telemetry(&self, id: u32, channel: u32) -> f32 {
        let ch = channel as usize;
        if ch >= 4 {
            return 0.0;
        }
        self.find_slot(id)
            .map(|slot| self.modules[slot].telemetry[ch])
            .unwrap_or(0.0)
    }
}
