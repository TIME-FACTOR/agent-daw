// SPDX-License-Identifier: AGPL-3.0-only
// Authoritative Agent Rack Module Catalog (19 Eurorack modules)
// Shared by the Agent Rack UI, AudioWorklet bridge, VCV .vcv JSON mapper, and Producer Bot telemetry.
// [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

export const HP_PX = 16; // 1 HP = 16 px (3U height = 380 px)
export const RACK_U_HEIGHT = 380;

export const SIGNAL_COLORS = {
  audio: "#2F63ED",   // Agent One Electric Blue
  pitch: "#42D99B",   // Agent One Emerald
  gate: "#FFB34D",    // Amber Clock/Gate
  cv: "#A78BFA",      // Violet Modulation
  aux: "#38BDF8",     // Cyan Stereo/Aux
  accent: "#FF6678",  // Coral Accent/Trigger
};

export const CABLE_PALETTE = [
  "#2F63ED",
  "#42D99B",
  "#FFB34D",
  "#A78BFA",
  "#38BDF8",
  "#FF6678",
];

export const SCALE_NAMES = [
  "Chromatic",
  "Major",
  "Natural Minor",
  "Dorian",
  "Phrygian",
  "Lydian",
  "Minor Pent",
  "Harm Minor",
  "Hirajoshi",
  "Whole Tone",
];

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export const WAVETABLE_BANKS = [
  "Analog Sine",
  "Warm Organ",
  "Glass Saw",
  "FM Bell",
  "Vocal Formant",
  "Acid Pulse",
  "Metallic Harm",
  "Reese Sat",
];

