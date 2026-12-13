// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Clean-Room Sequencing, Modulation & Utility Powerhouses (Modules 42..45)
// [impl->req~ao-dec-1240~1]

use crate::dsp::{clamp_rail, sanitize, Rng, SchmittTrigger};
use crate::modules::{ModuleKind, MAX_INPUTS, MAX_OUTPUTS, MAX_PARAMS};

pub enum ModSeqState {
    /// Module 42: A1-ARP Smart Arpeggiator
    SmartArp {
        clk: SchmittTrigger,
        rst: SchmittTrigger,
        step: usize,
        dir: i32,
        trig_samples: u32,
        cur_voct: f32,
        rng: Rng,
    },
    /// Module 43: A1-SLOPE Dual Maths-Style Function Generator / Slew Limiter
    DualSlope {
        env_a: f32,
        env_b: f32,
        rise_a: bool,
        rise_b: bool,
        trig_a: SchmittTrigger,
        trig_b: SchmittTrigger,
        eor_a: u32,
        eoc_b: u32,
    },
    /// Module 44: A1-CLKDIV Clock Divider / Multiplier & Boolean Polyrhythm Logic
    ClockDiv {
        clk: SchmittTrigger,
        rst: SchmittTrigger,
        count: u32,
        samples_since: u32,
        last_period: u32,
        pulses: [u32; 6],
    },
    /// Module 45: A1-MATRIX 4x4 Attenuverter & CV Cross-Modulation Matrix
    CvMatrix,
}

const ARP_CHORDS: [[f32; 4]; 6] = [
    [0.0, 3.0, 7.0, 10.0],  // 0: Min7
    [0.0, 4.0, 7.0, 11.0],  // 1: Maj7
    [0.0, 3.0, 7.0, 12.0],  // 2: Minor
    [0.0, 4.0, 7.0, 12.0],  // 3: Major
    [0.0, 5.0, 7.0, 10.0],  // 4: Sus4 7
    [0.0, 3.0, 6.0, 10.0],  // 5: Half-Dim
];

