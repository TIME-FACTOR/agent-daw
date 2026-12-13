// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Eurorack Modules (64 studio-grade clean-room DSP processors)
// Modeled on VCV Rack v2 / Fundamental open-source voltage standards.
// [impl->req~ao-dec-1225~1] [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1238~1] [impl->req~ao-dec-1239~1] [impl->req~ao-dec-1240~1] [impl->req~ao-dec-1241~1]

use crate::classics_pack::ClassicsState;
use crate::dsp::{
    clamp_rail, euclidean_hit, fast_tanh, poly_blep, quantize_voct, sanitize, voct_to_hz,
    DcBlocker, DelayLine, OnePoleLp, Rng, SchmittTrigger, TWO_PI,
};
use crate::eprom::{decode_sample, EpromBuffer, EpromFormat, EPROM_SLICES, WAVETABLE_FRAME_LEN};
use crate::fx_filters::FxFilterState;
use crate::mod_seq::ModSeqState;
use crate::synth_voices::SynthVoiceState;

pub const MAX_PARAMS: usize = 24;
pub const MAX_INPUTS: usize = 10;
pub const MAX_OUTPUTS: usize = 8;
pub const SCOPE_SAMPLES: usize = 256;

#[repr(u32)]
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum ModuleKind {
    Clock = 0,
    Vco = 1,
    Wavetable = 2,
    NoiseSh = 3,
    VcfLadder = 4,
    Adsr = 5,
    Lfo = 6,
    QuadVca = 7,
    Seq8 = 8,
    Euclid = 9,
    Quantizer = 10,
    Drum = 11,
    Wavefolder = 12,
    TapeDelay = 13,
    ShimmerVerb = 14,
    Mixer4 = 15,
    Scope = 16,
    MidiCv = 17,
    AudioOut = 18,
    EpromDrum = 19,
    RomWavetable = 20,
    // 10 Iconic Clean-Room Synth & Drum Voices
    Acid303 = 21,
    Drum808 = 22,
    Drum909 = 23,
    FmDx6 = 24,
    Super7 = 25,
    JunoPoly = 26,
    MacroOsc = 27,
    ChordPoly = 28,
    PluckPhys = 29,
    ToneOrgan = 30,
    // 11 Pro Filters, Space & Club FX
    SvfFilter = 31,
    FormantFilter = 32,
    CombRes = 33,
    GranularCloud = 34,
    BbdChorus = 35,
    Phaser12 = 36,
    MultiDist = 37,
    SidechainComp = 38,
    EqIsolator = 39,
    MicroLooper = 40,
    StudioSpace = 41,
    // 4 Sequencing, Modulation & Utility Powerhouses
    SmartArp = 42,
    DualSlope = 43,
    ClockDiv = 44,
    CvMatrix = 45,
    // 18 Complete Classics Pack (46..63 -> 64 Total Modules!)
    Drum606 = 46,
    Drum707 = 47,
    DrumCr78 = 48,
    DrumLinn = 49,
    MiniMono = 50,
    Prophet5 = 51,
    ObxBrass = 52,
    Mono101 = 53,
    Ms20Dual = 54,
    Jupiter8 = 55,
    CzPhaseDist = 56,
    PpgHybrid = 57,
    StringEnsemble = 58,
    ReeseBass = 59,
    Vocoder12 = 60,
    SpaceEcho201 = 61,
    SpringTank = 62,
    ReelTape = 63,
}

impl ModuleKind {
    pub fn from_u32(v: u32) -> Option<Self> {
        match v {
            0 => Some(Self::Clock),
            1 => Some(Self::Vco),
            2 => Some(Self::Wavetable),
            3 => Some(Self::NoiseSh),
            4 => Some(Self::VcfLadder),
            5 => Some(Self::Adsr),
            6 => Some(Self::Lfo),
            7 => Some(Self::QuadVca),
            8 => Some(Self::Seq8),
            9 => Some(Self::Euclid),
            10 => Some(Self::Quantizer),
            11 => Some(Self::Drum),
            12 => Some(Self::Wavefolder),
            13 => Some(Self::TapeDelay),
            14 => Some(Self::ShimmerVerb),
            15 => Some(Self::Mixer4),
            16 => Some(Self::Scope),
            17 => Some(Self::MidiCv),
            18 => Some(Self::AudioOut),
            19 => Some(Self::EpromDrum),
            20 => Some(Self::RomWavetable),
            21 => Some(Self::Acid303),
            22 => Some(Self::Drum808),
            23 => Some(Self::Drum909),
            24 => Some(Self::FmDx6),
            25 => Some(Self::Super7),
            26 => Some(Self::JunoPoly),
            27 => Some(Self::MacroOsc),
            28 => Some(Self::ChordPoly),
            29 => Some(Self::PluckPhys),
            30 => Some(Self::ToneOrgan),
            31 => Some(Self::SvfFilter),
            32 => Some(Self::FormantFilter),
            33 => Some(Self::CombRes),
            34 => Some(Self::GranularCloud),
            35 => Some(Self::BbdChorus),
            36 => Some(Self::Phaser12),
            37 => Some(Self::MultiDist),
            38 => Some(Self::SidechainComp),
            39 => Some(Self::EqIsolator),
            40 => Some(Self::MicroLooper),
            41 => Some(Self::StudioSpace),
            42 => Some(Self::SmartArp),
            43 => Some(Self::DualSlope),
            44 => Some(Self::ClockDiv),
            45 => Some(Self::CvMatrix),
            46 => Some(Self::Drum606),
            47 => Some(Self::Drum707),
            48 => Some(Self::DrumCr78),
            49 => Some(Self::DrumLinn),
            50 => Some(Self::MiniMono),
            51 => Some(Self::Prophet5),
            52 => Some(Self::ObxBrass),
            53 => Some(Self::Mono101),
            54 => Some(Self::Ms20Dual),
            55 => Some(Self::Jupiter8),
            56 => Some(Self::CzPhaseDist),
            57 => Some(Self::PpgHybrid),
            58 => Some(Self::StringEnsemble),
            59 => Some(Self::ReeseBass),
            60 => Some(Self::Vocoder12),
            61 => Some(Self::SpaceEcho201),
            62 => Some(Self::SpringTank),
            63 => Some(Self::ReelTape),
            _ => None,
        }
    }
}

/// Runtime internal DSP state per module instance (no heap alloc during `step`).
pub enum ModuleState {
    Clock {
        phase: f32,
        tick_count: u32,
        ext_trig: SchmittTrigger,
        rst_trig: SchmittTrigger,
        reset_pulse: u32,
        manual_rst_prev: f32,
    },
    Vco {
        phase: f32,
        sub_phase: f32,
        sync_trig: SchmittTrigger,
    },
    Wavetable {
        phase: f32,
        phase_det_l: f32,
        phase_det_r: f32,
    },
    NoiseSh {
        rng: Rng,
        pink: [f32; 7],
        red: f32,
        phase: f32,
        trig: SchmittTrigger,
        held: f32,
        slew: OnePoleLp,
    },
    VcfLadder {
        s: [f32; 4],
    },
    Adsr {
        stage: u8, // 0=idle, 1=attack, 2=decay, 3=sustain, 4=release
        env: f32,
        gate_trig: SchmittTrigger,
        retrig: SchmittTrigger,
        eoc_samples: u32,
        vel: f32,
    },
    Lfo {
        phase: f32,
        rst: SchmittTrigger,
    },
    QuadVca,
    Seq8 {
        step: usize,
        dir: i32,
        clk: SchmittTrigger,
        rst: SchmittTrigger,
        rng: Rng,
        samples_since_clk: u32,
        last_period: u32,
        trig_samples: u32,
        smooth_voct: f32,
        gate_active: bool,
        accent_active: bool,
    },
    Euclid {
        step_a: u32,
        step_b: u32,
        clk: SchmittTrigger,
        rst: SchmittTrigger,
        rng: Rng,
        trig_a: u32,
        trig_b: u32,
        trig_xor: u32,
        trig_acc: u32,
    },
    Quantizer {
        trig: SchmittTrigger,
        last_out: f32,
        change_samples: u32,
    },
    Drum {
        kick_trig: SchmittTrigger,
        snare_trig: SchmittTrigger,
        hat_trig: SchmittTrigger,
        kick_phase: f32,
        kick_env: f32,
        kick_pitch_env: f32,
        snare_env: f32,
        snare_body_p1: f32,
        snare_body_p2: f32,
        snare_bp_l: f32,
        snare_bp_b: f32,
        hat_env: f32,
        hat_phases: [f32; 6],
        hat_hp_x1: f32,
        hat_hp_y1: f32,
        rng: Rng,
        accent_hold: f32,
    },
    Wavefolder,
    TapeDelay {
        dl_l: DelayLine,
        dl_r: DelayLine,
        lp_l: OnePoleLp,
        lp_r: OnePoleLp,
        wow_phase: f32,
        smooth_tl: OnePoleLp,
        smooth_tr: OnePoleLp,
    },
    ShimmerVerb {
        lines: [DelayLine; 8],
        lps: [OnePoleLp; 8],
        lfo_phase: f32,
        shimmer_buf_l: DelayLine,
        shimmer_buf_r: DelayLine,
        shimmer_read: f32,
    },
    Mixer4,
    Scope {
        buf_ch1: [f32; SCOPE_SAMPLES],
        buf_ch2: [f32; SCOPE_SAMPLES],
        write_idx: usize,
        decim_count: u32,
        prev_ch1: f32,
        armed: bool,
        wait_samples: u32,
    },
    MidiCv {
        notes: [i8; 16],
        note_len: usize,
        current_voct: f32,
        target_voct: f32,
        velocity: f32,
        retrig_samples: u32,
    },
    AudioOut {
        dc_l: DcBlocker,
        dc_r: DcBlocker,
        lim_env: f32,
        meter_l: f32,
        meter_r: f32,
        gain_reduction: f32,
    },
    EpromDrum {
        eprom: EpromBuffer,
        trig: SchmittTrigger,
        acc_trig: SchmittTrigger,
        playing: bool,
        active_slice: usize,
        pos_frac: f32,
        env: f32,
        held_sample: f32,
        eoc_samples: u32,
    },
    RomWavetable {
        eprom: EpromBuffer,
        phase: f32,
        phase_l: f32,
        phase_r: f32,
        hold_count: f32,
        held_raw: f32,
    },
    SynthVoice(Box<SynthVoiceState>),
    FxFilter(Box<FxFilterState>),
    ModSeq(Box<ModSeqState>),
    Classics(Box<ClassicsState>),
}