export const MODULE_SPECS = {
  clock: {
    kind: 0,
    type: "clock",
    code: "A1-CLK",
    name: "Master Clock",
    category: "Timing",
    hp: 10,
    accent: "#FFB34D",
    vcvSlugs: ["Clock", "Clocked", "LFO"],
    params: [
      { idx: 0, id: "bpm", label: "BPM", min: 30, max: 300, def: 126, unit: "BPM", step: 0.5 },
      { idx: 1, id: "swing", label: "Swing", min: 0, max: 0.48, def: 0, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "run", label: "Run", min: 0, max: 1, def: 1, toggle: true },
      { idx: 3, id: "pw", label: "Pulse", min: 0.08, max: 0.85, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "reset", label: "Reset", min: 0, max: 1, def: 0, momentary: true },
    ],
    inputs: [
      { idx: 0, id: "ext_clk", label: "EXT", signal: "gate" },
      { idx: 1, id: "ext_rst", label: "RST", signal: "gate" },
      { idx: 2, id: "bpm_cv", label: "BPM", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "clk_16", label: "×4", signal: "gate" },
      { idx: 1, id: "clk_8", label: "×2", signal: "gate" },
      { idx: 2, id: "clk_4", label: "×1", signal: "gate" },
      { idx: 3, id: "clk_d2", label: "÷2", signal: "gate" },
      { idx: 4, id: "clk_d4", label: "÷4", signal: "gate" },
      { idx: 5, id: "rst_out", label: "RST", signal: "accent" },
      { idx: 6, id: "ramp", label: "RMP", signal: "cv" },
    ],
  },

  vco: {
    kind: 1,
    type: "vco",
    code: "A1-VCO",
    name: "Precision VCO",
    category: "Sources",
    hp: 12,
    accent: "#2F63ED",
    vcvSlugs: ["VCO", "VCO-1", "VCO2"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -36, max: 36, def: 0, unit: "st", step: 1 },
      { idx: 1, id: "fine", label: "Fine", min: -1, max: 1, def: 0, unit: "st" },
      { idx: 2, id: "pw", label: "PWM", min: 0.05, max: 0.95, def: 0.5, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "fm", label: "FM", min: -1, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "fm_exp", label: "Exp FM", min: 0, max: 1, def: 0, toggle: true },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "fm_cv", label: "FM", signal: "cv" },
      { idx: 2, id: "pw_cv", label: "PWM", signal: "cv" },
      { idx: 3, id: "sync", label: "SYNC", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "sin", label: "SIN", signal: "audio" },
      { idx: 1, id: "tri", label: "TRI", signal: "audio" },
      { idx: 2, id: "saw", label: "SAW", signal: "audio" },
      { idx: 3, id: "sqr", label: "SQR", signal: "audio" },
      { idx: 4, id: "sub", label: "SUB", signal: "audio" },
    ],
  },

  wavetable: {
    kind: 2,
    type: "wavetable",
    code: "A1-WT",
    name: "Morph Wavetable",
    category: "Sources",
    hp: 12,
    accent: "#38BDF8",
    vcvSlugs: ["WTVCO", "WT-VCO"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -36, max: 36, def: 0, unit: "st", step: 1 },
      { idx: 1, id: "fine", label: "Fine", min: -1, max: 1, def: 0, unit: "st" },
      { idx: 2, id: "morph", label: "Morph", min: 0, max: 7, def: 2.2, unit: "" },
      { idx: 3, id: "fold", label: "Fold", min: 0, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "detune", label: "Spread", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "fm", label: "PM", min: -1, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "morph_cv", label: "MRPH", signal: "cv" },
      { idx: 2, id: "fold_cv", label: "FOLD", signal: "cv" },
      { idx: 3, id: "fm_cv", label: "PM", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
      { idx: 2, id: "harm", label: "HARM", signal: "audio" },
    ],
  },

  noise: {
    kind: 3,
    type: "noise",
    code: "A1-NOISE",
    name: "Noise & S&H",
    category: "Sources",
    hp: 9,
    accent: "#9EA0A5",
    vcvSlugs: ["Noise", "Random"],
    params: [
      { idx: 0, id: "rate", label: "Rate", min: 0.2, max: 30, def: 4, unit: "Hz", log: true },
      { idx: 1, id: "slew", label: "Slew", min: 0, max: 1, def: 0.08, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "level", label: "Level", min: 0, max: 1, def: 0.8, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "unipolar", label: "0..5V", min: 0, max: 1, def: 0, toggle: true },
    ],
    inputs: [
      { idx: 0, id: "trig", label: "TRIG", signal: "gate" },
      { idx: 1, id: "ext", label: "EXT", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "white", label: "WHT", signal: "audio" },
      { idx: 1, id: "pink", label: "PNK", signal: "audio" },
      { idx: 2, id: "red", label: "RED", signal: "audio" },
      { idx: 3, id: "sh", label: "S&H", signal: "cv" },
      { idx: 4, id: "slew_out", label: "SLEW", signal: "cv" },
    ],
  },

  vcf: {
    kind: 4,
    type: "vcf",
    code: "A1-VCF",
    name: "Ladder Filter",
    category: "Shapers",
    hp: 12,
    accent: "#2F63ED",
    vcvSlugs: ["VCF"],
    params: [
      { idx: 0, id: "cutoff", label: "Cutoff", min: 25, max: 16000, def: 1800, unit: "Hz", log: true },
      { idx: 1, id: "res", label: "Res", min: 0, max: 1.02, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "drive", label: "Drive", min: 0.5, max: 4.5, def: 1.35, unit: "x" },
      { idx: 3, id: "cv1", label: "CV 1", min: -1, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "cv2", label: "CV 2", min: -1, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "keytrack", label: "Track", min: 0, max: 1, def: 0.3, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "IN", signal: "audio" },
      { idx: 1, id: "cv1_in", label: "CV 1", signal: "cv" },
      { idx: 2, id: "cv2_in", label: "CV 2", signal: "cv" },
      { idx: 3, id: "res_cv", label: "RES", signal: "cv" },
      { idx: 4, id: "voct", label: "V/OCT", signal: "pitch" },
    ],
    outputs: [
      { idx: 0, id: "lp", label: "LP24", signal: "audio" },
      { idx: 1, id: "bp", label: "BP12", signal: "audio" },
      { idx: 2, id: "hp", label: "HP12", signal: "audio" },
    ],
  },

  adsr: {
    kind: 5,
    type: "adsr",
    code: "A1-ADSR",
    name: "Envelope Gen",
    category: "Modulation",
    hp: 11,
    accent: "#42D99B",
    vcvSlugs: ["ADSR"],
    params: [
      { idx: 0, id: "attack", label: "Atk", min: 0.002, max: 3.0, def: 0.008, unit: "s", log: true },
      { idx: 1, id: "decay", label: "Dec", min: 0.008, max: 4.0, def: 0.24, unit: "s", log: true },
      { idx: 2, id: "sustain", label: "Sus", min: 0, max: 1, def: 0.38, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "release", label: "Rel", min: 0.008, max: 5.0, def: 0.28, unit: "s", log: true },
      { idx: 4, id: "curve", label: "Curve", min: 0, max: 1, def: 0.78, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "push", label: "Trig", min: 0, max: 1, def: 0, momentary: true },
    ],
    inputs: [
      { idx: 0, id: "gate", label: "GATE", signal: "gate" },
      { idx: 1, id: "retrig", label: "RTRG", signal: "gate" },
      { idx: 2, id: "vel", label: "VEL", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "env", label: "ENV", signal: "cv" },
      { idx: 1, id: "inv", label: "INV", signal: "cv" },
      { idx: 2, id: "eoc", label: "EOC", signal: "gate" },
    ],
  },

  lfo: {
    kind: 6,
    type: "lfo",
    code: "A1-LFO",
    name: "Quadrature LFO",
    category: "Modulation",
    hp: 10,
    accent: "#A78BFA",
    vcvSlugs: ["LFO", "LFO-1", "LFO2"],
    params: [
      { idx: 0, id: "rate", label: "Rate", min: 0.03, max: 24, def: 0.45, unit: "Hz", log: true },
      { idx: 1, id: "depth", label: "Depth", min: 0, max: 1, def: 0.8, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "offset", label: "Offset", min: -5, max: 5, def: 0, unit: "V" },
      { idx: 3, id: "bipolar", label: "±5V", min: 0, max: 1, def: 1, toggle: true },
      { idx: 4, id: "pw", label: "PWM", min: 0.1, max: 0.9, def: 0.5, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "rate_cv", label: "RATE", signal: "cv" },
      { idx: 1, id: "rst", label: "RST", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "sin", label: "SIN", signal: "cv" },
      { idx: 1, id: "cos", label: "90°", signal: "cv" },
      { idx: 2, id: "tri", label: "TRI", signal: "cv" },
      { idx: 3, id: "saw", label: "SAW", signal: "cv" },
      { idx: 4, id: "sqr", label: "SQR", signal: "cv" },
    ],
  },

  vca: {
    kind: 7,
    type: "vca",
    code: "A1-VCA",
    name: "Quad VCA",
    category: "Shapers",
    hp: 11,
    accent: "#42D99B",
    vcvSlugs: ["VCA-1", "VCA", "VCMixer"],
    params: [
      { idx: 0, id: "g1", label: "Ch 1", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "g2", label: "Ch 2", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "g3", label: "Ch 3", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "g4", label: "Ch 4", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "resp", label: "Exp", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in1", label: "IN 1", signal: "audio" },
      { idx: 1, id: "cv1", label: "CV 1", signal: "cv" },
      { idx: 2, id: "in2", label: "IN 2", signal: "audio" },
      { idx: 3, id: "cv2", label: "CV 2", signal: "cv" },
      { idx: 4, id: "in3", label: "IN 3", signal: "audio" },
      { idx: 5, id: "cv3", label: "CV 3", signal: "cv" },
      { idx: 6, id: "in4", label: "IN 4", signal: "audio" },
      { idx: 7, id: "cv4", label: "CV 4", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out1", label: "OUT 1", signal: "audio" },
      { idx: 1, id: "out2", label: "OUT 2", signal: "audio" },
      { idx: 2, id: "out3", label: "OUT 3", signal: "audio" },
      { idx: 3, id: "out4", label: "OUT 4", signal: "audio" },
      { idx: 4, id: "sum", label: "SUM", signal: "audio" },
    ],
  },

  seq8: {
    kind: 8,
    type: "seq8",
    code: "A1-SEQ8",
    name: "8-Step Sequencer",
    category: "Sequencers",
    hp: 20,
    accent: "#42D99B",
    vcvSlugs: ["SEQ3"],
    params: [
      { idx: 0, id: "p0", label: "S1", min: -24, max: 24, def: -12, step: 1, note: true },
      { idx: 1, id: "p1", label: "S2", min: -24, max: 24, def: -12, step: 1, note: true },
      { idx: 2, id: "p2", label: "S3", min: -24, max: 24, def: -5, step: 1, note: true },
      { idx: 3, id: "p3", label: "S4", min: -24, max: 24, def: -12, step: 1, note: true },
      { idx: 4, id: "p4", label: "S5", min: -24, max: 24, def: -9, step: 1, note: true },
      { idx: 5, id: "p5", label: "S6", min: -24, max: 24, def: -12, step: 1, note: true },
      { idx: 6, id: "p6", label: "S7", min: -24, max: 24, def: -2, step: 1, note: true },
      { idx: 7, id: "p7", label: "S8", min: -24, max: 24, def: -5, step: 1, note: true },
      { idx: 8, id: "g0", label: "G1", min: 0, max: 3, def: 2, step: 1, hiddenKnob: true },
      { idx: 9, id: "g1", label: "G2", min: 0, max: 3, def: 1, step: 1, hiddenKnob: true },
      { idx: 10, id: "g2", label: "G3", min: 0, max: 3, def: 1, step: 1, hiddenKnob: true },
      { idx: 11, id: "g3", label: "G4", min: 0, max: 3, def: 0, step: 1, hiddenKnob: true },
      { idx: 12, id: "g4", label: "G5", min: 0, max: 3, def: 1, step: 1, hiddenKnob: true },
      { idx: 13, id: "g5", label: "G6", min: 0, max: 3, def: 3, step: 1, hiddenKnob: true },
      { idx: 14, id: "g6", label: "G7", min: 0, max: 3, def: 1, step: 1, hiddenKnob: true },
      { idx: 15, id: "g7", label: "G8", min: 0, max: 3, def: 1, step: 1, hiddenKnob: true },
      { idx: 16, id: "length", label: "Len", min: 1, max: 8, def: 8, step: 1 },
      { idx: 17, id: "dir", label: "Mode", min: 0, max: 3, def: 0, step: 1, choices: ["FWD", "REV", "PNG", "RND"] },
      { idx: 18, id: "gate_len", label: "Gate", min: 0.1, max: 0.95, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 19, id: "glide", label: "Glide", min: 0, max: 220, def: 45, unit: "ms" },
    ],
    inputs: [
      { idx: 0, id: "clk", label: "CLK", signal: "gate" },
      { idx: 1, id: "rst", label: "RST", signal: "gate" },
      { idx: 2, id: "trsp", label: "TRSP", signal: "pitch" },
    ],
    outputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "acc", label: "ACC", signal: "accent" },
      { idx: 3, id: "trig", label: "TRIG", signal: "gate" },
    ],
  },

  euclid: {
    kind: 9,
    type: "euclid",
    code: "A1-EUC",
    name: "Euclidean Rhythm",
    category: "Sequencers",
    hp: 14,
    accent: "#FFB34D",
    vcvSlugs: ["Euclid", "Euclidean"],
    params: [
      { idx: 0, id: "steps_a", label: "Stp A", min: 1, max: 16, def: 16, step: 1 },
      { idx: 1, id: "hits_a", label: "Hit A", min: 0, max: 16, def: 5, step: 1 },
      { idx: 2, id: "rot_a", label: "Rot A", min: 0, max: 15, def: 0, step: 1 },
      { idx: 3, id: "steps_b", label: "Stp B", min: 1, max: 16, def: 16, step: 1 },
      { idx: 4, id: "hits_b", label: "Hit B", min: 0, max: 16, def: 7, step: 1 },
      { idx: 5, id: "rot_b", label: "Rot B", min: 0, max: 15, def: 2, step: 1 },
      { idx: 6, id: "prob", label: "Prob", min: 0, max: 1, def: 1, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "clk", label: "CLK", signal: "gate" },
      { idx: 1, id: "rst", label: "RST", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "trig_a", label: "TRG A", signal: "gate" },
      { idx: 1, id: "trig_b", label: "TRG B", signal: "pitch" },
      { idx: 2, id: "xor", label: "FILL", signal: "cv" },
      { idx: 3, id: "acc", label: "BOTH", signal: "accent" },
    ],
  },

  quantizer: {
    kind: 10,
    type: "quantizer",
    code: "A1-QNT",
    name: "Scale Quantizer",
    category: "Sequencers",
    hp: 10,
    accent: "#42D99B",
    vcvSlugs: ["Quantizer"],
    params: [
      { idx: 0, id: "scale", label: "Scale", min: 0, max: 9, def: 2, step: 1, choices: SCALE_NAMES },
      { idx: 1, id: "root", label: "Root", min: 0, max: 11, def: 0, step: 1, choices: NOTE_NAMES },
      { idx: 2, id: "oct", label: "Oct", min: -3, max: 3, def: 0, step: 1 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "CV IN", signal: "pitch" },
      { idx: 1, id: "trig", label: "TRIG", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "chg", label: "CHG", signal: "gate" },
    ],
  },

  drum: {
    kind: 11,
    type: "drum",
    code: "A1-DRM",
    name: "Analog Drums",
    category: "Sources",
    hp: 14,
    accent: "#FF6678",
    vcvSlugs: ["Drums", "Drum"],
    params: [
      { idx: 0, id: "k_tune", label: "K Tune", min: 30, max: 90, def: 48, unit: "Hz" },
      { idx: 1, id: "k_dec", label: "K Dec", min: 0.08, max: 1.2, def: 0.36, unit: "s" },
      { idx: 2, id: "k_punch", label: "Punch", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "s_tone", label: "S Tone", min: 120, max: 350, def: 195, unit: "Hz" },
      { idx: 4, id: "s_snap", label: "Snap", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "h_dec", label: "H Dec", min: 0.02, max: 0.5, def: 0.085, unit: "s" },
      { idx: 6, id: "h_tone", label: "Metal", min: 0.1, max: 1, def: 0.62, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "drive", label: "Drive", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "hat", label: "HAT", signal: "gate" },
      { idx: 3, id: "acc", label: "ACC", signal: "accent" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "K OUT", signal: "audio" },
      { idx: 2, id: "s_out", label: "S OUT", signal: "audio" },
      { idx: 3, id: "h_out", label: "H OUT", signal: "audio" },
    ],
  },

  wavefolder: {
    kind: 12,
    type: "wavefolder",
    code: "A1-FLD",
    name: "Wavefolder",
    category: "Shapers",
    hp: 9,
    accent: "#FF6678",
    vcvSlugs: ["Wavefolder", "Distortion"],
    params: [
      { idx: 0, id: "folds", label: "Folds", min: 1, max: 6.5, def: 2.4, unit: "x" },
      { idx: 1, id: "sym", label: "Sym", min: -1, max: 1, def: 0, unit: "" },
      { idx: 2, id: "drive", label: "Drive", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "IN", signal: "audio" },
      { idx: 1, id: "fold_cv", label: "FOLD", signal: "cv" },
      { idx: 2, id: "sym_cv", label: "SYM", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "OUT", signal: "audio" },
    ],
  },

  delay: {
    kind: 13,
    type: "delay",
    code: "A1-DLY",
    name: "Tape Delay",
    category: "Space",
    hp: 12,
    accent: "#38BDF8",
    vcvSlugs: ["Delay"],
    params: [
      { idx: 0, id: "time_l", label: "Time L", min: 0.01, max: 1.2, def: 0.357, unit: "s", log: true },
      { idx: 1, id: "time_r", label: "Time R", min: 0.01, max: 1.2, def: 0.238, unit: "s", log: true },
      { idx: 2, id: "fb", label: "Fdbk", min: 0, max: 0.9, def: 0.48, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "damp", label: "Tone", min: 400, max: 14000, def: 3400, unit: "Hz", log: true },
      { idx: 4, id: "pingpong", label: "Ping", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "wow", label: "Wow", min: 0, max: 1, def: 0.16, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "mix", label: "Mix", min: 0, max: 1, def: 0.32, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "time_cv", label: "TIME", signal: "cv" },
      { idx: 3, id: "fb_cv", label: "FDBK", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  reverb: {
    kind: 14,
    type: "reverb",
    code: "A1-VRB",
    name: "Shimmer Space",
    category: "Space",
    hp: 11,
    accent: "#A78BFA",
    vcvSlugs: ["Reverb", "Plateau"],
    params: [
      { idx: 0, id: "size", label: "Size", min: 0.2, max: 1, def: 0.74, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "decay", label: "Decay", min: 0.1, max: 0.95, def: 0.78, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "damp", label: "Damp", min: 800, max: 14000, def: 5200, unit: "Hz", log: true },
      { idx: 3, id: "shimmer", label: "Shim", min: 0, max: 0.6, def: 0.24, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "mix", label: "Mix", min: 0, max: 1, def: 0.34, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "mix_cv", label: "MIX", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  mixer: {
    kind: 15,
    type: "mixer",
    code: "A1-MIX",
    name: "4-Ch Stereo Mixer",
    category: "Utility",
    hp: 16,
    accent: "#2F63ED",
    vcvSlugs: ["VCMixer", "Mixer"],
    params: [
      { idx: 0, id: "lvl1", label: "Ch 1", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "lvl2", label: "Ch 2", min: 0, max: 1.2, def: 0.8, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "lvl3", label: "Ch 3", min: 0, max: 1.2, def: 0.75, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "lvl4", label: "Ch 4", min: 0, max: 1.2, def: 0.75, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "pan1", label: "Pan 1", min: -1, max: 1, def: 0 },
      { idx: 5, id: "pan2", label: "Pan 2", min: -1, max: 1, def: 0 },
      { idx: 6, id: "pan3", label: "Pan 3", min: -1, max: 1, def: -0.2 },
      { idx: 7, id: "pan4", label: "Pan 4", min: -1, max: 1, def: 0.2 },
      { idx: 8, id: "mute1", label: "M1", min: 0, max: 1, def: 0, toggle: true, hiddenKnob: true },
      { idx: 9, id: "mute2", label: "M2", min: 0, max: 1, def: 0, toggle: true, hiddenKnob: true },
      { idx: 10, id: "mute3", label: "M3", min: 0, max: 1, def: 0, toggle: true, hiddenKnob: true },
      { idx: 11, id: "mute4", label: "M4", min: 0, max: 1, def: 0, toggle: true, hiddenKnob: true },
      { idx: 12, id: "master", label: "Bus", min: 0, max: 1.2, def: 0.9, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in1", label: "IN 1", signal: "audio" },
      { idx: 1, id: "in2", label: "IN 2", signal: "audio" },
      { idx: 2, id: "in3", label: "IN 3", signal: "audio" },
      { idx: 3, id: "in4", label: "IN 4", signal: "audio" },
      { idx: 4, id: "cv1", label: "CV 1", signal: "cv" },
      { idx: 5, id: "cv2", label: "CV 2", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  scope: {
    kind: 16,
    type: "scope",
    code: "A1-SCP",
    name: "Phosphor Scope",
    category: "Utility",
    hp: 16,
    accent: "#2F63ED",
    vcvSlugs: ["Scope"],
    params: [
      { idx: 0, id: "timebase", label: "Time", min: 1, max: 12, def: 2, step: 1, unit: "x" },
      { idx: 1, id: "gain", label: "Gain", min: 0.25, max: 3.5, def: 1.1, unit: "x" },
      { idx: 2, id: "mode", label: "View", min: 0, max: 2, def: 0, step: 1, choices: ["TIME", "X-Y", "SPEC"] },
    ],
    inputs: [
      { idx: 0, id: "ch1", label: "CH 1", signal: "audio" },
      { idx: 1, id: "ch2", label: "CH 2", signal: "pitch" },
      { idx: 2, id: "trig", label: "TRIG", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "thru1", label: "THRU1", signal: "audio" },
      { idx: 1, id: "thru2", label: "THRU2", signal: "pitch" },
    ],
  },

  midi: {
    kind: 17,
    type: "midi",
    code: "A1-KEY",
    name: "MIDI & Keys CV",
    category: "I/O",
    hp: 16,
    accent: "#42D99B",
    vcvSlugs: ["MIDIToCVInterface", "MIDI-CV"],
    params: [
      { idx: 0, id: "oct", label: "Oct", min: -3, max: 3, def: 0, step: 1 },
      { idx: 1, id: "glide", label: "Glide", min: 0, max: 0.4, def: 0.02, unit: "s" },
      { idx: 2, id: "mod", label: "Mod", min: 0, max: 10, def: 0, unit: "V" },
      { idx: 3, id: "bend", label: "Bend", min: -2, max: 2, def: 0, unit: "st" },
    ],
    inputs: [],
    outputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "vel", label: "VEL", signal: "cv" },
      { idx: 3, id: "retrig", label: "RTRG", signal: "gate" },
      { idx: 4, id: "mod_out", label: "MOD", signal: "cv" },
    ],
  },

  output: {
    kind: 18,
    type: "output",
    code: "A1-OUT",
    name: "Master Output",
    category: "I/O",
    hp: 11,
    accent: "#2F63ED",
    vcvSlugs: ["AudioInterface2", "AudioInterface", "AudioInterface8", "Audio-2", "Audio-8"],
    params: [
      { idx: 0, id: "volume", label: "Level", min: 0, max: 1.2, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "mute", label: "Mute", min: 0, max: 1, def: 0, toggle: true },
      { idx: 2, id: "limiter", label: "Limit", min: 0, max: 1, def: 1, toggle: true },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
    ],
    outputs: [],
  },

  eprom: {
    kind: 19,
    type: "eprom",
    code: "A1-EPROM",
    name: "EPROM Drum Chip",
    category: "Drums",
    hp: 14,
    accent: "#FF9F43",
    vcvSlugs: ["EpromDrum", "A1Eprom"],
    params: [
      { idx: 0, id: "clock", label: "Clock", min: 500, max: 50000, def: 26040, log: true, unit: "Hz" },
      { idx: 1, id: "slice", label: "Slice", min: 0, max: 7, def: 0, step: 1, choices: ["KICK", "SNARE", "RIM", "CLAP", "CH", "OH", "TOM", "BELL"] },
      { idx: 2, id: "bend", label: "Bend", min: 0, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "decay", label: "Decay", min: 0.04, max: 2.0, def: 0.55, unit: "s" },
      { idx: 4, id: "dac", label: "DAC", min: 0, max: 3, def: 0, step: 1, choices: ["µ-LAW", "U8", "S8", "12-BIT"] },
      { idx: 5, id: "drive", label: "Drive", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "start", label: "Start", min: 0, max: 0.75, def: 0, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "track", label: "1V/Oct", min: 0, max: 1, def: 1.0, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "trig", label: "TRIG", signal: "gate" },
      { idx: 1, id: "acc", label: "ACC", signal: "accent" },
      { idx: 2, id: "voct", label: "CLK CV", signal: "pitch" },
      { idx: 3, id: "slice_cv", label: "SLICE", signal: "cv" },
      { idx: 4, id: "bend_cv", label: "BEND", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "OUT", signal: "audio" },
      { idx: 1, id: "grit", label: "GRIT", signal: "aux" },
      { idx: 2, id: "eoc", label: "EOC", signal: "gate" },
    ],
  },

  romwt: {
    kind: 20,
    type: "romwt",
    code: "A1-ROMWT",
    name: "EPROM Wave Osc",
    category: "Oscillators",
    hp: 14,
    accent: "#42D99B",
    vcvSlugs: ["RomWavetable", "A1RomWt"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "fine", label: "Fine", min: -1, max: 1, def: 0, unit: "st" },
      { idx: 2, id: "page", label: "Page", min: 0, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "bend", label: "Bend", min: 0, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "grit", label: "DAC", min: 0, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "fold", label: "Fold", min: 0, max: 1, def: 0.2, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "fm", label: "FM", min: 0, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "page_cv", label: "PAGE", signal: "cv" },
      { idx: 2, id: "bend_cv", label: "BEND", signal: "cv" },
      { idx: 3, id: "fm_in", label: "FM", signal: "audio" },
    ],
    outputs: [
      { idx: 0, id: "main", label: "MAIN", signal: "audio" },
      { idx: 1, id: "left", label: "OUT L", signal: "audio" },
      { idx: 2, id: "right", label: "OUT R", signal: "aux" },
      { idx: 3, id: "raw", label: "RAW 8B", signal: "cv" },
    ],
  },

  // === 10 Iconic Clean-Room Synth & Drum Voices (Kinds 21..30) ===
  acid303: {
    kind: 21,
    type: "acid303",
    code: "A1-333",
    name: "Acid Bassline Synth",
    category: "Iconic Synths",
    hp: 16,
    accent: "#FFB800",
    vcvSlugs: ["Acid303", "Bassline"],
    params: [
      { idx: 0, id: "tune", label: "Tune", min: -24, max: 24, def: -12, step: 1, unit: "st" },
      { idx: 1, id: "wave", label: "Wave", min: 0, max: 1, def: 0, choices: ["SAW", "SQR"] },
      { idx: 2, id: "cutoff", label: "Cutoff", min: 40, max: 12000, def: 620, log: true, unit: "Hz" },
      { idx: 3, id: "res", label: "Res", min: 0, max: 1, def: 0.68, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "envmod", label: "EnvMod", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "decay", label: "Decay", min: 0.05, max: 1.8, def: 0.32, unit: "s" },
      { idx: 6, id: "accent", label: "Accent", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "drive", label: "Drive", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 8, id: "slide", label: "Slide", min: 0.015, max: 0.25, def: 0.055, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "acc", label: "ACC", signal: "accent" },
      { idx: 3, id: "slide_in", label: "SLIDE", signal: "cv" },
      { idx: 4, id: "cut_cv", label: "CUT CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "OUT", signal: "audio" },
      { idx: 1, id: "clean", label: "CLEAN", signal: "aux" },
      { idx: 2, id: "env", label: "ENV", signal: "cv" },
    ],
  },

  drum808: {
    kind: 22,
    type: "drum808",
    code: "A1-888",
    name: "888 Analog Drums",
    category: "Drums",
    hp: 16,
    accent: "#FF5E3A",
    vcvSlugs: ["Drum808"],
    params: [
      { idx: 0, id: "ktune", label: "K Tune", min: 28, max: 110, def: 44, unit: "Hz" },
      { idx: 1, id: "kdec", label: "K Decay", min: 0.12, max: 2.5, def: 0.68, unit: "s" },
      { idx: 2, id: "kdrv", label: "Sub Drv", min: 0, max: 1, def: 0.4, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "stone", label: "S Tone", min: 110, max: 340, def: 180, unit: "Hz" },
      { idx: 4, id: "ssnap", label: "Snappy", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "hdec", label: "Hat Dec", min: 0.025, max: 0.85, def: 0.14, unit: "s" },
      { idx: 6, id: "pdec", label: "Perc", min: 0.06, max: 0.6, def: 0.35, unit: "s" },
      { idx: 7, id: "pmode", label: "Mode", min: 0, max: 1, def: 0, step: 1, choices: ["BELL", "CLAVE"] },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "hat", label: "HAT", signal: "gate" },
      { idx: 3, id: "perc", label: "PERC", signal: "accent" },
      { idx: 4, id: "kvoct", label: "K V/OCT", signal: "pitch" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "h_out", label: "HAT", signal: "aux" },
      { idx: 4, id: "p_out", label: "PERC", signal: "aux" },
    ],
  },

  drum909: {
    kind: 23,
    type: "drum909",
    code: "A1-999",
    name: "999 Club Drums",
    category: "Drums",
    hp: 16,
    accent: "#FF8C42",
    vcvSlugs: ["Drum909"],
    params: [
      { idx: 0, id: "ktune", label: "K Tune", min: 36, max: 95, def: 52, unit: "Hz" },
      { idx: 1, id: "kdec", label: "K Decay", min: 0.08, max: 0.9, def: 0.32, unit: "s" },
      { idx: 2, id: "kpunch", label: "Punch", min: 0.1, max: 1, def: 0.78, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "stone", label: "S Tone", min: 140, max: 320, def: 205, unit: "Hz" },
      { idx: 4, id: "ssnap", label: "Snappy", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "cdec", label: "Clap", min: 0.06, max: 0.55, def: 0.22, unit: "s" },
      { idx: 6, id: "hdec", label: "Hat Dec", min: 0.03, max: 0.95, def: 0.19, unit: "s" },
      { idx: 7, id: "drive", label: "Drive", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "clap", label: "CLAP", signal: "accent" },
      { idx: 3, id: "hat", label: "HAT", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "c_out", label: "CLAP", signal: "aux" },
      { idx: 4, id: "h_out", label: "HAT", signal: "aux" },
    ],
  },

  fmdx6: {
    kind: 24,
    type: "fmdx6",
    code: "A1-DX6",
    name: "6-Op FM Synth",
    category: "Iconic Synths",
    hp: 16,
    accent: "#19C3A6",
    vcvSlugs: ["FmDx6"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "algo", label: "Algo", min: 0, max: 7, def: 0, step: 1, choices: ["STACK", "EP", "BELL", "PAD", "METAL", "ORGAN", "RICH", "ADD"] },
      { idx: 2, id: "ratioa", label: "Ratio A", min: 0.5, max: 8, def: 2.0 },
      { idx: 3, id: "ratiob", label: "Ratio B", min: 0.5, max: 8, def: 1.0 },
      { idx: 4, id: "index", label: "Index", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "fb", label: "Fdbk", min: 0, max: 1, def: 0.22, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "mdec", label: "Mod Dec", min: 0.03, max: 2.5, def: 0.45, unit: "s" },
      { idx: 7, id: "adec", label: "Amp Dec", min: 0.05, max: 3.0, def: 0.75, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "idx_cv", label: "IDX CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "MAIN", signal: "audio" },
      { idx: 1, id: "side", label: "SIDE", signal: "aux" },
    ],
  },

  super7: {
    kind: 25,
    type: "super7",
    code: "A1-SUPER7",
    name: "7-Osc Supersaw",
    category: "Iconic Synths",
    hp: 14,
    accent: "#3B82F6",
    vcvSlugs: ["Super7", "Supersaw"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "fine", label: "Fine", min: -1, max: 1, def: 0, unit: "st" },
      { idx: 2, id: "detune", label: "Detune", min: 0, max: 1, def: 0.48, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "spread", label: "Spread", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "sub", label: "Sub", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "sheen", label: "Sheen", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "det_cv", label: "DET CV", signal: "cv" },
      { idx: 2, id: "mix_cv", label: "MIX CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
      { idx: 2, id: "mono", label: "MONO", signal: "audio" },
    ],
  },

  juno: {
    kind: 26,
    type: "juno",
    code: "A1-JUNE",
    name: "DCO Poly + BBD Chorus",
    category: "Iconic Synths",
    hp: 16,
    accent: "#E11D48",
    vcvSlugs: ["JunoPoly"],
    params: [
      { idx: 0, id: "coarse", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "saw", label: "Saw", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "pulse", label: "Pulse", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "sub", label: "Sub", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "pwm", label: "PWM", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "cutoff", label: "Cutoff", min: 60, max: 14000, def: 2400, log: true, unit: "Hz" },
      { idx: 6, id: "res", label: "Res", min: 0, max: 0.95, def: 0.28, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "chorus", label: "Chorus", min: 0, max: 2, def: 1, step: 1, choices: ["OFF", "I", "II"] },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "cut_cv", label: "CUT CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  macro: {
    kind: 27,
    type: "macro",
    code: "A1-MACRO",
    name: "12-Engine Macro Osc",
    category: "Iconic Synths",
    hp: 14,
    accent: "#10B981",
    vcvSlugs: ["MacroOsc", "Plaits"],
    params: [
      { idx: 0, id: "engine", label: "Engine", min: 0, max: 11, def: 0, step: 1, choices: ["VA", "FOLD", "FM", "CHOIR", "ADD", "WAVE", "CHORD", "VOWEL", "SWARM", "STRNG", "BELL", "DUST"] },
      { idx: 1, id: "coarse", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 2, id: "harm", label: "Harm", min: 0, max: 1, def: 0.5, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "timbre", label: "Timbre", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "morph", label: "Morph", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "decay", label: "LPG", min: 0.04, max: 2.5, def: 0.45, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "harm_cv", label: "HARM", signal: "cv" },
      { idx: 2, id: "timb_cv", label: "TIMB", signal: "cv" },
      { idx: 3, id: "mrph_cv", label: "MORPH", signal: "cv" },
      { idx: 4, id: "trig", label: "TRIG", signal: "gate" },
      { idx: 5, id: "eng_cv", label: "MODEL", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "OUT", signal: "audio" },
      { idx: 1, id: "aux", label: "AUX", signal: "aux" },
    ],
  },

  chord: {
    kind: 28,
    type: "chord",
    code: "A1-CHORD",
    name: "4-Voice Poly Chord",
    category: "Iconic Synths",
    hp: 14,
    accent: "#8B5CF6",
    vcvSlugs: ["ChordPoly"],
    params: [
      { idx: 0, id: "root", label: "Root", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "quality", label: "Chord", min: 0, max: 9, def: 4, step: 1, choices: ["MAJ", "MIN", "7TH", "MAJ7", "MIN7", "MIN9", "SUS4", "DIM7", "AUG", "5TH"] },
      { idx: 2, id: "inv", label: "Inv", min: 0, max: 3, def: 0, step: 1 },
      { idx: 3, id: "detune", label: "Detune", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "wave", label: "Wave", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "warmth", label: "Warmth", min: 0.05, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "strum", label: "Strum", min: 0, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "qual_cv", label: "CHORD", signal: "cv" },
      { idx: 2, id: "trig", label: "STRUM", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  pluck: {
    kind: 29,
    type: "pluck",
    code: "A1-PLUCK",
    name: "Physical String/Mallet",
    category: "Iconic Synths",
    hp: 14,
    accent: "#F59E0B",
    vcvSlugs: ["PluckPhys", "Rings"],
    params: [
      { idx: 0, id: "coarse", label: "Tune", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "decay", label: "Decay", min: 0.5, max: 0.996, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "bright", label: "Bright", min: 0.05, max: 0.98, def: 0.62, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "stiff", label: "Pick", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "body", label: "Body", min: 0, max: 1, def: 0.4, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "bow", label: "Bow", min: 0, max: 1, def: 0, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "trig", label: "STRUM", signal: "gate" },
      { idx: 2, id: "excite", label: "IN", signal: "audio" },
    ],
    outputs: [
      { idx: 0, id: "out", label: "OUT", signal: "audio" },
      { idx: 1, id: "body_out", label: "BODY", signal: "aux" },
    ],
  },

  organ: {
    kind: 30,
    type: "organ",
    code: "A1-ORGAN",
    name: "Tonewheel Organ & EP",
    category: "Iconic Synths",
    hp: 16,
    accent: "#D97706",
    vcvSlugs: ["ToneOrgan"],
    params: [
      { idx: 0, id: "mode", label: "Model", min: 0, max: 3, def: 0, step: 1, choices: ["WHEEL", "TINE", "REED", "CLAV"] },
      { idx: 1, id: "coarse", label: "Tune", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 2, id: "fund", label: "8' Base", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mid", label: "4' Mid", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "high", label: "2' Top", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "perc", label: "Tine", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "rotary", label: "Rotary", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "drive", label: "Drive", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  // === 11 Pro Filters, Space & Club FX (Kinds 31..41) ===
  svf: {
    kind: 31,
    type: "svf",
    code: "A1-SVF",
    name: "12dB Multimode Filter",
    category: "Filters",
    hp: 12,
    accent: "#06B6D4",
    vcvSlugs: ["SVF", "MultimodeFilter"],
    params: [
      { idx: 0, id: "cutoff", label: "Cutoff", min: 25, max: 16000, def: 1600, log: true, unit: "Hz" },
      { idx: 1, id: "res", label: "Res", min: 0, max: 0.97, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "drive", label: "Drive", min: 0.5, max: 4, def: 1.2 },
      { idx: 3, id: "cvamt", label: "CV Amt", min: -1, max: 1, def: 0.5 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "IN", signal: "audio" },
      { idx: 1, id: "cv", label: "CUT CV", signal: "cv" },
      { idx: 2, id: "res_cv", label: "RES CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "lp", label: "LP", signal: "audio" },
      { idx: 1, id: "bp", label: "BP", signal: "aux" },
      { idx: 2, id: "hp", label: "HP", signal: "aux" },
      { idx: 3, id: "notch", label: "NOTCH", signal: "aux" },
    ],
  },

  formant: {
    kind: 32,
    type: "formant",
    code: "A1-FORMANT",
    name: "Vowel / Choir Filter",
    category: "Filters",
    hp: 12,
    accent: "#EC4899",
    vcvSlugs: ["FormantFilter"],
    params: [
      { idx: 0, id: "vowel", label: "Vowel", min: 0, max: 4, def: 0.2 },
      { idx: 1, id: "shift", label: "Shift", min: -1, max: 1, def: 0 },
      { idx: 2, id: "res", label: "Q", min: 0.1, max: 0.96, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "IN", signal: "audio" },
      { idx: 1, id: "vowel_cv", label: "VOWEL", signal: "cv" },
      { idx: 2, id: "shift_cv", label: "SHIFT", signal: "cv" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  comb: {
    kind: 33,
    type: "comb",
    code: "A1-COMB",
    name: "Comb Resonator / Flanger",
    category: "Effects",
    hp: 12,
    accent: "#14B8A6",
    vcvSlugs: ["CombRes"],
    params: [
      { idx: 0, id: "tune", label: "Tune", min: -36, max: 24, def: -12, step: 1, unit: "st" },
      { idx: 1, id: "fb", label: "Fdbk", min: -0.95, max: 0.95, def: 0.72 },
      { idx: 2, id: "damp", label: "Damp", min: 0, max: 0.95, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "depth", label: "Mod", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "rate", label: "Rate", min: 0.05, max: 8, def: 0.35, unit: "Hz" },
      { idx: 5, id: "mix", label: "Mix", min: 0, max: 1, def: 0.75, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in", label: "IN", signal: "audio" },
      { idx: 1, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 2, id: "fb_cv", label: "FB CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  cloud: {
    kind: 34,
    type: "cloud",
    code: "A1-CLOUD",
    name: "Granular Cloud & Freeze",
    category: "Effects",
    hp: 14,
    accent: "#38BDF8",
    vcvSlugs: ["GranularCloud", "Clouds"],
    params: [
      { idx: 0, id: "pos", label: "Pos", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "size", label: "Size", min: 0.02, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "pitch", label: "Pitch", min: -12, max: 12, def: 0, step: 1, unit: "st" },
      { idx: 3, id: "spread", label: "Scatter", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "freeze", label: "Freeze", min: 0, max: 1, def: 0, toggle: true },
      { idx: 5, id: "mix", label: "Mix", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "frz_in", label: "FREEZE", signal: "gate" },
      { idx: 3, id: "pos_cv", label: "POS CV", signal: "cv" },
      { idx: 4, id: "pitch_cv", label: "V/OCT", signal: "pitch" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  chorus: {
    kind: 35,
    type: "chorus",
    code: "A1-CHORUS",
    name: "Stereo BBD Chorus",
    category: "Effects",
    hp: 10,
    accent: "#A855F7",
    vcvSlugs: ["BbdChorus"],
    params: [
      { idx: 0, id: "rate", label: "Rate", min: 0.08, max: 6, def: 0.55, unit: "Hz" },
      { idx: 1, id: "depth", label: "Depth", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "width", label: "Width", min: 0, max: 1, def: 0.75, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.5, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  phaser: {
    kind: 36,
    type: "phaser",
    code: "A1-PHASER",
    name: "12-Stage Stereo Phaser",
    category: "Effects",
    hp: 12,
    accent: "#6366F1",
    vcvSlugs: ["Phaser12"],
    params: [
      { idx: 0, id: "rate", label: "Rate", min: 0.05, max: 8, def: 0.42, unit: "Hz" },
      { idx: 1, id: "depth", label: "Depth", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "fb", label: "Fdbk", min: -0.88, max: 0.88, def: 0.55 },
      { idx: 3, id: "center", label: "Center", min: 120, max: 4200, def: 750, log: true, unit: "Hz" },
      { idx: 4, id: "mix", label: "Mix", min: 0, max: 1, def: 0.6, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "cv", label: "SWEEP", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  dist: {
    kind: 37,
    type: "dist",
    code: "A1-DIST",
    name: "Multi-Mode Overdrive",
    category: "Effects",
    hp: 10,
    accent: "#EF4444",
    vcvSlugs: ["MultiDist"],
    params: [
      { idx: 0, id: "mode", label: "Mode", min: 0, max: 5, def: 0, step: 1, choices: ["TAPE", "TUBE", "FUZZ", "RECT", "BITS", "RATE"] },
      { idx: 1, id: "drive", label: "Drive", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "tone", label: "Tone", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.75, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "drv_cv", label: "DRV CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  comp: {
    kind: 38,
    type: "comp",
    code: "A1-COMP",
    name: "Sidechain Bus Comp",
    category: "Effects",
    hp: 12,
    accent: "#22C55E",
    vcvSlugs: ["SidechainComp"],
    params: [
      { idx: 0, id: "thresh", label: "Thresh", min: -36, max: 0, def: -14, unit: "dB" },
      { idx: 1, id: "ratio", label: "Ratio", min: 1, max: 20, def: 6 },
      { idx: 2, id: "attack", label: "Attack", min: 0.001, max: 0.15, def: 0.008, unit: "s" },
      { idx: 3, id: "release", label: "Release", min: 0.02, max: 1.2, def: 0.14, unit: "s" },
      { idx: 4, id: "makeup", label: "Makeup", min: 0, max: 18, def: 3, unit: "dB" },
      { idx: 5, id: "mix", label: "Mix", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "sc", label: "SC IN", signal: "accent" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
      { idx: 2, id: "gr", label: "GR CV", signal: "cv" },
    ],
  },

  eq3: {
    kind: 39,
    type: "eq3",
    code: "A1-EQ3",
    name: "3-Band DJ Isolator EQ",
    category: "Effects",
    hp: 12,
    accent: "#0EA5E9",
    vcvSlugs: ["EqIsolator"],
    params: [
      { idx: 0, id: "low", label: "Low", min: 0, max: 2, def: 1, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "mid", label: "Mid", min: 0, max: 2, def: 1, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "high", label: "High", min: 0, max: 2, def: 1, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "xlo", label: "Lo Hz", min: 80, max: 600, def: 280, unit: "Hz" },
      { idx: 4, id: "xhi", label: "Hi Hz", min: 1200, max: 7000, def: 2600, unit: "Hz" },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "lo_cv", label: "LO CV", signal: "cv" },
      { idx: 3, id: "mid_cv", label: "MID CV", signal: "cv" },
      { idx: 4, id: "hi_cv", label: "HI CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  looper: {
    kind: 40,
    type: "looper",
    code: "A1-LOOPER",
    name: "Beat-Repeat Micro-Looper",
    category: "Effects",
    hp: 12,
    accent: "#F43F5E",
    vcvSlugs: ["MicroLooper"],
    params: [
      { idx: 0, id: "stutter", label: "Stutter", min: 0, max: 1, def: 0, toggle: true },
      { idx: 1, id: "len", label: "Length", min: 0.02, max: 0.6, def: 0.125, unit: "s" },
      { idx: 2, id: "rev", label: "Reverse", min: 0, max: 1, def: 0, toggle: true },
      { idx: 3, id: "speed", label: "Speed", min: 0.25, max: 2, def: 1 },
      { idx: 4, id: "mix", label: "Mix", min: 0, max: 1, def: 1, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
      { idx: 2, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  space: {
    kind: 41,
    type: "space",
    code: "A1-SPACE",
    name: "Studio Reverb (5-Mode)",
    category: "Effects",
    hp: 12,
    accent: "#818CF8",
    vcvSlugs: ["StudioSpace"],
    params: [
      { idx: 0, id: "mode", label: "Mode", min: 0, max: 4, def: 0, step: 1, choices: ["PLATE", "HALL", "GATE80", "REV", "CAVERN"] },
      { idx: 1, id: "decay", label: "Decay", min: 0.1, max: 0.95, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "damp", label: "Damp", min: 0, max: 0.95, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mod", label: "Mod", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "mix", label: "Mix", min: 0, max: 1, def: 0.42, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  // === 4 Sequencing, Modulation & Utility Powerhouses (Kinds 42..45) ===
  arp: {
    kind: 42,
    type: "arp",
    code: "A1-ARP",
    name: "Smart Arpeggiator",
    category: "Sequencers",
    hp: 12,
    accent: "#34D399",
    vcvSlugs: ["SmartArp"],
    params: [
      { idx: 0, id: "mode", label: "Pattern", min: 0, max: 3, def: 0, step: 1, choices: ["UP", "DOWN", "UP/DN", "RAND"] },
      { idx: 1, id: "chord", label: "Chord", min: 0, max: 5, def: 0, step: 1, choices: ["MIN7", "MAJ7", "MIN", "MAJ", "SUS4", "HDIM"] },
      { idx: 2, id: "oct", label: "Octs", min: 1, max: 3, def: 2, step: 1 },
      { idx: 3, id: "gate", label: "Gate", min: 0.05, max: 0.95, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "root", label: "Root", min: -24, max: 24, def: 0, step: 1, unit: "st" },
    ],
    inputs: [
      { idx: 0, id: "clk", label: "CLK", signal: "gate" },
      { idx: 1, id: "root_cv", label: "V/OCT", signal: "pitch" },
      { idx: 2, id: "rst", label: "RST", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate_out", label: "GATE", signal: "gate" },
      { idx: 2, id: "acc", label: "ACC", signal: "accent" },
    ],
  },

  slope: {
    kind: 43,
    type: "slope",
    code: "A1-SLOPE",
    name: "Dual Function / Slew",
    category: "Modulation",
    hp: 14,
    accent: "#FB923C",
    vcvSlugs: ["DualSlope", "Maths"],
    params: [
      { idx: 0, id: "rise_a", label: "Rise A", min: 0.002, max: 4, def: 0.02, unit: "s" },
      { idx: 1, id: "fall_a", label: "Fall A", min: 0.002, max: 5, def: 0.28, unit: "s" },
      { idx: 2, id: "cyc_a", label: "Cyc A", min: 0, max: 1, def: 0, toggle: true },
      { idx: 3, id: "rise_b", label: "Rise B", min: 0.002, max: 4, def: 0.08, unit: "s" },
      { idx: 4, id: "fall_b", label: "Fall B", min: 0.002, max: 5, def: 0.45, unit: "s" },
      { idx: 5, id: "cyc_b", label: "Cyc B", min: 0, max: 1, def: 1, toggle: true },
    ],
    inputs: [
      { idx: 0, id: "trig_a", label: "TRIG A", signal: "gate" },
      { idx: 1, id: "slew_a", label: "SLEW A", signal: "cv" },
      { idx: 2, id: "trig_b", label: "TRIG B", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_a", label: "OUT A", signal: "cv" },
      { idx: 1, id: "out_b", label: "OUT B", signal: "cv" },
      { idx: 2, id: "sum", label: "SUM", signal: "cv" },
      { idx: 3, id: "diff", label: "DIFF", signal: "cv" },
      { idx: 4, id: "eor", label: "EOR A", signal: "gate" },
      { idx: 5, id: "eoc", label: "EOC B", signal: "gate" },
    ],
  },

  clkdiv: {
    kind: 44,
    type: "clkdiv",
    code: "A1-CLKDIV",
    name: "Clock Div & Logic",
    category: "Sequencers",
    hp: 12,
    accent: "#60A5FA",
    vcvSlugs: ["ClockDiv"],
    params: [
      { idx: 0, id: "div_a", label: "Div A", min: 1, max: 16, def: 2, step: 1 },
      { idx: 1, id: "div_b", label: "Div B", min: 1, max: 16, def: 3, step: 1 },
      { idx: 2, id: "div_c", label: "Div C", min: 1, max: 16, def: 4, step: 1 },
      { idx: 3, id: "div_d", label: "Div D", min: 1, max: 16, def: 7, step: 1 },
    ],
    inputs: [
      { idx: 0, id: "clk", label: "CLK", signal: "gate" },
      { idx: 1, id: "rst", label: "RST", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_a", label: "DIV A", signal: "gate" },
      { idx: 1, id: "out_b", label: "DIV B", signal: "gate" },
      { idx: 2, id: "out_c", label: "DIV C", signal: "gate" },
      { idx: 3, id: "out_d", label: "DIV D", signal: "gate" },
      { idx: 4, id: "x2", label: "X2", signal: "accent" },
      { idx: 5, id: "xor", label: "XOR", signal: "accent" },
    ],
  },

  matrix: {
    kind: 45,
    type: "matrix",
    code: "A1-MATRIX",
    name: "4x4 CV Matrix",
    category: "Utility",
    hp: 12,
    accent: "#94A3B8",
    vcvSlugs: ["CvMatrix", "Attenuverter"],
    params: [
      { idx: 0, id: "a1", label: "Ch 1", min: -1, max: 1, def: 1 },
      { idx: 1, id: "a2", label: "Ch 2", min: -1, max: 1, def: 0.5 },
      { idx: 2, id: "a3", label: "Ch 3", min: -1, max: 1, def: -0.5 },
      { idx: 3, id: "a4", label: "Ch 4", min: -1, max: 1, def: 0.5 },
      { idx: 4, id: "off_a", label: "Off A", min: -5, max: 5, def: 0, unit: "V" },
      { idx: 5, id: "off_b", label: "Off B", min: -5, max: 5, def: 0, unit: "V" },
    ],
    inputs: [
      { idx: 0, id: "in1", label: "IN 1", signal: "cv" },
      { idx: 1, id: "in2", label: "IN 2", signal: "cv" },
      { idx: 2, id: "in3", label: "IN 3", signal: "cv" },
      { idx: 3, id: "in4", label: "IN 4", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "o1", label: "OUT 1", signal: "cv" },
      { idx: 1, id: "o2", label: "OUT 2", signal: "cv" },
      { idx: 2, id: "sum", label: "SUM", signal: "cv" },
      { idx: 3, id: "diff", label: "DIFF", signal: "cv" },
    ],
  },

  // === 18 Complete Classics Pack (Kinds 46..63 -> 64 Total Modules!) ===
  drum606: {
    kind: 46,
    type: "drum606",
    code: "A1-666",
    name: "666 Acid Analog Drums",
    category: "Drums",
    hp: 14,
    accent: "#FB7185",
    vcvSlugs: ["Drum606"],
    params: [
      { idx: 0, id: "ktune", label: "K Tune", min: 38, max: 95, def: 56, unit: "Hz" },
      { idx: 1, id: "kdec", label: "K Decay", min: 0.06, max: 0.7, def: 0.24, unit: "s" },
      { idx: 2, id: "stone", label: "S Tone", min: 160, max: 360, def: 240, unit: "Hz" },
      { idx: 3, id: "ssnap", label: "Snappy", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "hdec", label: "Hat Dec", min: 0.02, max: 0.95, def: 0.16, unit: "s" },
      { idx: 5, id: "ttune", label: "Tom Hz", min: 75, max: 260, def: 135, unit: "Hz" },
      { idx: 6, id: "drive", label: "Drive", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "hat", label: "HAT", signal: "gate" },
      { idx: 3, id: "tom", label: "TOM", signal: "accent" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "h_out", label: "HAT", signal: "aux" },
      { idx: 4, id: "t_out", label: "TOM", signal: "aux" },
    ],
  },

  drum707: {
    kind: 47,
    type: "drum707",
    code: "A1-777",
    name: "777 House Drums",
    category: "Drums",
    hp: 14,
    accent: "#F97316",
    vcvSlugs: ["Drum707"],
    params: [
      { idx: 0, id: "ktune", label: "K Tune", min: 38, max: 90, def: 54, unit: "Hz" },
      { idx: 1, id: "kdec", label: "K Decay", min: 0.08, max: 0.7, def: 0.28, unit: "s" },
      { idx: 2, id: "stone", label: "S Tone", min: 160, max: 320, def: 215, unit: "Hz" },
      { idx: 3, id: "hdec", label: "Hat Dec", min: 0.03, max: 0.65, def: 0.18, unit: "s" },
      { idx: 4, id: "latin", label: "Bank", min: 0, max: 1, def: 0, step: 1, choices: ["777", "787"] },
      { idx: 5, id: "clock", label: "DAC Hz", min: 6000, max: 48000, def: 25000, log: true, unit: "Hz" },
      { idx: 6, id: "drive", label: "Punch", min: 0, max: 1, def: 0.3, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "hat", label: "HAT", signal: "gate" },
      { idx: 3, id: "perc", label: "RIM/CONG", signal: "accent" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "h_out", label: "HAT", signal: "aux" },
      { idx: 4, id: "p_out", label: "PERC", signal: "aux" },
    ],
  },

  drumcr78: {
    kind: 48,
    type: "drumcr78",
    code: "A1-RITMO78",
    name: "Ritmo Vintage Rhythm Box",
    category: "Drums",
    hp: 14,
    accent: "#B45309",
    vcvSlugs: ["DrumCr78"],
    params: [
      { idx: 0, id: "ktune", label: "K Tune", min: 40, max: 95, def: 58, unit: "Hz" },
      { idx: 1, id: "kdec", label: "K Decay", min: 0.06, max: 0.5, def: 0.2, unit: "s" },
      { idx: 2, id: "sdec", label: "Brush", min: 0.04, max: 0.4, def: 0.14, unit: "s" },
      { idx: 3, id: "mdec", label: "Metal", min: 0.05, max: 0.65, def: 0.22, unit: "s" },
      { idx: 4, id: "btune", label: "Bongo", min: 140, max: 480, def: 290, unit: "Hz" },
      { idx: 5, id: "warmth", label: "Warmth", min: 0, max: 1, def: 0.3, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "metal", label: "METAL", signal: "gate" },
      { idx: 3, id: "bongo", label: "BONGO", signal: "accent" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "m_out", label: "METAL", signal: "aux" },
      { idx: 4, id: "b_out", label: "BONGO", signal: "aux" },
    ],
  },

  drumlinn: {
    kind: 49,
    type: "drumlinn",
    code: "A1-LYNN",
    name: "82 Boogie Companded Kit",
    category: "Drums",
    hp: 14,
    accent: "#EA580C",
    vcvSlugs: ["DrumLinn"],
    params: [
      { idx: 0, id: "ktune", label: "K Pitch", min: 0.5, max: 1.8, def: 1.0 },
      { idx: 1, id: "stune", label: "S Pitch", min: 0.5, max: 1.8, def: 1.0 },
      { idx: 2, id: "scrack", label: "S Gate", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "cdec", label: "Clap", min: 0.06, max: 0.5, def: 0.24, unit: "s" },
      { idx: 4, id: "ttune", label: "T Pitch", min: 0.5, max: 1.8, def: 1.0 },
      { idx: 5, id: "clock", label: "DAC Hz", min: 6000, max: 48000, def: 28000, log: true, unit: "Hz" },
      { idx: 6, id: "drive", label: "Punch", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "kick", label: "KICK", signal: "gate" },
      { idx: 1, id: "snare", label: "SNARE", signal: "gate" },
      { idx: 2, id: "clap", label: "CLAP", signal: "accent" },
      { idx: 3, id: "tom", label: "TOM", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "mix", label: "MIX", signal: "audio" },
      { idx: 1, id: "k_out", label: "KICK", signal: "audio" },
      { idx: 2, id: "s_out", label: "SNARE", signal: "aux" },
      { idx: 3, id: "c_out", label: "CLAP", signal: "aux" },
      { idx: 4, id: "t_out", label: "TOM", signal: "aux" },
    ],
  },

  mini: {
    kind: 50,
    type: "mini",
    code: "A1-MAXI",
    name: "3-Osc Fat Ladder Mono",
    category: "Iconic Synths",
    hp: 16,
    accent: "#CA8A04",
    vcvSlugs: ["MiniMono"],
    params: [
      { idx: 0, id: "tune", label: "Osc 1", min: -24, max: 24, def: -12, step: 1, unit: "st" },
      { idx: 1, id: "osc2", label: "Osc 2", min: -12, max: 12, def: 0.08, unit: "st" },
      { idx: 2, id: "osc3", label: "Osc 3", min: -24, max: 12, def: -12.06, unit: "st" },
      { idx: 3, id: "cutoff", label: "Cutoff", min: 40, max: 14000, def: 1400, log: true, unit: "Hz" },
      { idx: 4, id: "res", label: "Emph", min: 0, max: 0.98, def: 0.42, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "contour", label: "Contour", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "drive", label: "Overld", min: 0, max: 1, def: 0.38, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "decay", label: "Decay", min: 0.04, max: 2.5, def: 0.35, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "cut_cv", label: "CUT CV", signal: "cv" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  prophet5: {
    kind: 51,
    type: "prophet5",
    code: "A1-PROFIT5",
    name: "Poly-Mod Dual Analog",
    category: "Iconic Synths",
    hp: 16,
    accent: "#D97706",
    vcvSlugs: ["Prophet5"],
    params: [
      { idx: 0, id: "tune", label: "Osc A", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "oscb", label: "Osc B", min: -24, max: 24, def: 7, unit: "st" },
      { idx: 2, id: "polymod", label: "PolyMod", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "sync", label: "Sync", min: 0, max: 1, def: 0, toggle: true },
      { idx: 4, id: "cutoff", label: "Cutoff", min: 50, max: 14000, def: 1800, log: true, unit: "Hz" },
      { idx: 5, id: "res", label: "Res", min: 0, max: 0.96, def: 0.38, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "envamt", label: "EnvAmt", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "decay", label: "Decay", min: 0.05, max: 3, def: 0.5, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  obx: {
    kind: 52,
    type: "obx",
    code: "A1-OBY",
    name: "Stereo Analog Brass",
    category: "Iconic Synths",
    hp: 16,
    accent: "#2563EB",
    vcvSlugs: ["ObxBrass"],
    params: [
      { idx: 0, id: "tune", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "detune", label: "Drift", min: 0, max: 1, def: 0.18, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "cutoff", label: "Cutoff", min: 60, max: 14000, def: 1900, log: true, unit: "Hz" },
      { idx: 3, id: "res", label: "Res", min: 0, max: 0.96, def: 0.32, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "swell", label: "Brass", min: 0, max: 1, def: 0.6, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "atk", label: "Attack", min: 0.005, max: 1.2, def: 0.08, unit: "s" },
      { idx: 6, id: "dec", label: "Decay", min: 0.05, max: 3, def: 0.65, unit: "s" },
      { idx: 7, id: "spread", label: "Width", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  mono101: {
    kind: 53,
    type: "mono101",
    code: "A1-111",
    name: "Liquid 111 Mono Synth",
    category: "Iconic Synths",
    hp: 16,
    accent: "#DC2626",
    vcvSlugs: ["Mono101"],
    params: [
      { idx: 0, id: "tune", label: "Tune", min: -24, max: 24, def: -12, step: 1, unit: "st" },
      { idx: 1, id: "saw", label: "Saw", min: 0, max: 1, def: 0.65, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "pulse", label: "Pulse", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "pw", label: "PW", min: 0.08, max: 0.92, def: 0.5, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "sub", label: "Sub", min: 0, max: 1, def: 0.6, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "subm", label: "SubOct", min: 0, max: 2, def: 0, step: 1, choices: ["-1 OCT", "-2 OCT", "-2 PW"] },
      { idx: 6, id: "cutoff", label: "Cutoff", min: 40, max: 14000, def: 1200, log: true, unit: "Hz" },
      { idx: 7, id: "res", label: "Res", min: 0, max: 0.99, def: 0.52, unit: "%", scaleDisplay: 100 },
      { idx: 8, id: "decay", label: "Decay", min: 0.03, max: 2, def: 0.3, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  ms20: {
    kind: 54,
    type: "ms20",
    code: "A1-MS22",
    name: "Dual-Filter Screamer",
    category: "Iconic Synths",
    hp: 16,
    accent: "#475569",
    vcvSlugs: ["Ms20Dual"],
    params: [
      { idx: 0, id: "tune", label: "VCO 1", min: -24, max: 24, def: -12, step: 1, unit: "st" },
      { idx: 1, id: "osc2", label: "VCO 2", min: -12, max: 24, def: 0.12, unit: "st" },
      { idx: 2, id: "ring", label: "Ring", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "hpf", label: "HPF Hz", min: 25, max: 4000, def: 140, log: true, unit: "Hz" },
      { idx: 4, id: "hp_pk", label: "HP Peak", min: 0, max: 0.96, def: 0.58, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "lpf", label: "LPF Hz", min: 60, max: 14000, def: 2400, log: true, unit: "Hz" },
      { idx: 6, id: "lp_pk", label: "LP Peak", min: 0, max: 0.96, def: 0.62, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "esp", label: "ESP Drv", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  jup8: {
    kind: 55,
    type: "jup8",
    code: "A1-SAT8",
    name: "Dual-Layer Cross-Mod",
    category: "Iconic Synths",
    hp: 16,
    accent: "#F59E0B",
    vcvSlugs: ["Jupiter8"],
    params: [
      { idx: 0, id: "tune", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "xmod", label: "X-Mod", min: 0, max: 1, def: 0.22, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "detune", label: "Layer", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "hpf", label: "HPF", min: 20, max: 1200, def: 180, log: true, unit: "Hz" },
      { idx: 4, id: "lpf", label: "LPF", min: 80, max: 15000, def: 2600, log: true, unit: "Hz" },
      { idx: 5, id: "res", label: "Res", min: 0, max: 0.94, def: 0.3, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "envamt", label: "EnvAmt", min: 0, max: 1, def: 0.5, unit: "%", scaleDisplay: 100 },
      { idx: 7, id: "decay", label: "Decay", min: 0.05, max: 3, def: 0.7, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  czpd: {
    kind: 56,
    type: "czpd",
    code: "A1-KZ",
    name: "Phase Distortion Synth",
    category: "Iconic Synths",
    hp: 14,
    accent: "#06B6D4",
    vcvSlugs: ["CzPhaseDist"],
    params: [
      { idx: 0, id: "tune", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "wave", label: "PD Wave", min: 0, max: 7, def: 0, step: 1, choices: ["SAW", "SQR", "PLS", "DBL", "S-P", "RES1", "RES2", "RES3"] },
      { idx: 2, id: "dcw", label: "DCW", min: 0, max: 1, def: 0.68, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "detune", label: "Line 2", min: 0, max: 1, def: 0.15, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "dcwdec", label: "DCW Dec", min: 0.03, max: 2.5, def: 0.35, unit: "s" },
      { idx: 5, id: "ampdec", label: "Amp Dec", min: 0.04, max: 3, def: 0.65, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  ppg: {
    kind: 57,
    type: "ppg",
    code: "A1-PGG",
    name: "8-Bit Wave + Analog LP",
    category: "Iconic Synths",
    hp: 14,
    accent: "#1D4ED8",
    vcvSlugs: ["PpgHybrid"],
    params: [
      { idx: 0, id: "tune", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "wave", label: "Wave", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "step", label: "Stepped", min: 0, max: 1, def: 1, toggle: true },
      { idx: 3, id: "cutoff", label: "LPF Hz", min: 80, max: 15000, def: 2200, log: true, unit: "Hz" },
      { idx: 4, id: "res", label: "Res", min: 0, max: 0.94, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "envamt", label: "EnvAmt", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 6, id: "decay", label: "Decay", min: 0.05, max: 3, def: 0.55, unit: "s" },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "gate", label: "GATE", signal: "gate" },
      { idx: 2, id: "wt_cv", label: "WAVE CV", signal: "cv" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  string: {
    kind: 58,
    type: "string",
    code: "A1-STRING",
    name: "String & Tape Ensemble",
    category: "Iconic Synths",
    hp: 14,
    accent: "#7C3AED",
    vcvSlugs: ["StringEnsemble"],
    params: [
      { idx: 0, id: "tune", label: "Coarse", min: -24, max: 24, def: 0, step: 1, unit: "st" },
      { idx: 1, id: "model", label: "Model", min: 0, max: 3, def: 0, step: 1, choices: ["STRINGS", "CHOIR", "FLUTE", "BRASS"] },
      { idx: 2, id: "ens", label: "Ensemble", min: 0, max: 1, def: 0.72, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "bright", label: "Bright", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "wow", label: "TapeWow", min: 0, max: 1, def: 0.25, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [{ idx: 0, id: "voct", label: "V/OCT", signal: "pitch" }],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  reese: {
    kind: 59,
    type: "reese",
    code: "A1-REESE",
    name: "Neuro / DnB Reese Bass",
    category: "Iconic Synths",
    hp: 14,
    accent: "#059669",
    vcvSlugs: ["ReeseBass"],
    params: [
      { idx: 0, id: "tune", label: "Tune", min: -36, max: 12, def: -24, step: 1, unit: "st" },
      { idx: 1, id: "detune", label: "Detune", min: 0, max: 1, def: 0.48, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "sub", label: "MonoSub", min: 0, max: 1, def: 0.75, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "notch", label: "Growl", min: 140, max: 4200, def: 520, log: true, unit: "Hz" },
      { idx: 4, id: "rate", label: "Rate", min: 0.05, max: 8, def: 0.45, unit: "Hz" },
      { idx: 5, id: "drive", label: "Neuro", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "voct", label: "V/OCT", signal: "pitch" },
      { idx: 1, id: "growl_cv", label: "GRWL CV", signal: "cv" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
      { idx: 2, id: "sub_out", label: "SUB", signal: "audio" },
    ],
  },

  vocoder: {
    kind: 60,
    type: "vocoder",
    code: "A1-VOCODER",
    name: "12-Band Analog Vocoder",
    category: "Effects",
    hp: 12,
    accent: "#EC4899",
    vcvSlugs: ["Vocoder12"],
    params: [
      { idx: 0, id: "shift", label: "Formant", min: -1, max: 1, def: 0 },
      { idx: 1, id: "rel", label: "Release", min: 0.005, max: 0.35, def: 0.04, unit: "s" },
      { idx: 2, id: "res", label: "Band Q", min: 0.1, max: 0.96, def: 0.78, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.85, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "car", label: "CARRIER", signal: "audio" },
      { idx: 1, id: "mod", label: "MOD IN", signal: "aux" },
    ],
    outputs: [{ idx: 0, id: "out", label: "OUT", signal: "audio" }],
  },

  re201: {
    kind: 61,
    type: "re201",
    code: "A1-RE222",
    name: "Tape Echo + Spring",
    category: "Effects",
    hp: 14,
    accent: "#16A34A",
    vcvSlugs: ["SpaceEcho201"],
    params: [
      { idx: 0, id: "rate", label: "Rate", min: 0.06, max: 0.95, def: 0.32, unit: "s" },
      { idx: 1, id: "fb", label: "Intens", min: 0, max: 0.95, def: 0.58, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "heads", label: "Heads", min: 0, max: 3, def: 2, step: 1, choices: ["H1", "H1+2", "H123", "DUB"] },
      { idx: 3, id: "spring", label: "Spring", min: 0, max: 1, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "age", label: "Wow/Age", min: 0, max: 0.9, def: 0.35, unit: "%", scaleDisplay: 100 },
      { idx: 5, id: "mix", label: "Mix", min: 0, max: 1, def: 0.48, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  spring: {
    kind: 62,
    type: "spring",
    code: "A1-SPRING",
    name: "Analog Spring Reverb",
    category: "Effects",
    hp: 10,
    accent: "#65A30D",
    vcvSlugs: ["SpringTank"],
    params: [
      { idx: 0, id: "decay", label: "Dwell", min: 0.1, max: 0.94, def: 0.68, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "drip", label: "Drip", min: 0, max: 1, def: 0.62, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "tone", label: "Tone", min: 0, max: 1, def: 0.55, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "mix", label: "Mix", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [{ idx: 0, id: "in", label: "IN", signal: "audio" }],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },

  tape: {
    kind: 63,
    type: "tape",
    code: "A1-TAPE",
    name: "Reel-to-Reel Tape Master",
    category: "Effects",
    hp: 12,
    accent: "#92400E",
    vcvSlugs: ["ReelTape"],
    params: [
      { idx: 0, id: "sat", label: "Drive", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 1, id: "wow", label: "Wow/Flt", min: 0, max: 1, def: 0.3, unit: "%", scaleDisplay: 100 },
      { idx: 2, id: "bump", label: "HdBump", min: 0, max: 1, def: 0.45, unit: "%", scaleDisplay: 100 },
      { idx: 3, id: "age", label: "Age HF", min: 0, max: 1, def: 0.4, unit: "%", scaleDisplay: 100 },
      { idx: 4, id: "hiss", label: "Hiss", min: 0, max: 1, def: 0.18, unit: "%", scaleDisplay: 100 },
    ],
    inputs: [
      { idx: 0, id: "in_l", label: "IN L", signal: "audio" },
      { idx: 1, id: "in_r", label: "IN R", signal: "aux" },
    ],
    outputs: [
      { idx: 0, id: "out_l", label: "OUT L", signal: "audio" },
      { idx: 1, id: "out_r", label: "OUT R", signal: "aux" },
    ],
  },
};

export const MODULE_LIST = Object.values(MODULE_SPECS);
export const MODULE_BY_KIND = Object.fromEntries(MODULE_LIST.map((m) => [m.kind, m]));

export function defaultParamsFor(type) {
  const spec = MODULE_SPECS[type];
  if (!spec) return [];
  const maxIdx = spec.params.reduce((m, p) => Math.max(m, p.idx), -1);
  const arr = new Array(maxIdx + 1).fill(0);
  for (const p of spec.params) arr[p.idx] = p.def;
  return arr;
}

export function formatParamValue(param, value) {
  if (param.choices) {
    const idx = Math.max(0, Math.min(param.choices.length - 1, Math.round(value)));
    return param.choices[idx];
  }
  if (param.toggle) return value >= 0.5 ? "ON" : "OFF";
  if (param.momentary) return "TRIG";
  if (param.note) {
    const semi = Math.round(value) + 48; // 0 = C3
    const name = NOTE_NAMES[((semi % 12) + 12) % 12];
    const oct = Math.floor(semi / 12) - 1;
    return `${name}${oct}`;
  }
  if (param.unit === "Hz") {
    if (value >= 1000) return `${(value / 1000).toFixed(2)} kHz`;
    if (value < 10) return `${Number(value).toFixed(2)} Hz`;
    if (value < 100) return `${Number(value).toFixed(1)} Hz`;
    return `${Math.round(value)} Hz`;
  }
  if (param.unit === "BPM") {
    return `${Number(value).toFixed(1)}`;
  }
  if (param.unit === "s") {
    return value < 0.1 ? `${Math.round(value * 1000)} ms` : `${value.toFixed(2)} s`;
  }
  if (param.scaleDisplay) {
    return `${Math.round(value * param.scaleDisplay)}${param.unit || ""}`;
  }
  if (param.step && param.step >= 1) {
    return `${Math.round(value)}${param.unit ? " " + param.unit : ""}`;
  }
  return `${Number(value).toFixed(2)}${param.unit ? " " + param.unit : ""}`;
}

export function paramToNorm(param, value) {
  const v = Math.max(param.min, Math.min(param.max, value));
  if (param.log && param.min > 0) {
    return Math.log(v / param.min) / Math.log(param.max / param.min);
  }
  return (v - param.min) / (param.max - param.min || 1);
}

export function normToParam(param, norm) {
  const n = Math.max(0, Math.min(1, norm));
  let v = param.log && param.min > 0
    ? param.min * Math.pow(param.max / param.min, n)
    : param.min + n * (param.max - param.min);
  if (param.step) v = Math.round(v / param.step) * param.step;
  return Math.max(param.min, Math.min(param.max, v));
}

export function resolvePortIndex(spec, direction, portRef) {
  const list = direction === "out" ? spec.outputs : spec.inputs;
  if (typeof portRef === "number") return list.find((p) => p.idx === portRef)?.idx ?? -1;
  const key = String(portRef).toLowerCase().trim();
  const byExact = list.find(
    (p) => p.id.toLowerCase() === key || p.label.toLowerCase() === key
  );
  if (byExact) return byExact.idx;
  const asNum = Number(key);
  if (!Number.isNaN(asNum)) return list.find((p) => p.idx === asNum)?.idx ?? -1;
  return -1;
}

export function resolveParamSpec(spec, paramRef) {
  if (typeof paramRef === "number") return spec.params.find((p) => p.idx === paramRef) ?? null;
  const key = String(paramRef).toLowerCase().trim();
  return (
    spec.params.find(
      (p) => p.id.toLowerCase() === key || p.label.toLowerCase() === key
    ) ?? null
  );
}
