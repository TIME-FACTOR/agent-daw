// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Complete Classics Pack (Modules 46..63 -> 64 Total Built-In Modules!)
// 100% original clean-room AGPL-3.0 DSP math — zero third-party trademarks or copyrighted ROMs.
// [impl->req~ao-dec-1241~1]

use crate::dsp::{
    clamp_rail, fast_tanh, poly_blep, sanitize, voct_to_hz, DelayLine, OnePoleLp, Rng,
    SchmittTrigger, TWO_PI,
};
use crate::eprom::{decode_mulaw, encode_mulaw};
use crate::modules::{ModuleKind, MAX_INPUTS, MAX_OUTPUTS, MAX_PARAMS};

pub enum ClassicsState {
    /// Module 46: A1-666 Crisp Analog Acid/Electro Drum Box (Kick, Snare, Tom, Sizzling 606 Hats/Cymbal)
    Drum606 {
        tk: SchmittTrigger,
        ts: SchmittTrigger,
        th: SchmittTrigger,
        tt: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        k_penv: f32,
        s_ph: f32,
        s_env: f32,
        s_nenv: f32,
        h_env: f32,
        h_ph: [f32; 6],
        t_ph: f32,
        t_env: f32,
        rng: Rng,
    },
    /// Module 47: A1-777 1985 8-Bit Companded House & Latin 727 Drum Machine
    Drum707 {
        tk: SchmittTrigger,
        ts: SchmittTrigger,
        th: SchmittTrigger,
        tl: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        k_penv: f32,
        s_ph: f32,
        s_env: f32,
        h_env: f32,
        h_ph: [f32; 6],
        l_ph: f32,
        l_env: f32,
        hold_mix: f32,
        hold_cnt: f32,
        rng: Rng,
    },
    /// Module 48: A1-RITMO78 1978 Warm Analog Rhythm Box (Woody Kick, Brush Snare, Metal Guiro/Tamb, Bongo)
    DrumCr78 {
        tk: SchmittTrigger,
        ts: SchmittTrigger,
        tm: SchmittTrigger,
        tb: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        s_env: f32,
        m_env: f32,
        m_ph: [f32; 4],
        b_ph: f32,
        b_env: f32,
        rng: Rng,
    },
    /// Module 49: A1-LYNN 1982 Companded Pop/Boogie/Electro Drum Machine (Tunable 8-Bit Acoustic Punch)
    DrumLinn {
        tk: SchmittTrigger,
        ts: SchmittTrigger,
        tc: SchmittTrigger,
        tt: SchmittTrigger,
        k_ph: f32,
        k_env: f32,
        k_penv: f32,
        s_ph: f32,
        s_env: f32,
        c_env: f32,
        c_t: f32,
        t_ph: f32,
        t_env: f32,
        hold_y: f32,
        hold_c: f32,
        rng: Rng,
    },
    /// Module 50: A1-MAXI 3-Oscillator Fat Analog Monosynth (Moog-inspired 24 dB Ladder + Mixer Overload)
    MiniMono {
        p1: f32,
        p2: f32,
        p3: f32,
        s: [f32; 4],
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 51: A1-P5 Dual-Osc Poly-Mod Analog Synth (Hard Sync + Cross-Mod + 24 dB Filter)
    Prophet5 {
        p1: f32,
        p2: f32,
        s: [f32; 4],
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 52: A1-OBY Wide Stereo Analog Brass & Pad Synth (12/24 dB Filter + Analog Drift)
    ObxBrass {
        p1_l: f32,
        p2_l: f32,
        p1_r: f32,
        p2_r: f32,
        ic1_l: f32,
        ic2_l: f32,
        ic1_r: f32,
        ic2_r: f32,
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 53: A1-111 Liquid Acid/Electro Mono Synth (Saw + PW + Sub -1/-2 + Self-Osc Filter)
    Mono101 {
        ph: f32,
        sub1: f32,
        sub2: f32,
        s: [f32; 4],
        env: f32,
        gate: SchmittTrigger,
        rng: Rng,
    },
    /// Module 54: A1-MS22 Screaming Dual-Filter Semi-Modular Synth (Ring Mod + Resonant HPF + LPF)
    Ms20Dual {
        p1: f32,
        p2: f32,
        hp_ic1: f32,
        hp_ic2: f32,
        lp_ic1: f32,
        lp_ic2: f32,
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 55: A1-SAT8 Dual-Layer Cross-Mod Stereo Flagship Analog Synth
    Jupiter8 {
        p1: f32,
        p2: f32,
        p3: f32,
        p4: f32,
        s_l: [f32; 4],
        s_r: [f32; 4],
        hp_l: OnePoleLp,
        hp_r: OnePoleLp,
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 56: A1-CZ Authentic Phase Distortion Digital Synth (8 PD Waveforms + DCW Envelope)
    CzPhaseDist {
        ph: f32,
        ph2: f32,
        dcw_env: f32,
        amp_env: f32,
        gate: SchmittTrigger,
    },
    /// Module 57: A1-PGG 8-Bit Stepped Wavetable + Warm 24 dB Analog Lowpass Hybrid
    PpgHybrid {
        ph: f32,
        ph2: f32,
        s: [f32; 4],
        env: f32,
        gate: SchmittTrigger,
    },
    /// Module 58: A1-STRING 70s Divide-Down String Machine & Tape Ensemble (Triple-BBD Chorus)
    StringEnsemble {
        ph: [f32; 4],
        bbd_l: DelayLine,
        bbd_r: DelayLine,
        c_ph1: f32,
        c_ph2: f32,
        c_ph3: f32,
        wow_ph: f32,
        lp_l: OnePoleLp,
        lp_r: OnePoleLp,
    },
    /// Module 59: A1-REESE Split Clean Mono Sub + Stereo Detuned Neuro Notch-Swept Bass
    ReeseBass {
        sub_ph: f32,
        mid_l: [f32; 3],
        mid_r: [f32; 3],
        notch_l_ic1: f32,
        notch_l_ic2: f32,
        notch_r_ic1: f32,
        notch_r_ic2: f32,
        lfo_ph: f32,
    },
    /// Module 60: A1-VOCODER 12-Band Analog Channel Vocoder (Carrier + Modulator -> 12 Filter Banks)
    Vocoder12 {
        mod_ic1: [f32; 12],
        mod_ic2: [f32; 12],
        car_ic1: [f32; 12],
        car_ic2: [f32; 12],
        env: [f32; 12],
    },
    /// Module 61: A1-RE222 Multi-Head Vintage Space Tape Echo + Built-In Spring Reverb
    SpaceEcho201 {
        tape_l: DelayLine,
        tape_r: DelayLine,
        lp_l: OnePoleLp,
        lp_r: OnePoleLp,
        spring: DelayLine,
        spring_lp: OnePoleLp,
        wow_ph: f32,
    },
    /// Module 62: A1-SPRING Vintage Analog Spring Reverb Tank (Dispersive All-Pass Drip/Boing)
    SpringTank {
        dl1: DelayLine,
        dl2: DelayLine,
        ap: [f32; 6],
        lp: OnePoleLp,
    },
    /// Module 63: A1-TAPE Reel-to-Reel & Cassette Lo-Fi Master Processor (Wow/Flutter/Head-Bump/Hiss)
    ReelTape {
        dl_l: DelayLine,
        dl_r: DelayLine,
        wow_ph: f32,
        flut_ph: f32,
        bump_l: OnePoleLp,
        bump_r: OnePoleLp,
        hf_l: OnePoleLp,
        hf_r: OnePoleLp,
        rng: Rng,
    },
}

const VOCODER_FREQS: [f32; 12] = [
    150.0, 240.0, 380.0, 580.0, 860.0, 1250.0, 1800.0, 2550.0, 3550.0, 4900.0, 6800.0, 9200.0,
];

impl ClassicsState {
    pub fn new(kind: ModuleKind, seed: u32, _sr: f32, params: &mut [f32; MAX_PARAMS]) -> Option<Self> {
        match kind {
            ModuleKind::Drum606 => {
                params[0] = 56.0; // kick tune Hz
                params[1] = 0.24; // kick decay s
                params[2] = 240.0; // snare tone Hz
                params[3] = 0.72; // snare snappy
                params[4] = 0.16; // sizzling 606 hat decay s
                params[5] = 135.0; // tom tune Hz
                params[6] = 0.25; // analog drive
                Some(Self::Drum606 {
                    tk: SchmittTrigger::default(),
                    ts: SchmittTrigger::default(),
                    th: SchmittTrigger::default(),
                    tt: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    k_penv: 0.0,
                    s_ph: 0.0,
                    s_env: 0.0,
                    s_nenv: 0.0,
                    h_env: 0.0,
                    h_ph: [0.0; 6],
                    t_ph: 0.0,
                    t_env: 0.0,
                    rng: Rng::new(seed ^ 0x6060),
                })
            }
            ModuleKind::Drum707 => {
                params[0] = 54.0; // kick tune Hz
                params[1] = 0.28; // kick punch decay
                params[2] = 215.0; // snare crisp tone
                params[3] = 0.18; // hat / tamb decay
                params[4] = 0.0; // 707 vs 727 Latin mode (0=707 Rim/Cowbell, 1=727 Conga/Agogo)
                params[5] = 25000.0; // 8-bit companded clock Hz
                params[6] = 0.3; // grit / drive
                Some(Self::Drum707 {
                    tk: SchmittTrigger::default(),
                    ts: SchmittTrigger::default(),
                    th: SchmittTrigger::default(),
                    tl: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    k_penv: 0.0,
                    s_ph: 0.0,
                    s_env: 0.0,
                    h_env: 0.0,
                    h_ph: [0.0; 6],
                    l_ph: 0.0,
                    l_env: 0.0,
                    hold_mix: 0.0,
                    hold_cnt: 0.0,
                    rng: Rng::new(seed ^ 0x7070),
                })
            }
            ModuleKind::DrumCr78 => {
                params[0] = 58.0; // woody kick tune
                params[1] = 0.2; // kick decay
                params[2] = 0.14; // brush snare decay
                params[3] = 0.22; // metallic guiro/tamb decay
                params[4] = 290.0; // analog bongo tune
                params[5] = 0.3; // vintage warmth
                Some(Self::DrumCr78 {
                    tk: SchmittTrigger::default(),
                    ts: SchmittTrigger::default(),
                    tm: SchmittTrigger::default(),
                    tb: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    s_env: 0.0,
                    m_env: 0.0,
                    m_ph: [0.0; 4],
                    b_ph: 0.0,
                    b_env: 0.0,
                    rng: Rng::new(seed ^ 0xC478),
                })
            }
            ModuleKind::DrumLinn => {
                params[0] = 1.0; // kick tuning ratio (0.5..1.8)
                params[1] = 1.0; // snare tuning ratio
                params[2] = 0.35; // snare crack / gate
                params[3] = 0.24; // clap / cabasa decay
                params[4] = 1.0; // tom tuning ratio
                params[5] = 28000.0; // companded DAC clock Hz
                params[6] = 0.35; // punch drive
                Some(Self::DrumLinn {
                    tk: SchmittTrigger::default(),
                    ts: SchmittTrigger::default(),
                    tc: SchmittTrigger::default(),
                    tt: SchmittTrigger::default(),
                    k_ph: 0.0,
                    k_env: 0.0,
                    k_penv: 0.0,
                    s_ph: 0.0,
                    s_env: 0.0,
                    c_env: 0.0,
                    c_t: 0.0,
                    t_ph: 0.0,
                    t_env: 0.0,
                    hold_y: 0.0,
                    hold_c: 0.0,
                    rng: Rng::new(seed ^ 0x1144),
                })
            }
            ModuleKind::MiniMono => {
                params[0] = -12.0; // osc1 tune st
                params[1] = 0.08; // osc2 detune st
                params[2] = -12.06; // osc3 footage / detune st
                params[3] = 1400.0; // ladder cutoff Hz
                params[4] = 0.42; // emphasis (res)
                params[5] = 0.55; // contour env amt
                params[6] = 0.38; // mixer overload
                params[7] = 0.35; // decay s
                Some(Self::MiniMono {
                    p1: 0.0,
                    p2: 0.21,
                    p3: 0.57,
                    s: [0.0; 4],
                    env: 0.8,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::Prophet5 => {
                params[0] = 0.0; // coarse st
                params[1] = 7.0; // osc B interval / detune st
                params[2] = 0.45; // poly-mod (osc B -> osc A freq)
                params[3] = 0.0; // hard sync toggle
                params[4] = 1800.0; // filter cutoff Hz
                params[5] = 0.38; // resonance
                params[6] = 0.45; // filter env amt
                params[7] = 0.5; // decay s
                Some(Self::Prophet5 {
                    p1: 0.0,
                    p2: 0.33,
                    s: [0.0; 4],
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::ObxBrass => {
                params[0] = 0.0; // coarse st
                params[1] = 0.18; // stereo analog detune
                params[2] = 1900.0; // SEM cutoff Hz
                params[3] = 0.32; // resonance
                params[4] = 0.6; // brass swell env amt
                params[5] = 0.08; // brass attack s
                params[6] = 0.65; // decay s
                params[7] = 0.85; // stereo spread
                Some(Self::ObxBrass {
                    p1_l: 0.0,
                    p2_l: 0.19,
                    p1_r: 0.47,
                    p2_r: 0.73,
                    ic1_l: 0.0,
                    ic2_l: 0.0,
                    ic1_r: 0.0,
                    ic2_r: 0.0,
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::Mono101 => {
                params[0] = -12.0; // tune st
                params[1] = 0.65; // saw level
                params[2] = 0.55; // pulse level
                params[3] = 0.5; // pw
                params[4] = 0.6; // sub level
                params[5] = 0.0; // sub mode (0=-1 oct, 1=-2 oct, 2=-2 25% pulse)
                params[6] = 1200.0; // cutoff Hz
                params[7] = 0.52; // res
                params[8] = 0.3; // decay s
                Some(Self::Mono101 {
                    ph: 0.0,
                    sub1: 0.0,
                    sub2: 0.0,
                    s: [0.0; 4],
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                    rng: Rng::new(seed ^ 0x1010),
                })
            }
            ModuleKind::Ms20Dual => {
                params[0] = -12.0; // tune st
                params[1] = 0.12; // osc2 pitch/ring interval
                params[2] = 0.25; // ring mod mix
                params[3] = 140.0; // HPF cutoff Hz
                params[4] = 0.58; // HPF peak (screaming bass boost!)
                params[5] = 2400.0; // LPF cutoff Hz
                params[6] = 0.62; // LPF peak
                params[7] = 0.55; // ESP overdrive
                Some(Self::Ms20Dual {
                    p1: 0.0,
                    p2: 0.41,
                    hp_ic1: 0.0,
                    hp_ic2: 0.0,
                    lp_ic1: 0.0,
                    lp_ic2: 0.0,
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::Jupiter8 => {
                params[0] = 0.0; // coarse st
                params[1] = 0.22; // cross-mod amt
                params[2] = 0.35; // dual-layer detune
                params[3] = 180.0; // hi-pass Hz
                params[4] = 2600.0; // low-pass Hz
                params[5] = 0.3; // res
                params[6] = 0.5; // env amt
                params[7] = 0.7; // decay s
                Some(Self::Jupiter8 {
                    p1: 0.0,
                    p2: 0.17,
                    p3: 0.43,
                    p4: 0.79,
                    s_l: [0.0; 4],
                    s_r: [0.0; 4],
                    hp_l: OnePoleLp::default(),
                    hp_r: OnePoleLp::default(),
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::CzPhaseDist => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // PD wave (0=Saw, 1=Square, 2=Pulse, 3=DblSine, 4=SawPulse, 5=Res1, 6=Res2, 7=Res3)
                params[2] = 0.68; // DCW distortion depth 0..1
                params[3] = 0.15; // detune line 2
                params[4] = 0.35; // DCW decay s
                params[5] = 0.65; // amp decay s
                Some(Self::CzPhaseDist {
                    ph: 0.0,
                    ph2: 0.31,
                    dcw_env: 0.85,
                    amp_env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::PpgHybrid => {
                params[0] = 0.0; // coarse st
                params[1] = 0.35; // wavetable index 0..1
                params[2] = 1.0; // stepped 8-bit grit (0=smooth, 1=stepped PPG)
                params[3] = 2200.0; // analog 24 dB filter Hz
                params[4] = 0.35; // res
                params[5] = 0.45; // env -> filter & wave
                params[6] = 0.55; // decay s
                Some(Self::PpgHybrid {
                    ph: 0.0,
                    ph2: 0.27,
                    s: [0.0; 4],
                    env: 0.85,
                    gate: SchmittTrigger::default(),
                })
            }
            ModuleKind::StringEnsemble => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // model (0=Solina Strings, 1=Tape Choir, 2=Tape Flute, 3=Brass Strings)
                params[2] = 0.72; // triple-BBD ensemble depth
                params[3] = 0.55; // brightness
                params[4] = 0.25; // tape wow/flutter
                Some(Self::StringEnsemble {
                    ph: [0.0, 0.25, 0.5, 0.75],
                    bbd_l: DelayLine::new(4096),
                    bbd_r: DelayLine::new(4096),
                    c_ph1: 0.0,
                    c_ph2: 0.33,
                    c_ph3: 0.67,
                    wow_ph: 0.0,
                    lp_l: OnePoleLp::default(),
                    lp_r: OnePoleLp::default(),
                })
            }
            ModuleKind::ReeseBass => {
                params[0] = -24.0; // tune st (sub bass register)
                params[1] = 0.48; // neuro detune 0..1
                params[2] = 0.75; // clean mono sub mix
                params[3] = 520.0; // notch/growl center Hz
                params[4] = 0.45; // growl LFO rate Hz
                params[5] = 0.55; // neuro distortion
                Some(Self::ReeseBass {
                    sub_ph: 0.0,
                    mid_l: [0.0, 0.31, 0.67],
                    mid_r: [0.13, 0.49, 0.83],
                    notch_l_ic1: 0.0,
                    notch_l_ic2: 0.0,
                    notch_r_ic1: 0.0,
                    notch_r_ic2: 0.0,
                    lfo_ph: 0.0,
                })
            }
            ModuleKind::Vocoder12 => {
                params[0] = 0.0; // formant shift (-1..1)
                params[1] = 0.04; // envelope release s
                params[2] = 0.78; // band Q resonance
                params[3] = 0.85; // wet mix
                Some(Self::Vocoder12 {
                    mod_ic1: [0.0; 12],
                    mod_ic2: [0.0; 12],
                    car_ic1: [0.0; 12],
                    car_ic2: [0.0; 12],
                    env: [0.0; 12],
                })
            }
            ModuleKind::SpaceEcho201 => {
                params[0] = 0.32; // repeat rate (delay s)
                params[1] = 0.58; // intensity (feedback)
                params[2] = 2.0; // tape head mode (0=Head1, 1=Head1+2, 2=Head1+2+3, 3=Dub Wash)
                params[3] = 0.35; // spring reverb send
                params[4] = 0.35; // tape wow & age
                params[5] = 0.48; // wet mix
                Some(Self::SpaceEcho201 {
                    tape_l: DelayLine::new(65536),
                    tape_r: DelayLine::new(65536),
                    lp_l: OnePoleLp::default(),
                    lp_r: OnePoleLp::default(),
                    spring: DelayLine::new(4096),
                    spring_lp: OnePoleLp::default(),
                    wow_ph: 0.0,
                })
            }
            ModuleKind::SpringTank => {
                params[0] = 0.68; // decay / dwell
                params[1] = 0.62; // boing / drip dispersion
                params[2] = 0.55; // tone
                params[3] = 0.45; // mix
                Some(Self::SpringTank {
                    dl1: DelayLine::new(4096),
                    dl2: DelayLine::new(4096),
                    ap: [0.0; 6],
                    lp: OnePoleLp::default(),
                })
            }
            ModuleKind::ReelTape => {
                params[0] = 0.45; // magnetic saturation drive
                params[1] = 0.3; // wow & flutter
                params[2] = 0.45; // head-bump low warmth
                params[3] = 0.4; // tape age / HF rolloff
                params[4] = 0.18; // analog hiss floor
                Some(Self::ReelTape {
                    dl_l: DelayLine::new(4096),
                    dl_r: DelayLine::new(4096),
                    wow_ph: 0.0,
                    flut_ph: 0.0,
                    bump_l: OnePoleLp::default(),
                    bump_r: OnePoleLp::default(),
                    hf_l: OnePoleLp::default(),
                    hf_r: OnePoleLp::default(),
                    rng: Rng::new(seed ^ 0x7A9E),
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
            Self::Drum606 {
                tk, ts, th, tt, k_ph, k_env, k_penv, s_ph, s_env, s_nenv, h_env, h_ph, t_ph, t_env, rng,
            } => {
                if tk.process(inp[0]) { *k_env = 1.0; *k_penv = 1.0; *k_ph = 0.0; }
                if ts.process(inp[1]) { *s_env = 1.0; *s_nenv = 1.0; }
                if th.process(inp[2]) { *h_env = 1.0; }
                if tt.process(inp[3]) { *t_env = 1.0; *t_ph = 0.0; }

                // 606 Tight Punchy Analog Kick
                let kf = p[0].clamp(38.0, 95.0) + 165.0 * *k_penv;
                *k_ph = (*k_ph + kf * dt).fract();
                *k_penv *= (-dt / 0.012).exp();
                *k_env *= (-dt / p[1].clamp(0.06, 0.7)).exp();
                let kick = fast_tanh((*k_ph * TWO_PI).sin() * *k_env * (1.25 + p[6].clamp(0.0, 1.0) * 1.8));

                // 606 Sharp Metallic Snare
                *s_ph = (*s_ph + p[2].clamp(160.0, 360.0) * dt).fract();
                *s_env *= (-dt / 0.055).exp();
                *s_nenv *= (-dt / 0.13).exp();
                let snare = fast_tanh((*s_ph * TWO_PI).sin() * *s_env * 0.55 + rng.bipolar() * *s_nenv * p[3].clamp(0.0, 1.0) * 0.92);

                // Iconic Sizzling 606 6-Osc Metallic Hi-Hat / Cymbal
                const H606: [f32; 6] = [245.0, 366.0, 489.0, 673.0, 845.0, 1180.0];
                let mut hm = 0.0_f32;
                for i in 0..6 {
                    h_ph[i] = (h_ph[i] + H606[i] * dt).fract();
                    hm += if h_ph[i] < 0.5 { 1.0 } else { -1.0 };
                }
                *h_env *= (-dt / p[4].clamp(0.02, 0.95)).exp();
                let hat = (hm * 0.15 + rng.bipolar() * 0.28) * *h_env;

                // 606 Analog Tom
                *t_ph = (*t_ph + (p[5].clamp(75.0, 260.0) * (1.0 + *t_env * 0.55)) * dt).fract();
                *t_env *= (-dt / 0.16).exp();
                let tom = (*t_ph * TWO_PI).sin() * *t_env * 0.9;

                let mix = fast_tanh((kick * 1.1 + snare * 0.85 + hat * 0.85 + tom * 0.75) * 0.85);
                out[0] = clamp_rail(mix * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(hat * 5.0);
                out[4] = clamp_rail(tom * 5.0);
                tel[0] = *k_env; tel[1] = *s_env; tel[2] = *h_env; tel[3] = *t_env;
            }

            Self::Drum707 {
                tk, ts, th, tl, k_ph, k_env, k_penv, s_ph, s_env, h_env, h_ph, l_ph, l_env, hold_mix, hold_cnt, rng,
            } => {
                if tk.process(inp[0]) { *k_env = 1.0; *k_penv = 1.0; *k_ph = 0.0; }
                if ts.process(inp[1]) { *s_env = 1.0; }
                if th.process(inp[2]) { *h_env = 1.0; }
                if tl.process(inp[3]) { *l_env = 1.0; *l_ph = 0.0; }

                // 707 Punchy House Kick + Crisp Snare + 8-Bit µ-Law Companded DAC Stage
                let kf = p[0].clamp(38.0, 90.0) + 210.0 * *k_penv;
                *k_ph = (*k_ph + kf * dt).fract();
                *k_penv *= (-dt / 0.010).exp();
                *k_env *= (-dt / p[1].clamp(0.08, 0.7)).exp();
                let kick = ((*k_ph * TWO_PI).sin() * 0.85 + (if *k_penv > 0.7 { rng.bipolar() * 0.45 } else { 0.0 })) * *k_env;

                *s_ph = (*s_ph + p[2].clamp(160.0, 320.0) * dt).fract();
                *s_env *= (-dt / 0.13).exp();
                let snare = ((*s_ph * TWO_PI).sin() * 0.5 + rng.bipolar() * 0.85) * *s_env;

                const H707: [f32; 6] = [310.0, 470.0, 620.0, 890.0, 1210.0, 1580.0];
                let mut hm = 0.0_f32;
                for i in 0..6 {
                    h_ph[i] = (h_ph[i] + H707[i] * dt).fract();
                    hm += if h_ph[i] < 0.5 { 1.0 } else { -1.0 };
                }
                *h_env *= (-dt / p[3].clamp(0.03, 0.65)).exp();
                let hat = (hm * 0.12 + rng.bipolar() * 0.4) * *h_env;

                // 707 Rim/Cowbell vs 727 Latin Conga/Agogo switch
                let latin = p[4] >= 0.5;
                let lf = if latin { 265.0 + 180.0 * *l_env } else { 620.0 };
                *l_ph = (*l_ph + lf * dt).fract();
                *l_env *= (-dt / if latin { 0.22 } else { 0.055 }).exp();
                let perc = if latin {
                    ((*l_ph * TWO_PI).sin() * 0.7 + (*l_ph * 2.0 * TWO_PI).sin() * 0.35) * *l_env
                } else {
                    ((*l_ph * TWO_PI).sin() * 0.6 + (*l_ph * 2.7 * TWO_PI).sin() * 0.55) * *l_env
                };

                // Authentic 25 kHz 8-bit µ-law companding crunch (1985 PCM hardware character)
                let raw = fast_tanh((kick * 1.15 + snare * 0.9 + hat * 0.75 + perc * 0.85) * (0.9 + p[6].clamp(0.0, 1.0)));
                let period = (sr / p[5].clamp(6000.0, 48000.0)).max(1.0);
                *hold_cnt += 1.0;
                if *hold_cnt >= period {
                    *hold_cnt -= period;
                    *hold_mix = decode_mulaw(encode_mulaw(raw));
                }
                out[0] = clamp_rail(*hold_mix * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(hat * 5.0);
                out[4] = clamp_rail(perc * 5.0);
                tel[0] = *k_env; tel[1] = *s_env; tel[2] = *h_env; tel[3] = *l_env;
            }

            Self::DrumCr78 {
                tk, ts, tm, tb, k_ph, k_env, s_env, m_env, m_ph, b_ph, b_env, rng,
            } => {
                if tk.process(inp[0]) { *k_env = 1.0; *k_ph = 0.0; }
                if ts.process(inp[1]) { *s_env = 1.0; }
                if tm.process(inp[2]) { *m_env = 1.0; }
                if tb.process(inp[3]) { *b_env = 1.0; *b_ph = 0.0; }

                *k_ph = (*k_ph + (p[0].clamp(40.0, 95.0) + 95.0 * *k_env) * dt).fract();
                *k_env *= (-dt / p[1].clamp(0.06, 0.5)).exp();
                let kick = (*k_ph * TWO_PI).sin() * *k_env * 0.95;

                *s_env *= (-dt / p[2].clamp(0.04, 0.4)).exp();
                let snare = rng.bipolar() * *s_env * 0.75;

                const MCR: [f32; 4] = [430.0, 710.0, 1140.0, 1980.0];
                let mut mm = 0.0_f32;
                for i in 0..4 {
                    m_ph[i] = (m_ph[i] + MCR[i] * dt).fract();
                    mm += (m_ph[i] * TWO_PI).sin();
                }
                *m_env *= (-dt / p[3].clamp(0.05, 0.65)).exp();
                let metal = (mm * 0.2 + rng.bipolar() * 0.35) * *m_env;

                *b_ph = (*b_ph + (p[4].clamp(140.0, 480.0) * (1.0 + *b_env * 0.25)) * dt).fract();
                *b_env *= (-dt / 0.11).exp();
                let bongo = (*b_ph * TWO_PI).sin() * *b_env * 0.85;

                let mix = fast_tanh((kick + snare + metal + bongo) * (0.85 + p[5].clamp(0.0, 1.0) * 0.6));
                out[0] = clamp_rail(mix * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(metal * 5.0);
                out[4] = clamp_rail(bongo * 5.0);
                tel[0] = *k_env; tel[1] = *s_env; tel[2] = *m_env; tel[3] = *b_env;
            }

            Self::DrumLinn {
                tk, ts, tc, tt, k_ph, k_env, k_penv, s_ph, s_env, c_env, c_t, t_ph, t_env, hold_y, hold_c, rng,
            } => {
                if tk.process(inp[0]) { *k_env = 1.0; *k_penv = 1.0; *k_ph = 0.0; }
                if ts.process(inp[1]) { *s_env = 1.0; }
                if tc.process(inp[2]) { *c_env = 1.0; *c_t = 0.0; }
                if tt.process(inp[3]) { *t_env = 1.0; *t_ph = 0.0; }

                let kt = p[0].clamp(0.5, 1.8);
                let st = p[1].clamp(0.5, 1.8);
                let ttune = p[4].clamp(0.5, 1.8);

                *k_ph = (*k_ph + (52.0 * kt + 175.0 * kt * *k_penv) * dt).fract();
                *k_penv *= (-dt / 0.015).exp();
                *k_env *= (-dt / 0.24).exp();
                let kick = ((*k_ph * TWO_PI).sin() * 0.9 + (if *k_penv > 0.65 { rng.bipolar() * 0.35 } else { 0.0 })) * *k_env;

                *s_ph = (*s_ph + 195.0 * st * dt).fract();
                *s_env *= (-dt / (0.11 + p[2].clamp(0.0, 1.0) * 0.24)).exp();
                let snare = ((*s_ph * TWO_PI).sin() * 0.55 + rng.bipolar() * 0.92) * *s_env;

                *c_t += dt;
                *c_env *= (-dt / p[3].clamp(0.06, 0.5)).exp();
                let clap = rng.bipolar() * *c_env * if *c_t < 0.025 { 1.0 } else { 0.8 };

                *t_ph = (*t_ph + (115.0 * ttune + 90.0 * ttune * *t_env) * dt).fract();
                *t_env *= (-dt / 0.28).exp();
                let tom = (*t_ph * TWO_PI).sin() * *t_env * 0.95;

                let raw = fast_tanh((kick * 1.15 + snare * 0.95 + clap * 0.8 + tom * 0.85) * (0.9 + p[6].clamp(0.0, 1.0)));
                let period = (sr / p[5].clamp(6000.0, 48000.0)).max(1.0);
                *hold_c += 1.0;
                if *hold_c >= period {
                    *hold_c -= period;
                    *hold_y = decode_mulaw(encode_mulaw(raw));
                }
                out[0] = clamp_rail(*hold_y * 5.0);
                out[1] = clamp_rail(kick * 5.0);
                out[2] = clamp_rail(snare * 5.0);
                out[3] = clamp_rail(clap * 5.0);
                out[4] = clamp_rail(tom * 5.0);
                tel[0] = *k_env; tel[1] = *s_env; tel[2] = *c_env; tel[3] = *t_env;
            }

            Self::MiniMono { p1, p2, p3, s, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / p[7].clamp(0.04, 2.5)).exp(); }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f1 = voct_to_hz(voct).clamp(16.0, sr * 0.42);
                let f2 = voct_to_hz(voct + p[1].clamp(-12.0, 12.0) / 12.0).clamp(16.0, sr * 0.42);
                let f3 = voct_to_hz(voct + p[2].clamp(-24.0, 12.0) / 12.0).clamp(12.0, sr * 0.42);
                let (d1, d2, d3) = (f1 * dt, f2 * dt, f3 * dt);
                *p1 = (*p1 + d1).fract();
                *p2 = (*p2 + d2).fract();
                *p3 = (*p3 + d3).fract();
                let o1 = 2.0 * *p1 - 1.0 - poly_blep(*p1, d1);
                let o2 = 2.0 * *p2 - 1.0 - poly_blep(*p2, d2);
                let o3 = (if *p3 < 0.5 { 1.0 } else { -1.0 }) + poly_blep(*p3, d3) - poly_blep((*p3 + 0.5).fract(), d3);
                let mix = fast_tanh((o1 + o2 * 0.9 + o3 * 0.85) * (0.45 + p[6].clamp(0.0, 1.0) * 1.4));

                let cut_cv = if conn[2] { inp[2] * 0.4 } else { 0.0 };
                let cut = (p[3].clamp(40.0, 14_000.0) * 2.0_f32.powf(*env * p[5].clamp(0.0, 1.0) * 3.5 + cut_cv)).clamp(30.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let k = p[4].clamp(0.0, 0.98) * 3.7;
                let u = fast_tanh(mix - k * s[3]);
                for i in 0..4 {
                    let prev = if i == 0 { u } else { s[i - 1] };
                    s[i] = sanitize(s[i] + a * (prev - s[i]));
                }
                out[0] = clamp_rail(fast_tanh(s[3] * 1.3 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::Prophet5 { p1, p2, s, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / p[7].clamp(0.05, 3.0)).exp(); }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f_b = voct_to_hz(voct + p[1].clamp(-24.0, 24.0) / 12.0).clamp(16.0, sr * 0.42);
                let prev_b = *p2;
                *p2 = (*p2 + f_b * dt).fract();
                let osc_b = 2.0 * *p2 - 1.0;

                // Poly-Mod: Osc B modulates Osc A frequency + optional hard sync
                let pm = p[2].clamp(0.0, 1.0);
                let f_a = (voct_to_hz(voct) * 2.0_f32.powf(osc_b * pm * 1.6)).clamp(16.0, sr * 0.43);
                if p[3] >= 0.5 && *p2 < prev_b {
                    *p1 = 0.0;
                }
                let dp1 = f_a * dt;
                *p1 = (*p1 + dp1).fract();
                let osc_a = 2.0 * *p1 - 1.0 - poly_blep(*p1, dp1);
                let mix = osc_a * 0.65 + osc_b * 0.45;

                let cut = (p[4].clamp(50.0, 14_000.0) * 2.0_f32.powf(*env * p[6].clamp(0.0, 1.0) * 3.2)).clamp(35.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let u = fast_tanh(mix - p[5].clamp(0.0, 0.96) * 3.5 * s[3]);
                for i in 0..4 {
                    let prev = if i == 0 { u } else { s[i - 1] };
                    s[i] = sanitize(s[i] + a * (prev - s[i]));
                }
                out[0] = clamp_rail(fast_tanh(s[3] * 1.25 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::ObxBrass { p1_l, p2_l, p1_r, p2_r, ic1_l, ic2_l, ic1_r, ic2_r, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 0.0; }
                    if gate.is_high() {
                        *env += (1.0 - *env) * (1.0 - (-dt / p[5].clamp(0.005, 1.2)).exp());
                    } else {
                        *env *= (-dt / p[6].clamp(0.05, 3.0)).exp();
                    }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let base = voct_to_hz(voct).clamp(16.0, sr * 0.42);
                let det = p[1].clamp(0.0, 1.0) * 0.018;
                *p1_l = (*p1_l + base * (1.0 - det) * dt).fract();
                *p2_l = (*p2_l + base * (1.0 + det * 0.6) * dt).fract();
                *p1_r = (*p1_r + base * (1.0 + det) * dt).fract();
                *p2_r = (*p2_r + base * (1.0 - det * 0.6) * dt).fract();
                let xl = ((2.0 * *p1_l - 1.0) + (2.0 * *p2_l - 1.0)) * 0.42;
                let xr = ((2.0 * *p1_r - 1.0) + (2.0 * *p2_r - 1.0)) * 0.42;

                // Dual 12 dB SEM stereo resonant filters
                let cut = (p[2].clamp(60.0, 14_000.0) * 2.0_f32.powf(*env * p[4].clamp(0.0, 1.0) * 3.0)).clamp(40.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let k = (2.0 - 1.85 * p[3].clamp(0.0, 0.96)).max(0.08);
                let a1 = 1.0 / (1.0 + g * (g + k));
                let a2 = g * a1;
                let a3 = g * a2;
                let v3l = xl - *ic2_l; let v1l = a1 * *ic1_l + a2 * v3l; let v2l = *ic2_l + a2 * *ic1_l + a3 * v3l;
                *ic1_l = sanitize(2.0 * v1l - *ic1_l); *ic2_l = sanitize(2.0 * v2l - *ic2_l);
                let v3r = xr - *ic2_r; let v1r = a1 * *ic1_r + a2 * v3r; let v2r = *ic2_r + a2 * *ic1_r + a3 * v3r;
                *ic1_r = sanitize(2.0 * v1r - *ic1_r); *ic2_r = sanitize(2.0 * v2r - *ic2_r);

                let sp = p[7].clamp(0.0, 1.0);
                let ol = v2l * (0.5 + sp * 0.5) + v2r * (0.5 - sp * 0.5);
                let or = v2r * (0.5 + sp * 0.5) + v2l * (0.5 - sp * 0.5);
                out[0] = clamp_rail(fast_tanh(ol * 1.35 * *env) * 5.0);
                out[1] = clamp_rail(fast_tanh(or * 1.35 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::Mono101 { ph, sub1, sub2, s, env, gate, rng } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / p[8].clamp(0.03, 2.0)).exp(); }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f = voct_to_hz(voct).clamp(16.0, sr * 0.42);
                let dp = f * dt;
                *ph = (*ph + dp).fract();
                *sub1 = (*sub1 + f * 0.5 * dt).fract();
                *sub2 = (*sub2 + f * 0.25 * dt).fract();
                let saw = 2.0 * *ph - 1.0 - poly_blep(*ph, dp);
                let pw = p[3].clamp(0.08, 0.92);
                let pls = if *ph < pw { 1.0 } else { -1.0 };
                let sm = p[5].round() as usize;
                let sub = match sm {
                    0 => if *sub1 < 0.5 { 1.0 } else { -1.0 },
                    1 => if *sub2 < 0.5 { 1.0 } else { -1.0 },
                    _ => if *sub2 < 0.25 { 1.0 } else { -1.0 },
                };
                let mix = (saw * p[1].clamp(0.0, 1.0) + pls * p[2].clamp(0.0, 1.0) + sub * p[4].clamp(0.0, 1.0) + rng.bipolar() * 0.05) * 0.45;
                let cut = (p[6].clamp(40.0, 14_000.0) * 2.0_f32.powf(*env * 3.0)).clamp(30.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let u = fast_tanh(mix - p[7].clamp(0.0, 0.99) * 3.85 * s[3]);
                for i in 0..4 {
                    let prev = if i == 0 { u } else { s[i - 1] };
                    s[i] = sanitize(s[i] + a * (prev - s[i]));
                }
                out[0] = clamp_rail(fast_tanh(s[3] * 1.3 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::Ms20Dual { p1, p2, hp_ic1, hp_ic2, lp_ic1, lp_ic2, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / 0.35).exp(); }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f1 = voct_to_hz(voct).clamp(18.0, sr * 0.42);
                let f2 = voct_to_hz(voct + p[1].clamp(-12.0, 24.0) / 12.0).clamp(18.0, sr * 0.42);
                *p1 = (*p1 + f1 * dt).fract();
                *p2 = (*p2 + f2 * dt).fract();
                let o1 = 2.0 * *p1 - 1.0;
                let o2 = if *p2 < 0.5 { 1.0 } else { -1.0 };
                let rm = p[2].clamp(0.0, 1.0);
                let raw = fast_tanh(((o1 + o2) * 0.45 * (1.0 - rm) + (o1 * o2) * rm) * (1.0 + p[7].clamp(0.0, 1.0) * 3.5));

                // Dual Korg-35-inspired screaming HPF -> LPF
                let hp_f = p[3].clamp(25.0, 4000.0);
                let hg = (core::f32::consts::PI * hp_f / sr).tan().clamp(0.001, 2.0);
                let hk = (2.0 - 1.9 * p[4].clamp(0.0, 0.96)).max(0.08);
                let ha1 = 1.0 / (1.0 + hg * (hg + hk));
                let hv3 = raw - *hp_ic2; let hv1 = ha1 * *hp_ic1 + hg * ha1 * hv3; let hv2 = *hp_ic2 + hg * ha1 * *hp_ic1 + hg * hg * ha1 * hv3;
                *hp_ic1 = sanitize(2.0 * hv1 - *hp_ic1); *hp_ic2 = sanitize(2.0 * hv2 - *hp_ic2);
                let after_hp = fast_tanh(raw - hk * hv1 - hv2);

                let lp_f = (p[5].clamp(60.0, 14_000.0) * 2.0_f32.powf(*env * 2.2)).clamp(40.0, sr * 0.43);
                let lg = (core::f32::consts::PI * lp_f / sr).tan().clamp(0.001, 2.2);
                let lk = (2.0 - 1.9 * p[6].clamp(0.0, 0.96)).max(0.08);
                let la1 = 1.0 / (1.0 + lg * (lg + lk));
                let lv3 = after_hp - *lp_ic2; let lv1 = la1 * *lp_ic1 + lg * la1 * lv3; let lv2 = *lp_ic2 + lg * la1 * *lp_ic1 + lg * lg * la1 * lv3;
                *lp_ic1 = sanitize(2.0 * lv1 - *lp_ic1); *lp_ic2 = sanitize(2.0 * lv2 - *lp_ic2);

                out[0] = clamp_rail(fast_tanh(lv2 * 1.4 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::Jupiter8 { p1, p2, p3, p4, s_l, s_r, hp_l, hp_r, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / p[7].clamp(0.05, 3.0)).exp(); }
                } else { *env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f = voct_to_hz(voct).clamp(18.0, sr * 0.42);
                let det = p[2].clamp(0.0, 1.0) * 0.014;
                *p2 = (*p2 + f * (1.0 + det) * dt).fract();
                *p4 = (*p4 + f * (1.0 - det) * dt).fract();
                let xmod = p[1].clamp(0.0, 1.0);
                *p1 = (*p1 + f * (1.0 + (*p2 * TWO_PI).sin() * xmod * 0.4) * dt).fract();
                *p3 = (*p3 + f * (1.0 + (*p4 * TWO_PI).sin() * xmod * 0.4) * dt).fract();
                let xl = ((2.0 * *p1 - 1.0) + (2.0 * *p2 - 1.0)) * 0.42;
                let xr = ((2.0 * *p3 - 1.0) + (2.0 * *p4 - 1.0)) * 0.42;

                let hpc = 1.0 - (-TWO_PI * p[3].clamp(20.0, 1200.0) / sr).exp();
                let hl = xl - hp_l.process(xl, hpc);
                let hr = xr - hp_r.process(xr, hpc);

                let cut = (p[4].clamp(80.0, 15_000.0) * 2.0_f32.powf(*env * p[6].clamp(0.0, 1.0) * 2.6)).clamp(40.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let res = p[5].clamp(0.0, 0.94) * 3.4;
                let ul = fast_tanh(hl - res * s_l[3]);
                let ur = fast_tanh(hr - res * s_r[3]);
                for i in 0..4 {
                    s_l[i] = sanitize(s_l[i] + a * ((if i == 0 { ul } else { s_l[i - 1] }) - s_l[i]));
                    s_r[i] = sanitize(s_r[i] + a * ((if i == 0 { ur } else { s_r[i - 1] }) - s_r[i]));
                }
                out[0] = clamp_rail(fast_tanh(s_l[3] * 1.25 * *env) * 5.0);
                out[1] = clamp_rail(fast_tanh(s_r[3] * 1.25 * *env) * 5.0);
                tel[0] = *env;
            }

            Self::CzPhaseDist { ph, ph2, dcw_env, amp_env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *dcw_env = 1.0; *amp_env = 1.0; }
                    *dcw_env *= (-dt / p[4].clamp(0.03, 2.5)).exp();
                    if !gate.is_high() { *amp_env *= (-dt / p[5].clamp(0.04, 3.0)).exp(); }
                } else { *dcw_env = 0.85; *amp_env = 0.9; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f = voct_to_hz(voct).clamp(18.0, sr * 0.4);
                let det = 1.0 + p[3].clamp(0.0, 1.0) * 0.015;
                *ph = (*ph + f * dt).fract();
                *ph2 = (*ph2 + f * det * dt).fract();

                // Clean-room Phase Distortion shaping (d = 0.5 is pure cosine -> d -> 0.02 is bright digital saw/res)
                let dcw = (p[2].clamp(0.0, 1.0) * *dcw_env).clamp(0.0, 0.98);
                let wave = p[1].round().clamp(0.0, 7.0) as usize;
                let pd_eval = |x: f32| -> f32 {
                    let d = (0.5 - dcw * 0.47).max(0.02);
                    match wave {
                        0 => {
                            // Saw PD
                            let warped = if x < d { 0.5 * x / d } else { 0.5 + 0.5 * (x - d) / (1.0 - d) };
                            -(warped * TWO_PI).cos()
                        }
                        1 => {
                            // Square PD
                            let w = if x < 0.5 {
                                (x / d).min(1.0) * 0.5
                            } else {
                                0.5 + ((x - 0.5) / d).min(1.0) * 0.5
                            };
                            -(w * TWO_PI).cos()
                        }
                        2 => {
                            // Pulse PD
                            let w = if x < d * 2.0 { x / (d * 2.0) } else { 1.0 };
                            -(w * TWO_PI).cos()
                        }
                        3 => {
                            // Double-Sine PD
                            let w = if x < d { x / d } else { 1.0 + (x - d) / (1.0 - d) };
                            -(w * TWO_PI).cos()
                        }
                        4 => {
                            // Saw-Pulse hybrid
                            let w = if x < 0.5 { x } else { 0.5 + ((x - 0.5) / d).min(1.0) * 0.5 };
                            -(w * TWO_PI).cos()
                        }
                        _ => {
                            // Resonance I/II/III windowed harmonic sync (signature CZ lead/bass!)
                            let mult = (wave - 4) as f32 * 2.0 + 1.0 + dcw * 7.0;
                            let win = 1.0 - x;
                            -(x * mult * TWO_PI).cos() * win
                        }
                    }
                };
                let s = (pd_eval(*ph) + pd_eval(*ph2) * 0.7) * 0.58 * *amp_env;
                out[0] = clamp_rail(fast_tanh(s * 1.25) * 5.0);
                tel[0] = *dcw_env;
            }

            Self::PpgHybrid { ph, ph2, s, env, gate } => {
                if conn[1] {
                    if gate.process(inp[1]) { *env = 1.0; }
                    if !gate.is_high() { *env *= (-dt / p[6].clamp(0.05, 3.0)).exp(); }
                } else { *env = 0.88; }
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                let f = voct_to_hz(voct).clamp(18.0, sr * 0.42);
                *ph = (*ph + f * dt).fract();
                *ph2 = (*ph2 + f * 1.005 * dt).fract();

                let wt_cv = if conn[2] { inp[2] * 0.1 } else { 0.0 };
                let mut wt = (p[1] + wt_cv + *env * p[5] * 0.35).clamp(0.0, 1.0);
                if p[2] >= 0.5 {
                    wt = (wt * 15.0).round() / 15.0; // Authentic stepped 8-bit PPG wavetable scan!
                }
                let eval_ppg = |x: f32| -> f32 {
                    let qx = (x * 64.0).floor() / 64.0;
                    let raw = (qx * TWO_PI).sin() * (1.0 - wt * 0.4)
                        + (qx * (3.0 + wt * 6.0) * TWO_PI).sin() * 0.5 * wt
                        + (qx * (7.0 + wt * 9.0) * TWO_PI).sin() * 0.35 * wt;
                    // 8-bit DAC quantization
                    (raw * 127.0).round() / 127.0
                };
                let osc = (eval_ppg(*ph) + eval_ppg(*ph2)) * 0.5;
                let cut = (p[3].clamp(80.0, 15_000.0) * 2.0_f32.powf(*env * p[5].clamp(0.0, 1.0) * 2.5)).clamp(40.0, sr * 0.43);
                let g = (core::f32::consts::PI * cut / sr).tan().clamp(0.001, 2.2);
                let a = g / (1.0 + g);
                let u = fast_tanh(osc - p[4].clamp(0.0, 0.94) * 3.4 * s[3]);
                for i in 0..4 {
                    s[i] = sanitize(s[i] + a * ((if i == 0 { u } else { s[i - 1] }) - s[i]));
                }
                out[0] = clamp_rail(fast_tanh(s[3] * 1.3 * *env) * 5.0);
                tel[0] = wt;
            }

            Self::StringEnsemble { ph, bbd_l, bbd_r, c_ph1, c_ph2, c_ph3, wow_ph, lp_l, lp_r } => {
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-24.0, 24.0) / 12.0;
                *wow_ph = (*wow_ph + 0.95 * dt).fract();
                let wow = 1.0 + (*wow_ph * TWO_PI).sin() * p[4].clamp(0.0, 1.0) * 0.008;
                let f = voct_to_hz(voct).clamp(24.0, sr * 0.35) * wow;
                let mode = p[1].round().clamp(0.0, 3.0) as usize;
                let mults = [0.5_f32, 1.0, 2.0, 4.0];
                let mut dry = 0.0_f32;
                for i in 0..4 {
                    ph[i] = (ph[i] + f * mults[i] * dt).fract();
                    let s = match mode {
                        0 => (2.0 * ph[i] - 1.0) * [0.3, 0.5, 0.35, 0.2][i],                 // Solina Strings
                        1 => (ph[i] * TWO_PI + (ph[i] * 3.0 * TWO_PI).sin() * 0.5).sin() * [0.2, 0.55, 0.35, 0.15][i], // Tape Choir
                        2 => (ph[i] * TWO_PI).sin() * [0.1, 0.75, 0.25, 0.05][i],            // Tape Flute
                        _ => (if ph[i] < 0.35 { 1.0 } else { -1.0 }) * [0.35, 0.45, 0.3, 0.15][i], // Brass Strings
                    };
                    dry += s;
                }

                // Classic Triple-BBD Solina Ensemble Chorus (0.6 Hz + 6.0 Hz dual-speed modulation!)
                bbd_l.push(dry);
                bbd_r.push(dry);
                *c_ph1 = (*c_ph1 + 0.62 * dt).fract();
                *c_ph2 = (*c_ph2 + 5.95 * dt).fract();
                *c_ph3 = (*c_ph3 + 0.88 * dt).fract();
                let dep = p[2].clamp(0.0, 1.0);
                let mod_l = ((*c_ph1 * TWO_PI).sin() * 0.0025 + (*c_ph2 * TWO_PI).sin() * 0.00055) * dep * sr;
                let mod_r = ((*c_ph3 * TWO_PI).sin() * 0.0025 - (*c_ph2 * TWO_PI).sin() * 0.00055) * dep * sr;
                let wl = dry * (1.0 - dep * 0.45) + bbd_l.read_frac(0.007 * sr + mod_l) * (0.65 * dep);
                let wr = dry * (1.0 - dep * 0.45) + bbd_r.read_frac(0.007 * sr + mod_r) * (0.65 * dep);

                let br = 1.0 - (-TWO_PI * (500.0 + p[3].clamp(0.0, 1.0) * 7500.0) / sr).exp();
                out[0] = clamp_rail(fast_tanh(lp_l.process(wl, br) * 1.25) * 5.0);
                out[1] = clamp_rail(fast_tanh(lp_r.process(wr, br) * 1.25) * 5.0);
                tel[0] = mode as f32;
            }

            Self::ReeseBass {
                sub_ph, mid_l, mid_r, notch_l_ic1, notch_l_ic2, notch_r_ic1, notch_r_ic2, lfo_ph,
            } => {
                let voct = (if conn[0] { inp[0] } else { 0.0 }) + p[0].clamp(-36.0, 12.0) / 12.0;
                let base = voct_to_hz(voct).clamp(24.0, 440.0);
                *sub_ph = (*sub_ph + base * dt).fract();
                let clean_sub = (*sub_ph * TWO_PI).sin() * p[2].clamp(0.0, 1.0) * 0.72;

                // Detuned stereo mid saws (octave up + unison beatings)
                let det = p[1].clamp(0.0, 1.0) * 0.025;
                let offs = [-det, 0.0, det * 1.13];
                let mut ml = 0.0_f32;
                let mut mr = 0.0_f32;
                for i in 0..3 {
                    mid_l[i] = (mid_l[i] + base * 2.0 * (1.0 + offs[i]) * dt).fract();
                    mid_r[i] = (mid_r[i] + base * 2.0 * (1.0 - offs[i] * 0.95) * dt).fract();
                    ml += 2.0 * mid_l[i] - 1.0;
                    mr += 2.0 * mid_r[i] - 1.0;
                }
                let drv = 1.2 + p[5].clamp(0.0, 1.0) * 5.0;
                ml = fast_tanh(ml * 0.28 * drv);
                mr = fast_tanh(mr * 0.28 * drv);

                // Moving neuro notch filter on mids while mono sub stays rock-solid!
                *lfo_ph = (*lfo_ph + p[4].clamp(0.05, 8.0) * dt).fract();
                let cv = if conn[1] { inp[1] * 0.3 } else { 0.0 };
                let nf = (p[3].clamp(140.0, 4200.0) * 2.0_f32.powf((*lfo_ph * TWO_PI).sin() * 1.3 + cv)).clamp(120.0, sr * 0.4);
                let g = (core::f32::consts::PI * nf / sr).tan().clamp(0.002, 2.0);
                let k = 0.35_f32;
                let a1 = 1.0 / (1.0 + g * (g + k));
                let a2 = g * a1; let a3 = g * a2;
                let v3l = ml - *notch_l_ic2; let v1l = a1 * *notch_l_ic1 + a2 * v3l; let v2l = *notch_l_ic2 + a2 * *notch_l_ic1 + a3 * v3l;
                *notch_l_ic1 = sanitize(2.0 * v1l - *notch_l_ic1); *notch_l_ic2 = sanitize(2.0 * v2l - *notch_l_ic2);
                let notch_l = ml - k * v1l;

                let v3r = mr - *notch_r_ic2; let v1r = a1 * *notch_r_ic1 + a2 * v3r; let v2r = *notch_r_ic2 + a2 * *notch_r_ic1 + a3 * v3r;
                *notch_r_ic1 = sanitize(2.0 * v1r - *notch_r_ic1); *notch_r_ic2 = sanitize(2.0 * v2r - *notch_r_ic2);
                let notch_r = mr - k * v1r;

                out[0] = clamp_rail(fast_tanh(clean_sub + notch_l * 0.6) * 5.0);
                out[1] = clamp_rail(fast_tanh(clean_sub + notch_r * 0.6) * 5.0);
                out[2] = clamp_rail(clean_sub * 5.0);
                tel[0] = (*lfo_ph * TWO_PI).sin() * 0.5 + 0.5;
            }

            Self::Vocoder12 { mod_ic1, mod_ic2, car_ic1, car_ic2, env } => {
                let car = inp[0] * 0.2;
                let modu = if conn[1] { inp[1] * 0.2 } else { car };
                let shift = 2.0_f32.powf(p[0].clamp(-1.0, 1.0) * 0.7);
                let rel = 1.0 - (-dt / p[1].clamp(0.005, 0.35)).exp();
                let q_k = (0.75 - p[2].clamp(0.1, 0.96) * 0.65).max(0.06);

                let mut wet = 0.0_f32;
                for b in 0..12 {
                    let mf = VOCODER_FREQS[b].clamp(80.0, sr * 0.42);
                    let mg = (core::f32::consts::PI * mf / sr).tan().clamp(0.002, 2.0);
                    let ma1 = 1.0 / (1.0 + mg * (mg + q_k));
                    let mv3 = modu - mod_ic2[b];
                    let mv1 = ma1 * mod_ic1[b] + mg * ma1 * mv3;
                    let mv2 = mod_ic2[b] + mg * ma1 * mod_ic1[b] + mg * mg * ma1 * mv3;
                    mod_ic1[b] = sanitize(2.0 * mv1 - mod_ic1[b]);
                    mod_ic2[b] = sanitize(2.0 * mv2 - mod_ic2[b]);
                    let mag = mv1.abs();
                    env[b] = sanitize(env[b] + (mag - env[b]) * if mag > env[b] { 0.3 } else { rel });

                    let cf = (mf * shift).clamp(80.0, sr * 0.42);
                    let cg = (core::f32::consts::PI * cf / sr).tan().clamp(0.002, 2.0);
                    let ca1 = 1.0 / (1.0 + cg * (cg + q_k));
                    let cv3 = car - car_ic2[b];
                    let cv1 = ca1 * car_ic1[b] + cg * ca1 * cv3;
                    let cv2 = car_ic2[b] + cg * ca1 * car_ic1[b] + cg * cg * ca1 * cv3;
                    car_ic1[b] = sanitize(2.0 * cv1 - car_ic1[b]);
                    car_ic2[b] = sanitize(2.0 * cv2 - car_ic2[b]);

                    wet += cv1 * env[b] * 2.8;
                }
                let mix = p[3].clamp(0.0, 1.0);
                out[0] = clamp_rail(fast_tanh(car * (1.0 - mix) + wet * mix) * 5.0);
                tel[0] = env[3].min(1.0);
                tel[1] = env[7].min(1.0);
            }

            Self::SpaceEcho201 { tape_l, tape_r, lp_l, lp_r, spring, spring_lp, wow_ph } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                *wow_ph = (*wow_ph + 0.68 * dt).fract();
                let wow = (*wow_ph * TWO_PI).sin() * p[4].clamp(0.0, 1.0) * 0.0025 * sr;
                let base_d = (p[0].clamp(0.06, 0.95) * sr).clamp(256.0, 58000.0);
                let mode = p[2].round().clamp(0.0, 3.0) as usize;

                // 3 authentic tape playback heads (1x, 0.62x, 0.38x)
                let h1l = tape_l.read_frac(base_d + wow);
                let h1r = tape_r.read_frac(base_d * 0.98 - wow);
                let h2l = tape_l.read_frac(base_d * 0.62 + wow * 0.7);
                let h2r = tape_r.read_frac(base_d * 0.64 - wow * 0.7);
                let h3l = tape_l.read_frac(base_d * 0.38);
                let h3r = tape_r.read_frac(base_d * 0.39);

                let (tap_l, tap_r) = match mode {
                    0 => (h1l, h1r),
                    1 => ((h1l + h2l) * 0.6, (h1r + h2r) * 0.6),
                    2 => ((h1l + h2l + h3l) * 0.45, (h1r + h2r + h3r) * 0.45),
                    _ => ((h1l * 0.6 + h2r * 0.45 + h3l * 0.35), (h1r * 0.6 + h2l * 0.45 + h3r * 0.35)),
                };
                let fb = p[1].clamp(0.0, 0.95);
                let age = 0.14 + (1.0 - p[4].clamp(0.0, 0.9)) * 0.65;
                let fl = lp_l.process(fast_tanh(in_l + tap_l * fb), age);
                let fr = lp_r.process(fast_tanh(in_r + tap_r * fb), age);
                tape_l.push(fl);
                tape_r.push(fr);

                // Built-in RE-201 Spring Tank
                let sp_tap = spring_lp.process(spring.read_frac(1387.0), 0.38);
                spring.push(fast_tanh((in_l + in_r) * 0.4 + tap_l * 0.25 + sp_tap * 0.72));
                let sp_mix = sp_tap * p[3].clamp(0.0, 1.0) * 0.7;

                let mix = p[5].clamp(0.0, 1.0);
                out[0] = clamp_rail(fast_tanh(in_l * (1.0 - mix * 0.4) + (tap_l + sp_mix) * mix) * 5.0);
                out[1] = clamp_rail(fast_tanh(in_r * (1.0 - mix * 0.4) + (tap_r - sp_mix) * mix) * 5.0);
                tel[0] = fb;
            }

            Self::SpringTank { dl1, dl2, ap, lp } => {
                let x = inp[0] * 0.2;
                let decay = p[0].clamp(0.1, 0.94);
                let disp = (0.3 + p[1].clamp(0.0, 1.0) * 0.52).clamp(0.2, 0.85);
                let tone = 0.12 + p[2].clamp(0.0, 1.0) * 0.75;

                // 6 cascaded dispersive all-pass stages create the signature spring "drip/boing"
                let mut d = x + lp.process(dl1.read_frac(1789.0) * 0.55 + dl2.read_frac(2417.0) * 0.45, tone) * decay;
                for i in 0..6 {
                    let y = -disp * d + ap[i];
                    ap[i] = sanitize(d + disp * y);
                    d = y;
                }
                let sat = fast_tanh(d);
                dl1.push(sat);
                dl2.push(sat * 0.9);
                let mix = p[3].clamp(0.0, 1.0);
                out[0] = clamp_rail((x * (1.0 - mix * 0.5) + sat * mix) * 5.0);
                out[1] = clamp_rail((x * (1.0 - mix * 0.5) - sat * mix * 0.85) * 5.0);
                tel[0] = sat.abs().min(1.0);
            }

            Self::ReelTape { dl_l, dl_r, wow_ph, flut_ph, bump_l, bump_r, hf_l, hf_r, rng } => {
                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };
                let sat = 1.0 + p[0].clamp(0.0, 1.0) * 3.8;
                let wf = p[1].clamp(0.0, 1.0);
                *wow_ph = (*wow_ph + 0.55 * dt).fract();
                *flut_ph = (*flut_ph + 6.4 * dt).fract();
                let mod_s = (0.004 + ((*wow_ph * TWO_PI).sin() * 0.0018 + (*flut_ph * TWO_PI).sin() * 0.00028) * wf) * sr;

                dl_l.push(fast_tanh(in_l * sat));
                dl_r.push(fast_tanh(in_r * sat));
                let tl = dl_l.read_frac(mod_s);
                let tr = dl_r.read_frac(mod_s * 1.02);

                // Head-bump low warmth (~90 Hz) + tape HF rolloff + subtle analog hiss
                let bump_c = 1.0 - (-TWO_PI * 95.0 / sr).exp();
                let hf_c = 1.0 - (-TWO_PI * (14_000.0 - p[3].clamp(0.0, 1.0) * 11_000.0) / sr).exp();
                let bm = p[2].clamp(0.0, 1.0) * 0.5;
                let hiss = p[4].clamp(0.0, 1.0) * 0.018;
                let ol = hf_l.process(tl + bump_l.process(tl, bump_c) * bm, hf_c) + rng.bipolar() * hiss;
                let or = hf_r.process(tr + bump_r.process(tr, bump_c) * bm, hf_c) + rng.bipolar() * hiss;

                out[0] = clamp_rail(fast_tanh(ol) * 5.0);
                out[1] = clamp_rail(fast_tanh(or) * 5.0);
                tel[0] = wf;
            }
        }
    }
}