pub struct ModuleSlot {
    pub active: bool,
    pub id: u32,
    pub kind: ModuleKind,
    pub params: [f32; MAX_PARAMS],
    pub inputs: [f32; MAX_INPUTS],
    pub input_connected: [bool; MAX_INPUTS],
    pub outputs: [f32; MAX_OUTPUTS],
    pub next_outputs: [f32; MAX_OUTPUTS],
    /// Telemetry float pushed to UI (e.g., current step, LED glow, envelope value).
    pub telemetry: [f32; 4],
    pub state: ModuleState,
}

impl ModuleSlot {
    pub fn empty() -> Self {
        Self {
            active: false,
            id: 0,
            kind: ModuleKind::QuadVca,
            params: [0.0; MAX_PARAMS],
            inputs: [0.0; MAX_INPUTS],
            input_connected: [false; MAX_INPUTS],
            outputs: [0.0; MAX_OUTPUTS],
            next_outputs: [0.0; MAX_OUTPUTS],
            telemetry: [0.0; 4],
            state: ModuleState::QuadVca,
        }
    }

    pub fn new(id: u32, kind: ModuleKind, sample_rate: f32) -> Self {
        let mut params = [0.0_f32; MAX_PARAMS];
        let seed = id.wrapping_mul(2654435761) ^ (kind as u32).wrapping_mul(0x9E37_79B9) ^ 0xA101;
        let sr = sample_rate.max(8000.0);

        let state = match kind {
            ModuleKind::Clock => {
                params[0] = 124.0; // bpm
                params[1] = 0.0; // swing
                params[2] = 1.0; // run
                params[3] = 0.35; // pulse width
                params[4] = 0.0; // manual reset
                ModuleState::Clock {
                    phase: 0.0,
                    tick_count: 0,
                    ext_trig: SchmittTrigger::default(),
                    rst_trig: SchmittTrigger::default(),
                    reset_pulse: 0,
                    manual_rst_prev: 0.0,
                }
            }
            ModuleKind::Vco => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // fine st
                params[2] = 0.5; // pw
                params[3] = 0.0; // fm amt
                params[4] = 0.0; // fm exp
                params[5] = 0.25; // sub mix
                ModuleState::Vco {
                    phase: 0.0,
                    sub_phase: 0.0,
                    sync_trig: SchmittTrigger::default(),
                }
            }
            ModuleKind::Wavetable => {
                params[0] = 0.0; // coarse
                params[1] = 0.0; // fine
                params[2] = 1.5; // morph (0..7)
                params[3] = 0.15; // fold
                params[4] = 0.25; // detune
                params[5] = 0.0; // fm amt
                ModuleState::Wavetable {
                    phase: 0.0,
                    phase_det_l: 0.13,
                    phase_det_r: 0.61,
                }
            }
            ModuleKind::NoiseSh => {
                params[0] = 4.0; // internal rate Hz
                params[1] = 0.05; // slew
                params[2] = 0.8; // level
                params[3] = 0.0; // bipolar (0) vs unipolar (1)
                ModuleState::NoiseSh {
                    rng: Rng::new(seed),
                    pink: [0.0; 7],
                    red: 0.0,
                    phase: 0.0,
                    trig: SchmittTrigger::default(),
                    held: 0.0,
                    slew: OnePoleLp::default(),
                }
            }
            ModuleKind::VcfLadder => {
                params[0] = 1800.0; // cutoff Hz
                params[1] = 0.32; // resonance 0..1.05
                params[2] = 1.25; // drive 0.5..5
                params[3] = 0.5; // cv1 amt
                params[4] = 0.0; // cv2 amt
                params[5] = 0.25; // keytrack
                ModuleState::VcfLadder { s: [0.0; 4] }
            }
            ModuleKind::Adsr => {
                params[0] = 0.008; // attack s
                params[1] = 0.26; // decay s
                params[2] = 0.42; // sustain 0..1
                params[3] = 0.32; // release s
                params[4] = 0.75; // curve
                params[5] = 0.0; // manual gate
                ModuleState::Adsr {
                    stage: 0,
                    env: 0.0,
                    gate_trig: SchmittTrigger::default(),
                    retrig: SchmittTrigger::default(),
                    eoc_samples: 0,
                    vel: 1.0,
                }
            }
            ModuleKind::Lfo => {
                params[0] = 0.65; // rate Hz
                params[1] = 1.0; // depth
                params[2] = 0.0; // offset
                params[3] = 1.0; // bipolar
                params[4] = 0.5; // pw
                ModuleState::Lfo {
                    phase: 0.0,
                    rst: SchmittTrigger::default(),
                }
            }
            ModuleKind::QuadVca => {
                params[0] = 0.85;
                params[1] = 0.85;
                params[2] = 0.85;
                params[3] = 0.85;
                params[4] = 0.45;
                ModuleState::QuadVca
            }
            ModuleKind::Seq8 => {
                // Default hypnotic minor sequence (semitones from C3)
                let notes = [-12.0, -12.0, -5.0, -12.0, -9.0, -12.0, -2.0, -5.0];
                let gates = [2.0, 1.0, 1.0, 0.0, 1.0, 3.0, 1.0, 1.0];
                for i in 0..8 {
                    params[i] = notes[i];
                    params[8 + i] = gates[i];
                }
                params[16] = 8.0; // length
                params[17] = 0.0; // direction
                params[18] = 0.55; // gate len
                params[19] = 45.0; // glide ms
                ModuleState::Seq8 {
                    step: 0,
                    dir: 1,
                    clk: SchmittTrigger::default(),
                    rst: SchmittTrigger::default(),
                    rng: Rng::new(seed),
                    samples_since_clk: 0,
                    last_period: (sr * 0.125) as u32,
                    trig_samples: 0,
                    smooth_voct: notes[0] / 12.0,
                    gate_active: false,
                    accent_active: false,
                }
            }
            ModuleKind::Euclid => {
                params[0] = 16.0; // steps A
                params[1] = 5.0; // hits A
                params[2] = 0.0; // rot A
                params[3] = 16.0; // steps B
                params[4] = 7.0; // hits B
                params[5] = 2.0; // rot B
                params[6] = 1.0; // prob
                ModuleState::Euclid {
                    step_a: 0,
                    step_b: 0,
                    clk: SchmittTrigger::default(),
                    rst: SchmittTrigger::default(),
                    rng: Rng::new(seed),
                    trig_a: 0,
                    trig_b: 0,
                    trig_xor: 0,
                    trig_acc: 0,
                }
            }
            ModuleKind::Quantizer => {
                params[0] = 2.0; // Natural Minor
                params[1] = 0.0; // Root C
                params[2] = 0.0; // Octave
                ModuleState::Quantizer {
                    trig: SchmittTrigger::default(),
                    last_out: 0.0,
                    change_samples: 0,
                }
            }
            ModuleKind::Drum => {
                params[0] = 48.0; // kick tune Hz
                params[1] = 0.36; // kick decay s
                params[2] = 0.72; // kick punch
                params[3] = 195.0; // snare tone Hz
                params[4] = 0.65; // snare snappy
                params[5] = 0.085; // hat decay s
                params[6] = 0.62; // hat tone
                params[7] = 0.25; // drive
                ModuleState::Drum {
                    kick_trig: SchmittTrigger::default(),
                    snare_trig: SchmittTrigger::default(),
                    hat_trig: SchmittTrigger::default(),
                    kick_phase: 0.0,
                    kick_env: 0.0,
                    kick_pitch_env: 0.0,
                    snare_env: 0.0,
                    snare_body_p1: 0.0,
                    snare_body_p2: 0.0,
                    snare_bp_l: 0.0,
                    snare_bp_b: 0.0,
                    hat_env: 0.0,
                    hat_phases: [0.0; 6],
                    hat_hp_x1: 0.0,
                    hat_hp_y1: 0.0,
                    rng: Rng::new(seed),
                    accent_hold: 1.0,
                }
            }
            ModuleKind::Wavefolder => {
                params[0] = 2.4; // folds
                params[1] = 0.0; // symmetry
                params[2] = 0.35; // drive
                params[3] = 0.75; // mix
                ModuleState::Wavefolder
            }
            ModuleKind::TapeDelay => {
                params[0] = 0.362; // time L s
                params[1] = 0.242; // time R s
                params[2] = 0.48; // feedback
                params[3] = 3600.0; // damp Hz
                params[4] = 0.65; // ping-pong
                params[5] = 0.14; // wow
                params[6] = 0.32; // mix
                let max_d = ((sr * 1.6) as usize).max(4096);
                let mut smooth_tl = OnePoleLp::default();
                let mut smooth_tr = OnePoleLp::default();
                smooth_tl.set(params[0] * sr);
                smooth_tr.set(params[1] * sr);
                ModuleState::TapeDelay {
                    dl_l: DelayLine::new(max_d),
                    dl_r: DelayLine::new(max_d),
                    lp_l: OnePoleLp::default(),
                    lp_r: OnePoleLp::default(),
                    wow_phase: 0.0,
                    smooth_tl,
                    smooth_tr,
                }
            }
            ModuleKind::ShimmerVerb => {
                params[0] = 0.72; // size
                params[1] = 0.76; // decay
                params[2] = 5200.0; // damp Hz
                params[3] = 0.22; // shimmer
                params[4] = 0.34; // mix
                // Prime delay lengths scaled around 48 kHz for dense metallic-free FDN tail
                let scale = sr / 48000.0;
                let primes = [1327, 1559, 1789, 2081, 2417, 2791, 3187, 3671];
                let lines = core::array::from_fn(|i| {
                    DelayLine::new(((primes[i] as f32 * scale) as usize + 64).max(256))
                });
                ModuleState::ShimmerVerb {
                    lines,
                    lps: [OnePoleLp::default(); 8],
                    lfo_phase: 0.0,
                    shimmer_buf_l: DelayLine::new(4096),
                    shimmer_buf_r: DelayLine::new(4096),
                    shimmer_read: 0.0,
                }
            }
            ModuleKind::Mixer4 => {
                params[0] = 0.85;
                params[1] = 0.8;
                params[2] = 0.75;
                params[3] = 0.75;
                params[4] = 0.0;
                params[5] = 0.0;
                params[6] = 0.0;
                params[7] = 0.0;
                params[8] = 0.0;
                params[9] = 0.0;
                params[10] = 0.0;
                params[11] = 0.0;
                params[12] = 0.9;
                ModuleState::Mixer4
            }
            ModuleKind::Scope => {
                params[0] = 2.0; // timebase decimation 1..8
                params[1] = 1.0; // gain
                params[2] = 0.0; // mode (0=time, 1=xy, 2=spectrum)
                ModuleState::Scope {
                    buf_ch1: [0.0; SCOPE_SAMPLES],
                    buf_ch2: [0.0; SCOPE_SAMPLES],
                    write_idx: 0,
                    decim_count: 0,
                    prev_ch1: 0.0,
                    armed: true,
                    wait_samples: 0,
                }
            }
            ModuleKind::MidiCv => {
                params[0] = 0.0; // octave
                params[1] = 0.02; // glide s
                params[2] = 0.0; // mod wheel
                params[3] = 0.0; // pitch bend st
                ModuleState::MidiCv {
                    notes: [-1; 16],
                    note_len: 0,
                    current_voct: 0.0,
                    target_voct: 0.0,
                    velocity: 0.0,
                    retrig_samples: 0,
                }
            }
            ModuleKind::AudioOut => {
                params[0] = 0.85; // master volume
                params[1] = 0.0; // mute
                params[2] = 1.0; // limiter on
                ModuleState::AudioOut {
                    dc_l: DcBlocker::default(),
                    dc_r: DcBlocker::default(),
                    lim_env: 1.0,
                    meter_l: 0.0,
                    meter_r: 0.0,
                    gain_reduction: 0.0,
                }
            }
            ModuleKind::EpromDrum => {
                params[0] = 26_040.0; // hardware clock Hz (500..50000)
                params[1] = 0.0; // slice 0..7
                params[2] = 0.0; // address-line circuit bend 0..1
                params[3] = 0.55; // decay s
                params[4] = 0.0; // dac mode (0=mulaw8, 1=u8, 2=i8, 3=pcm12)
                params[5] = 0.25; // vintage output drive 0..1
                params[6] = 0.0; // start offset 0..0.75
                params[7] = 1.0; // 1V/oct clock tracking amount 0..1
                ModuleState::EpromDrum {
                    eprom: EpromBuffer::default_cc0_drum_chip(),
                    trig: SchmittTrigger::default(),
                    acc_trig: SchmittTrigger::default(),
                    playing: false,
                    active_slice: 0,
                    pos_frac: 0.0,
                    env: 0.0,
                    held_sample: 0.0,
                    eoc_samples: 0,
                }
            }
            ModuleKind::RomWavetable => {
                params[0] = 0.0; // coarse st
                params[1] = 0.0; // fine st
                params[2] = 0.15; // page scan 0..1
                params[3] = 0.0; // address-line bend 0..1
                params[4] = 0.15; // dac grit / clock step 0..1
                params[5] = 0.2; // harmonic fold 0..1
                params[6] = 0.0; // fm amt 0..1
                ModuleState::RomWavetable {
                    eprom: EpromBuffer::default_cc0_wave_chip(),
                    phase: 0.0,
                    phase_l: 0.17,
                    phase_r: 0.63,
                    hold_count: 0.0,
                    held_raw: 0.0,
                }
            }
            other => {
                if let Some(sv) = SynthVoiceState::new(other, seed, sr, &mut params) {
                    ModuleState::SynthVoice(Box::new(sv))
                } else if let Some(fx) = FxFilterState::new(other, seed, sr, &mut params) {
                    ModuleState::FxFilter(Box::new(fx))
                } else if let Some(ms) = ModSeqState::new(other, seed, sr, &mut params) {
                    ModuleState::ModSeq(Box::new(ms))
                } else if let Some(cl) = ClassicsState::new(other, seed, sr, &mut params) {
                    ModuleState::Classics(Box::new(cl))
                } else {
                    ModuleState::QuadVca
                }
            }
        };

