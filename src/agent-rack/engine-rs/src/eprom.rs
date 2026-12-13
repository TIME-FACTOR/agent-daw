// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack Clean-Room EPROM Decoders & CC0 Virtual EPROM Starter Chips
// Supports ITU-T G.711 µ-law, unsigned/signed 8-bit PCM, 12-bit packed PCM,
// and raw binary wavetable / address-line circuit bending.
// Zero copyrighted manufacturer ROM binaries are bundled.
// [impl->req~ao-dec-1238~1] [impl->req~ao-dec-1239~1]

use crate::dsp::{Rng, TWO_PI};

pub const MAX_EPROM_BYTES: usize = 65_536;
pub const EPROM_SLICES: usize = 8;
pub const WAVETABLE_FRAME_LEN: usize = 256;

/// EPROM sample encoding formats.
#[repr(u32)]
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum EpromFormat {
    MuLaw8 = 0,
    Unsigned8 = 1,
    Signed8 = 2,
    Packed12 = 3,
}

impl EpromFormat {
    pub fn from_u32(v: u32) -> Self {
        match v {
            0 => Self::MuLaw8,
            1 => Self::Unsigned8,
            2 => Self::Signed8,
            3 => Self::Packed12,
            _ => Self::MuLaw8,
        }
    }
}

/// Clean-room ITU-T G.711 µ-law byte decoder -> normalized [-1.0, 1.0].
/// Matches classic 8-bit companded drum machine EPROM DAC curves (DMX / LinnDrum / SP-12 era).
#[inline]
pub fn decode_mulaw(byte: u8) -> f32 {
    let u = !byte;
    let sign = if (u & 0x80) != 0 { -1.0_f32 } else { 1.0_f32 };
    let exponent = ((u >> 4) & 0x07) as u32;
    let mantissa = (u & 0x0F) as i32;
    let t = ((mantissa << 3) + 0x84) << exponent;
    let linear = (t - 0x84) as f32;
    (sign * linear / 32_768.0_f32).clamp(-1.0, 1.0)
}

/// Clean-room ITU-T G.711 µ-law encoder used only to synthesize CC0 starter Virtual EPROMs.
#[inline]
pub fn encode_mulaw(sample: f32) -> u8 {
    let clamped = sample.clamp(-1.0, 1.0);
    let sign: u8 = if clamped < 0.0 { 0x80 } else { 0x00 };
    let mut mag = (clamped.abs() * 32_635.0) as i32 + 0x84;
    if mag > 32_767 {
        mag = 32_767;
    }
    let mut exponent: u8 = 7;
    let mut mask = 0x4000;
    while exponent > 0 && (mag & mask) == 0 {
        exponent -= 1;
        mask >>= 1;
    }
    let mantissa = ((mag >> (exponent + 3)) & 0x0F) as u8;
    !(sign | (exponent << 4) | mantissa)
}

/// Decode one sample at `idx` from an EPROM byte slice using the selected DAC mode.
#[inline]
pub fn decode_sample(bytes: &[u8], idx: usize, format: EpromFormat) -> f32 {
    if bytes.is_empty() {
        return 0.0;
    }
    let i = idx % bytes.len();
    match format {
        EpromFormat::MuLaw8 => decode_mulaw(bytes[i]),
        EpromFormat::Unsigned8 => (bytes[i] as f32 - 128.0) / 128.0,
        EpromFormat::Signed8 => (bytes[i] as i8 as f32) / 128.0,
        EpromFormat::Packed12 => {
            // 12-bit vintage sampler style: 2 bytes per sample, top 12 bits signed
            let pair = (i & !1) % bytes.len();
            let lo = bytes[pair] as u16;
            let hi = bytes[(pair + 1) % bytes.len()] as u16;
            let raw12 = (((hi << 8) | lo) >> 4) as i32 - 2048;
            (raw12 as f32 / 2048.0).clamp(-1.0, 1.0)
        }
    }
}

#[derive(Clone)]
pub struct EpromBuffer {
    pub bytes: Vec<u8>,
    pub format: EpromFormat,
    pub slice_starts: [usize; EPROM_SLICES],
    pub slice_lens: [usize; EPROM_SLICES],
}

impl EpromBuffer {
    pub fn from_bytes(raw: &[u8], format: EpromFormat) -> Self {
        let len = raw.len().min(MAX_EPROM_BYTES);
        let bytes = if len == 0 { vec![0x7F; 256] } else { raw[..len].to_vec() };
        let mut buf = Self {
            bytes,
            format,
            slice_starts: [0; EPROM_SLICES],
            slice_lens: [256; EPROM_SLICES],
        };
        buf.recompute_slices();
        buf
    }

    pub fn recompute_slices(&mut self) {
        let n = self.bytes.len().max(1);
        let chunk = (n / EPROM_SLICES).max(1);
        for s in 0..EPROM_SLICES {
            let start = (s * chunk).min(n - 1);
            let end = if s == EPROM_SLICES - 1 {
                n
            } else {
                ((s + 1) * chunk).min(n)
            };
            self.slice_starts[s] = start;
            self.slice_lens[s] = (end.saturating_sub(start)).max(1);
        }
    }

