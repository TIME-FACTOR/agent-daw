// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Clean-Room Pro Filters, Space & Club FX (Modules 31..41)
// 100% original clean-room AGPL-3.0 DSP math — zero heap allocation in step().
// [impl->req~ao-dec-1240~1]

use crate::dsp::{
    clamp_rail, fast_tanh, sanitize, voct_to_hz, DelayLine, OnePoleLp, SchmittTrigger, TWO_PI,
};
use crate::modules::{ModuleKind, MAX_INPUTS, MAX_OUTPUTS, MAX_PARAMS};

pub enum FxFilterState {
    /// Module 31: A1-SVF 12 dB Multimode State-Variable Filter (LP / BP / HP / Notch)
    SvfFilter { ic1: f32, ic2: f32 },
    /// Module 32: A1-FORMANT 3-Band Vowel / Talkbox / Choir Formant Filter
    FormantFilter {
        ic1: [f32; 3],
        ic2: [f32; 3],
    },
    /// Module 33: A1-COMB 1 V/oct Tuned Comb Resonator & Jet Flanger
    CombRes {
        dl: DelayLine,
        lp: OnePoleLp,
        lfo_ph: f32,
    },
    /// Module 34: A1-CLOUD Live Granular Texture & Freeze Processor
    GranularCloud {
        buf_l: Vec<f32>,
        buf_r: Vec<f32>,
        write_pos: usize,
        grain_pos: [f32; 4],
        grain_phase: [f32; 4],
        grain_len: [f32; 4],
        freeze_trig: SchmittTrigger,
        frozen: bool,
    },
    /// Module 35: A1-CHORUS Stereo BBD Dimension Chorus & Ensemble
    BbdChorus {
        dl_l: DelayLine,
        dl_r: DelayLine,
        ph1: f32,
        ph2: f32,
    },
    /// Module 36: A1-PHASER 12-Stage Stereo Analog Phaser
    Phaser12 {
        ap_l: [f32; 12],
        ap_r: [f32; 12],
        fb_l: f32,
        fb_r: f32,
        lfo_ph: f32,
    },
    /// Module 37: A1-DIST Multi-Mode Saturation, Fuzz & Bit/Rate Crusher
    MultiDist {
        hold_l: f32,
        hold_r: f32,
        hold_cnt: f32,
        tone_l: OnePoleLp,
        tone_r: OnePoleLp,
    },
    /// Module 38: A1-COMP Stereo Bus Compressor with True External Sidechain Input
    SidechainComp {
        env: f32,
        gr: f32,
    },
    /// Module 39: A1-EQ3 3-Band Full-Kill DJ / Studio Isolator EQ
    EqIsolator {
        lo_l: OnePoleLp,
        lo_r: OnePoleLp,
        hi_l: OnePoleLp,
        hi_r: OnePoleLp,
    },
    /// Module 40: A1-LOOPER Live Beat-Repeat Stutter & Reverse Micro-Looper
    MicroLooper {
        buf_l: Vec<f32>,
        buf_r: Vec<f32>,
        write_pos: usize,
        read_pos: f32,
        loop_start: usize,
        loop_len: usize,
        stutter_trig: SchmittTrigger,
        stuttering: bool,
    },
    /// Module 41: A1-SPACE 5-Mode Classic 80s/90s Algorithmic Studio Reverb (Plate, Hall, Gated, Reverse, Cavern)
    StudioSpace {
        lines: [DelayLine; 4],
        lps: [OnePoleLp; 4],
        gate_env: f32,
        lfo_ph: f32,
    },
}

// Clean-room vocal formant center frequencies (Hz) for A, E, I, O, U
const VOWEL_F1: [f32; 5] = [730.0, 530.0, 270.0, 570.0, 300.0];
const VOWEL_F2: [f32; 5] = [1090.0, 1840.0, 2290.0, 840.0, 870.0];
const VOWEL_F3: [f32; 5] = [2440.0, 2480.0, 3010.0, 2410.0, 2240.0];

