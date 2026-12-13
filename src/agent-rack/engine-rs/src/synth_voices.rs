// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Clean-Room Iconic Synth & Drum Voices (Modules 21..30)
// 100% original clean-room AGPL-3.0 DSP math — zero third-party trademarks or copyrighted ROMs.
// [impl->req~ao-dec-1240~1]

use crate::dsp::{
    clamp_rail, fast_tanh, poly_blep, sanitize, voct_to_hz, DelayLine, OnePoleLp, Rng,
    SchmittTrigger, TWO_PI,
};
use crate::modules::{ModuleKind, MAX_INPUTS, MAX_OUTPUTS, MAX_PARAMS};

pub enum SynthVoiceState {
    /// Module 21: A1-303 Acid Bassline Synth (18 dB diode ladder + accent + slide + overdrive)
    Acid303 {
        phase: f32,
        smooth_voct: f32,
        env: f32,
        amp_env: f32,
        acc_env: f32,
        gate_trig: SchmittTrigger,
        acc_trig: SchmittTrigger,
        s: [f32; 3],
    },
    /// Module 22: A1-808 Analog Sub & Electro Drum Machine
    Drum808 {
        t_kick: SchmittTrigger,
        t_snare: SchmittTrigger,
        t_hat: SchmittTrigger,
        t_perc: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        k_penv: f32,
        s_ph1: f32,
        s_ph2: f32,
        s_env: f32,
        s_nenv: f32,
        h_env: f32,
        h_ph: [f32; 6],
        c_env: f32,
        c_ph1: f32,
        c_ph2: f32,
        rng: Rng,
    },
    /// Module 23: A1-909 Club House/Techno Drum Machine
    Drum909 {
        t_kick: SchmittTrigger,
        t_snare: SchmittTrigger,
        t_clap: SchmittTrigger,
        t_hat: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        k_penv: f32,
        k_click: f32,
        s_ph1: f32,
        s_ph2: f32,
        s_env: f32,
        s_nenv: f32,
        cl_t: f32,
        cl_active: bool,
        h_env: f32,
        h_ph: [f32; 6],
        rng: Rng,
    },
    /// Module 24: A1-DX6 6-Operator FM Synthesizer (8 classic algorithms)
    FmDx6 {
        phases: [f32; 6],
        fb_prev: f32,
        env_mod: f32,
        env_car: f32,
        gate_trig: SchmittTrigger,
    },
    /// Module 25: A1-SUPER7 7-Oscillator Detuned Stereo Supersaw & Hyper-Unison
    Super7 {
        phases: [f32; 7],
        sub_ph: f32,
        hp_l: OnePoleLp,
        hp_r: OnePoleLp,
    },
    /// Module 26: A1-JUNO Warm Vintage DCO Poly/Mono + Sub + Stereo BBD Chorus
    JunoPoly {
        phase: f32,
        sub_ph: f32,
        lfo_ph: f32,
        s: [f32; 4],
        bbd_l: DelayLine,
        bbd_r: DelayLine,
        chorus_ph: f32,
        env: f32,
        gate_trig: SchmittTrigger,
    },
    /// Module 27: A1-MACRO 12-Engine Macro Oscillator (VA, Fold, FM, Formant, Additive, WT, Chords, Vowel, Granular, Karplus, Modal, Particle)
    MacroOsc {
        phase: f32,
        aux_ph: [f32; 4],
        env: f32,
        trig: SchmittTrigger,
        ks_dl: DelayLine,
        ks_lp: OnePoleLp,
        modal_y1: [f32; 3],
        modal_y2: [f32; 3],
        rng: Rng,
    },
    /// Module 28: A1-CHORD 4-Voice Polyphonic Chord & Pad Generator
    ChordPoly {
        phases: [f32; 4],
        det_phases: [f32; 4],
        lp_l: OnePoleLp,
        lp_r: OnePoleLp,
        strum_env: [f32; 4],
        trig: SchmittTrigger,
    },
    /// Module 29: A1-PLUCK Physical-Modeled Karplus-Strong String & Mallet Resonator
    PluckPhys {
        dl: DelayLine,
        lp: OnePoleLp,
        trig: SchmittTrigger,
        excite_left: u32,
        body_y1: f32,
        body_y2: f32,
        rng: Rng,
    },
    /// Module 30: A1-ORGAN 9-Drawbar Tonewheel Organ & Electric Piano w/ Stereo Rotary
    ToneOrgan {
        phases: [f32; 9],
        rot_ph: f32,
        ep_env: f32,
        click_env: f32,
        gate_trig: SchmittTrigger,
        rng: Rng,
    },
}

const CHORD_INTERVALS: [[f32; 4]; 10] = [
    [0.0, 4.0, 7.0, 12.0],  // 0: Major
    [0.0, 3.0, 7.0, 12.0],  // 1: Minor
    [0.0, 4.0, 7.0, 10.0],  // 2: Dom 7
    [0.0, 4.0, 7.0, 11.0],  // 3: Maj 7
    [0.0, 3.0, 7.0, 10.0],  // 4: Min 7
    [0.0, 3.0, 7.0, 14.0],  // 5: Min 9
    [0.0, 5.0, 7.0, 12.0],  // 6: Sus 4
    [0.0, 3.0, 6.0, 9.0],   // 7: Dim 7
    [0.0, 4.0, 8.0, 12.0],  // 8: Aug
    [0.0, 7.0, 12.0, 19.0], // 9: Power 5th
];