impl ModSeqState {
    pub fn new(kind: ModuleKind, seed: u32, sr: f32, params: &mut [f32; MAX_PARAMS]) -> Option<Self> {
        match kind {
            ModuleKind::SmartArp => {
                params[0] = 0.0; // pattern (0=Up, 1=Down, 2=UpDown, 3=Random)
                params[1] = 0.0; // chord (0..5)
                params[2] = 2.0; // octaves (1..3)
                params[3] = 0.55; // gate len
                params[4] = 0.0; // root transpose st
                Some(Self::SmartArp {
                    clk: SchmittTrigger::default(),
                    rst: SchmittTrigger::default(),
                    step: 0,
                    dir: 1,
                    trig_samples: 0,
                    cur_voct: 0.0,
                    rng: Rng::new(seed ^ 0xA490),
                })
            }
            ModuleKind::DualSlope => {
                params[0] = 0.02; // A rise s
                params[1] = 0.28; // A fall s
                params[2] = 0.0; // A cycle toggle
                params[3] = 0.08; // B rise s
                params[4] = 0.45; // B fall s
                params[5] = 1.0; // B cycle toggle (free LFO by default)
                Some(Self::DualSlope {
                    env_a: 0.0,
                    env_b: 0.0,
                    rise_a: false,
                    rise_b: true,
                    trig_a: SchmittTrigger::default(),
                    trig_b: SchmittTrigger::default(),
                    eor_a: 0,
                    eoc_b: 0,
                })
            }
            ModuleKind::ClockDiv => {
                params[0] = 2.0; // Div A (1..16)
                params[1] = 3.0; // Div B (1..16)
                params[2] = 4.0; // Div C (1..16)
                params[3] = 7.0; // Div D (1..16)
                Some(Self::ClockDiv {
                    clk: SchmittTrigger::default(),
                    rst: SchmittTrigger::default(),
                    count: 0,
                    samples_since: 0,
                    last_period: (sr * 0.125) as u32,
                    pulses: [0; 6],
                })
            }
            ModuleKind::CvMatrix => {
                params[0] = 1.0; // ch1 attenuverter (-1..1)
                params[1] = 0.5; // ch2 attenuverter
                params[2] = -0.5; // ch3 attenuverter (inverted!)
                params[3] = 0.5; // ch4 attenuverter
                params[4] = 0.0; // offset A (-5..5V)
                params[5] = 0.0; // offset B (-5..5V)
                Some(Self::CvMatrix)
            }
            _ => None,
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn step(
        &mut self,
        p: &[f32; MAX_PARAMS],
        inp: &[f32; MAX_INPUTS],
        conn: &[bool; MAX_INPUTS],
        out: &mut [f32; MAX_OUTPUTS],
        tel: &mut [f32; 4],
        sr: f32,
        dt: f32,
    ) {
        match self {
            Self::SmartArp {
                clk,
                rst,
                step,
                dir,
                trig_samples,
                cur_voct,
                rng,
            } => {
                if conn[2] && rst.process(inp[2]) {
                    *step = 0;
                    *dir = 1;
                }
                let octs = p[2].round().clamp(1.0, 3.0) as usize;
                let total = 4 * octs;
                if clk.process(inp[0]) {
                    let mode = p[0].round().clamp(0.0, 3.0) as usize;
                    let chord = ARP_CHORDS[p[1].round().clamp(0.0, 5.0) as usize];
                    let root = (if conn[1] { inp[1] } else { 0.0 }) + p[4].clamp(-24.0, 24.0) / 12.0;

                    let idx = *step % total;
                    let note_i = idx % 4;
                    let oct = (idx / 4) as f32;
                    *cur_voct = root + (chord[note_i] / 12.0) + oct;
                    *trig_samples = (sr * (0.04 + p[3].clamp(0.05, 0.95) * 0.14)) as u32;

                    match mode {
                        0 => *step = (*step + 1) % total,
                        1 => *step = if *step == 0 { total - 1 } else { *step - 1 },
                        2 => {
                            let next = *step as i32 + *dir;
                            if next >= total as i32 {
                                *dir = -1;
                                *step = total.saturating_sub(2);
                            } else if next < 0 {
                                *dir = 1;
                                *step = 1.min(total - 1);
                            } else {
                                *step = next as usize;
                            }
                        }
                        _ => *step = (rng.next_u32() as usize) % total,
                    }
                }

                let gate = if *trig_samples > 0 {
                    *trig_samples -= 1;
                    10.0
                } else {
                    0.0
                };
                out[0] = clamp_rail(*cur_voct);
                out[1] = gate;
                out[2] = if *step % 4 == 0 && gate > 0.0 { 10.0 } else { 0.0 };
                tel[0] = *step as f32;
            }

            Self::DualSlope {
                env_a,
                env_b,
                rise_a,
                rise_b,
                trig_a,
                trig_b,
                eor_a,
                eoc_b,
            } => {
                // Channel A: Triggered or cycling function generator / slew limiter
                let ra = p[0].clamp(0.002, 4.0);
                let fa = p[1].clamp(0.002, 5.0);
                if conn[1] {
                    // Slew limiter mode on Signal In A
                    let target = (inp[1] * 0.1).clamp(-1.0, 1.0);
                    let rate = if target > *env_a { dt / ra } else { dt / fa };
                    *env_a = sanitize(*env_a + (target - *env_a).clamp(-rate, rate));
                } else {
                    if conn[0] && trig_a.process(inp[0]) {
                        *rise_a = true;
                    }
                    if p[2] >= 0.5 && !*rise_a && *env_a <= 0.001 {
                        *rise_a = true;
                    }
                    if *rise_a {
                        *env_a += dt / ra;
                        if *env_a >= 1.0 {
                            *env_a = 1.0;
                            *rise_a = false;
                            *eor_a = (sr * 0.006) as u32;
                        }
                    } else if *env_a > 0.0 {
                        *env_a = (*env_a - dt / fa).max(0.0);
                    }
                }

                // Channel B
                let rb = p[3].clamp(0.002, 4.0);
                let fb = p[4].clamp(0.002, 5.0);
                if conn[2] && trig_b.process(inp[2]) {
                    *rise_b = true;
                }
                if p[5] >= 0.5 && !*rise_b && *env_b <= 0.001 {
                    *rise_b = true;
                }
                if *rise_b {
                    *env_b += dt / rb;
                    if *env_b >= 1.0 {
                        *env_b = 1.0;
                        *rise_b = false;
                    }
                } else if *env_b > 0.0 {
                    *env_b = (*env_b - dt / fb).max(0.0);
                    if *env_b <= 0.0001 {
                        *eoc_b = (sr * 0.006) as u32;
                    }
                }

                let a_v = *env_a * 10.0;
                let b_v = *env_b * 10.0;
                out[0] = clamp_rail(a_v);
                out[1] = clamp_rail(b_v);
                out[2] = clamp_rail((a_v + b_v) * 0.5);
                out[3] = clamp_rail(a_v - b_v);
                out[4] = if *eor_a > 0 { *eor_a -= 1; 10.0 } else { 0.0 };
                out[5] = if *eoc_b > 0 { *eoc_b -= 1; 10.0 } else { 0.0 };
                tel[0] = *env_a;
                tel[1] = *env_b;
            }

            Self::ClockDiv {
                clk,
                rst,
                count,
                samples_since,
                last_period,
                pulses,
            } => {
                *samples_since = samples_since.saturating_add(1);
                if conn[1] && rst.process(inp[1]) {
                    *count = 0;
                }
                let p_len = (sr * 0.008) as u32;
                let divs = [
                    p[0].round().clamp(1.0, 16.0) as u32,
                    p[1].round().clamp(1.0, 16.0) as u32,
                    p[2].round().clamp(1.0, 16.0) as u32,
                    p[3].round().clamp(1.0, 16.0) as u32,
                ];
                if clk.process(inp[0]) {
                    if *samples_since > 64 && *samples_since < (sr * 4.0) as u32 {
                        *last_period = *samples_since;
                    }
                    *samples_since = 0;
                    for i in 0..4 {
                        if *count % divs[i] == 0 {
                            pulses[i] = p_len;
                        }
                    }
                    pulses[4] = p_len; // x2 tick 1
                    *count = count.wrapping_add(1);
                } else if *samples_since == (*last_period / 2).max(16) {
                    pulses[4] = p_len; // x2 midpoint tick
                }

                // Boolean XOR between Div A & Div B for instant syncopated polyrhythms!
                let a_hi = pulses[0] > 0;
                let b_hi = pulses[1] > 0;
                if a_hi ^ b_hi {
                    pulses[5] = pulses[5].max(2);
                }

                for i in 0..6 {
                    out[i] = if pulses[i] > 0 {
                        pulses[i] -= 1;
                        10.0
                    } else {
                        0.0
                    };
                }
                tel[0] = (*count % 16) as f32;
            }

            Self::CvMatrix => {
                let c1 = inp[0] * p[0].clamp(-1.0, 1.0);
                let c2 = inp[1] * p[1].clamp(-1.0, 1.0);
                let c3 = inp[2] * p[2].clamp(-1.0, 1.0);
                let c4 = inp[3] * p[3].clamp(-1.0, 1.0);
                let off_a = p[4].clamp(-5.0, 5.0);
                let off_b = p[5].clamp(-5.0, 5.0);

                out[0] = clamp_rail(c1 + off_a);
                out[1] = clamp_rail(c2 + off_b);
                out[2] = clamp_rail(c1 + c2 + c3 + c4 + off_a);
                out[3] = clamp_rail((c1 - c2) + (c3 - c4) + off_b);
                tel[0] = (out[2] * 0.1).clamp(-1.0, 1.0);
            }
        }
    }
}