impl FxFilterState {
    pub fn new(kind: ModuleKind, _seed: u32, sr: f32, params: &mut [f32; MAX_PARAMS]) -> Option<Self> {
        match kind {
            ModuleKind::SvfFilter => {
                params[0] = 1600.0; // cutoff Hz
                params[1] = 0.35; // resonance 0..0.98
                params[2] = 1.2; // drive 0.5..4
                params[3] = 0.5; // cv amt
                Some(Self::SvfFilter { ic1: 0.0, ic2: 0.0 })
            }
            ModuleKind::FormantFilter => {
                params[0] = 0.2; // vowel morph 0..4 (A-E-I-O-U)
                params[1] = 0.0; // shift -1..1 (gender)
                params[2] = 0.72; // resonance 0.1..0.96
                params[3] = 0.85; // wet mix
                Some(Self::FormantFilter {
                    ic1: [0.0; 3],
                    ic2: [0.0; 3],
                })
            }
            ModuleKind::CombRes => {
                params[0] = -12.0; // tune st
                params[1] = 0.72; // feedback -0.96..0.96
                params[2] = 0.55; // damping 0..1
                params[3] = 0.25; // flanger lfo depth
                params[4] = 0.35; // flanger rate Hz
                params[5] = 0.75; // mix
                Some(Self::CombRes {
                    dl: DelayLine::new(4096),
                    lp: OnePoleLp::default(),
                    lfo_ph: 0.0,
                })
            }
            ModuleKind::GranularCloud => {
                params[0] = 0.35; // position 0..1
                params[1] = 0.35; // grain size 0.05..1
                params[2] = 0.0; // pitch st -12..12
                params[3] = 0.65; // density / scatter
                params[4] = 0.0; // freeze toggle
                params[5] = 0.55; // wet mix
                let len = (sr as usize).clamp(16384, 65536).next_power_of_two();
                Some(Self::GranularCloud {
                    buf_l: vec![0.0; len],
                    buf_r: vec![0.0; len],
                    write_pos: 0,
                    grain_pos: [0.0, 2000.0, 4000.0, 6000.0],
                    grain_phase: [0.0, 0.25, 0.5, 0.75],
                    grain_len: [3200.0; 4],
                    freeze_trig: SchmittTrigger::default(),
                    frozen: false,
                })
            }
            ModuleKind::BbdChorus => {
                params[0] = 0.55; // rate Hz
                params[1] = 0.55; // depth 0..1
                params[2] = 0.75; // stereo width
                params[3] = 0.5; // mix
                Some(Self::BbdChorus {
                    dl_l: DelayLine::new(4096),
                    dl_r: DelayLine::new(4096),
                    ph1: 0.0,
                    ph2: 0.33,
                })
            }
            ModuleKind::Phaser12 => {
                params[0] = 0.42; // rate Hz
                params[1] = 0.65; // depth 0..1
                params[2] = 0.55; // feedback -0.9..0.9
                params[3] = 750.0; // center Hz
                params[4] = 0.6; // mix
                Some(Self::Phaser12 {
                    ap_l: [0.0; 12],
                    ap_r: [0.0; 12],
                    fb_l: 0.0,
                    fb_r: 0.0,
                    lfo_ph: 0.0,
                })
            }
            ModuleKind::MultiDist => {
                params[0] = 0.0; // mode (0=Tape, 1=Tube, 2=Fuzz, 3=Rectify, 4=Bitcrush, 5=SampleCrush)
                params[1] = 0.45; // drive / crush 0..1
                params[2] = 0.65; // tone 0..1
                params[3] = 0.75; // mix 0..1
                Some(Self::MultiDist {
                    hold_l: 0.0,
                    hold_r: 0.0,
                    hold_cnt: 0.0,
                    tone_l: OnePoleLp::default(),
                    tone_r: OnePoleLp::default(),
                })
            }
            ModuleKind::SidechainComp => {
                params[0] = -14.0; // threshold dB (-36..0)
                params[1] = 6.0; // ratio (1..20)
                params[2] = 0.008; // attack s
                params[3] = 0.14; // release s
                params[4] = 3.0; // makeup dB (0..18)
                params[5] = 0.85; // mix 0..1
                Some(Self::SidechainComp { env: 0.0, gr: 0.0 })
            }
            ModuleKind::EqIsolator => {
                params[0] = 1.0; // low gain (0..2, 0=full kill)
                params[1] = 1.0; // mid gain (0..2)
                params[2] = 1.0; // high gain (0..2)
                params[3] = 280.0; // low xover Hz
                params[4] = 2600.0; // high xover Hz
                Some(Self::EqIsolator {
                    lo_l: OnePoleLp::default(),
                    lo_r: OnePoleLp::default(),
                    hi_l: OnePoleLp::default(),
                    hi_r: OnePoleLp::default(),
                })
            }
            ModuleKind::MicroLooper => {
                params[0] = 0.0; // stutter on toggle
                params[1] = 0.125; // loop length s (0.02..0.6)
                params[2] = 0.0; // reverse toggle
                params[3] = 1.0; // speed (0.5, 1.0, 2.0)
                params[4] = 1.0; // wet mix
                let len = (sr as usize).clamp(16384, 65536).next_power_of_two();
                Some(Self::MicroLooper {
                    buf_l: vec![0.0; len],
                    buf_r: vec![0.0; len],
                    write_pos: 0,
                    read_pos: 0.0,
                    loop_start: 0,
                    loop_len: (sr * 0.125) as usize,
                    stutter_trig: SchmittTrigger::default(),
                    stuttering: false,
                })
            }
            ModuleKind::StudioSpace => {
                params[0] = 0.0; // mode (0=Plate, 1=Hall, 2=Gated80s, 3=Reverse, 4=Cavern)
                params[1] = 0.72; // decay 0.1..0.96
                params[2] = 0.55; // damping 0..1
                params[3] = 0.35; // modulation 0..1
                params[4] = 0.42; // mix 0..1
                Some(Self::StudioSpace {
                    lines: [
                        DelayLine::new(4096),
                        DelayLine::new(4096),
                        DelayLine::new(4096),
                        DelayLine::new(4096),
                    ],
                    lps: [OnePoleLp::default(); 4],
                    gate_env: 0.0,
                    lfo_ph: 0.0,
                })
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
            Self::SvfFilter { ic1, ic2 } => {
                let x = fast_tanh((inp[0] * 0.2) * p[2].clamp(0.5, 4.0));
                let cv = if conn[1] { inp[1] * p[3].clamp(-1.0, 1.0) } else { 0.0 };
                let cut = (p[0].clamp(25.0, 16_000.0) * 2.0_f32.powf(cv * 2.0)).clamp(20.0, sr * 0.44);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.5);
                let res = (p[1] + if conn[2] { inp[2] * 0.1 } else { 0.0 }).clamp(0.0, 0.97);
                let k = (2.0 - 1.96 * res).max(0.04);
                let a1 = 1.0 / (1.0 + g * (g + k));
                let a2 = g * a1;
                let a3 = g * a2;
                let v3 = x - *ic2;
                let v1 = a1 * *ic1 + a2 * v3;
                let v2 = *ic2 + a2 * *ic1 + a3 * v3;
                *ic1 = sanitize(2.0 * v1 - *ic1);
                *ic2 = sanitize(2.0 * v2 - *ic2);

                let lp = v2;
                let bp = v1;
                let hp = x - k * v1 - v2;
                let notch = lp + hp;

                out[0] = clamp_rail(lp * 5.0);
                out[1] = clamp_rail(bp * 5.0);
                out[2] = clamp_rail(hp * 5.0);
                out[3] = clamp_rail(notch * 5.0);
                tel[0] = (cut / 16_000.0).clamp(0.0, 1.0);
                tel[1] = res;
            }

            Self::FormantFilter { ic1, ic2 } => {
                let x = inp[0] * 0.2;
                let morph = (p[0] + if conn[1] { inp[1] * 0.8 } else { 0.0 }).clamp(0.0, 4.0);
                let i0 = (morph.floor() as usize).min(4);
                let i1 = (i0 + 1).min(4);
                let frac = morph - i0 as f32;
                let shift = 2.0_f32.powf((p[1] + if conn[2] { inp[2] * 0.2 } else { 0.0 }).clamp(-1.0, 1.0) * 0.65);
                let q_k = (1.1 - p[2].clamp(0.1, 0.96) * 0.98).max(0.08);
                let freqs = [
                    (VOWEL_F1[i0] + (VOWEL_F1[i1] - VOWEL_F1[i0]) * frac) * shift,
                    (VOWEL_F2[i0] + (VOWEL_F2[i1] - VOWEL_F2[i0]) * frac) * shift,
                    (VOWEL_F3[i0] + (VOWEL_F3[i1] - VOWEL_F3[i0]) * frac) * shift,
                ];
                let gains = [1.0_f32, 0.85, 0.6];
                let mut wet = 0.0_f32;
                for b in 0..3 {
                    let f = freqs[b].clamp(120.0, sr * 0.42);
                    let g = (core::f32::consts::PI * f / sr).tan().clamp(0.002, 2.0);
                    let a1 = 1.0 / (1.0 + g * (g + q_k));
                    let a2 = g * a1;
                    let a3 = g * a2;
                    let v3 = x - ic2[b];
                    let v1 = a1 * ic1[b] + a2 * v3;
                    let v2 = ic2[b] + a2 * ic1[b] + a3 * v3;
                    ic1[b] = sanitize(2.0 * v1 - ic1[b]);
                    ic2[b] = sanitize(2.0 * v2 - ic2[b]);
                    wet += v1 * gains[b];
                }
                let mix = p[3].clamp(0.0, 1.0);
                let y = x * (1.0 - mix) + fast_tanh(wet * 1.4) * mix;
                out[0] = clamp_rail(y * 5.0);
                tel[0] = morph / 4.0;
            }

            Self::CombRes { dl, lp, lfo_ph } => {
                let x = inp[0] * 0.2;
                let voct = (if conn[1] { inp[1] } else { 0.0 }) + p[0].clamp(-36.0, 24.0) / 12.0;
                let freq = voct_to_hz(voct).clamp(24.0, 4000.0);
                *lfo_ph = (*lfo_ph + p[4].clamp(0.05, 8.0) * dt).fract();
                let mod_f = 1.0 + (*lfo_ph * TWO_PI).sin() * p[3].clamp(0.0, 1.0) * 0.35;
                let delay_s = (sr / (freq * mod_f)).clamp(3.0, 3900.0);

                let fb = (p[1] + if conn[2] { inp[2] * 0.15 } else { 0.0 }).clamp(-0.95, 0.95);
                let damp = 0.08 + (1.0 - p[2].clamp(0.0, 0.95)) * 0.88;
                let delayed = lp.process(dl.read_frac(delay_s), damp);
                let y = fast_tanh(x + delayed * fb);
                dl.push(y);

                let mix = p[5].clamp(0.0, 1.0);
                out[0] = clamp_rail((x * (1.0 - mix) + y * mix) * 5.0);
                out[1] = clamp_rail((x * (1.0 - mix) - y * mix) * 5.0);
                tel[0] = fb.abs();
            }

            Self::GranularCloud {
                buf_l,
                buf_r,
                write_pos,
                grain_pos,
                grain_phase,
                grain_len,
                freeze_trig,
                frozen,
            } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let mask = buf_l.len() - 1;
                if conn[2] && freeze_trig.process(inp[2]) {
                    *frozen = !*frozen;
                }
                let is_frozen = *frozen || p[4] >= 0.5;
                if !is_frozen {
                    buf_l[*write_pos] = sanitize(in_l);
                    buf_r[*write_pos] = sanitize(in_r);
                    *write_pos = (*write_pos + 1) & mask;
                }

                let pos_norm = (p[0] + if conn[3] { inp[3] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let size_samps = (sr * (0.03 + p[1].clamp(0.02, 1.0) * 0.22)).clamp(512.0, (buf_l.len() / 2) as f32);
                let pitch_ratio = 2.0_f32.powf((p[2].clamp(-12.0, 12.0) + if conn[4] { inp[4] * 12.0 } else { 0.0 }) / 12.0);
                let spread = p[3].clamp(0.0, 1.0);

                let mut wl = 0.0_f32;
                let mut wr = 0.0_f32;
                for g in 0..4 {
                    grain_phase[g] += 1.0 / grain_len[g].max(256.0);
                    if grain_phase[g] >= 1.0 {
                        grain_phase[g] -= 1.0;
                        grain_len[g] = size_samps * (0.8 + (g as f32) * 0.12);
                        let back = pos_norm * (buf_l.len() as f32 * 0.75) + (g as f32) * spread * 1400.0;
                        grain_pos[g] = ((*write_pos as f32) - back).rem_euclid(buf_l.len() as f32);
                    }
                    let idx = (grain_pos[g] as usize) & mask;
                    let win = 0.5 - 0.5 * (grain_phase[g] * TWO_PI).cos();
                    let pan = ((g as f32 / 3.0) * 2.0 - 1.0) * spread;
                    wl += buf_l[idx] * win * (0.6 - pan * 0.35);
                    wr += buf_r[idx] * win * (0.6 + pan * 0.35);
                    grain_pos[g] = (grain_pos[g] + pitch_ratio).rem_euclid(buf_l.len() as f32);
                }

                let mix = p[5].clamp(0.0, 1.0);
                out[0] = clamp_rail(fast_tanh(in_l * (1.0 - mix) + wl * 0.75 * mix) * 5.0);
                out[1] = clamp_rail(fast_tanh(in_r * (1.0 - mix) + wr * 0.75 * mix) * 5.0);
                tel[0] = if is_frozen { 1.0 } else { 0.0 };
                tel[1] = mix;
            }

            Self::BbdChorus { dl_l, dl_r, ph1, ph2 } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                dl_l.push(in_l);
                dl_r.push(in_r);

                let rate = p[0].clamp(0.08, 6.0);
                let depth = p[1].clamp(0.0, 1.0) * 0.0045 * sr;
                let width = p[2].clamp(0.0, 1.0);
                let mix = p[3].clamp(0.0, 1.0);
                *ph1 = (*ph1 + rate * dt).fract();
                *ph2 = (*ph2 + rate * 1.31 * dt).fract();

                let base_d = 0.006 * sr;
                let l1 = dl_l.read_frac(base_d + (*ph1 * TWO_PI).sin() * depth);
                let r1 = dl_r.read_frac(base_d + (*ph1 * TWO_PI + width * 2.2).sin() * depth);
                let l2 = dl_l.read_frac(base_d * 1.4 + (*ph2 * TWO_PI).sin() * depth * 0.7);
                let r2 = dl_r.read_frac(base_d * 1.4 - (*ph2 * TWO_PI).sin() * depth * 0.7);

                let wl = (l1 + l2) * 0.55;
                let wr = (r1 + r2) * 0.55;
                out[0] = clamp_rail((in_l * (1.0 - mix * 0.5) + wl * mix) * 5.0);
                out[1] = clamp_rail((in_r * (1.0 - mix * 0.5) + wr * mix) * 5.0);
                tel[0] = (*ph1 * TWO_PI).sin() * 0.5 + 0.5;
            }

            Self::Phaser12 {
                ap_l,
                ap_r,
                fb_l,
                fb_r,
                lfo_ph,
            } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let rate = p[0].clamp(0.05, 8.0);
                *lfo_ph = (*lfo_ph + rate * dt).fract();
                let cv = if conn[2] { inp[2] * 0.15 } else { 0.0 };
                let depth = p[1].clamp(0.0, 1.0);
                let fb = p[2].clamp(-0.88, 0.88);
                let center = p[3].clamp(120.0, 4200.0);

                let fl = (center * 2.0_f32.powf(((*lfo_ph * TWO_PI).sin() * depth + cv) * 2.2)).clamp(80.0, sr * 0.35);
                let fr = (center * 2.0_f32.powf(((*lfo_ph * TWO_PI + 1.57).sin() * depth + cv) * 2.2)).clamp(80.0, sr * 0.35);
                let cl = ((core::f32::consts::PI * fl / sr).tan() - 1.0) / ((core::f32::consts::PI * fl / sr).tan() + 1.0);
                let cr = ((core::f32::consts::PI * fr / sr).tan() - 1.0) / ((core::f32::consts::PI * fr / sr).tan() + 1.0);

                let mut yl = in_l + *fb_l * fb;
                let mut yr = in_r + *fb_r * fb;
                for i in 0..12 {
                    let nl = cl * yl + ap_l[i];
                    ap_l[i] = sanitize(yl - cl * nl);
                    yl = nl;
                    let nr = cr * yr + ap_r[i];
                    ap_r[i] = sanitize(yr - cr * nr);
                    yr = nr;
                }
                *fb_l = sanitize(fast_tanh(yl));
                *fb_r = sanitize(fast_tanh(yr));

                let mix = p[4].clamp(0.0, 1.0);
                out[0] = clamp_rail((in_l * (1.0 - mix * 0.5) + yl * mix * 0.7) * 5.0);
                out[1] = clamp_rail((in_r * (1.0 - mix * 0.5) + yr * mix * 0.7) * 5.0);
                tel[0] = (*lfo_ph * TWO_PI).sin() * 0.5 + 0.5;
            }

            Self::MultiDist {
                hold_l,
                hold_r,
                hold_cnt,
                tone_l,
                tone_r,
            } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let mode = p[0].round().clamp(0.0, 5.0) as usize;
                let drv = (p[1] + if conn[2] { inp[2] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let gain = 1.0 + drv * 14.0;

                let (mut wl, mut wr) = match mode {
                    0 => (fast_tanh(in_l * gain * 0.65), fast_tanh(in_r * gain * 0.65)), // Tape
                    1 => {
                        // Asymmetric warm tube
                        let t = |x: f32| {
                            let v = x * gain * 0.75;
                            if v >= 0.0 { fast_tanh(v) } else { fast_tanh(v * 0.7) * 1.15 }
                        };
                        (t(in_l), t(in_r))
                    }
                    2 => ((in_l * gain).clamp(-0.75, 0.75) * 1.25, (in_r * gain).clamp(-0.75, 0.75) * 1.25), // Diode Fuzz
                    3 => (fast_tanh((in_l.abs() * 2.0 - 0.5) * gain * 0.5), fast_tanh((in_r.abs() * 2.0 - 0.5) * gain * 0.5)), // Rectify
                    4 => {
                        // Bitcrush (16-bit down to 2-bit)
                        let steps = 2.0_f32.powf(1.5 + (1.0 - drv) * 6.5);
                        ((in_l * steps).round() / steps, (in_r * steps).round() / steps)
                    }
                    _ => {
                        // Sample-rate crush
                        let period = 1.0 + drv * 26.0;
                        *hold_cnt += 1.0;
                        if *hold_cnt >= period {
                            *hold_cnt -= period;
                            *hold_l = in_l;
                            *hold_r = in_r;
                        }
                        (*hold_l, *hold_r)
                    }
                };

                let tc = 0.06 + p[2].clamp(0.0, 1.0) * 0.92;
                wl = tone_l.process(wl, tc);
                wr = tone_r.process(wr, tc);
                let mix = p[3].clamp(0.0, 1.0);
                out[0] = clamp_rail((in_l * (1.0 - mix) + wl * mix) * 5.0);
                out[1] = clamp_rail((in_r * (1.0 - mix) + wr * mix) * 5.0);
                tel[0] = drv;
                tel[1] = mode as f32;
            }

            Self::SidechainComp { env, gr } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                // External sidechain detector jack (inp[2]) drives club pumping!
                let det = if conn[2] {
                    (inp[2] * 0.2).abs()
                } else {
                    in_l.abs().max(in_r.abs())
                };
                let atk = 1.0 - (-dt / p[2].clamp(0.001, 0.15)).exp();
                let rel = 1.0 - (-dt / p[3].clamp(0.02, 1.2)).exp();
                let c = if det > *env { atk } else { rel };
                *env = sanitize(*env + (det - *env) * c);

                let env_db = 20.0 * (*env).max(1.0e-5).log10();
                let thresh = p[0].clamp(-36.0, 0.0);
                let ratio = p[1].clamp(1.0, 20.0);
                let over = (env_db - thresh).max(0.0);
                let gr_db = over * (1.0 - 1.0 / ratio);
                let gain = 10.0_f32.powf((-gr_db + p[4].clamp(0.0, 18.0)) / 20.0);
                *gr = (gr_db / 24.0).clamp(0.0, 1.0);

                let mix = p[5].clamp(0.0, 1.0);
                let out_l = fast_tanh(in_l * (1.0 - mix) + in_l * gain * mix);
                let out_r = fast_tanh(in_r * (1.0 - mix) + in_r * gain * mix);
                out[0] = clamp_rail(out_l * 5.0);
                out[1] = clamp_rail(out_r * 5.0);
                out[2] = clamp_rail(*gr * 10.0); // GR CV output for ducking visualizers
                tel[0] = *gr;
            }

            Self::EqIsolator { lo_l, lo_r, hi_l, hi_r } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let g_lo = (p[0] + if conn[2] { inp[2] * 0.2 } else { 0.0 }).clamp(0.0, 2.0);
                let g_mid = (p[1] + if conn[3] { inp[3] * 0.2 } else { 0.0 }).clamp(0.0, 2.0);
                let g_hi = (p[2] + if conn[4] { inp[4] * 0.2 } else { 0.0 }).clamp(0.0, 2.0);

                let c_lo = 1.0 - (-TWO_PI * p[3].clamp(80.0, 600.0) / sr).exp();
                let c_hi = 1.0 - (-TWO_PI * p[4].clamp(1200.0, 7000.0) / sr).exp();

                let ll = lo_l.process(in_l, c_lo);
                let ml_hi = hi_l.process(in_l, c_hi);
                let ml = ml_hi - ll;
                let hl = in_l - ml_hi;

                let lr = lo_r.process(in_r, c_lo);
                let mr_hi = hi_r.process(in_r, c_hi);
                let mr = mr_hi - lr;
                let hr = in_r - mr_hi;

                out[0] = clamp_rail(fast_tanh(ll * g_lo + ml * g_mid + hl * g_hi) * 5.0);
                out[1] = clamp_rail(fast_tanh(lr * g_lo + mr * g_mid + hr * g_hi) * 5.0);
                tel[0] = g_lo * 0.5;
                tel[1] = g_mid * 0.5;
                tel[2] = g_hi * 0.5;
            }