impl SynthVoiceState {
    pub fn new(kind: ModuleKind, seed: u32, _sr: f32, params: &mut [f32; MAX_PARAMS]) -> Option<Self> {
        match kind {
            ModuleKind::Acid303 => {
                params[0] = -12.0; // tune st
                params[1] = 0.0; // wave (0=saw, 1=square)
                params[2] = 620.0; // cutoff Hz
                params[3] = 0.68; // resonance 0..1
                params[4] = 0.65; // env mod 0..1
                params[5] = 0.32; // decay s
                params[6] = 0.65; // accent amt
                params[7] = 0.35; // overdrive 0..1
                params[8] = 0.055; // slide time s
                Some(Self::Acid303 {
                    phase: 0.0,
                    smooth_voct: -1.0,
                    env: 0.0,
                    amp_env: 0.0,
                    acc_env: 0.0,
                    gate_trig: SchmittTrigger::default(),
                    acc_trig: SchmittTrigger::default(),
                    s: [0.0; 3],
                })
            }
            ModuleKind::Drum808 => {
                params[0] = 44.0; // kick tune Hz
                params[1] = 0.68; // kick decay s
                params[2] = 0.4; // kick drive
                params[3] = 180.0; // snare tone
                params[4] = 0.65; // snare snappy
                params[5] = 0.14; // hat decay s
                params[6] = 0.35; // cowbell/clave decay s
                params[7] = 0.0; // perc mode (0=cowbell, 1=clave)
                Some(Self::Drum808 {
                    t_kick: SchmittTrigger::default(),
                    t_snare: SchmittTrigger::default(),
                    t_hat: SchmittTrigger::default(),
                    t_perc: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    k_penv: 0.0,
                    s_ph1: 0.0,
                    s_ph2: 0.0,
                    s_env: 0.0,
                    s_nenv: 0.0,
                    h_env: 0.0,
                    h_ph: [0.0; 6],
                    c_env: 0.0,
                    c_ph1: 0.0,
                    c_ph2: 0.0,
                    rng: Rng::new(seed ^ 0x8080),
                })
            }
            ModuleKind::Drum909 => {
                params[0] = 52.0; // kick tune Hz
                params[1] = 0.32; // kick decay s
                params[2] = 0.78; // kick attack punch
                params[3] = 205.0; // snare tone
                params[4] = 0.72; // snare snappy
                params[5] = 0.22; // clap decay s
                params[6] = 0.19; // hat decay s
                params[7] = 0.35; // club drive
                Some(Self::Drum909 {
                    t_kick: SchmittTrigger::default(),
                    t_snare: SchmittTrigger::default(),
                    t_clap: SchmittTrigger::default(),
                    t_hat: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    k_penv: 0.0,
                    k_click: 0.0,
                    s_ph1: 0.0,
                    s_ph2: 0.0,
                    s_env: 0.0,
                    s_nenv: 0.0,
                    cl_t: 0.0,
                    cl_active: false,
                    h_env: 0.0,
                    h_ph: [0.0; 6],
                    rng: Rng::new(seed ^ 0x9090),
                })
            }
            ModuleKind::FmDx6 => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // algo (0..7)
                params[2] = 2.0; // ratio A (0.5..8)
                params[3] = 1.0; // ratio B (0.5..8)
                params[4] = 0.55; // mod index 0..1
                params[5] = 0.22; // feedback 0..1
                params[6] = 0.45; // mod decay s
                params[7] = 0.75; // amp decay s
                Some(Self::FmDx6 {
                    phases: [0.0; 6],
                    fb_prev: 0.0,
                    env_mod: 0.6,
                    env_car: 0.8,
                    gate_trig: SchmittTrigger::default(),
                })
            }
            ModuleKind::Super7 => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // fine st
                params[2] = 0.48; // detune 0..1
                params[3] = 0.72; // mix (side saws) 0..1
                params[4] = 0.85; // stereo spread 0..1
                params[5] = 0.25; // sub osc mix 0..1
                params[6] = 0.25; // high sheen 0..1
                Some(Self::Super7 {
                    phases: [0.0, 0.14, 0.29, 0.43, 0.57, 0.71, 0.86],
                    sub_ph: 0.0,
                    hp_l: OnePoleLp::default(),
                    hp_r: OnePoleLp::default(),
                })
            }
            ModuleKind::JunoPoly => {
                params[0] = 0.0; // coarse st
                params[1] = 0.65; // saw level
                params[2] = 0.55; // pulse level
                params[3] = 0.45; // sub level
                params[4] = 0.45; // pwm / lfo depth
                params[5] = 2400.0; // filter cutoff Hz
                params[6] = 0.28; // resonance
                params[7] = 1.0; // chorus mode (0=off, 1=I, 2=II)
                Some(Self::JunoPoly {
                    phase: 0.0,
                    sub_ph: 0.0,
                    lfo_ph: 0.0,
                    s: [0.0; 4],
                    bbd_l: DelayLine::new(2048),
                    bbd_r: DelayLine::new(2048),
                    chorus_ph: 0.0,
                    env: 1.0,
                    gate_trig: SchmittTrigger::default(),
                })
            }
            ModuleKind::MacroOsc => {
                params[0] = 0.0; // engine 0..11
                params[1] = 0.0; // coarse st
                params[2] = 0.5; // harmonics 0..1
                params[3] = 0.45; // timbre 0..1
                params[4] = 0.35; // morph 0..1
                params[5] = 0.45; // lpg decay s
                Some(Self::MacroOsc {
                    phase: 0.0,
                    aux_ph: [0.0; 4],
                    env: 0.8,
                    trig: SchmittTrigger::default(),
                    ks_dl: DelayLine::new(4096),
                    ks_lp: OnePoleLp::default(),
                    modal_y1: [0.0; 3],
                    modal_y2: [0.0; 3],
                    rng: Rng::new(seed ^ 0xA10C),
                })
            }
            ModuleKind::ChordPoly => {
                params[0] = 0.0; // root transpose st
                params[1] = 4.0; // chord quality (default Min7)
                params[2] = 0.0; // inversion 0..3
                params[3] = 0.25; // detune 0..1
                params[4] = 0.35; // waveform (0=sine..0.5=tri..1=saw)
                params[5] = 0.55; // warmth / filter 0..1
                params[6] = 0.15; // strum / spread 0..1
                Some(Self::ChordPoly {
                    phases: [0.0; 4],
                    det_phases: [0.11, 0.37, 0.61, 0.83],
                    lp_l: OnePoleLp::default(),
                    lp_r: OnePoleLp::default(),
                    strum_env: [1.0; 4],
                    trig: SchmittTrigger::default(),
                })
            }
            ModuleKind::PluckPhys => {
                params[0] = 0.0; // coarse st
                params[1] = 0.72; // decay 0.1..0.995
                params[2] = 0.62; // brightness 0..1
                params[3] = 0.35; // pick position / stiffness
                params[4] = 0.4; // body resonance
                params[5] = 0.0; // bow / sustain excite
                Some(Self::PluckPhys {
                    dl: DelayLine::new(4096),
                    lp: OnePoleLp::default(),
                    trig: SchmittTrigger::default(),
                    excite_left: 0,
                    body_y1: 0.0,
                    body_y2: 0.0,
                    rng: Rng::new(seed ^ 0x410C),
                })
            }
            ModuleKind::ToneOrgan => {
                params[0] = 0.0; // mode (0=Organ B3, 1=Rhodes EP, 2=Wurlitzer, 3=Clavinet)
                params[1] = 0.0; // coarse st
                params[2] = 0.85; // 8' fundamental
                params[3] = 0.55; // 4' + 5-1/3' harmonics
                params[4] = 0.35; // upper brilliance (2' + 1')
                params[5] = 0.35; // percussion / tine bell
                params[6] = 0.45; // rotary / tremolo speed
                params[7] = 0.35; // drive / warmth
                Some(Self::ToneOrgan {
                    phases: [0.0; 9],
                    rot_ph: 0.0,
                    ep_env: 0.7,
                    click_env: 0.0,
                    gate_trig: SchmittTrigger::default(),
                    rng: Rng::new(seed ^ 0x0B03),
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
            Self::Acid303 {
                phase,
                smooth_voct,
                env,
                amp_env,
                acc_env,
                gate_trig,
                acc_trig,
                s,
            } => {
                let target_v = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let slide_on = conn[3] && inp[3] >= 2.0;
                let slide_s = if slide_on { p[8].clamp(0.015, 0.25) } else { 0.003 };
                let slide_c = 1.0 - (-dt / slide_s).exp();
                *smooth_voct += (target_v - *smooth_voct) * slide_c;

                let trig = if conn[1] { gate_trig.process(inp[1]) } else { false };
                let gate_hi = if conn[1] { gate_trig.is_high() } else { true };
                let acc = if conn[2] { acc_trig.process(inp[2]) || inp[2] >= 2.0 } else { false };
                if trig {
                    *env = 1.0;
                    *amp_env = 1.0;
                    if acc {
                        *acc_env = 1.0;
                    }
                }
                let dec = p[5].clamp(0.05, 1.8);
                *env *= (-dt / dec).exp();
                *acc_env *= (-dt / 0.14).exp();
                if gate_hi {
                    *amp_env += (1.0 - *amp_env) * (1.0 - (-dt / 0.004).exp());
                } else {
                    *amp_env *= (-dt / (dec * 0.7 + 0.04)).exp();
                }

                let freq = voct_to_hz(*smooth_voct).clamp(18.0, sr * 0.42);
                let dp = freq * dt;
                *phase = (*phase + dp).fract();
                let saw = 2.0 * *phase - 1.0 - poly_blep(*phase, dp);
                let sq = (if *phase < 0.48 { 1.0 } else { -1.0 }) + poly_blep(*phase, dp) - poly_blep((*phase + 0.52).fract(), dp);
                let osc = saw * (1.0 - p[1].clamp(0.0, 1.0)) + sq * p[1].clamp(0.0, 1.0);

                // 18 dB 3-pole diode-style acid ladder with accent sweep
                let acc_boost = *acc_env * p[6].clamp(0.0, 1.0);
                let cut_cv = if conn[4] { inp[4] * 0.4 } else { 0.0 };
                let cut = (p[2].clamp(40.0, 12_000.0)
                    * 2.0_f32.powf(*env * p[4].clamp(0.0, 1.0) * 4.8 + acc_boost * 2.2 + cut_cv))
                    .clamp(35.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let k = (p[3].clamp(0.0, 1.0) * 3.35 + acc_boost * 0.4).min(3.75);
                let u = fast_tanh((osc - k * s[2]) * 1.15);
                let a = g / (1.0 + g);
                s[0] = sanitize(s[0] + a * (u - s[0]));
                s[1] = sanitize(s[1] + a * (s[0] - s[1]));
                s[2] = sanitize(s[2] + a * (s[1] - s[2]));

                let drv = 1.0 + p[7].clamp(0.0, 1.0) * 4.5 + acc_boost * 1.2;
                let acid = fast_tanh(s[2] * drv * (0.65 + *amp_env * 0.65)) * 5.0;
                out[0] = clamp_rail(acid);
                out[1] = clamp_rail(s[2] * 5.0);
                out[2] = clamp_rail(*env * 10.0);
                tel[0] = *env;
                tel[1] = *acc_env;
            }

            Self::Drum808 {
                t_kick,
                t_snare,
                t_hat,
                t_perc,
                k_ph,
                k_env,
                k_penv,
                s_ph1,
                s_ph2,
                s_env,
                s_nenv,
                h_env,
                h_ph,
                c_env,
                c_ph1,
                c_ph2,
                rng,
            } => {
                if t_kick.process(inp[0]) {
                    *k_env = 1.0;
                    *k_penv = 1.0;
                    *k_ph = 0.0;
                }
                if t_snare.process(inp[1]) {
                    *s_env = 1.0;
                    *s_nenv = 1.0;
                }
                if t_hat.process(inp[2]) {
                    *h_env = 1.0;
                }
                if t_perc.process(inp[3]) {
                    *c_env = 1.0;
                }

                // 808 Sub-Kick (long pitched sine with boom & saturation)
                let k_voct = if conn[4] { inp[4] } else { 0.0 };
                let k_base = (p[0].clamp(28.0, 110.0) * 2.0_f32.powf(k_voct.clamp(-2.0, 2.0))).clamp(24.0, 220.0);
                let k_freq = k_base + k_base * 2.4 * *k_penv;
                *k_ph = (*k_ph + k_freq * dt).fract();
                *k_penv *= (-dt / 0.018).exp();
                *k_env *= (-dt / p[1].clamp(0.12, 2.5)).exp();
                let kick = fast_tanh((*k_ph * TWO_PI).sin() * *k_env * (1.2 + p[2].clamp(0.0, 1.0) * 2.4));

                // 808 Snare (two resonant bodies + crisp noise)
                let st = p[3].clamp(110.0, 340.0);
                *s_ph1 = (*s_ph1 + st * dt).fract();
                *s_ph2 = (*s_ph2 + st * 1.48 * dt).fract();
                *s_env *= (-dt / 0.085).exp();
                *s_nenv *= (-dt / 0.14).exp();
                let snare = fast_tanh(((*s_ph1 * TWO_PI).sin() * 0.55 + (*s_ph2 * TWO_PI).sin() * 0.35) * *s_env
                    + rng.bipolar() * *s_nenv * p[4].clamp(0.0, 1.0) * 0.85);

                // 808 Metallic 6-Osc Hat
                const H808: [f32; 6] = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
                let mut hm = 0.0_f32;
                for i in 0..6 {
                    h_ph[i] = (h_ph[i] + H808[i] * dt).fract();
                    hm += if h_ph[i] < 0.5 { 1.0 } else { -1.0 };
                }
                *h_env *= (-dt / p[5].clamp(0.025, 0.85)).exp();
                let hat = (hm * 0.14 + rng.bipolar() * 0.2) * *h_env;

                // 808 Cowbell / Clave
                let is_clave = p[7] >= 0.5;
                let f1 = if is_clave { 2500.0 } else { 540.0 };
                let f2 = if is_clave { 2500.0 } else { 800.0 };
                *c_ph1 = (*c_ph1 + f1 * dt).fract();
                *c_ph2 = (*c_ph2 + f2 * dt).fract();
                *c_env *= (-dt / (if is_clave { 0.032 } else { p[6].clamp(0.06, 0.6) })).exp();
                let perc = if is_clave {
                    (*c_ph1 * TWO_PI).sin() * *c_env * 0.9
                } else {
                    ((if *c_ph1 < 0.5 { 0.5 } else { -0.5 }) + (if *c_ph2 < 0.5 { 0.5 } else { -0.5 })) * *c_env * 0.75
                };

                let mix = fast_tanh((kick * 1.05 + snare * 0.85 + hat * 0.7 + perc * 0.75) * 0.85);
                out[0] = clamp_rail(mix * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(hat * 5.0);
                out[4] = clamp_rail(perc * 5.0);
                tel[0] = *k_env;
                tel[1] = *s_env;
                tel[2] = *h_env;
                tel[3] = *c_env;
            }

            Self::Drum909 {
                t_kick,
                t_snare,
                t_clap,
                t_hat,
                k_ph,
                k_env,
                k_penv,
                k_click,
                s_ph1,
                s_ph2,
                s_env,
                s_nenv,
                cl_t,
                cl_active,
                h_env,
                h_ph,
                rng,
            } => {
                if t_kick.process(inp[0]) {
                    *k_env = 1.0;
                    *k_penv = 1.0;
                    *k_click = 1.0;
                    *k_ph = 0.0;
                }
                if t_snare.process(inp[1]) {
                    *s_env = 1.0;
                    *s_nenv = 1.0;
                }
                if t_clap.process(inp[2]) {
                    *cl_t = 0.0;
                    *cl_active = true;
                }
                if t_hat.process(inp[3]) {
                    *h_env = 1.0;
                }

                // 909 Punchy Club Kick (fast exponential sweep + attack click)
                let k_base = p[0].clamp(36.0, 95.0);
                let k_freq = k_base + 280.0 * p[2].clamp(0.1, 1.0) * *k_penv;
                *k_ph = (*k_ph + k_freq * dt).fract();
                *k_penv *= (-dt / 0.011).exp();
                *k_click *= (-dt / 0.0025).exp();
                *k_env *= (-dt / p[1].clamp(0.08, 0.9)).exp();
                let drv = 1.15 + p[7].clamp(0.0, 1.0) * 2.2;
                let kick = fast_tanh(((*k_ph * TWO_PI).sin() * *k_env + rng.bipolar() * *k_click * 0.45 * p[2]) * drv);

                // 909 Snare
                let st = p[3].clamp(140.0, 320.0);
                *s_ph1 = (*s_ph1 + st * dt).fract();
                *s_ph2 = (*s_ph2 + st * 1.83 * dt).fract();
                *s_env *= (-dt / 0.065).exp();
                *s_nenv *= (-dt / 0.16).exp();
                let snare = fast_tanh(((*s_ph1 * TWO_PI).sin() * 0.5 + (*s_ph2 * TWO_PI).sin() * 0.3) * *s_env
                    + rng.bipolar() * *s_nenv * p[4].clamp(0.0, 1.0) * 0.95);

                // 909 Multi-Burst Handclap
                let mut clap = 0.0_f32;
                if *cl_active {
                    *cl_t += dt;
                    let env = if *cl_t < 0.010 {
                        1.0 - (*cl_t / 0.010) * 0.5
                    } else if *cl_t < 0.021 {
                        0.92 - ((*cl_t - 0.010) / 0.011) * 0.5
                    } else if *cl_t < 0.032 {
                        0.96 - ((*cl_t - 0.021) / 0.011) * 0.5
                    } else {
                        (-((*cl_t - 0.032) / p[5].clamp(0.06, 0.55))).exp()
                    };
                    clap = rng.bipolar() * env * 0.9;
                    if *cl_t > 0.7 && env < 0.002 {
                        *cl_active = false;
                    }
                }

                // 909 Crisp Metallic Hat
                const H909: [f32; 6] = [317.0, 463.0, 587.0, 811.0, 1021.0, 1367.0];
                let mut hm = 0.0_f32;
                for i in 0..6 {
                    h_ph[i] = (h_ph[i] + H909[i] * dt).fract();
                    hm += if h_ph[i] < 0.5 { 1.0 } else { -1.0 };
                }
                *h_env *= (-dt / p[6].clamp(0.03, 0.95)).exp();
                let hat = (hm * 0.13 + rng.bipolar() * 0.35) * *h_env;

                let mix = fast_tanh((kick * 1.1 + snare * 0.85 + clap * 0.8 + hat * 0.75) * 0.85);
                out[0] = clamp_rail(mix * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(clap * 5.0);
                out[4] = clamp_rail(hat * 5.0);
                tel[0] = *k_env;
                tel[1] = *s_env;
                tel[2] = if *cl_active { 1.0 } else { 0.0 };
                tel[3] = *h_env;
            }

            Self::FmDx6 {
                phases,
                fb_prev,
                env_mod,
                env_car,
                gate_trig,
            } => {
                if conn[1] {
                    if gate_trig.process(inp[1]) {
                        *env_mod = 1.0;
                        *env_car = 1.0;
                    }
                    if !gate_trig.is_high() {
                        *env_car *= (-dt / p[7].clamp(0.05, 3.0)).exp();
                    }
                    *env_mod *= (-dt / p[6].clamp(0.03, 2.5)).exp();
                } else {
                    *env_mod = 0.75;
                    *env_car = 0.85;
                }

                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let base_hz = voct_to_hz(voct).clamp(16.0, sr * 0.35);
                let r_a = p[2].clamp(0.5, 8.0);
                let r_b = p[3].clamp(0.5, 8.0);
                let ratios = [1.0, r_a, 1.0, r_b, r_a * 2.0, r_b * 3.0];
                for i in 0..6 {
                    phases[i] = (phases[i] + base_hz * ratios[i] * dt).fract();
                }

                let idx_cv = if conn[2] { inp[2] * 0.15 } else { 0.0 };
                let idx = ((p[4].clamp(0.0, 1.0) + idx_cv).clamp(0.0, 1.5)) * 4.5 * *env_mod;
                let fb = p[5].clamp(0.0, 1.0) * 1.4;
                let algo = p[1].round().clamp(0.0, 7.0) as usize;

                let op6 = (phases[5] * TWO_PI + *fb_prev * fb).sin();
                *fb_prev = sanitize(op6);
                let op5 = (phases[4] * TWO_PI + op6 * idx * 0.7).sin();
                let op4 = (phases[3] * TWO_PI + op5 * idx * 0.8).sin();
                let op3 = (phases[2] * TWO_PI + op4 * idx * 0.9).sin();
                let op2 = (phases[1] * TWO_PI + op3 * idx * 0.6).sin();
                let op1 = (phases[0] * TWO_PI + op2 * idx).sin();

                // 8 distinct classic DX-style 6-op carrier topologies
                let sig = match algo {
                    0 => op1,                                                          // Full 6-op stack (deep FM bass/brass)
                    1 => (op1 + (phases[2] * TWO_PI + op6 * idx).sin()) * 0.55,        // Dual stack (classic EP)
                    2 => ((phases[0] * TWO_PI + op2 * idx).sin()
                        + (phases[2] * TWO_PI + op4 * idx).sin()
                        + (phases[4] * TWO_PI + op6 * idx).sin())
                        * 0.38,                                                        // 3 parallel 2-op pairs (tine/bell)
                    3 => (op1 + op3) * 0.55,                                           // Split 3+3 stack (glassy pad)
                    4 => (phases[0] * TWO_PI + (op2 + op4 + op6) * idx * 0.45).sin(), // 3 modulators -> 1 carrier (metallic)
                    5 => (op1 + op4 + op6) * 0.38,                                     // Hybrid organ/bell
                    6 => (op1 + op2 * 0.4 + op3 * 0.5 + op5 * 0.35) * 0.48,            // Rich harmonic ensemble
                    _ => ((phases[0] * TWO_PI).sin()
                        + (phases[1] * TWO_PI).sin() * 0.7
                        + (phases[2] * TWO_PI).sin() * 0.5
                        + (phases[3] * TWO_PI).sin() * 0.4
                        + (phases[4] * TWO_PI).sin() * 0.3
                        + op6 * 0.25)
                        * 0.35,                                                        // 6-carrier additive organ
                };

                let out_v = fast_tanh(sig * *env_car * 1.2) * 5.0;
                out[0] = clamp_rail(out_v);
                out[1] = clamp_rail((op1 - op3) * *env_car * 3.5);
                tel[0] = *env_car;
                tel[1] = *env_mod;
            }

            Self::Super7 {
                phases,
                sub_ph,
                hp_l,
                hp_r,
            } => {
                // Classic 7-oscillator asymmetric supersaw detune ratios
                const DETUNE_OFFSETS: [f32; 7] = [-0.11002313, -0.06288439, -0.01952356, 0.0, 0.01991221, 0.06216538, 0.10745242];
                const PANS: [f32; 7] = [-0.95, -0.62, -0.28, 0.0, 0.28, 0.62, 0.95];

                let voct = (if conn[0] { inp[0] } else { 0.0 }) + (p[0].clamp(-24.0, 24.0) + p[1].clamp(-1.0, 1.0)) / 12.0;
                let base_hz = voct_to_hz(voct).clamp(16.0, sr * 0.42);
                let det = (p[2].clamp(0.0, 1.0) + if conn[1] { inp[1] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let det_curve = det * det * 0.95 + det * 0.05;
                let side_mix = (p[3].clamp(0.0, 1.0) + if conn[2] { inp[2] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let spread = p[4].clamp(0.0, 1.0);
                let sub_lvl = p[5].clamp(0.0, 1.0);
                let sheen = p[6].clamp(0.0, 1.0);

                let mut l = 0.0_f32;
                let mut r = 0.0_f32;
                for i in 0..7 {
                    let f = (base_hz * (1.0 + DETUNE_OFFSETS[i] * det_curve)).clamp(12.0, sr * 0.45);
                    let dp = f * dt;
                    phases[i] = (phases[i] + dp).fract();
                    let s = 2.0 * phases[i] - 1.0 - poly_blep(phases[i], dp);
                    let w = if i == 3 { 1.0 } else { side_mix * 0.62 };
                    let pan = PANS[i] * spread;
                    l += s * w * (0.5 - pan * 0.45);
                    r += s * w * (0.5 + pan * 0.45);
                }

                *sub_ph = (*sub_ph + base_hz * 0.5 * dt).fract();
                let sub = (if *sub_ph < 0.5 { 1.0 } else { -1.0 }) * sub_lvl * 0.45;
                let norm = 0.55;
                let raw_l = l * norm + sub;
                let raw_r = r * norm + sub;

                // Subtle high-pass sheen removes low-end mud from heavy detune
                let lp_c = 1.0 - (-TWO_PI * (80.0 + sheen * 420.0) / sr).exp();
                let clean_l = raw_l - hp_l.process(raw_l, lp_c) * sheen * 0.45;
                let clean_r = raw_r - hp_r.process(raw_r, lp_c) * sheen * 0.45;

                out[0] = clamp_rail(fast_tanh(clean_l * 1.15) * 5.0);
                out[1] = clamp_rail(fast_tanh(clean_r * 1.15) * 5.0);
                out[2] = clamp_rail(fast_tanh((clean_l + clean_r) * 0.65) * 5.0);
                tel[0] = det;
                tel[1] = side_mix;
            }

            Self::JunoPoly {
                phase,
                sub_ph,
                lfo_ph,
                s,
                bbd_l,
                bbd_r,
                chorus_ph,
                env,
                gate_trig,
            } => {
                if conn[1] {
                    if gate_trig.process(inp[1]) {
                        *env = 1.0;
                    }
                    if gate_trig.is_high() {
                        *env += (1.0 - *env) * (1.0 - (-dt / 0.008).exp());
                    } else {
                        *env *= (-dt / 0.35).exp();
                    }
                } else {
                    *env = 1.0;
                }

                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let freq = voct_to_hz(voct).clamp(16.0, sr * 0.42);
                let dp = freq * dt;
                *phase = (*phase + dp).fract();
                *sub_ph = (*sub_ph + freq * 0.5 * dt).fract();
                *lfo_ph = (*lfo_ph + 0.85 * dt).fract();

                let pw = (0.5 + (*lfo_ph * TWO_PI).sin() * p[4].clamp(0.0, 1.0) * 0.38).clamp(0.08, 0.92);
                let saw = 2.0 * *phase - 1.0 - poly_blep(*phase, dp);
                let pulse = (if *phase < pw { 1.0 } else { -1.0 }) + poly_blep(*phase, dp) - poly_blep((*phase + 1.0 - pw).fract(), dp);
                let sub = if *sub_ph < 0.5 { 1.0 } else { -1.0 };
                let osc = (saw * p[1].clamp(0.0, 1.0) + pulse * p[2].clamp(0.0, 1.0) + sub * p[3].clamp(0.0, 1.0)) * 0.55;

                // Warm 24 dB analog LP
                let cut_cv = if conn[2] { inp[2] * 0.4 } else { 0.0 };
                let cut = (p[5].clamp(60.0, 14_000.0) * 2.0_f32.powf(cut_cv + (*env - 0.5) * 1.5)).clamp(40.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let res = p[6].clamp(0.0, 0.95) * 3.4;
                let u = fast_tanh(osc - res * s[3]);
                s[0] = sanitize(s[0] + a * (u - s[0]));
                s[1] = sanitize(s[1] + a * (s[0] - s[1]));
                s[2] = sanitize(s[2] + a * (s[1] - s[2]));
                s[3] = sanitize(s[3] + a * (s[2] - s[3]));
                let dry = s[3] * *env;

                // Lush Dual-Mode Stereo BBD Chorus (Mode I & Mode II)
                let cmode = p[7].round().clamp(0.0, 2.0) as usize;
                let rate = if cmode == 2 { 0.86 } else { 0.51 };
                *chorus_ph = (*chorus_ph + rate * dt).fract();
                bbd_l.push(dry);
                bbd_r.push(dry);
                let (out_l, out_r) = if cmode == 0 {
                    (dry, dry)
                } else {
                    let mod_v = (*chorus_ph * TWO_PI).sin();
                    let depth = if cmode == 2 { 0.0036 } else { 0.0024 };
                    let dl = (0.0045 + mod_v * depth) * sr;
                    let dr = (0.0045 - mod_v * depth) * sr;
                    (dry * 0.65 + bbd_l.read_frac(dl) * 0.55, dry * 0.65 + bbd_r.read_frac(dr) * 0.55)
                };

                out[0] = clamp_rail(fast_tanh(out_l * 1.2) * 5.0);
                out[1] = clamp_rail(fast_tanh(out_r * 1.2) * 5.0);
                tel[0] = *env;
                tel[1] = cmode as f32;
            }

            Self::MacroOsc {
                phase,
                aux_ph,
                env,
                trig,
                ks_dl,
                ks_lp,
                modal_y1,
                modal_y2,
                rng,
            } => {
                let fired = if conn[4] { trig.process(inp[4]) } else { false };
                if fired {
                    *env = 1.0;
                }
                if conn[4] {
                    *env *= (-dt / p[5].clamp(0.04, 2.5)).exp();
                } else {
                    *env = 1.0;
                }

                let engine = (p[0] + if conn[5] { inp[5] * 1.2 } else { 0.0 }).round().clamp(0.0, 11.0) as usize;
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[1].clamp(-24.0, 24.0) / 12.0;
                let freq = voct_to_hz(voct).clamp(18.0, sr * 0.42);
                let harm = (p[2] + if conn[1] { inp[1] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let timb = (p[3] + if conn[2] { inp[2] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let mrph = (p[4] + if conn[3] { inp[3] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);

                let dp = freq * dt;
                *phase = (*phase + dp).fract();
                let sig = match engine {
                    0 => {
                        // 0: Virtual Analog Dual Detuned Saw/Pulse
                        aux_ph[0] = (aux_ph[0] + freq * (1.0 + harm * 0.04) * dt).fract();
                        let s1 = 2.0 * *phase - 1.0 - poly_blep(*phase, dp);
                        let pw = 0.15 + mrph * 0.7;
                        let s2 = if aux_ph[0] < pw { 1.0 } else { -1.0 };
                        s1 * (1.0 - timb * 0.5) + s2 * timb * 0.5
                    }
                    1 => {
                        // 1: West-Coast Waveshaper / Folder
                        let base = (*phase * TWO_PI).sin() * (1.0 - harm) + (2.0 * (*phase * 2.0 - 1.0).abs() - 1.0) * harm;
                        (base * (1.0 + timb * 6.0) + mrph * 0.5).sin()
                    }
                    2 => {
                        // 2: 2-Op FM
                        let ratio = 0.5 + (harm * 7.0).floor() * 0.5;
                        aux_ph[0] = (aux_ph[0] + freq * ratio * dt).fract();
                        let m = (aux_ph[0] * TWO_PI).sin() * timb * 5.0;
                        (*phase * TWO_PI + m + mrph * (*phase * TWO_PI).sin()).sin()
                    }
                    3 => {
                        // 3: Formant / Choir Oscillator
                        let f_mult = 2.0 + timb * 10.0;
                        let win = (1.0 - *phase) * (1.0 - *phase);
                        (*phase * f_mult * TWO_PI).sin() * win * 1.4 + (*phase * TWO_PI).sin() * (1.0 - harm) * 0.4
                    }
                    4 => {
                        // 4: Additive Harmonic Organ (6 partials)
                        let mut acc = 0.0_f32;
                        for k in 1..=6 {
                            let kf = k as f32;
                            let tilt = (1.0 / kf.powf(1.5 - timb * 1.2)) * if k % 2 == 0 { 1.0 - harm * 0.7 } else { 1.0 };
                            acc += (*phase * kf * TWO_PI + mrph * kf).sin() * tilt;
                        }
                        acc * 0.55
                    }
                    5 => {
                        // 5: Digital Wavetable Morph
                        let steps = 4.0 + (1.0 - mrph) * 24.0;
                        let q = ((*phase * steps).floor() / steps) * TWO_PI;
                        (q * (1.0 + harm * 3.0)).sin() * 0.65 + (*phase * (2.0 + timb * 6.0) * TWO_PI).sin() * 0.35
                    }
                    6 => {
                        // 6: 4-Voice Chord Engine
                        let q = CHORD_INTERVALS[(harm * 9.0).round() as usize];
                        let mut acc = 0.0_f32;
                        for i in 0..4 {
                            let f = freq * 2.0_f32.powf(q[i] / 12.0);
                            aux_ph[i] = (aux_ph[i] + f * dt).fract();
                            acc += (2.0 * aux_ph[i] - 1.0) * (1.0 - mrph) + (aux_ph[i] * TWO_PI).sin() * mrph;
                        }
                        acc * 0.32
                    }
                    7 => {
                        // 7: Vowel Speech / Buzz Formant
                        let v1 = 3.0 + harm * 5.0;
                        let v2 = 6.0 + timb * 9.0;
                        let buzz = (*phase * v1 * TWO_PI).sin() * 0.55 + (*phase * v2 * TWO_PI).sin() * 0.45;
                        buzz * (0.5 + 0.5 * (*phase * TWO_PI).cos()) * (1.0 + mrph * 0.5)
                    }
                    8 => {
                        // 8: Swarm / Granular Cloud (4 detuned sine-saw grains)
                        let mut acc = 0.0_f32;
                        for i in 0..4 {
                            let det = 1.0 + (i as f32 - 1.5) * (0.01 + harm * 0.08);
                            aux_ph[i] = (aux_ph[i] + freq * det * dt).fract();
                            acc += (aux_ph[i] * TWO_PI + timb * 3.0 * (aux_ph[i] * TWO_PI).sin()).sin();
                        }
                        acc * 0.32
                    }
                    9 => {
                        // 9: Karplus-Strong Plucked String
                        let d = (sr / freq).clamp(4.0, 2040.0);
                        let excite = if fired || (!conn[4] && *phase < dp) { rng.bipolar() * 0.85 } else { 0.0 };
                        let fb = ks_lp.process(ks_dl.read_frac(d), 0.15 + timb * 0.78);
                        let y = excite + fb * (0.94 + mrph * 0.055);
                        ks_dl.push(y);
                        y
                    }
                    10 => {
                        // 10: Modal Bell / Marimba Resonator
                        let ratios = [1.0_f32, 2.756 + harm * 0.6, 5.404 + timb * 0.9];
                        let imp = if fired || (!conn[4] && *phase < dp) { 1.0 } else { 0.0 };
                        let mut sum = 0.0_f32;
                        for i in 0..3 {
                            let f = (freq * ratios[i]).clamp(30.0, sr * 0.42);
                            let r = (0.9965 + mrph * 0.003).min(0.9994);
                            let w = TWO_PI * f / sr;
                            let y = imp * (0.5 / (i as f32 + 1.0)) + 2.0 * r * w.cos() * modal_y1[i] - r * r * modal_y2[i];
                            modal_y2[i] = modal_y1[i];
                            modal_y1[i] = sanitize(y);
                            sum += y;
                        }
                        sum * 0.9
                    }
                    _ => {
                        // 11: Particle Dust & Metallic Noise
                        let trig_p = rng.unipolar() < (0.002 + timb * 0.08);
                        let dust = if trig_p { rng.bipolar() } else { 0.0 };
                        let tone = (*phase * (1.0 + harm * 6.0) * TWO_PI).sin() * 0.5;
                        dust * (0.6 + mrph * 0.6) + tone * (0.35 + rng.bipolar() * 0.25)
                    }
                };

                let shaped = fast_tanh(sig * *env * 1.15);
                out[0] = clamp_rail(shaped * 5.0);
                out[1] = clamp_rail(fast_tanh((sig * 1.6).sin()) * *env * 5.0);
                tel[0] = engine as f32;
                tel[1] = *env;
            }

            Self::ChordPoly {
                phases,
                det_phases,
                lp_l,
                lp_r,
                strum_env,
                trig,
            } => {
                if conn[2] && trig.process(inp[2]) {
                    for i in 0..4 {
                        strum_env[i] = 1.0;
                    }
                }
                let base_voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let qual_cv = if conn[1] { inp[1] * 1.8 } else { 0.0 };
                let qual = (p[1] + qual_cv).round().clamp(0.0, 9.0) as usize;
                let inv = p[2].round().clamp(0.0, 3.0) as usize;
                let det = p[3].clamp(0.0, 1.0) * 0.015;
                let wf = p[4].clamp(0.0, 1.0);
                let warmth = p[5].clamp(0.05, 1.0);

                let mut l = 0.0_f32;
                let mut r = 0.0_f32;
                let intervals = CHORD_INTERVALS[qual];
                for i in 0..4 {
                    let mut semi = intervals[i];
                    if i < inv {
                        semi += 12.0;
                    }
                    let f = voct_to_hz(base_voct + semi / 12.0).clamp(20.0, sr * 0.42);
                    phases[i] = (phases[i] + f * dt).fract();
                    det_phases[i] = (det_phases[i] + f * (1.0 + det * (i as f32 - 1.5)) * dt).fract();

                    let s_sin = (phases[i] * TWO_PI).sin();
                    let s_saw = 2.0 * phases[i] - 1.0;
                    let s_det = 2.0 * det_phases[i] - 1.0;
                    let voice = (s_sin * (1.0 - wf) + (s_saw * 0.65 + s_det * 0.35) * wf) * strum_env[i];
                    let pan = (i as f32 / 3.0) * 2.0 - 1.0;
                    l += voice * (0.5 - pan * 0.35);
                    r += voice * (0.5 + pan * 0.35);
                }

                let c = 1.0 - (-TWO_PI * (220.0 + warmth * 7500.0) / sr).exp();
                let fl = lp_l.process(l * 0.55, c);
                let fr = lp_r.process(r * 0.55, c);
                out[0] = clamp_rail(fast_tanh(fl * 1.25) * 5.0);
                out[1] = clamp_rail(fast_tanh(fr * 1.25) * 5.0);
                tel[0] = qual as f32;
                tel[1] = inv as f32;
            }

            Self::PluckPhys {
                dl,
                lp,
                trig,
                excite_left,
                body_y1,
                body_y2,
                rng,
            } => {
                if trig.process(inp[1]) {
                    *excite_left = (sr * 0.0045) as u32;
                }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let freq = voct_to_hz(voct).clamp(28.0, 2800.0);
                let delay_s = (sr / freq).clamp(4.0, 3900.0);

                let mut exc = 0.0_f32;
                if *excite_left > 0 {
                    *excite_left -= 1;
                    exc = rng.bipolar() * 0.9;
                }
                let bow = p[5].clamp(0.0, 1.0);
                if bow > 0.01 {
                    exc += rng.bipolar() * bow * 0.06;
                }
                if conn[2] {
                    exc += inp[2] * 0.15;
                }

                let bright = p[2].clamp(0.05, 0.98);
                let decay = p[1].clamp(0.5, 0.996);
                let fb = lp.process(dl.read_frac(delay_s), 0.08 + bright * 0.88);
                let string_y = fast_tanh((exc + fb * decay) * (1.0 + p[3].clamp(0.0, 1.0) * 0.35));
                dl.push(string_y);

                // Acoustic wooden body modal resonance around ~210 Hz
                let w = TWO_PI * 210.0 / sr;
                let r = 0.985_f32;
                let body = string_y * 0.18 + 2.0 * r * w.cos() * *body_y1 - r * r * *body_y2;
                *body_y2 = *body_y1;
                *body_y1 = sanitize(body);

                let mix = string_y + body * p[4].clamp(0.0, 1.0) * 0.35;
                out[0] = clamp_rail(fast_tanh(mix * 1.4) * 5.0);
                out[1] = clamp_rail(fast_tanh(body * 1.4) * 5.0);
                tel[0] = mix.abs().min(1.0);
            }

            Self::ToneOrgan {
                phases,
                rot_ph,
                ep_env,
                click_env,
                gate_trig,
                rng,
            } => {
                if conn[1] {
                    if gate_trig.process(inp[1]) {
                        *ep_env = 1.0;
                        *click_env = 1.0;
                    }
                    if gate_trig.is_high() {
                        let mode = p[0].round() as usize;
                        if mode == 0 {
                            *ep_env += (1.0 - *ep_env) * (1.0 - (-dt / 0.005).exp());
                        } else {
                            *ep_env *= (-dt / 1.1).exp();
                        }
                    } else {
                        *ep_env *= (-dt / 0.18).exp();
                    }
                } else {
                    *ep_env = 0.85;
                }
                *click_env *= (-dt / 0.004).exp();

                let mode = p[0].round().clamp(0.0, 3.0) as usize;
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[1].clamp(-24.0, 24.0) / 12.0;
                let freq = voct_to_hz(voct).clamp(24.0, sr * 0.38);
                // Classic 9 tonewheel drawbar ratios: 16', 5-1/3', 8', 4', 2-2/3', 2', 1-3/5', 1-1/3', 1'
                const DRAWBARS: [f32; 9] = [0.5, 1.5, 1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 8.0];
                let d_fund = p[2].clamp(0.0, 1.0);
                let d_mid = p[3].clamp(0.0, 1.0);
                let d_hi = p[4].clamp(0.0, 1.0);
                let d_perc = p[5].clamp(0.0, 1.0);

                for i in 0..9 {
                    phases[i] = (phases[i] + freq * DRAWBARS[i] * dt).fract();
                }

                let raw = match mode {
                    0 => {
                        // 0: 9-Drawbar Tonewheel Organ + Key Click
                        let w = [
                            d_fund * 0.7,
                            d_mid * 0.5,
                            d_fund,
                            d_mid * 0.85,
                            d_mid * 0.45,
                            d_hi * 0.7,
                            d_hi * 0.35,
                            d_hi * 0.3,
                            d_hi * 0.45,
                        ];
                        let mut s = 0.0_f32;
                        for i in 0..9 {
                            s += (phases[i] * TWO_PI).sin() * w[i];
                        }
                        s * 0.28 + rng.bipolar() * *click_env * d_perc * 0.35
                    }
                    1 => {
                        // 1: Rhodes Tine Electric Piano
                        let tine = (phases[7] * TWO_PI).sin() * (*ep_env * *ep_env) * d_perc * 0.55;
                        let body = (phases[2] * TWO_PI).sin() * d_fund + (phases[3] * TWO_PI).sin() * d_mid * 0.3;
                        (body * 0.65 + tine) * *ep_env
                    }
                    2 => {
                        // 2: Wurlitzer Reed EP (barky odd harmonics)
                        let reed = (phases[2] * TWO_PI).sin() * d_fund
                            + (phases[4] * TWO_PI).sin() * d_mid * 0.45
                            + (phases[6] * TWO_PI).sin() * d_hi * 0.3;
                        fast_tanh(reed * (1.2 + d_perc)) * 0.65 * *ep_env
                    }
                    _ => {
                        // 3: Funk Clavinet
                        let clav = ((phases[2] < 0.25) as i32 as f32 * 2.0 - 1.0) * d_fund * 0.5
                            + (phases[5] * TWO_PI).sin() * d_hi * 0.45;
                        clav * (*ep_env * *ep_env)
                    }
                };

                // Stereo Rotary / Tremolo
                let rot_hz = 0.4 + p[6].clamp(0.0, 1.0) * 6.5;
                *rot_ph = (*rot_ph + rot_hz * dt).fract();
                let lfo_l = 0.72 + 0.28 * (*rot_ph * TWO_PI).sin();
                let lfo_r = 0.72 + 0.28 * (*rot_ph * TWO_PI + 1.57).sin();
                let drv = 1.0 + p[7].clamp(0.0, 1.0) * 2.8;

                out[0] = clamp_rail(fast_tanh(raw * lfo_l * drv) * 5.0);
                out[1] = clamp_rail(fast_tanh(raw * lfo_r * drv) * 5.0);
                tel[0] = *ep_env;
                tel[1] = mode as f32;
            }
        }
    }
}