        Self {
            active: true,
            id,
            kind,
            params,
            inputs: [0.0; MAX_INPUTS],
            input_connected: [false; MAX_INPUTS],
            outputs: [0.0; MAX_OUTPUTS],
            next_outputs: [0.0; MAX_OUTPUTS],
            telemetry: [0.0; 4],
            state,
        }
    }

    pub fn step(&mut self, sr: f32, dt: f32, master_out: &mut (f32, f32)) {
        let p = &self.params;
        let inp = &self.inputs;
        let conn = &self.input_connected;
        let out = &mut self.next_outputs;
        let tel = &mut self.telemetry;

        match &mut self.state {
            ModuleState::Clock {
                phase,
                tick_count,
                ext_trig,
                rst_trig,
                reset_pulse,
                manual_rst_prev,
            } => {
                let run = p[2] >= 0.5;
                let bpm = (p[0] + inp[2] * 12.0).clamp(20.0, 320.0);
                let swing = p[1].clamp(0.0, 0.48);
                let pw = p[3].clamp(0.05, 0.9);

                let manual_edge = p[4] >= 0.5 && *manual_rst_prev < 0.5;
                *manual_rst_prev = p[4];
                if rst_trig.process(inp[1]) || manual_edge {
                    *phase = 0.0;
                    *tick_count = 0;
                    *reset_pulse = (sr * 0.008) as u32;
                }

                // 16th-note base rate: 4 pulses per quarter note
                let mut sixteenth_hz = (bpm / 60.0) * 4.0;
                // Swing lengthens even 16ths and shortens odd 16ths
                if (*tick_count & 1) == 0 {
                    sixteenth_hz /= 1.0 + swing * 0.66;
                } else {
                    sixteenth_hz /= (1.0 - swing * 0.66).max(0.35);
                }

                if conn[0] {
                    if ext_trig.process(inp[0]) {
                        *phase = 0.0;
                        *tick_count = tick_count.wrapping_add(1);
                    } else if run {
                        *phase = (*phase + sixteenth_hz * dt).min(1.0);
                    }
                } else if run {
                    *phase += sixteenth_hz * dt;
                    if *phase >= 1.0 {
                        *phase -= 1.0;
                        *tick_count = tick_count.wrapping_add(1);
                    }
                }

                let hi = run && *phase < pw;
                let c16 = if hi { 10.0 } else { 0.0 };
                let c8 = if run && (*tick_count % 2 == 0) && *phase < pw {
                    10.0
                } else {
                    0.0
                };
                let c4 = if run && (*tick_count % 4 == 0) && *phase < pw {
                    10.0
                } else {
                    0.0
                };
                let cd2 = if run && (*tick_count % 8 == 0) && *phase < pw {
                    10.0
                } else {
                    0.0
                };
                let cd4 = if run && (*tick_count % 16 == 0) && *phase < pw {
                    10.0
                } else {
                    0.0
                };

                let rst_out = if *reset_pulse > 0 {
                    *reset_pulse -= 1;
                    10.0
                } else {
                    0.0
                };

                out[0] = c16;
                out[1] = c8;
                out[2] = c4;
                out[3] = cd2;
                out[4] = cd4;
                out[5] = rst_out;
                out[6] = *phase * 10.0;

                tel[0] = if c4 > 1.0 { 1.0 } else { 0.0 };
                tel[1] = (*tick_count % 16) as f32;
                tel[2] = bpm;
            }

            ModuleState::Vco {
                phase,
                sub_phase,
                sync_trig,
            } => {
                let coarse = p[0].clamp(-48.0, 48.0) / 12.0;
                let fine = p[1].clamp(-1.0, 1.0) / 12.0;
                let fm_amt = p[3].clamp(-1.0, 1.0);
                let fm_exp = p[4] >= 0.5;
                let mut pitch_v = inp[0] + coarse + fine;
                if fm_exp {
                    pitch_v += inp[1] * fm_amt * 0.5;
                }
                let mut freq = voct_to_hz(pitch_v);
                if !fm_exp {
                    freq += inp[1] * fm_amt * 480.0;
                }
                freq = freq.clamp(1.0, sr * 0.45);
                let inc = freq * dt;

                if conn[3] && sync_trig.process(inp[3]) {
                    *phase = 0.0;
                    *sub_phase = 0.0;
                }

                *phase += inc;
                if *phase >= 1.0 {
                    *phase -= 1.0;
                }
                *sub_phase += inc * 0.5;
                if *sub_phase >= 1.0 {
                    *sub_phase -= 1.0;
                }

                let ph = *phase;
                let pw = (p[2] + inp[2] * 0.08).clamp(0.05, 0.95);

                let sin = (ph * TWO_PI).sin() * 5.0;
                let tri = (1.0 - 4.0 * (ph - 0.5).abs()) * 5.0;
                let mut saw = 2.0 * ph - 1.0;
                saw -= poly_blep(ph, inc);
                saw *= 5.0;

                let mut sqr = if ph < pw { 1.0 } else { -1.0 };
                sqr += poly_blep(ph, inc);
                sqr -= poly_blep((ph + 1.0 - pw) % 1.0, inc);
                sqr *= 5.0;

                let sub = if *sub_phase < 0.5 { 4.5 } else { -4.5 };

                out[0] = clamp_rail(sin);
                out[1] = clamp_rail(tri);
                out[2] = clamp_rail(saw);
                out[3] = clamp_rail(sqr);
                out[4] = clamp_rail(sub);
                tel[0] = freq;
                tel[1] = (sin * 0.1).abs();
            }

            ModuleState::Wavetable {
                phase,
                phase_det_l,
                phase_det_r,
            } => {
                let coarse = p[0].clamp(-48.0, 48.0) / 12.0;
                let fine = p[1].clamp(-1.0, 1.0) / 12.0;
                let morph = (p[2] + inp[1] * 0.7).clamp(0.0, 7.0);
                let fold = (p[3] + inp[2] * 0.12).clamp(0.0, 1.0);
                let detune = p[4].clamp(0.0, 1.0);
                let fm = inp[3] * p[5].clamp(-1.0, 1.0);

                let base_freq = voct_to_hz(inp[0] + coarse + fine).clamp(8.0, sr * 0.42);
                let inc = base_freq * dt;
                let det_ratio = 1.0 + detune * 0.018;

                *phase = (*phase + inc) % 1.0;
                *phase_det_l = (*phase_det_l + inc * det_ratio) % 1.0;
                *phase_det_r = (*phase_det_r + inc / det_ratio) % 1.0;

                let eval_wt = |ph: f32, m: f32| -> f32 {
                    let a = ph * TWO_PI + fm * 2.5;
                    let w0 = a.sin(); // Pure Analog Sine
                    let w1 = a.sin() * 0.7 + (2.0 * a).sin() * 0.35 + (3.0 * a).sin() * 0.18; // Warm Organ
                    let w2 = (2.0 * ph - 1.0) * 0.75 + (a + (2.0 * a).sin()).sin() * 0.35; // Glass Saw
                    let w3 = (a + 1.8 * (3.0 * a).sin()).sin(); // FM Bell
                    let w4 = ((a * 1.0).sin() + 0.55 * (a * 5.0).sin() * (a * 0.5).sin().abs())
                        .clamp(-1.0, 1.0); // Formant Vocal
                    let w5 = if ph < 0.28 { 0.9 } else { -0.9 } * 0.65 + (2.0 * a).sin() * 0.45; // Acid Pulse
                    let w6 = (a * 2.0 + 2.4 * (a * 1.5).sin()).sin(); // Metallic Harmonic
                    let w7 = fast_tanh((2.0 * ph - 1.0) * 2.6); // Saturated Reese

                    let banks = [w0, w1, w2, w3, w4, w5, w6, w7];
                    let idx = (m.floor() as usize).min(6);
                    let frac = m - idx as f32;
                    banks[idx] * (1.0 - frac) + banks[idx + 1] * frac
                };

                let c = eval_wt(*phase, morph);
                let l = eval_wt(*phase_det_l, morph);
                let r = eval_wt(*phase_det_r, morph);

                let fold_gain = 1.0 + fold * 3.8;
                let left_sig = ((c * 0.6 + l * 0.4) * fold_gain).sin() * 5.0;
                let right_sig = ((c * 0.6 + r * 0.4) * fold_gain).sin() * 5.0;
                let harm_sig = (c * 2.0 - l).clamp(-1.2, 1.2) * 4.5;

                out[0] = clamp_rail(left_sig);
                out[1] = clamp_rail(right_sig);
                out[2] = clamp_rail(harm_sig);
                tel[0] = morph;
                tel[1] = base_freq;
            }

            ModuleState::NoiseSh {
                rng,
                pink,
                red,
                phase,
                trig,
                held,
                slew,
            } => {
                let w = rng.bipolar();
                // Paul Kellet 7-pole pink noise filter
                pink[0] = 0.99886 * pink[0] + w * 0.0555179;
                pink[1] = 0.99332 * pink[1] + w * 0.0750759;
                pink[2] = 0.96900 * pink[2] + w * 0.1538520;
                pink[3] = 0.86650 * pink[3] + w * 0.3104856;
                pink[4] = 0.55000 * pink[4] + w * 0.5329522;
                pink[5] = -0.7616 * pink[5] - w * 0.0168980;
                let p_val = (pink[0] + pink[1] + pink[2] + pink[3] + pink[4] + pink[5] + pink[6]
                    + w * 0.5362)
                    * 0.14;
                pink[6] = w * 0.115926;

                *red = sanitize((*red + w * 0.045) * 0.996).clamp(-1.0, 1.0);

                let rate = p[0].clamp(0.1, 40.0);
                let mut do_sample = false;
                if conn[0] {
                    do_sample = trig.process(inp[0]);
                } else {
                    *phase += rate * dt;
                    if *phase >= 1.0 {
                        *phase -= 1.0;
                        do_sample = true;
                    }
                }
                if do_sample {
                    let src = if conn[1] {
                        inp[1]
                    } else if p[3] >= 0.5 {
                        rng.unipolar() * 5.0
                    } else {
                        rng.bipolar() * 5.0
                    };
                    *held = clamp_rail(src);
                }

                let slew_s = p[1].clamp(0.0, 1.0);
                let coeff = if slew_s < 0.002 {
                    1.0
                } else {
                    (1.0 / (slew_s * sr * 0.25 + 1.0)).clamp(0.0001, 1.0)
                };
                let slewed = slew.process(*held, coeff);

                let lvl = p[2].clamp(0.0, 1.0) * 5.0;
                out[0] = clamp_rail(w * lvl);
                out[1] = clamp_rail(p_val * lvl);
                out[2] = clamp_rail(*red * lvl * 1.8);
                out[3] = *held;
                out[4] = clamp_rail(slewed);
                tel[0] = *held;
            }

            ModuleState::VcfLadder { s } => {
                let base_hz = p[0].clamp(20.0, 18000.0);
                let res = (p[1] + inp[3] * 0.1).clamp(0.0, 1.05);
                let drive = p[2].clamp(0.5, 5.0);
                let cv_oct = inp[1] * p[3].clamp(-1.0, 1.0)
                    + inp[2] * p[4].clamp(-1.0, 1.0)
                    + inp[4] * p[5].clamp(0.0, 1.0);
                let cutoff = (base_hz * 2.0_f32.powf(cv_oct.clamp(-6.0, 6.0)))
                    .clamp(18.0, (sr * 0.42).min(18500.0));

                // 2x oversampled nonlinear ZDF 4-pole ladder filter with passband compensation
                let x_in = fast_tanh((inp[0] * 0.22) * drive);
                let g = ((std::f32::consts::PI * cutoff) / (sr * 2.0)).tan().min(0.88);
                let g_coeff = g / (1.0 + g);
                let k = res * 3.92;
                let comp_in = 1.0 + 0.5 * k;

                let mut lp = 0.0_f32;
                let mut bp = 0.0_f32;
                let mut hp = 0.0_f32;
                for _ in 0..2 {
                    let g2 = g_coeff * g_coeff;
                    let g3 = g2 * g_coeff;
                    let g4 = g2 * g2;
                    let s_sum = g3 * s[0] + g2 * s[1] + g_coeff * s[2] + s[3];
                    let u = fast_tanh((x_in * comp_in - k * s_sum) / (1.0 + k * g4));
                    let mut v = u;
                    let mut y = [0.0_f32; 4];
                    for stage in 0..4 {
                        let dv = (v - s[stage]) * g_coeff;
                        let out_stage = fast_tanh(dv + s[stage]);
                        s[stage] = sanitize(out_stage + dv);
                        y[stage] = out_stage;
                        v = out_stage;
                    }
                    lp = y[3];
                    bp = 2.0 * (y[1] - y[3]);
                    hp = u - 4.0 * y[0] + 6.0 * y[1] - 4.0 * y[2] + y[3];
                }

                out[0] = clamp_rail(lp * 6.2);
                out[1] = clamp_rail(bp * 5.8);
                out[2] = clamp_rail(hp * 5.2);
                tel[0] = cutoff;
                tel[1] = res;
            }

            ModuleState::Adsr {
                stage,
                env,
                gate_trig,
                retrig,
                eoc_samples,
                vel,
            } => {
                let atk = p[0].clamp(0.001, 5.0);
                let dec = p[1].clamp(0.003, 6.0);
                let sus = p[2].clamp(0.0, 1.0);
                let rel = p[3].clamp(0.003, 8.0);
                let curve = p[4].clamp(0.0, 1.0);

                let gate_v = inp[0].max(if p[5] >= 0.5 { 10.0 } else { 0.0 });
                let rising = gate_trig.process(gate_v);
                let retriggered = conn[1] && retrig.process(inp[1]);
                if rising || retriggered {
                    *stage = 1;
                    *vel = if conn[2] {
                        (inp[2] * 0.1).clamp(0.05, 1.0)
                    } else {
                        1.0
                    };
                } else if !gate_trig.is_high() && *stage != 0 && *stage != 4 {
                    *stage = 4;
                }

                let exp_c = |t_sec: f32| -> f32 { 1.0 - (-dt / (t_sec * 0.35 + 0.0005)).exp() };
                let lin_c = |t_sec: f32| -> f32 { dt / t_sec.max(0.0005) };

                match *stage {
                    1 => {
                        let e_step = (1.05 - *env) * exp_c(atk);
                        let l_step = lin_c(atk);
                        *env += e_step * curve + l_step * (1.0 - curve);
                        if *env >= 1.0 {
                            *env = 1.0;
                            *stage = 2;
                        }
                    }
                    2 => {
                        let e_step = (sus - *env) * exp_c(dec);
                        let l_step = -lin_c(dec);
                        *env += e_step * curve + l_step * (1.0 - curve);
                        if *env <= sus + 0.0005 {
                            *env = sus;
                            *stage = 3;
                        }
                    }
                    3 => {
                        *env += (sus - *env) * 0.01;
                    }
                    4 => {
                        let e_step = (0.0 - *env) * exp_c(rel);
                        let l_step = -lin_c(rel);
                        *env += e_step * curve + l_step * (1.0 - curve);
                        if *env <= 0.0005 {
                            *env = 0.0;
                            *stage = 0;
                            *eoc_samples = (sr * 0.006) as u32;
                        }
                    }
                    _ => {
                        *env = 0.0;
                    }
                }

                let scaled = (*env * *vel).clamp(0.0, 1.0) * 10.0;
                let eoc = if *eoc_samples > 0 {
                    *eoc_samples -= 1;
                    10.0
                } else {
                    0.0
                };

                out[0] = scaled;
                out[1] = 10.0 - scaled;
                out[2] = eoc;
                tel[0] = *env;
                tel[1] = *stage as f32;
            }

            ModuleState::Lfo { phase, rst } => {
                let rate = (p[0] * 2.0_f32.powf((inp[0] * 0.25).clamp(-4.0, 4.0))).clamp(0.01, 60.0);
                let depth = p[1].clamp(0.0, 1.0);
                let offset = p[2].clamp(-5.0, 5.0);
                let bipolar = p[3] >= 0.5;
                let pw = p[4].clamp(0.05, 0.95);

                if conn[1] && rst.process(inp[1]) {
                    *phase = 0.0;
                }
                *phase = (*phase + rate * dt) % 1.0;

                let shape = |raw: f32| -> f32 {
                    let v = if bipolar { raw * 5.0 } else { (raw * 0.5 + 0.5) * 10.0 };
                    clamp_rail(v * depth + offset)
                };

                let sin = (*phase * TWO_PI).sin();
                let cos = (*phase * TWO_PI).cos();
                let tri = 1.0 - 4.0 * (*phase - 0.5).abs();
                let saw = 2.0 * *phase - 1.0;
                let sqr = if *phase < pw { 1.0 } else { -1.0 };

                out[0] = shape(sin);
                out[1] = shape(cos);
                out[2] = shape(tri);
                out[3] = shape(saw);
                out[4] = shape(sqr);
                tel[0] = sin * 0.5 + 0.5;
                tel[1] = rate;
            }

            ModuleState::QuadVca => {
                let resp = p[4].clamp(0.0, 1.0);
                let mut sum = 0.0_f32;
                for ch in 0..4 {
                    let sig = inp[ch * 2];
                    let cv_conn = conn[ch * 2 + 1];
                    let cv = if cv_conn {
                        (inp[ch * 2 + 1] * 0.1).clamp(0.0, 1.2)
                    } else {
                        1.0
                    };
                    let shaped = cv * (1.0 - resp) + (cv * cv) * resp;
                    let v = clamp_rail(sig * p[ch].clamp(0.0, 1.2) * shaped);
                    out[ch] = v;
                    sum += v;
                }
                out[4] = clamp_rail(fast_tanh(sum * 0.18) * 5.5);
                tel[0] = (sum.abs() * 0.1).clamp(0.0, 1.0);
            }

            ModuleState::Seq8 {
                step,
                dir,
                clk,
                rst,
                rng,
                samples_since_clk,
                last_period,
                trig_samples,
                smooth_voct,
                gate_active,
                accent_active,
            } => {
                let len = (p[16].round() as usize).clamp(1, 8);
                let mode = p[17].round() as i32;
                let gate_len = p[18].clamp(0.08, 0.96);
                let glide_ms = p[19].clamp(0.0, 250.0);

                if conn[1] && rst.process(inp[1]) {
                    *step = 0;
                    *dir = 1;
                    *samples_since_clk = 0;
                }

                *samples_since_clk = samples_since_clk.saturating_add(1);
                if clk.process(inp[0]) {
                    if *samples_since_clk > 64 {
                        *last_period = (*samples_since_clk).clamp(64, (sr * 4.0) as u32);
                    }
                    *samples_since_clk = 0;
                    *step = match mode {
                        1 => {
                            if *step == 0 {
                                len - 1
                            } else {
                                *step - 1
                            }
                        }
                        2 => {
                            if len <= 1 {
                                0
                            } else {
                                let next = *step as i32 + *dir;
                                if next >= len as i32 {
                                    *dir = -1;
                                    len.saturating_sub(2)
                                } else if next < 0 {
                                    *dir = 1;
                                    1.min(len - 1)
                                } else {
                                    next as usize
                                }
                            }
                        }
                        3 => (rng.next_u32() as usize) % len,
                        _ => (*step + 1) % len,
                    };

                    let mode_s = p[8 + *step].round() as i32;
                    *gate_active = mode_s > 0;
                    *accent_active = mode_s == 2;
                    if *gate_active {
                        *trig_samples = (sr * 0.006) as u32;
                    }
                }

                let cur_mode = p[8 + (*step % 8)].round() as i32;
                let target_v = (p[*step % 8] / 12.0) + inp[2];
                let is_slide = cur_mode == 3;
                let glide_s = if is_slide {
                    (glide_ms * 0.001).max(0.035)
                } else {
                    0.002
                };
                let coeff = (dt / glide_s).clamp(0.0005, 1.0);
                *smooth_voct += (target_v - *smooth_voct) * coeff;

                let gate_samples = ((*last_period as f32) * gate_len) as u32;
                let gate_hi = *gate_active && (is_slide || *samples_since_clk < gate_samples);
                let trig_hi = if *trig_samples > 0 {
                    *trig_samples -= 1;
                    10.0
                } else {
                    0.0
                };

                out[0] = clamp_rail(*smooth_voct);
                out[1] = if gate_hi { 10.0 } else { 0.0 };
                out[2] = if gate_hi && *accent_active { 10.0 } else { 0.0 };
                out[3] = trig_hi;

                tel[0] = (*step % 8) as f32;
                tel[1] = if gate_hi { 1.0 } else { 0.0 };
                tel[2] = *smooth_voct;
            }

            ModuleState::Euclid {
                step_a,
                step_b,
                clk,
                rst,
                rng,
                trig_a,
                trig_b,
                trig_xor,
                trig_acc,
            } => {
                let sa = (p[0].round() as u32).clamp(1, 16);
                let ha = (p[1].round() as u32).clamp(0, sa);
                let ra = (p[2].round() as u32) % sa;
                let sb = (p[3].round() as u32).clamp(1, 16);
                let hb = (p[4].round() as u32).clamp(0, sb);
                let rb = (p[5].round() as u32) % sb;
                let prob = p[6].clamp(0.0, 1.0);

                if conn[1] && rst.process(inp[1]) {
                    *step_a = 0;
                    *step_b = 0;
                }

                if clk.process(inp[0]) {
                    let fire_a = euclidean_hit(*step_a, sa, ha, ra) && rng.unipolar() <= prob;
                    let fire_b = euclidean_hit(*step_b, sb, hb, rb) && rng.unipolar() <= prob;
                    let pw_s = (sr * 0.012) as u32;
                    if fire_a {
                        *trig_a = pw_s;
                    }
                    if fire_b {
                        *trig_b = pw_s;
                    }
                    if fire_a ^ fire_b {
                        *trig_xor = pw_s;
                    }
                    if fire_a && fire_b {
                        *trig_acc = pw_s;
                    }
                    *step_a = (*step_a + 1) % sa;
                    *step_b = (*step_b + 1) % sb;
                }

                let pulse = |cnt: &mut u32| -> f32 {
                    if *cnt > 0 {
                        *cnt -= 1;
                        10.0
                    } else {
                        0.0
                    }
                };
                out[0] = pulse(trig_a);
                out[1] = pulse(trig_b);
                out[2] = pulse(trig_xor);
                out[3] = pulse(trig_acc);

                tel[0] = *step_a as f32;
                tel[1] = *step_b as f32;
                tel[2] = if out[0] > 1.0 { 1.0 } else { 0.0 };
                tel[3] = if out[1] > 1.0 { 1.0 } else { 0.0 };
            }

            ModuleState::Quantizer {
                trig,
                last_out,
                change_samples,
            } => {
                let scale = (p[0].round() as usize).min(9);
                let root = p[1].round() as i32;
                let oct = p[2].clamp(-3.0, 3.0);

                let should_eval = !conn[1] || trig.process(inp[1]);
                if should_eval {
                    let q = quantize_voct(inp[0], scale, root) + oct;
                    if (q - *last_out).abs() > 0.005 {
                        *last_out = q;
                        *change_samples = (sr * 0.006) as u32;
                    }
                }
                let chg = if *change_samples > 0 {
                    *change_samples -= 1;
                    10.0
                } else {
                    0.0
                };
                out[0] = clamp_rail(*last_out);
                out[1] = chg;
                tel[0] = (*last_out * 12.0).round().rem_euclid(12.0);
            }

            ModuleState::Drum {
                kick_trig,
                snare_trig,
                hat_trig,
                kick_phase,
                kick_env,
                kick_pitch_env,
                snare_env,
                snare_body_p1,
                snare_body_p2,
                snare_bp_l,
                snare_bp_b,
                hat_env,
                hat_phases,
                hat_hp_x1,
                hat_hp_y1,
                rng,
                accent_hold,
            } => {
                let acc = if conn[3] {
                    0.75 + (inp[3] * 0.05).clamp(0.0, 0.5)
                } else {
                    1.0
                };

                if kick_trig.process(inp[0]) {
                    *kick_env = 1.0;
                    *kick_pitch_env = 1.0;
                    *kick_phase = 0.0;
                    *accent_hold = acc;
                }
                if snare_trig.process(inp[1]) {
                    *snare_env = 1.0;
                    *snare_body_p1 = 0.0;
                    *snare_body_p2 = 0.0;
                    *accent_hold = acc;
                }
                if hat_trig.process(inp[2]) {
                    *hat_env = 1.0;
                }

                // Kick: pitch-envelope sine + sub punch
                let k_tune = p[0].clamp(28.0, 95.0);
                let k_dec = p[1].clamp(0.05, 1.5);
                let k_punch = p[2].clamp(0.0, 1.0);
                *kick_pitch_env *= (-dt / 0.022).exp();
                *kick_env *= (-dt / k_dec).exp();
                let k_freq = k_tune + *kick_pitch_env * (110.0 + k_punch * 210.0);
                *kick_phase = (*kick_phase + k_freq * dt) % 1.0;
                let k_click = (*kick_pitch_env * *kick_pitch_env * *kick_pitch_env) * k_punch * 0.8;
                let k_sig = ((*kick_phase * TWO_PI).sin() + k_click) * *kick_env * *accent_hold;

                // Snare: dual-mode membrane + bandpassed snappy noise
                let s_tone = p[3].clamp(110.0, 380.0);
                let s_snap = p[4].clamp(0.0, 1.0);
                *snare_env *= (-dt / 0.14).exp();
                *snare_body_p1 = (*snare_body_p1 + s_tone * dt) % 1.0;
                *snare_body_p2 = (*snare_body_p2 + s_tone * 1.47 * dt) % 1.0;
                let body = ((*snare_body_p1 * TWO_PI).sin() + 0.55 * (*snare_body_p2 * TWO_PI).sin())
                    * (*snare_env * *snare_env);
                let noise = rng.bipolar();
                let f_bp = (2.0 * (std::f32::consts::PI * 2400.0 / sr).sin()).min(0.8);
                let hp_n = noise - *snare_bp_l - 0.6 * *snare_bp_b;
                *snare_bp_b = sanitize(*snare_bp_b + f_bp * hp_n);
                *snare_bp_l = sanitize(*snare_bp_l + f_bp * *snare_bp_b);
                let s_sig = (body * 0.7 + *snare_bp_b * s_snap * 1.35 * *snare_env) * *accent_hold;

                // Hi-Hat: 6 inharmonic metallic square oscillators + crisp HPF
                let h_dec = p[5].clamp(0.015, 0.7);
                let h_tone = p[6].clamp(0.1, 1.0);
                *hat_env *= (-dt / h_dec).exp();
                let ratios = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];
                let mut metal = 0.0_f32;
                let pitch_scale = 0.75 + h_tone * 0.85;
                for i in 0..6 {
                    hat_phases[i] = (hat_phases[i] + ratios[i] * pitch_scale * dt) % 1.0;
                    metal += if hat_phases[i] < 0.5 { 1.0 } else { -1.0 };
                }
                metal = metal * 0.16 + rng.bipolar() * 0.35;
                let h_hp = 0.82 * (*hat_hp_y1 + metal - *hat_hp_x1);
                *hat_hp_x1 = metal;
                *hat_hp_y1 = sanitize(h_hp);
                let h_sig = h_hp * *hat_env * 0.85;

                let drv = 1.0 + p[7].clamp(0.0, 1.0) * 2.5;
                let mix = fast_tanh((k_sig * 0.95 + s_sig * 0.75 + h_sig * 0.65) * drv);

                out[0] = clamp_rail(mix * 5.0);
                out[1] = clamp_rail(fast_tanh(k_sig * drv) * 5.0);
                out[2] = clamp_rail(fast_tanh(s_sig * drv) * 5.0);
                out[3] = clamp_rail(h_sig * 5.0);

                tel[0] = *kick_env;
                tel[1] = *snare_env;
                tel[2] = *hat_env;
            }

            ModuleState::Wavefolder => {
                let folds = (p[0] + inp[1] * 0.45).clamp(1.0, 7.0);
                let sym = (p[1] + inp[2] * 0.12).clamp(-1.0, 1.0);
                let drive = p[2].clamp(0.0, 1.0);
                let mix = p[3].clamp(0.0, 1.0);

                let dry = inp[0] * 0.2;
                let pre = dry * folds + sym * 0.45;
                let folded = (pre * std::f32::consts::FRAC_PI_2).sin();
                let driven = fast_tanh(folded * (1.0 + drive * 3.0));
                let wet = dry * (1.0 - mix) + driven * mix;
                out[0] = clamp_rail(wet * 5.0);
                tel[0] = (wet.abs()).clamp(0.0, 1.0);
            }

            ModuleState::TapeDelay {
                dl_l,
                dl_r,
                lp_l,
                lp_r,
                wow_phase,
                smooth_tl,
                smooth_tr,
            } => {
                let time_cv = (inp[2] * 0.08).clamp(-0.5, 0.5);
                let tl_s = (p[0] + time_cv).clamp(0.005, 1.5) * sr;
                let tr_s = (p[1] + time_cv).clamp(0.005, 1.5) * sr;
                let fb = (p[2] + inp[3] * 0.08).clamp(0.0, 0.92);
                let damp_hz = p[3].clamp(300.0, 16000.0);
                let pingpong = p[4].clamp(0.0, 1.0);
                let wow = p[5].clamp(0.0, 1.0);
                let mix = p[6].clamp(0.0, 1.0);

                *wow_phase = (*wow_phase + 0.72 * dt) % 1.0;
                let mod_s = (*wow_phase * TWO_PI).sin() * wow * (sr * 0.0022);
                let d_l = smooth_tl.process(tl_s, 0.0015) + mod_s;
                let d_r = smooth_tr.process(tr_s, 0.0015) - mod_s * 0.7;

                let damp_c = (1.0 - (-TWO_PI * damp_hz / sr).exp()).clamp(0.01, 1.0);

                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };

                let tap_l = dl_l.read_frac(d_l);
                let tap_r = dl_r.read_frac(d_r);
                let filt_l = lp_l.process(tap_l, damp_c);
                let filt_r = lp_r.process(tap_r, damp_c);

                let cross_l = filt_l * (1.0 - pingpong) + filt_r * pingpong;
                let cross_r = filt_r * (1.0 - pingpong) + filt_l * pingpong;

                dl_l.push(fast_tanh(in_l + cross_l * fb));
                dl_r.push(fast_tanh(in_r + cross_r * fb));

                out[0] = clamp_rail((in_l * (1.0 - mix) + tap_l * mix) * 5.0);
                out[1] = clamp_rail((in_r * (1.0 - mix) + tap_r * mix) * 5.0);
                tel[0] = (tap_l.abs() + tap_r.abs()).min(1.0);
            }

            ModuleState::ShimmerVerb {
                lines,
                lps,
                lfo_phase,
                shimmer_buf_l,
                shimmer_buf_r,
                shimmer_read,
            } => {
                let size = p[0].clamp(0.2, 1.0);
                let decay = p[1].clamp(0.1, 0.96);
                let damp_hz = p[2].clamp(600.0, 16000.0);
                let shimmer = p[3].clamp(0.0, 0.65);
                let mix = (p[4] + inp[2] * 0.08).clamp(0.0, 1.0);

                let in_l = inp[0] * 0.2;
                let in_r = if conn[1] { inp[1] * 0.2 } else { in_l };

                *lfo_phase = (*lfo_phase + 0.31 * dt) % 1.0;
                let scale = (sr / 48000.0) * (0.45 + size * 0.55);
                let base_delays = [1297.0, 1523.0, 1753.0, 2039.0, 2377.0, 2749.0, 3137.0, 3623.0];
                let damp_c = (1.0 - (-TWO_PI * damp_hz / sr).exp()).clamp(0.02, 1.0);

                let mut v = [0.0_f32; 8];
                for i in 0..8 {
                    let mod_d = ((*lfo_phase + i as f32 * 0.125) * TWO_PI).sin() * 6.5;
                    let tap = lines[i].read_frac((base_delays[i] * scale + mod_d).max(16.0));
                    v[i] = lps[i].process(tap, damp_c);
                }

                // 8x8 normalized Hadamard orthogonal feedback diffusion matrix
                // (2-stage butterfly -> lossless energy-preserving diffusion)
                let mut h = v;
                for i in (0..8).step_by(2) {
                    let (a, b) = (h[i], h[i + 1]);
                    h[i] = a + b;
                    h[i + 1] = a - b;
                }
                for i in [0, 1, 4, 5] {
                    let (a, b) = (h[i], h[i + 2]);
                    h[i] = a + b;
                    h[i + 2] = a - b;
                }
                for i in 0..4 {
                    let (a, b) = (h[i], h[i + 4]);
                    h[i] = (a + b) * 0.3535534;
                    h[i + 4] = (a - b) * 0.3535534;
                }

                // Dual-grain +1 octave shimmer pitch shifter on wet tail
                let wet_l = (v[0] + v[2] + v[4] + v[6]) * 0.42;
                let wet_r = (v[1] + v[3] + v[5] + v[7]) * 0.42;
                shimmer_buf_l.push(wet_l);
                shimmer_buf_r.push(wet_r);
                *shimmer_read = (*shimmer_read + 1.0) % 2048.0;
                let d1 = 2048.0 - *shimmer_read;
                let d2 = 2048.0 - ((*shimmer_read + 1024.0) % 2048.0);
                let w1 = (*shimmer_read / 2048.0 * std::f32::consts::PI).sin();
                let w2 = (((*shimmer_read + 1024.0) % 2048.0) / 2048.0 * std::f32::consts::PI).sin();
                let sh_l = (shimmer_buf_l.read_frac(d1) * w1 + shimmer_buf_l.read_frac(d2) * w2) * shimmer;
                let sh_r = (shimmer_buf_r.read_frac(d1) * w1 + shimmer_buf_r.read_frac(d2) * w2) * shimmer;

                let fb = 0.25 + decay * 0.71;
                for i in 0..8 {
                    let inject = if i & 1 == 0 {
                        in_l * 0.45 + sh_l * 0.25
                    } else {
                        in_r * 0.45 + sh_r * 0.25
                    };
                    lines[i].push(fast_tanh(inject + h[i] * fb));
                }

                out[0] = clamp_rail((in_l * (1.0 - mix) + wet_l * mix) * 5.0);
                out[1] = clamp_rail((in_r * (1.0 - mix) + wet_r * mix) * 5.0);
                tel[0] = (wet_l.abs() + wet_r.abs()).min(1.0);
            }

            ModuleState::Mixer4 => {
                let mut l = 0.0_f32;
                let mut r = 0.0_f32;
                for ch in 0..4 {
                    if p[8 + ch] >= 0.5 {
                        continue; // muted
                    }
                    let mut lvl = p[ch].clamp(0.0, 1.25);
                    if ch == 0 && conn[4] {
                        lvl *= (inp[4] * 0.1).clamp(0.0, 1.2);
                    } else if ch == 1 && conn[5] {
                        lvl *= (inp[5] * 0.1).clamp(0.0, 1.2);
                    }
                    let pan = p[4 + ch].clamp(-1.0, 1.0);
                    let angle = (pan + 1.0) * 0.25 * std::f32::consts::PI;
                    let sig = inp[ch] * lvl;
                    l += sig * angle.cos();
                    r += sig * angle.sin();
                }
                let mg = p[12].clamp(0.0, 1.25);
                let out_l = fast_tanh(l * mg * 0.18) * 5.5;
                let out_r = fast_tanh(r * mg * 0.18) * 5.5;
                out[0] = clamp_rail(out_l);
                out[1] = clamp_rail(out_r);
                tel[0] = (out_l.abs() * 0.18).clamp(0.0, 1.0);
                tel[1] = (out_r.abs() * 0.18).clamp(0.0, 1.0);
            }

            ModuleState::Scope {
                buf_ch1,
                buf_ch2,
                write_idx,
                decim_count,
                prev_ch1,
                armed,
                wait_samples,
            } => {
                let decim = (p[0].round() as u32).clamp(1, 16);
                let gain = p[1].clamp(0.2, 4.0);
                let ch1 = inp[0];
                let ch2 = inp[1];
                let trig_src = if conn[2] { inp[2] } else { ch1 };

                if *armed {
                    *wait_samples = wait_samples.saturating_add(1);
                    let rising_zero = *prev_ch1 <= 0.0 && trig_src > 0.0;
                    if rising_zero || *wait_samples > (sr * 0.045) as u32 {
                        *armed = false;
                        *write_idx = 0;
                        *decim_count = 0;
                        *wait_samples = 0;
                    }
                } else {
                    *decim_count += 1;
                    if *decim_count >= decim {
                        *decim_count = 0;
                        buf_ch1[*write_idx] = (ch1 * 0.2 * gain).clamp(-1.5, 1.5);
                        buf_ch2[*write_idx] = (ch2 * 0.2 * gain).clamp(-1.5, 1.5);
                        *write_idx += 1;
                        if *write_idx >= SCOPE_SAMPLES {
                            *write_idx = 0;
                            *armed = true;
                        }
                    }
                }
                *prev_ch1 = trig_src;
                out[0] = ch1;
                out[1] = ch2;
                tel[0] = (ch1.abs() * 0.2).clamp(0.0, 1.0);
                tel[1] = (ch2.abs() * 0.2).clamp(0.0, 1.0);
            }

            ModuleState::MidiCv {
                note_len,
                current_voct,
                target_voct,
                velocity,
                retrig_samples,
                ..
            } => {
                let oct = p[0].clamp(-3.0, 3.0);
                let glide_s = p[1].clamp(0.0, 0.5);
                let bend = p[3].clamp(-2.0, 2.0) / 12.0;

                let coeff = if glide_s < 0.001 {
                    1.0
                } else {
                    (dt / glide_s).clamp(0.0005, 1.0)
                };
                *current_voct += (*target_voct - *current_voct) * coeff;

                let gate = if *note_len > 0 { 10.0 } else { 0.0 };
                let retrig = if *retrig_samples > 0 {
                    *retrig_samples -= 1;
                    10.0
                } else {
                    0.0
                };

                out[0] = clamp_rail(*current_voct + oct + bend);
                out[1] = gate;
                out[2] = (*velocity * 10.0).clamp(0.0, 10.0);
                out[3] = retrig;
                out[4] = p[2].clamp(0.0, 10.0);
                tel[0] = if *note_len > 0 { 1.0 } else { 0.0 };
                tel[1] = *current_voct + oct;
            }

            ModuleState::AudioOut {
                dc_l,
                dc_r,
                lim_env,
                meter_l,
                meter_r,
                gain_reduction,
            } => {
                let muted = p[1] >= 0.5;
                let vol = if muted { 0.0 } else { p[0].clamp(0.0, 1.25) };
                let lim_on = p[2] >= 0.5;

                let raw_l = dc_l.process(inp[0] * 0.2 * vol);
                let raw_r = dc_r.process(if conn[1] {
                    inp[1] * 0.2 * vol
                } else {
                    inp[0] * 0.2 * vol
                });

                let (mut fl, mut fr) = (raw_l, raw_r);
                let peak = fl.abs().max(fr.abs());
                if lim_on {
                    let target_g = if peak > 0.88 { 0.88 / peak } else { 1.0 };
                    let coeff = if target_g < *lim_env { 0.25 } else { 0.0012 };
                    *lim_env += (target_g - *lim_env) * coeff;
                    fl = fast_tanh(fl * *lim_env * 1.06).clamp(-0.98, 0.98);
                    fr = fast_tanh(fr * *lim_env * 1.06).clamp(-0.98, 0.98);
                    *gain_reduction = (1.0 - *lim_env).clamp(0.0, 1.0);
                } else {
                    fl = fl.clamp(-0.99, 0.99);
                    fr = fr.clamp(-0.99, 0.99);
                    *gain_reduction = 0.0;
                }

                // Smooth VU ballistics
                let rel_m = 1.0 - (-dt / 0.14).exp();
                let al = fl.abs();
                let ar = fr.abs();
                *meter_l = if al > *meter_l {
                    al
                } else {
                    *meter_l + (al - *meter_l) * rel_m
                };
                *meter_r = if ar > *meter_r {
                    ar
                } else {
                    *meter_r + (ar - *meter_r) * rel_m
                };

                master_out.0 += sanitize(fl);
                master_out.1 += sanitize(fr);
                tel[0] = *meter_l;
                tel[1] = *meter_r;
                tel[2] = *gain_reduction;
            }
            ModuleState::EpromDrum {
                eprom,
                trig,
                acc_trig,
                playing,
                active_slice,
                pos_frac,
                env,
                held_sample,
                eoc_samples,
            } => {
                let base_clock = p[0].clamp(500.0, 50_000.0);
                let slice_cv = if conn[3] { (inp[3] / 5.0) * (EPROM_SLICES as f32) } else { 0.0 };
                let slice_idx = ((p[1] + slice_cv).round() as isize).rem_euclid(EPROM_SLICES as isize) as usize;
                let bend_amt = (p[2] + if conn[4] { inp[4] * 0.2 } else { 0.0 }).clamp(0.0, 1.0);
                let decay_s = p[3].clamp(0.03, 2.5);
                let dac_fmt = EpromFormat::from_u32(p[4].round().clamp(0.0, 3.0) as u32);
                let drive = 1.0 + p[5].clamp(0.0, 1.0) * 2.5;
                let start_off = p[6].clamp(0.0, 0.75);
                let pitch_amt = p[7].clamp(0.0, 1.0);

                let hit_main = trig.process(inp[0]);
                let hit_acc = acc_trig.process(inp[1]);
                if hit_main || hit_acc {
                    *active_slice = if hit_acc && !hit_main {
                        (slice_idx + 1) % EPROM_SLICES
                    } else {
                        slice_idx
                    };
                    let slen = eprom.slice_lens[*active_slice].max(1);
                    *pos_frac = start_off * (slen as f32);
                    *playing = true;
                    *env = if hit_acc { 1.15 } else { 1.0 };
                }

                let mut clean_v = 0.0_f32;
                let mut grit_v = 0.0_f32;
                if *playing {
                    let voct = if conn[2] { inp[2] * pitch_amt } else { 0.0 };
                    let clock_hz = (base_clock * 2.0_f32.powf(voct.clamp(-3.0, 3.0))).clamp(250.0, 96_000.0);
                    let step = clock_hz / sr;
                    let prev_i = *pos_frac as usize;
                    *pos_frac += step;
                    let cur_i = *pos_frac as usize;
                    let s_start = eprom.slice_starts[*active_slice];
                    let s_len = eprom.slice_lens[*active_slice].max(1);

                    if cur_i >= s_len {
                        *playing = false;
                        *eoc_samples = (sr * 0.006) as u32;
                    } else {
                        if cur_i != prev_i || prev_i == 0 {
                            // Address-line circuit bending: XOR/mask address bits A0..A12
                            let bend_mask = (bend_amt * 255.0).round() as usize;
                            let bent_rel = if bend_mask > 0 {
                                ((cur_i ^ (bend_mask << 2)) & !(bend_mask & 0x03)) % s_len
                            } else {
                                cur_i
                            };
                            *held_sample = decode_sample(&eprom.bytes, s_start + bent_rel, dac_fmt);
                        }
                        let decay_coeff = (-dt / decay_s).exp();
                        *env *= decay_coeff;
                        let shaped = *held_sample * (*env).min(1.15);
                        clean_v = fast_tanh(shaped * drive) * 5.0;
                        // Extra staircase grit quantization on secondary output
                        let quant = (shaped * 16.0).round() / 16.0;
                        grit_v = fast_tanh(quant * (drive + 1.2)) * 5.0;
                    }
                }

                let eoc_v = if *eoc_samples > 0 {
                    *eoc_samples -= 1;
                    10.0
                } else {
                    0.0
                };

                out[0] = clamp_rail(sanitize(clean_v));
                out[1] = clamp_rail(sanitize(grit_v));
                out[2] = eoc_v;
                tel[0] = *active_slice as f32;
                tel[1] = if *playing { (*env).clamp(0.0, 1.0) } else { 0.0 };
                tel[2] = bend_amt;
                tel[3] = eprom.bytes.len() as f32;
            }
            ModuleState::RomWavetable {
                eprom,
                phase,
                phase_l,
                phase_r,
                hold_count,
                held_raw,
            } => {
                let coarse = p[0].clamp(-24.0, 24.0);
                let fine = p[1].clamp(-1.0, 1.0);
                let page_norm = (p[2] + if conn[1] { inp[1] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let bend_amt = (p[3] + if conn[2] { inp[2] * 0.1 } else { 0.0 }).clamp(0.0, 1.0);
                let grit = p[4].clamp(0.0, 1.0);
                let fold = p[5].clamp(0.0, 1.0);
                let fm_amt = p[6].clamp(0.0, 1.0);

                let voct = (if conn[0] { inp[0] } else { 0.0 }) + (coarse + fine) / 12.0;
                let base_hz = voct_to_hz(voct.clamp(-5.0, 6.0));
                let fm = if conn[3] { inp[3] * fm_amt * base_hz * 0.6 } else { 0.0 };
                let freq = (base_hz + fm).clamp(8.0, sr * 0.44);

                let n_bytes = eprom.bytes.len().max(WAVETABLE_FRAME_LEN);
                let n_frames = (n_bytes / WAVETABLE_FRAME_LEN).max(1);
                let frame_f = page_norm * ((n_frames - 1) as f32);
                let f0 = (frame_f.floor() as usize).min(n_frames - 1);
                let f1 = (f0 + 1).min(n_frames - 1);
                let frac = frame_f - (f0 as f32);
                let bend_mask = (bend_amt * 255.0).round() as usize;
                let fmt = eprom.format;

                let sample_rom = |ph: f32| -> f32 {
                    let pos = ((ph.fract() + 1.0).fract()) * (WAVETABLE_FRAME_LEN as f32);
                    let idx0 = (pos as usize) & 0xFF;
                    let idx1 = (idx0 + 1) & 0xFF;
                    let sub = pos - (idx0 as f32);
                    let b_idx0 = if bend_mask > 0 { (idx0 ^ bend_mask) & 0xFF } else { idx0 };
                    let b_idx1 = if bend_mask > 0 { (idx1 ^ bend_mask) & 0xFF } else { idx1 };

                    let a0 = decode_sample(&eprom.bytes, f0 * WAVETABLE_FRAME_LEN + b_idx0, fmt);
                    let a1 = decode_sample(&eprom.bytes, f0 * WAVETABLE_FRAME_LEN + b_idx1, fmt);
                    let b0 = decode_sample(&eprom.bytes, f1 * WAVETABLE_FRAME_LEN + b_idx0, fmt);
                    let b1 = decode_sample(&eprom.bytes, f1 * WAVETABLE_FRAME_LEN + b_idx1, fmt);
                    let s0 = a0 + (a1 - a0) * sub;
                    let s1 = b0 + (b1 - b0) * sub;
                    s0 + (s1 - s0) * frac
                };

                *phase = (*phase + freq * dt).fract();
                *phase_l = (*phase_l + freq * 0.996 * dt).fract();
                *phase_r = (*phase_r + freq * 1.004 * dt).fract();

                let raw = sample_rom(*phase);
                let raw_l = sample_rom(*phase_l);
                let raw_r = sample_rom(*phase_r);

                // Vintage DAC clock staircase hold controlled by grit
                let hold_period = 1.0 + grit * 14.0;
                *hold_count += 1.0;
                if *hold_count >= hold_period {
                    *hold_count -= hold_period;
                    *held_raw = raw;
                }
                let mixed = raw * (1.0 - grit * 0.75) + *held_raw * (grit * 0.75);
                let folded = if fold > 0.001 {
                    let g = 1.0 + fold * 3.8;
                    (mixed * g).sin()
                } else {
                    mixed
                };

                out[0] = clamp_rail(sanitize(folded * 5.0));
                out[1] = clamp_rail(sanitize(fast_tanh(raw_l * (1.0 + fold * 1.5)) * 5.0));
                out[2] = clamp_rail(sanitize(fast_tanh(raw_r * (1.0 + fold * 1.5)) * 5.0));
                out[3] = clamp_rail(sanitize(*held_raw * 5.0));
                tel[0] = page_norm;
                tel[1] = bend_amt;
                tel[2] = n_frames as f32;
                tel[3] = eprom.bytes.len() as f32;
            }
            ModuleState::SynthVoice(sv) => {
                sv.step(p, inp, conn, out, tel, sr, dt);
            }
            ModuleState::FxFilter(fx) => {
                fx.step(p, inp, conn, out, tel, sr, dt);
            }
            ModuleState::ModSeq(ms) => {
                ms.step(p, inp, conn, out, tel, sr, dt);
            }
            ModuleState::Classics(cl) => {
                cl.step(p, inp, conn, out, tel, sr, dt);
            }
        }
    }

    pub fn load_eprom_bytes(&mut self, raw: &[u8], format: EpromFormat) -> bool {
        match &mut self.state {
            ModuleState::EpromDrum {
                eprom,
                playing,
                pos_frac,
                ..
            } => {
                *eprom = EpromBuffer::from_bytes(raw, format);
                *playing = false;
                *pos_frac = 0.0;
                self.params[4] = format as u32 as f32;
                true
            }
            ModuleState::RomWavetable { eprom, .. } => {
                *eprom = EpromBuffer::from_bytes(raw, format);
                true
            }
            _ => false,
        }
    }

    pub fn midi_note_on(&mut self, note: i32, vel: f32, sample_rate: f32) {
        if let ModuleState::MidiCv {
            notes,
            note_len,
            target_voct,
            velocity,
            retrig_samples,
            ..
        } = &mut self.state
        {
            let n = note.clamp(0, 127) as i8;
            // Remove duplicate if already held
            let mut pos = 0;
            for i in 0..*note_len {
                if notes[i] != n {
                    notes[pos] = notes[i];
                    pos += 1;
                }
            }
            if pos < notes.len() {
                notes[pos] = n;
                pos += 1;
            } else {
                notes[notes.len() - 1] = n;
            }
            *note_len = pos;
            *target_voct = (n as f32 - 60.0) / 12.0; // MIDI 60 = C4 = 0V
            *velocity = vel.clamp(0.0, 1.0);
            *retrig_samples = (sample_rate * 0.005) as u32;
        }
    }

    pub fn midi_note_off(&mut self, note: i32) {
        if let ModuleState::MidiCv {
            notes,
            note_len,
            target_voct,
            ..
        } = &mut self.state
        {
            let n = note.clamp(0, 127) as i8;
            let mut pos = 0;
            for i in 0..*note_len {
                if notes[i] != n {
                    notes[pos] = notes[i];
                    pos += 1;
                }
            }
            *note_len = pos;
            if pos > 0 {
                *target_voct = (notes[pos - 1] as f32 - 60.0) / 12.0;
            }
        }
    }
}