    /// Synthesizes a 100% original CC0 32 KB 8-bit µ-law 8-slice vintage drum Virtual EPROM
    /// (Kick, Snare, Rim, Clap, Closed Hat, Open Hat, Tom, Cowbell) at 26,040 Hz reference rate.
    pub fn default_cc0_drum_chip() -> Self {
        const SLICE_LEN: usize = 4096; // 8 * 4096 = 32,768 bytes (27C256 EPROM size)
        let mut bytes = vec![0x7F_u8; SLICE_LEN * EPROM_SLICES];
        let mut rng = Rng::new(0xC001_D404);
        let sr = 26_040.0_f32;

        // Slice 0: Punchy 80s Electro Kick
        let mut ph = 0.0_f32;
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let f = 46.0 + 190.0 * (-t * 42.0).exp();
            ph += f / sr;
            let env = (-t * 14.5).exp();
            let click = if i < 24 { (1.0 - i as f32 / 24.0) * 0.6 } else { 0.0 };
            let s = ((ph * TWO_PI).sin() * env * 1.15 + click).tanh();
            bytes[i] = encode_mulaw(s);
        }

        // Slice 1: Crisp Vintage Snare
        let mut ph1 = 0.0_f32;
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let body_f = 185.0 + 70.0 * (-t * 55.0).exp();
            ph1 += body_f / sr;
            let body = (ph1 * TWO_PI).sin() * (-t * 22.0).exp() * 0.65;
            let noise = rng.bipolar() * (-t * 16.0).exp() * 0.85;
            bytes[SLICE_LEN + i] = encode_mulaw((body + noise).tanh());
        }

        // Slice 2: Woody Rimshot
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let env = (-t * 68.0).exp();
            let s = ((t * 465.0 * TWO_PI).sin() * 0.65
                + (t * 1680.0 * TWO_PI).sin() * 0.5
                + rng.bipolar() * 0.25)
                * env;
            bytes[2 * SLICE_LEN + i] = encode_mulaw((s * 1.3).tanh());
        }

        // Slice 3: Multi-Burst Handclap
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let burst = if t < 0.011 {
                1.0
            } else if t < 0.022 {
                0.88
            } else if t < 0.034 {
                0.95
            } else {
                (-((t - 0.034) * 20.0)).exp()
            };
            let s = rng.bipolar() * burst * 0.92;
            bytes[3 * SLICE_LEN + i] = encode_mulaw(s);
        }

        // Slice 4: Metallic Closed Hat
        let ratios = [1.0_f32, 1.342, 1.618, 2.071, 2.411, 2.893];
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let env = (-t * 52.0).exp();
            let mut m = 0.0_f32;
            for r in ratios {
                let p = (t * 320.0 * r).fract();
                m += if p < 0.5 { 1.0 } else { -1.0 };
            }
            let s = (m / 6.0 * 0.65 + rng.bipolar() * 0.35) * env;
            bytes[4 * SLICE_LEN + i] = encode_mulaw(s);
        }

        // Slice 5: Metallic Open Hat
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let env = (-t * 7.5).exp();
            let mut m = 0.0_f32;
            for r in ratios {
                let p = (t * 335.0 * r).fract();
                m += if p < 0.5 { 1.0 } else { -1.0 };
            }
            let s = (m / 6.0 * 0.6 + rng.bipolar() * 0.4) * env;
            bytes[5 * SLICE_LEN + i] = encode_mulaw(s);
        }

        // Slice 6: Pitch-Drop Electro Tom
        let mut tph = 0.0_f32;
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let f = 92.0 + 130.0 * (-t * 24.0).exp();
            tph += f / sr;
            let env = (-t * 11.0).exp();
            bytes[6 * SLICE_LEN + i] = encode_mulaw(((tph * TWO_PI).sin() * env * 1.1).tanh());
        }

        // Slice 7: 8-bit Dual-Square Cowbell
        for i in 0..SLICE_LEN {
            let t = i as f32 / sr;
            let env = (-t * 16.0).exp();
            let sq1 = if (t * 540.0).fract() < 0.5 { 0.55 } else { -0.55 };
            let sq2 = if (t * 800.0).fract() < 0.5 { 0.55 } else { -0.55 };
            bytes[7 * SLICE_LEN + i] = encode_mulaw((sq1 + sq2) * env);
        }

        Self::from_bytes(&bytes, EpromFormat::MuLaw8)
    }

    /// Synthesizes a 100% original CC0 16 KB (64-frame x 256-sample) PPG/ESQ-1-style
    /// 8-bit unsigned wavetable Virtual EPROM.
    pub fn default_cc0_wave_chip() -> Self {
        const FRAMES: usize = 64;
        let mut bytes = vec![128_u8; FRAMES * WAVETABLE_FRAME_LEN];
        for f in 0..FRAMES {
            let bank = f as f32 / (FRAMES - 1) as f32;
            for x in 0..WAVETABLE_FRAME_LEN {
                let ph = x as f32 / WAVETABLE_FRAME_LEN as f32;
                let base = (ph * TWO_PI).sin();
                let h2 = (ph * 2.0 * TWO_PI).sin() * (0.45 * (1.0 - (bank - 0.25).abs() * 2.0).max(0.0));
                let h3 = (ph * 3.0 * TWO_PI).sin() * (0.55 * bank);
                let h5 = (ph * 5.0 * TWO_PI + bank * 3.14).sin() * (0.4 * bank * bank);
                let formant = (ph * (7.0 + (bank * 9.0).floor()) * TWO_PI).sin() * 0.32 * bank;
                let digital_step = if bank > 0.7 {
                    let s = ((ph * 8.0).floor() / 4.0 - 1.0) * (bank - 0.7) * 1.5;
                    s
                } else {
                    0.0
                };
                let val = ((base * (1.0 - bank * 0.35) + h2 + h3 + h5 + formant + digital_step) * 0.78).clamp(-1.0, 1.0);
                let u8_val = ((val * 127.0) + 128.0).round().clamp(0.0, 255.0) as u8;
                bytes[f * WAVETABLE_FRAME_LEN + x] = u8_val;
            }
        }
        Self::from_bytes(&bytes, EpromFormat::Unsigned8)
    }
}
