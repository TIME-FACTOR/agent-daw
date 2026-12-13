// SPDX-License-Identifier: AGPL-3.0-only
// Authoritative Agent Rack Module Catalog (19 Eurorack modules)
// Shared by the Agent Rack UI, AudioWorklet bridge, VCV .vcv JSON mapper, and Producer Bot telemetry.
// [impl->req~ao-dec-1225~1] [impl->req~ao-dec-1226~1]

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
