// SPDX-License-Identifier: AGPL-3.0-only
// Curated Factory Studio Patches for Agent Rack (Agent One)
// Every patch is musically gain-staged, synced, and ready to play immediately.
// [impl->req~ao-dec-1225~1]

import { defaultParamsFor, SIGNAL_COLORS } from "./modules-spec.js";

function mod(id, type, row, hpX, overrides = {}) {
  const params = defaultParamsFor(type);
  for (const [k, v] of Object.entries(overrides)) {
    params[Number(k)] = v;
  }
  return { id, type, row, hpX, params };
}

function cab(id, srcModule, srcPort, dstModule, dstPort, color) {
  return { id, srcModule, srcPort, dstModule, dstPort, color };
}

export const FACTORY_PRESETS = [
  {
    id: "midnight-berlin-pulse",
    name: "Midnight Berlin Pulse",
    category: "Techno",
    bpm: 126,
    description: "Hypnotic 126 BPM sequenced analog bass, ZDF ladder sweep, Euclidean percussion, tape ping-pong & shimmer.",
    modules: [
      // Row 0: Sequencers, Sources & Shapers
      mod(1, "clock", 0, 0, { 0: 126, 1: 0.08, 2: 1 }),
      mod(2, "seq8", 0, 10, {
        0: -12, 1: -12, 2: -5, 3: -12, 4: -9, 5: -12, 6: -2, 7: -5,
        8: 2, 9: 1, 10: 1, 11: 0, 12: 1, 13: 3, 14: 1, 15: 2,
        16: 8, 17: 0, 18: 0.58, 19: 52,
      }),
      mod(3, "vco", 0, 30, { 0: 0, 1: 0.04, 2: 0.36, 3: 0.08 }),
      mod(4, "vcf", 0, 42, { 0: 420, 1: 0.58, 2: 1.9, 3: 0.62, 4: 0.24, 5: 0.35 }),
      mod(5, "adsr", 0, 54, { 0: 0.004, 1: 0.21, 2: 0.22, 3: 0.18, 4: 0.85 }),
      mod(6, "vca", 0, 65, { 0: 0.92, 1: 0.85, 4: 0.5 }),
      mod(7, "lfo", 0, 76, { 0: 0.18, 1: 0.72, 3: 1 }),
      // Row 1: Drums, Space, Mixer, Scope & Master Out
      mod(8, "euclid", 1, 0, { 0: 16, 1: 4, 2: 0, 3: 16, 4: 11, 5: 2, 6: 1.0 }),
      mod(9, "drum", 1, 14, { 0: 46, 1: 0.38, 2: 0.78, 3: 192, 4: 0.68, 5: 0.07, 6: 0.68, 7: 0.34 }),
      mod(10, "delay", 1, 28, { 0: 0.357, 1: 0.238, 2: 0.52, 3: 2900, 4: 0.78, 5: 0.18, 6: 0.34 }),
      mod(11, "reverb", 1, 40, { 0: 0.74, 1: 0.72, 2: 4600, 3: 0.18, 4: 0.24 }),
      mod(12, "mixer", 1, 51, { 0: 0.92, 1: 0.84, 2: 0.7, 3: 0.6, 12: 0.92 }),
      mod(13, "scope", 1, 67, { 0: 2, 1: 1.15, 2: 0 }),
      mod(14, "output", 1, 83, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),    // Clock x4 -> Seq8 Clk
      cab(2, 1, 0, 8, 0, SIGNAL_COLORS.gate),    // Clock x4 -> Euclid Clk
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.pitch),   // Seq8 V/oct -> VCO V/oct
      cab(4, 2, 0, 4, 4, SIGNAL_COLORS.pitch),   // Seq8 V/oct -> VCF Keytrack
      cab(5, 2, 1, 5, 0, SIGNAL_COLORS.gate),    // Seq8 Gate -> ADSR Gate
      cab(6, 3, 2, 4, 0, SIGNAL_COLORS.audio),   // VCO Saw -> VCF In
      cab(7, 3, 4, 4, 0, SIGNAL_COLORS.aux),     // VCO Sub -> VCF In
      cab(8, 5, 0, 4, 1, SIGNAL_COLORS.cv),      // ADSR Env -> VCF CV1
      cab(9, 7, 0, 4, 2, SIGNAL_COLORS.cv),      // LFO Sin -> VCF CV2
      cab(10, 4, 0, 6, 0, SIGNAL_COLORS.audio),  // VCF LP -> VCA In1
      cab(11, 5, 0, 6, 1, SIGNAL_COLORS.cv),     // ADSR Env -> VCA CV1
      cab(12, 6, 0, 10, 0, SIGNAL_COLORS.audio), // VCA Out1 -> Tape Delay In L
      cab(13, 10, 0, 11, 0, SIGNAL_COLORS.audio),// Delay L -> Reverb L
      cab(14, 10, 1, 11, 1, SIGNAL_COLORS.aux),  // Delay R -> Reverb R
      cab(15, 8, 0, 9, 0, SIGNAL_COLORS.accent), // Euclid A -> Drum Kick
      cab(16, 1, 3, 9, 1, SIGNAL_COLORS.gate),   // Clock ÷2 -> Drum Snare
      cab(17, 8, 1, 9, 2, SIGNAL_COLORS.gate),   // Euclid B -> Drum Hat
      cab(18, 11, 0, 12, 0, SIGNAL_COLORS.audio),// Reverb L -> Mixer Ch1
      cab(19, 9, 0, 12, 1, SIGNAL_COLORS.accent),// Drum Mix -> Mixer Ch2
      cab(20, 11, 1, 12, 2, SIGNAL_COLORS.aux),  // Reverb R -> Mixer Ch3
      cab(21, 12, 0, 13, 0, SIGNAL_COLORS.audio),// Mixer L -> Scope Ch1
      cab(22, 5, 0, 13, 1, SIGNAL_COLORS.pitch), // ADSR -> Scope Ch2
      cab(23, 12, 0, 14, 0, SIGNAL_COLORS.audio),// Mixer L -> Master Out L
      cab(24, 12, 1, 14, 1, SIGNAL_COLORS.aux),  // Mixer R -> Master Out R
    ],
  },

  {
    id: "acid-303-squelch",
    name: "Acid 303 Squelch",
    category: "Acid",
    bpm: 134,
    description: "Resonant 24dB ladder acid bassline with slides, accents, wavefolder overdrive & driving 909 rhythm.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 134, 1: 0.14, 2: 1 }),
      mod(2, "seq8", 0, 10, {
        0: -12, 1: 0, 2: -12, 3: -9, 4: -5, 5: -12, 6: -2, 7: 3,
        8: 2, 9: 3, 10: 1, 11: 2, 12: 3, 13: 1, 14: 2, 15: 1,
        16: 8, 17: 0, 18: 0.48, 19: 75,
      }),
      mod(3, "vco", 0, 30, { 0: 0, 2: 0.24, 3: 0 }),
      mod(4, "vcf", 0, 42, { 0: 310, 1: 0.84, 2: 2.6, 3: 0.78, 4: 0.35, 5: 0.4 }),
      mod(5, "wavefolder", 0, 54, { 0: 2.1, 1: 0.12, 2: 0.48, 3: 0.55 }),
      mod(6, "adsr", 0, 63, { 0: 0.002, 1: 0.16, 2: 0.08, 3: 0.14, 4: 0.9 }),
      mod(7, "vca", 0, 74, { 0: 0.95, 4: 0.65 }),
      mod(8, "euclid", 1, 0, { 0: 16, 1: 4, 2: 0, 3: 16, 4: 9, 5: 1, 6: 1 }),
      mod(9, "drum", 1, 14, { 0: 50, 1: 0.34, 2: 0.86, 3: 210, 4: 0.76, 5: 0.06, 6: 0.75, 7: 0.45 }),
      mod(10, "delay", 1, 28, { 0: 0.224, 1: 0.336, 2: 0.44, 3: 2600, 4: 0.72, 5: 0.1, 6: 0.26 }),
      mod(11, "mixer", 1, 40, { 0: 0.9, 1: 0.88, 12: 0.92 }),
      mod(12, "scope", 1, 56, { 0: 2, 1: 1.2, 2: 0 }),
      mod(13, "output", 1, 72, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 8, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(4, 2, 1, 6, 0, SIGNAL_COLORS.gate),
      cab(5, 3, 2, 4, 0, SIGNAL_COLORS.audio),
      cab(6, 6, 0, 4, 1, SIGNAL_COLORS.cv),
      cab(7, 2, 2, 4, 2, SIGNAL_COLORS.accent),
      cab(8, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(9, 5, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(10, 6, 0, 7, 1, SIGNAL_COLORS.cv),
      cab(11, 7, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(12, 8, 0, 9, 0, SIGNAL_COLORS.accent),
      cab(13, 1, 3, 9, 1, SIGNAL_COLORS.gate),
      cab(14, 8, 1, 9, 2, SIGNAL_COLORS.gate),
      cab(15, 10, 0, 11, 0, SIGNAL_COLORS.audio),
      cab(16, 9, 0, 11, 1, SIGNAL_COLORS.accent),
      cab(17, 11, 0, 12, 0, SIGNAL_COLORS.audio),
      cab(18, 4, 0, 12, 1, SIGNAL_COLORS.pitch),
      cab(19, 11, 0, 13, 0, SIGNAL_COLORS.audio),
      cab(20, 11, 1, 13, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "celestial-generative-shimmer",
    name: "Celestial Generative Pad",
    category: "Ambient",
    bpm: 84,
    description: "Self-evolving Harmonic Minor wavetable bloom driven by clocked Sample & Hold, Quantizer, Quadrature LFO & Shimmer FDN.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 84, 1: 0, 2: 1 }),
      mod(2, "noise", 0, 10, { 0: 2, 1: 0.12, 2: 0.65, 3: 1 }),
      mod(3, "quantizer", 0, 19, { 0: 7, 1: 2, 2: 0 }), // D Harmonic Minor
      mod(4, "wavetable", 0, 29, { 0: 0, 2: 2.8, 3: 0.22, 4: 0.58, 5: 0.12 }),
      mod(5, "lfo", 0, 41, { 0: 0.11, 1: 0.85, 3: 1 }),
      mod(6, "vcf", 0, 51, { 0: 1450, 1: 0.28, 2: 1.1, 3: 0.45, 4: 0.2 }),
      mod(7, "adsr", 0, 63, { 0: 0.42, 1: 0.85, 2: 0.55, 3: 1.6, 4: 0.65 }),
      mod(8, "vca", 1, 0, { 0: 0.85, 1: 0.85, 4: 0.4 }),
      mod(9, "delay", 1, 10, { 0: 0.535, 1: 0.714, 2: 0.62, 3: 3200, 4: 0.85, 5: 0.34, 6: 0.42 }),
      mod(10, "reverb", 1, 22, { 0: 0.92, 1: 0.88, 2: 5800, 3: 0.44, 4: 0.62 }),
      mod(11, "scope", 1, 33, { 0: 3, 1: 1.25, 2: 1 }), // Lissajous X-Y stereo field!
      mod(12, "output", 1, 49, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 2, 2, 0, SIGNAL_COLORS.gate),    // Clock x1 -> S&H Trig
      cab(2, 2, 3, 3, 0, SIGNAL_COLORS.pitch),   // S&H -> Quantizer In
      cab(3, 1, 2, 3, 1, SIGNAL_COLORS.gate),    // Clock x1 -> Quantizer Trig
      cab(4, 3, 0, 4, 0, SIGNAL_COLORS.pitch),   // Quantizer -> Wavetable V/oct
      cab(5, 5, 0, 4, 1, SIGNAL_COLORS.cv),      // LFO Sin -> Wavetable Morph
      cab(6, 5, 1, 4, 2, SIGNAL_COLORS.cv),      // LFO 90° -> Wavetable Fold
      cab(7, 1, 3, 7, 0, SIGNAL_COLORS.gate),    // Clock ÷2 -> ADSR Gate
      cab(8, 4, 0, 6, 0, SIGNAL_COLORS.audio),   // WT L -> VCF In
      cab(9, 7, 0, 6, 1, SIGNAL_COLORS.cv),      // ADSR -> VCF CV1
      cab(10, 6, 0, 8, 0, SIGNAL_COLORS.audio),  // VCF LP -> VCA In1
      cab(11, 7, 0, 8, 1, SIGNAL_COLORS.cv),     // ADSR -> VCA CV1
      cab(12, 4, 1, 8, 2, SIGNAL_COLORS.aux),    // WT R -> VCA In2
      cab(13, 7, 0, 8, 3, SIGNAL_COLORS.cv),     // ADSR -> VCA CV2
      cab(14, 8, 0, 9, 0, SIGNAL_COLORS.audio),  // VCA Out1 -> Delay L
      cab(15, 8, 1, 9, 1, SIGNAL_COLORS.aux),    // VCA Out2 -> Delay R
      cab(16, 9, 0, 10, 0, SIGNAL_COLORS.audio), // Delay L -> Shimmer Reverb L
      cab(17, 9, 1, 10, 1, SIGNAL_COLORS.aux),   // Delay R -> Shimmer Reverb R
      cab(18, 10, 0, 11, 0, SIGNAL_COLORS.audio),// Reverb L -> Scope Ch1
      cab(19, 10, 1, 11, 1, SIGNAL_COLORS.pitch),// Reverb R -> Scope Ch2
      cab(20, 10, 0, 12, 0, SIGNAL_COLORS.audio),// Reverb L -> Master Out L
      cab(21, 10, 1, 12, 1, SIGNAL_COLORS.aux),  // Reverb R -> Master Out R
    ],
  },

  {
    id: "sub-zero-dub-chords",
    name: "Sub-Zero Dub Chords",
    category: "Dub Techno",
    bpm: 118,
    description: "Warm detuned dub stabs triggered by Euclidean polyrhythms, swimming in dark saturated tape echo & spacious hall.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 118, 1: 0.12, 2: 1 }),
      mod(2, "euclid", 0, 10, { 0: 16, 1: 3, 2: 2, 3: 16, 4: 4, 5: 0, 6: 0.92 }),
      mod(3, "wavetable", 0, 24, { 0: -5, 2: 1.35, 3: 0.12, 4: 0.72 }),
      mod(4, "vcf", 0, 36, { 0: 290, 1: 0.42, 2: 1.65, 3: 0.68, 4: 0.2 }),
      mod(5, "adsr", 0, 48, { 0: 0.005, 1: 0.24, 2: 0.04, 3: 0.22, 4: 0.85 }),
      mod(6, "vca", 0, 59, { 0: 0.9, 1: 0.9, 4: 0.55 }),
      mod(7, "drum", 1, 0, { 0: 44, 1: 0.44, 2: 0.62, 3: 175, 4: 0.48, 5: 0.055, 6: 0.5, 7: 0.22 }),
      mod(8, "delay", 1, 14, { 0: 0.381, 1: 0.254, 2: 0.74, 3: 1950, 4: 0.86, 5: 0.38, 6: 0.58 }),
      mod(9, "reverb", 1, 26, { 0: 0.82, 1: 0.76, 2: 3400, 3: 0.14, 4: 0.36 }),
      mod(10, "mixer", 1, 37, { 0: 0.88, 1: 0.88, 2: 0.82, 12: 0.9 }),
      mod(11, "scope", 1, 53, { 0: 2, 1: 1.15, 2: 0 }),
      mod(12, "output", 1, 69, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 5, 0, SIGNAL_COLORS.gate),
      cab(3, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(4, 5, 0, 4, 1, SIGNAL_COLORS.cv),
      cab(5, 4, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(6, 5, 0, 6, 1, SIGNAL_COLORS.cv),
      cab(7, 6, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(8, 8, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(9, 8, 1, 9, 1, SIGNAL_COLORS.aux),
      cab(10, 2, 1, 7, 0, SIGNAL_COLORS.accent),
      cab(11, 1, 1, 7, 2, SIGNAL_COLORS.gate),
      cab(12, 9, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(13, 9, 1, 10, 1, SIGNAL_COLORS.aux),
      cab(14, 7, 0, 10, 2, SIGNAL_COLORS.accent),
      cab(15, 10, 0, 11, 0, SIGNAL_COLORS.audio),
      cab(16, 10, 1, 11, 1, SIGNAL_COLORS.pitch),
      cab(17, 10, 0, 12, 0, SIGNAL_COLORS.audio),
      cab(18, 10, 1, 12, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "playable-mono-lead",
    name: "Playable Mono Lead (MIDI/Keys)",
    category: "Performance",
    bpm: 120,
    description: "Play live via QWERTY keys (A W S E D F T G Y H U J K) or any WebMIDI controller with dual detuned VCOs, warm ladder & stereo echo.",
    modules: [
      mod(1, "midi", 0, 0, { 0: 0, 1: 0.025, 2: 0, 3: 0 }),
      mod(2, "vco", 0, 16, { 0: 0, 1: -0.07, 2: 0.42 }),
      mod(3, "wavetable", 0, 28, { 0: 0, 1: 0.08, 2: 2.4, 3: 0.18, 4: 0.45 }),
      mod(4, "vcf", 0, 40, { 0: 760, 1: 0.44, 2: 1.5, 3: 0.65, 5: 0.5 }),
      mod(5, "adsr", 0, 52, { 0: 0.006, 1: 0.34, 2: 0.48, 3: 0.45, 4: 0.72 }),
      mod(6, "vca", 0, 63, { 0: 0.92, 4: 0.45 }),
      mod(7, "delay", 1, 0, { 0: 0.375, 1: 0.25, 2: 0.42, 3: 3800, 4: 0.7, 5: 0.15, 6: 0.28 }),
      mod(8, "reverb", 1, 12, { 0: 0.72, 1: 0.72, 2: 5200, 3: 0.2, 4: 0.28 }),
      mod(9, "scope", 1, 23, { 0: 2, 1: 1.15, 2: 0 }),
      mod(10, "output", 1, 39, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.pitch),
      cab(2, 1, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(3, 1, 0, 4, 4, SIGNAL_COLORS.pitch),
      cab(4, 1, 1, 5, 0, SIGNAL_COLORS.gate),
      cab(5, 1, 2, 5, 2, SIGNAL_COLORS.cv),
      cab(6, 2, 2, 4, 0, SIGNAL_COLORS.audio),
      cab(7, 3, 0, 4, 0, SIGNAL_COLORS.aux),
      cab(8, 5, 0, 4, 1, SIGNAL_COLORS.cv),
      cab(9, 4, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(10, 5, 0, 6, 1, SIGNAL_COLORS.cv),
      cab(11, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(12, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(13, 7, 1, 8, 1, SIGNAL_COLORS.aux),
      cab(14, 8, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(15, 5, 0, 9, 1, SIGNAL_COLORS.pitch),
      cab(16, 8, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(17, 8, 1, 10, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "81-electro-dmx-chip",
    name: "81 Electro EPROM Machine",
    category: "Chip Vault",
    bpm: 118,
    description: "Dual Euclidean triggers driving an 8-bit µ-law A1-EPROM drum chip with CV clock-rate aliasing and vintage A1-ROMWT bass.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 118, 1: 0.12, 2: 1 }),
      mod(2, "euclid", 0, 12, { 0: 16, 1: 5, 2: 0, 3: 16, 4: 7, 5: 3, 6: 1.0 }),
      mod(3, "eprom", 0, 26, { 0: 21500, 1: 0, 2: 0.08, 3: 0.58, 4: 0, 5: 0.35 }),
      mod(4, "lfo", 0, 40, { 0: 0.45, 1: 0.8, 3: 0 }),
      mod(5, "seq8", 1, 0, { 16: 8, 18: 0.55, 19: 30 }),
      mod(6, "romwt", 1, 18, { 0: -12, 2: 0.32, 3: 0.12, 4: 0.25, 5: 0.3 }),
      mod(7, "vcf", 1, 32, { 0: 1150, 1: 0.42, 2: 1.4, 3: 0.5 }),
      mod(8, "mixer", 1, 44, { 0: 0.92, 1: 0.78, 12: 0.9 }),
      mod(9, "scope", 1, 60, { 0: 2, 1: 1.15, 2: 0 }),
      mod(10, "output", 1, 76, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 5, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.gate),
      cab(4, 2, 1, 3, 1, SIGNAL_COLORS.accent),
      cab(5, 4, 0, 3, 3, SIGNAL_COLORS.cv),
      cab(6, 5, 0, 6, 0, SIGNAL_COLORS.pitch),
      cab(7, 4, 1, 6, 1, SIGNAL_COLORS.cv),
      cab(8, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(9, 3, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(10, 7, 0, 8, 1, SIGNAL_COLORS.aux),
      cab(11, 8, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(12, 8, 1, 9, 1, SIGNAL_COLORS.pitch),
      cab(13, 8, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(14, 8, 1, 10, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "84-ppg-databend-acid",
    name: "84 PPG Wave Databend",
    category: "Chip Vault",
    bpm: 128,
    description: "Morphing 8-bit EPROM wavetables in A1-ROMWT with live address-line circuit bending, ladder resonance, and stereo tape shimmer.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 128, 2: 1 }),
      mod(2, "seq8", 0, 12, { 16: 8, 18: 0.6, 19: 55 }),
      mod(3, "quantizer", 0, 30, { 0: 2, 1: 0, 2: 0 }),
      mod(4, "romwt", 0, 41, { 0: 0, 2: 0.45, 3: 0.22, 4: 0.35, 5: 0.38 }),
      mod(5, "lfo", 0, 55, { 0: 0.28, 1: 1.0, 3: 0 }),
      mod(6, "vcf", 1, 0, { 0: 1420, 1: 0.56, 2: 1.65, 3: 0.55 }),
      mod(7, "delay", 1, 12, { 0: 0.35, 1: 0.23, 2: 0.46, 3: 3600, 6: 0.32 }),
      mod(8, "reverb", 1, 24, { 0: 0.78, 1: 0.78, 2: 4800, 3: 0.28, 4: 0.34 }),
      mod(9, "scope", 1, 35, { 0: 2, 1: 1.15, 2: 0 }),
      mod(10, "output", 1, 51, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(3, 3, 0, 4, 0, SIGNAL_COLORS.pitch),
      cab(4, 5, 0, 4, 1, SIGNAL_COLORS.cv),
      cab(5, 5, 2, 4, 2, SIGNAL_COLORS.cv),
      cab(6, 4, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(7, 5, 1, 6, 1, SIGNAL_COLORS.cv),
      cab(8, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(9, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(10, 7, 1, 8, 1, SIGNAL_COLORS.aux),
      cab(11, 8, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(12, 4, 3, 9, 1, SIGNAL_COLORS.pitch),
      cab(13, 8, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(14, 8, 1, 10, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "warehouse-303-909-acid",
    name: "Warehouse 303 + 909 Acid",
    category: "Acid Techno",
    bpm: 136,
    description: "Classic A1-303 diode-ladder acid bassline pumping against A1-909 club drums with A1-COMP sidechain glue and A1-DIST tube bite.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 136, 2: 1 }),
      mod(2, "clkdiv", 0, 12, { 0: 4, 1: 8, 2: 2, 3: 3 }),
      mod(3, "drum909", 0, 24, { 0: 50, 1: 0.34, 2: 0.82, 7: 0.45 }),
      mod(4, "seq8", 0, 40, { 16: 8, 18: 0.55, 19: 45 }),
      mod(5, "acid303", 1, 0, { 0: -12, 2: 520, 3: 0.78, 4: 0.72, 5: 0.3, 6: 0.75, 7: 0.45 }),
      mod(6, "comp", 1, 16, { 0: -18, 1: 8, 3: 0.11, 4: 4 }),
      mod(7, "mixer", 1, 28, { 0: 0.95, 1: 0.82, 12: 0.92 }),
      mod(8, "scope", 1, 44, { 0: 2, 1: 1.1, 2: 0 }),
      mod(9, "output", 1, 60, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 4, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.gate),
      cab(4, 2, 1, 3, 2, SIGNAL_COLORS.accent),
      cab(5, 2, 2, 3, 3, SIGNAL_COLORS.gate),
      cab(6, 4, 0, 5, 0, SIGNAL_COLORS.pitch),
      cab(7, 4, 1, 5, 1, SIGNAL_COLORS.gate),
      cab(8, 4, 2, 5, 2, SIGNAL_COLORS.accent),
      cab(9, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(10, 3, 1, 6, 2, SIGNAL_COLORS.accent),
      cab(11, 3, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(12, 6, 0, 7, 1, SIGNAL_COLORS.aux),
      cab(13, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(14, 7, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(15, 7, 1, 9, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "808-trap-sub-boom",
    name: "808 Sub Trap & Phonk",
    category: "Hip-Hop / Trap",
    bpm: 142,
    description: "Tuned booming A1-808 sub-bass kick + cowbell/hats with dark A1-CHORD minor pads and A1-DIST tape saturation.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 142, 2: 1 }),
      mod(2, "euclid", 0, 12, { 0: 16, 1: 5, 2: 0, 3: 16, 4: 11, 5: 1, 6: 1.0 }),
      mod(3, "clkdiv", 0, 26, { 0: 8, 1: 4, 2: 6, 3: 16 }),
      mod(4, "drum808", 0, 38, { 0: 41, 1: 0.92, 2: 0.58, 5: 0.08, 7: 0 }),
      mod(5, "chord", 1, 0, { 0: -5, 1: 4, 3: 0.3, 4: 0.4, 5: 0.42 }),
      mod(6, "dist", 1, 14, { 0: 0, 1: 0.35, 2: 0.65, 3: 0.55 }),
      mod(7, "mixer", 1, 24, { 0: 0.96, 1: 0.62, 12: 0.9 }),
      mod(8, "output", 1, 40, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 3, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 4, 0, SIGNAL_COLORS.gate),
      cab(4, 3, 0, 4, 1, SIGNAL_COLORS.gate),
      cab(5, 2, 1, 4, 2, SIGNAL_COLORS.gate),
      cab(6, 3, 2, 4, 3, SIGNAL_COLORS.accent),
      cab(7, 4, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(8, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(9, 5, 0, 7, 1, SIGNAL_COLORS.aux),
      cab(10, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(11, 7, 1, 8, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "trance-super7-euphoria",
    name: "2000s Supersaw Trance",
    category: "Trance / EDM",
    bpm: 138,
    description: "Massive stereo A1-SUPER7 7-oscillator supersaw arpeggiated by A1-ARP through A1-SVF filter, A1-SPACE hall, and A1-COMP pumping to A1-909.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 138, 2: 1 }),
      mod(2, "arp", 0, 12, { 0: 2, 1: 0, 2: 2, 3: 0.65 }),
      mod(3, "super7", 0, 24, { 0: 0, 2: 0.62, 3: 0.82, 4: 0.92, 5: 0.25 }),
      mod(4, "svf", 0, 38, { 0: 2600, 1: 0.38, 2: 1.3 }),
      mod(5, "space", 1, 0, { 0: 1, 1: 0.82, 2: 0.45, 4: 0.48 }),
      mod(6, "clkdiv", 1, 12, { 0: 4, 1: 2, 2: 8, 3: 4 }),
      mod(7, "drum909", 1, 24, { 0: 52, 1: 0.3, 2: 0.8 }),
      mod(8, "comp", 1, 40, { 0: -20, 1: 10, 3: 0.12, 4: 4 }),
      mod(9, "mixer", 1, 52, { 0: 0.86, 1: 0.9, 12: 0.9 }),
      mod(10, "output", 1, 68, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 6, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(4, 3, 2, 4, 0, SIGNAL_COLORS.audio),
      cab(5, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(6, 5, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(7, 5, 1, 8, 1, SIGNAL_COLORS.aux),
      cab(8, 6, 0, 7, 0, SIGNAL_COLORS.gate),
      cab(9, 6, 1, 7, 3, SIGNAL_COLORS.gate),
      cab(10, 7, 1, 8, 2, SIGNAL_COLORS.accent),
      cab(11, 8, 0, 9, 0, SIGNAL_COLORS.audio),
      cab(12, 7, 0, 9, 1, SIGNAL_COLORS.aux),
      cab(13, 9, 0, 10, 0, SIGNAL_COLORS.audio),
      cab(14, 9, 1, 10, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "84-juno-synthwave-drive",
    name: "84 Juno Neon Synthwave",
    category: "Synthwave",
    bpm: 112,
    description: "Warm A1-JUNO DCO + stereo BBD chorus arpeggios layered with A1-CHORD pads and gated 80s A1-SPACE snare drums.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 112, 2: 1 }),
      mod(2, "arp", 0, 12, { 0: 0, 1: 2, 2: 2, 3: 0.6 }),
      mod(3, "juno", 0, 24, { 0: -12, 1: 0.72, 2: 0.55, 3: 0.5, 5: 1900, 7: 2 }),
      mod(4, "clkdiv", 0, 40, { 0: 4, 1: 8, 2: 2, 3: 4 }),
      mod(5, "drum808", 1, 0, { 0: 48, 1: 0.45, 3: 200, 4: 0.75 }),
      mod(6, "space", 1, 16, { 0: 2, 1: 0.78, 2: 0.4, 4: 0.55 }),
      mod(7, "mixer", 1, 28, { 0: 0.85, 1: 0.88, 12: 0.9 }),
      mod(8, "output", 1, 44, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 4, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(4, 2, 1, 3, 1, SIGNAL_COLORS.gate),
      cab(5, 4, 0, 5, 0, SIGNAL_COLORS.gate),
      cab(6, 4, 1, 5, 1, SIGNAL_COLORS.gate),
      cab(7, 4, 2, 5, 2, SIGNAL_COLORS.gate),
      cab(8, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(9, 3, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(10, 6, 0, 7, 1, SIGNAL_COLORS.aux),
      cab(11, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(12, 7, 1, 8, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "deep-house-909-chords",
    name: "909 Deep House Chords",
    category: "House",
    bpm: 122,
    description: "Classic Min9 A1-CHORD stabs through A1-PHASER & A1-COMP sidechained to a punchy A1-909 4-on-the-floor groove.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 122, 1: 0.14, 2: 1 }),
      mod(2, "clkdiv", 0, 12, { 0: 4, 1: 8, 2: 2, 3: 3 }),
      mod(3, "drum909", 0, 24, { 0: 50, 1: 0.32, 6: 0.26 }),
      mod(4, "chord", 0, 40, { 0: -7, 1: 5, 2: 1, 4: 0.45, 5: 0.5 }),
      mod(5, "phaser", 1, 0, { 0: 0.35, 1: 0.65, 2: 0.45, 4: 0.55 }),
      mod(6, "comp", 1, 12, { 0: -18, 1: 8, 3: 0.16, 4: 3.5 }),
      mod(7, "mixer", 1, 24, { 0: 0.92, 1: 0.78, 12: 0.9 }),
      mod(8, "output", 1, 40, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 1, 3, 2, SIGNAL_COLORS.accent),
      cab(4, 2, 2, 3, 3, SIGNAL_COLORS.gate),
      cab(5, 2, 3, 4, 2, SIGNAL_COLORS.gate),
      cab(6, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(7, 4, 1, 5, 1, SIGNAL_COLORS.aux),
      cab(8, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(9, 5, 1, 6, 1, SIGNAL_COLORS.aux),
      cab(10, 3, 1, 6, 2, SIGNAL_COLORS.accent),
      cab(11, 3, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(12, 6, 0, 7, 1, SIGNAL_COLORS.aux),
      cab(13, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(14, 7, 1, 8, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "dx6-fm-funk-pop",
    name: "83 DX6 FM Slap & Bells",
    category: "Pop / Funk",
    bpm: 116,
    description: "6-Operator A1-DX6 FM synth + A1-CHORUS BBD shimmer driven by A1-ARP with crisp A1-808 funk percussion.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 116, 1: 0.1, 2: 1 }),
      mod(2, "arp", 0, 12, { 0: 2, 1: 1, 2: 2, 3: 0.5 }),
      mod(3, "fmdx6", 0, 24, { 0: 0, 1: 1, 2: 3.0, 3: 1.0, 4: 0.65, 5: 0.25 }),
      mod(4, "chorus", 0, 40, { 0: 0.6, 1: 0.6, 2: 0.85, 3: 0.55 }),
      mod(5, "space", 1, 0, { 0: 0, 1: 0.62, 4: 0.35 }),
      mod(6, "output", 1, 14, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(3, 2, 1, 3, 1, SIGNAL_COLORS.gate),
      cab(4, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(5, 3, 1, 4, 1, SIGNAL_COLORS.aux),
      cab(6, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(7, 4, 1, 5, 1, SIGNAL_COLORS.aux),
      cab(8, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(9, 5, 1, 6, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "granular-cloud-cinema",
    name: "Granular Cloud Cinema",
    category: "Ambient / Film",
    bpm: 84,
    description: "Physical-modeled A1-PLUCK strings & A1-MACRO modal bells dissolving into pitch-shifted A1-CLOUD granular clouds and A1-SPACE Cavern.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 84, 2: 1 }),
      mod(2, "arp", 0, 12, { 0: 3, 1: 1, 2: 2, 3: 0.7 }),
      mod(3, "pluck", 0, 24, { 0: 0, 1: 0.94, 2: 0.68, 4: 0.55 }),
      mod(4, "cloud", 0, 38, { 0: 0.4, 1: 0.55, 2: 12, 3: 0.8, 5: 0.72 }),
      mod(5, "space", 1, 0, { 0: 4, 1: 0.88, 2: 0.4, 4: 0.62 }),
      mod(6, "scope", 1, 14, { 0: 3, 1: 1.2, 2: 0 }),
      mod(7, "output", 1, 30, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(3, 2, 1, 3, 1, SIGNAL_COLORS.gate),
      cab(4, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(5, 3, 1, 4, 1, SIGNAL_COLORS.aux),
      cab(6, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(7, 4, 1, 5, 1, SIGNAL_COLORS.aux),
      cab(8, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(9, 5, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(10, 5, 1, 7, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "lofi-tine-ep-boom-bap",
    name: "Lo-Fi Rhodes & Dust EP",
    category: "Lo-Fi / Soul",
    bpm: 88,
    description: "Warm A1-ORGAN Tine Electric Piano + rotary tremolo through A1-DIST tape warmth alongside dusty A1-EPROM 12-bit drums.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 88, 1: 0.2, 2: 1 }),
      mod(2, "arp", 0, 12, { 0: 0, 1: 0, 2: 1, 3: 0.75 }),
      mod(3, "organ", 0, 24, { 0: 1, 2: 0.85, 3: 0.5, 5: 0.55, 6: 0.35, 7: 0.3 }),
      mod(4, "dist", 0, 40, { 0: 0, 1: 0.28, 2: 0.55, 3: 0.55 }),
      mod(5, "euclid", 1, 0, { 0: 16, 1: 5, 2: 0, 3: 16, 4: 4, 5: 4 }),
      mod(6, "eprom", 1, 14, { 0: 14500, 1: 0, 3: 0.45, 5: 0.3 }),
      mod(7, "mixer", 1, 28, { 0: 0.78, 1: 0.82, 12: 0.9 }),
      mod(8, "output", 1, 44, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 1, 0, 5, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(4, 2, 1, 3, 1, SIGNAL_COLORS.gate),
      cab(5, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(6, 3, 1, 4, 1, SIGNAL_COLORS.aux),
      cab(7, 5, 0, 6, 0, SIGNAL_COLORS.gate),
      cab(8, 5, 1, 6, 1, SIGNAL_COLORS.accent),
      cab(9, 4, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(10, 6, 0, 7, 1, SIGNAL_COLORS.aux),
      cab(11, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(12, 7, 1, 8, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "talking-formant-electro",
    name: "Talking Formant Electro",
    category: "Electro",
    bpm: 126,
    description: "Growling A1-MACRO waveshaper sculpted by A1-FORMANT vowel morphing (A-E-I-O-U) swept via A1-SLOPE function generator.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 126, 2: 1 }),
      mod(2, "seq8", 0, 12, { 16: 8, 18: 0.65 }),
      mod(3, "macro", 0, 30, { 0: 1, 1: -12, 2: 0.65, 3: 0.7, 4: 0.45 }),
      mod(4, "slope", 0, 44, { 3: 0.35, 4: 0.65, 5: 1 }),
      mod(5, "formant", 1, 0, { 0: 1.5, 2: 0.78, 3: 0.92 }),
      mod(6, "chorus", 1, 12, { 0: 0.7, 1: 0.55, 3: 0.5 }),
      mod(7, "output", 1, 24, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.pitch),
      cab(3, 2, 1, 3, 4, SIGNAL_COLORS.gate),
      cab(4, 3, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(5, 4, 1, 5, 1, SIGNAL_COLORS.cv),
      cab(6, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(7, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(8, 6, 1, 7, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "dub-techno-comb-space",
    name: "Dub Techno Comb & Space",
    category: "Dub Techno",
    bpm: 120,
    description: "Hypnotic A1-COMB tuned metallic dub resonator + A1-SPACE dark cavern + A1-EQ3 DJ isolator sweeps.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 120, 2: 1 }),
      mod(2, "clkdiv", 0, 12, { 0: 4, 1: 6, 2: 8, 3: 16 }),
      mod(3, "chord", 0, 24, { 0: -5, 1: 4, 4: 0.55, 5: 0.38 }),
      mod(4, "comb", 0, 38, { 0: -12, 1: 0.76, 2: 0.55, 3: 0.35, 5: 0.78 }),
      mod(5, "space", 1, 0, { 0: 4, 1: 0.86, 2: 0.55, 4: 0.58 }),
      mod(6, "eq3", 1, 12, { 0: 1.1, 1: 0.95, 2: 1.05 }),
      mod(7, "output", 1, 24, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 1, 3, 2, SIGNAL_COLORS.gate),
      cab(3, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(4, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(5, 4, 1, 5, 1, SIGNAL_COLORS.aux),
      cab(6, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(7, 5, 1, 6, 1, SIGNAL_COLORS.aux),
      cab(8, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(9, 6, 1, 7, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "dj-stutter-looper-break",
    name: "DJ Beat-Repeat Stutter Rig",
    category: "Performance",
    bpm: 132,
    description: "Punchy A1-909 + A1-303 routed through A1-LOOPER live stutter micro-looper and A1-EQ3 3-band full-kill DJ isolator.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 132, 2: 1 }),
      mod(2, "clkdiv", 0, 12, { 0: 4, 1: 8, 2: 2, 3: 16 }),
      mod(3, "drum909", 0, 24, { 0: 54, 1: 0.28, 7: 0.45 }),
      mod(4, "looper", 0, 40, { 0: 0, 1: 0.095, 2: 0, 3: 1.0 }),
      mod(5, "eq3", 1, 0, { 0: 1.1, 1: 1.0, 2: 1.1 }),
      mod(6, "output", 1, 14, { 0: 0.88, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 2, 0, 3, 0, SIGNAL_COLORS.gate),
      cab(3, 2, 1, 3, 1, SIGNAL_COLORS.gate),
      cab(4, 2, 2, 3, 3, SIGNAL_COLORS.gate),
      cab(5, 3, 0, 4, 0, SIGNAL_COLORS.audio),
      cab(6, 2, 3, 4, 2, SIGNAL_COLORS.gate),
      cab(7, 4, 0, 5, 0, SIGNAL_COLORS.audio),
      cab(8, 4, 1, 5, 1, SIGNAL_COLORS.aux),
      cab(9, 5, 0, 6, 0, SIGNAL_COLORS.audio),
      cab(10, 5, 1, 6, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "polyrhythmic-maths-generative",
    name: "Polyrhythmic Maths Generative",
    category: "Generative",
    bpm: 114,
    description: "Self-evolving West-Coast generative patch: A1-SLOPE dual function generators cross-modulated via A1-MATRIX driving A1-MACRO modal bells & A1-CLOUD.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 114, 2: 1 }),
      mod(2, "clkdiv", 0, 12, { 0: 3, 1: 5, 2: 7, 3: 11 }),
      mod(3, "slope", 0, 24, { 0: 0.04, 1: 0.55, 2: 1, 3: 0.25, 4: 0.9, 5: 1 }),
      mod(4, "matrix", 0, 38, { 0: 0.5, 1: -0.35, 2: 0.4, 3: 0.3 }),
      mod(5, "quantizer", 1, 0, { 0: 6, 1: 0, 2: 0 }),
      mod(6, "macro", 1, 12, { 0: 10, 2: 0.55, 3: 0.6, 4: 0.65, 5: 0.8 }),
      mod(7, "cloud", 1, 26, { 0: 0.35, 1: 0.45, 2: 0, 3: 0.75, 5: 0.58 }),
      mod(8, "output", 1, 42, { 0: 0.86, 1: 0, 2: 1 }),
    ],
    cables: [
      cab(1, 1, 0, 2, 0, SIGNAL_COLORS.gate),
      cab(2, 3, 0, 4, 0, SIGNAL_COLORS.cv),
      cab(3, 3, 1, 4, 1, SIGNAL_COLORS.cv),
      cab(4, 4, 2, 5, 0, SIGNAL_COLORS.pitch),
      cab(5, 2, 5, 5, 1, SIGNAL_COLORS.gate),
      cab(6, 5, 0, 6, 0, SIGNAL_COLORS.pitch),
      cab(7, 2, 5, 6, 4, SIGNAL_COLORS.gate),
      cab(8, 3, 2, 6, 2, SIGNAL_COLORS.cv),
      cab(9, 6, 0, 7, 0, SIGNAL_COLORS.audio),
      cab(10, 6, 1, 7, 1, SIGNAL_COLORS.aux),
      cab(11, 7, 0, 8, 0, SIGNAL_COLORS.audio),
      cab(12, 7, 1, 8, 1, SIGNAL_COLORS.aux),
    ],
  },

  {
    id: "init-clean-canvas",
    name: "Init Studio Canvas",
    category: "Template",
    bpm: 124,
    description: "Clean Clock, Scope, and Master Output rails ready to patch from scratch — or ask Producer Bot to build a synth live.",
    modules: [
      mod(1, "clock", 0, 0, { 0: 124, 2: 1 }),
      mod(2, "scope", 0, 12, { 0: 2, 1: 1.1, 2: 0 }),
      mod(3, "output", 0, 30, { 0: 0.85, 1: 0, 2: 1 }),
    ],
    cables: [],
  },
];

export function clonePreset(presetId) {
  const found = FACTORY_PRESETS.find((p) => p.id === presetId) || FACTORY_PRESETS[0];
  return {
    id: found.id,
    name: found.name,
    category: found.category,
    bpm: found.bpm,
    modules: found.modules.map((m) => ({ ...m, params: [...m.params] })),
    cables: found.cables.map((c) => ({ ...c })),
  };
}