            Self::MicroLooper {
                buf_l,
                buf_r,
                write_pos,
                read_pos,
                loop_start,
                loop_len,
                stutter_trig,
                stuttering,
            } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let mask = buf_l.len() - 1;

                let gate_on = (conn[2] && inp[2] >= 2.0) || p[0] >= 0.5;
                let rising = conn[2] && stutter_trig.process(inp[2]);
                if (gate_on && !*stuttering) || rising {
                    *stuttering = true;
                    *loop_len = ((p[1].clamp(0.02, 0.6) * sr) as usize).clamp(512, buf_l.len() / 2);
                    *loop_start = write_pos.wrapping_sub(*loop_len) & mask;
                    *read_pos = 0.0;
                } else if !gate_on {
                    *stuttering = false;
                }

                if !*stuttering {
                    buf_l[*write_pos] = sanitize(in_l);
                    buf_r[*write_pos] = sanitize(in_r);
                    *write_pos = (*write_pos + 1) & mask;
                    out[0] = clamp_rail(in_l * 5.0);
                    out[1] = clamp_rail(in_r * 5.0);
                } else {
                    let rev = p[2] >= 0.5;
                    let spd = p[3].clamp(0.25, 2.0);
                    let len_f = (*loop_len).max(256) as f32;
                    let offset = if rev { len_f - 1.0 - *read_pos } else { *read_pos };
                    let idx = (*loop_start + (offset.max(0.0) as usize)) & mask;
                    *read_pos = (*read_pos + spd) % len_f;
                    let mix = p[4].clamp(0.0, 1.0);
                    out[0] = clamp_rail((in_l * (1.0 - mix) + buf_l[idx] * mix) * 5.0);
                    out[1] = clamp_rail((in_r * (1.0 - mix) + buf_r[idx] * mix) * 5.0);
                }
                tel[0] = if *stuttering { 1.0 } else { 0.0 };
            }

            Self::StudioSpace {
                lines,
                lps,
                gate_env,
                lfo_ph,
            } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let mode = p[0].round().clamp(0.0, 4.0) as usize;
                let decay = p[1].clamp(0.1, 0.95);
                let damp = 0.1 + (1.0 - p[2].clamp(0.0, 0.95)) * 0.85;
                let mod_amt = p[3].clamp(0.0, 1.0) * 14.0;
                let mix = p[4].clamp(0.0, 1.0);
                *lfo_ph = (*lfo_ph + 0.35 * dt).fract();

                // Mode-specific delay times (samples at 48 kHz)
                let base_d: [f32; 4] = match mode {
                    0 => [997.0, 1423.0, 1987.0, 2531.0],  // Plate
                    1 => [1481.0, 2113.0, 2791.0, 3541.0], // Hall
                    2 => [613.0, 887.0, 1217.0, 1597.0],   // Gated 80s Snare Room
                    3 => [1103.0, 1657.0, 2311.0, 3001.0], // Reverse-swell feel
                    _ => [1811.0, 2447.0, 3191.0, 3917.0], // Dark Cavern
                };

                let mut taps = [0.0_f32; 4];
                for i in 0..4 {
                    let m = ((*lfo_ph + i as f32 * 0.25) * TWO_PI).sin() * mod_amt;
                    taps[i] = lps[i].process(lines[i].read_frac(base_d[i] + m), damp);
                }
                // Hadamard-style orthogonal feedback matrix
                let f0 = (taps[0] + taps[1] + taps[2] + taps[3]) * 0.5;
                let f1 = (taps[0] - taps[1] + taps[2] - taps[3]) * 0.5;
                let f2 = (taps[0] + taps[1] - taps[2] - taps[3]) * 0.5;
                let f3 = (taps[0] - taps[1] - taps[2] + taps[3]) * 0.5;

                lines[0].push(fast_tanh(in_l * 0.7 + f0 * decay));
                lines[1].push(fast_tanh(in_r * 0.7 + f1 * decay));
                lines[2].push(fast_tanh(in_l * 0.7 + f2 * decay));
                lines[3].push(fast_tanh(in_r * 0.7 + f3 * decay));

                // Gated 80s snare detector
                let peak = in_l.abs().max(in_r.abs());
                if peak > 0.04 {
                    *gate_env = 1.0;
                } else {
                    *gate_env *= (-dt / (0.12 + decay * 0.25)).exp();
                }
                let gate_mul = if mode == 2 {
                    if *gate_env > 0.18 { 1.0 } else { *gate_env / 0.18 }
                } else {
                    1.0
                };

                let wl = (taps[0] + taps[2]) * 0.6 * gate_mul;
                let wr = (taps[1] + taps[3]) * 0.6 * gate_mul;
                out[0] = clamp_rail(fast_tanh(in_l * (1.0 - mix * 0.5) + wl * mix) * 5.0);
                out[1] = clamp_rail(fast_tanh(in_r * (1.0 - mix * 0.5) + wr * mix) * 5.0);
                tel[0] = mode as f32;
                tel[1] = gate_mul;
            }
        }
    }
}
