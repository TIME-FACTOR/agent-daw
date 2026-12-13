// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack DSP Primitives — modeled on VCV Rack v2 / Fundamental open-source
// voltage standards (1 V/oct, ±5 V audio, 0–10 V gates/envelopes, Schmitt thresholds).
// [impl->req~ao-dec-1225~1]

use core::f32::consts::PI;

pub const TWO_PI: f32 = 2.0 * PI;
/// Standard Eurorack / VCV Rack C4 reference frequency (0 V = C4).
pub const FREQ_C4: f32 = 261.625_58;
/// Hard safety rail voltage on every cable boundary (duress protection).
pub const CABLE_RAIL_V: f32 = 12.0;

#[inline(always)]
pub fn sanitize(x: f32) -> f32 {
    if !x.is_finite() || x.abs() < 1.0e-20 {
        0.0
    } else {
        x
    }
}

#[inline(always)]
pub fn clamp_rail(x: f32) -> f32 {
    sanitize(x).clamp(-CABLE_RAIL_V, CABLE_RAIL_V)
}

#[inline(always)]
pub fn voct_to_hz(voct: f32) -> f32 {
    let clamped = sanitize(voct).clamp(-8.0, 8.0);
    FREQ_C4 * 2.0_f32.powf(clamped)
}

/// Fast rational approximation of tanh(x) — smooth saturation, zero NaN risk.
#[inline(always)]
pub fn fast_tanh(x: f32) -> f32 {
    let x = sanitize(x).clamp(-10.0, 10.0);
    let x2 = x * x;
    x * (27.0 + x2) / (27.0 + 9.0 * x2)
}

/// PolyBLEP residual for anti-aliased sawtooth and pulse oscillators.
#[inline(always)]
pub fn poly_blep(t: f32, dt: f32) -> f32 {
    if dt <= 0.0 {
        return 0.0;
    }
    if t < dt {
        let u = t / dt;
        u + u - u * u - 1.0
    } else if t > 1.0 - dt {
        let u = (t - 1.0) / dt;
        u * u + u + u + 1.0
    } else {
        0.0
    }
}

/// VCV-compatible Schmitt trigger (rises > 2.0 V, resets < 0.1 V).
#[derive(Clone, Copy, Default)]
pub struct SchmittTrigger {
    state: bool,
}

impl SchmittTrigger {
    #[inline(always)]
    pub fn process(&mut self, v: f32) -> bool {
        let prev = self.state;
        if self.state {
            if v <= 0.1 {
                self.state = false;
            }
        } else if v >= 2.0 {
            self.state = true;
        }
        !prev && self.state
    }

    #[inline(always)]
    pub fn is_high(&self) -> bool {
        self.state
    }

    #[inline(always)]
    pub fn reset(&mut self) {
        self.state = false;
    }
}

/// 1-pole DC blocker (~10 Hz high-pass) to keep output rails centered under extreme modulation.
#[derive(Clone, Copy, Default)]
pub struct DcBlocker {
    x1: f32,
    y1: f32,
}

impl DcBlocker {
    #[inline(always)]
    pub fn process(&mut self, x: f32) -> f32 {
        let x = sanitize(x);
        let y = x - self.x1 + 0.9985 * self.y1;
        self.x1 = x;
        self.y1 = sanitize(y);
        self.y1
    }
}

/// 1-pole exponential lowpass smoother.
#[derive(Clone, Copy, Default)]
pub struct OnePoleLp {
    y: f32,
}

impl OnePoleLp {
    #[inline(always)]
    pub fn process(&mut self, x: f32, coeff: f32) -> f32 {
        let c = coeff.clamp(0.0, 1.0);
        self.y = sanitize(self.y + c * (sanitize(x) - self.y));
        self.y
    }

    #[inline(always)]
    pub fn set(&mut self, v: f32) {
        self.y = sanitize(v);
    }

    #[inline(always)]
    pub fn value(&self) -> f32 {
        self.y
    }
}

/// Deterministic fast Xorshift32 PRNG (allocation-free, real-time safe).
#[derive(Clone, Copy)]
pub struct Rng {
    state: u32,
}

impl Rng {
    pub const fn new(seed: u32) -> Self {
        Self {
            state: if seed == 0 { 0xA1E7_5EED } else { seed },
        }
    }

    #[inline(always)]
    pub fn next_u32(&mut self) -> u32 {
        let mut x = self.state;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.state = if x == 0 { 0xA1E7_5EED } else { x };
        self.state
    }

    /// Uniform float in [-1.0, 1.0].
    #[inline(always)]
    pub fn bipolar(&mut self) -> f32 {
        let u = (self.next_u32() >> 8) as f32 * (1.0 / 8_388_608.0);
        u - 1.0
    }

    /// Uniform float in [0.0, 1.0).
    #[inline(always)]
    pub fn unipolar(&mut self) -> f32 {
        (self.next_u32() >> 8) as f32 * (1.0 / 16_777_216.0)
    }
}

/// Exact Bjorklund / Bresenham Euclidean rhythm step evaluation.
/// Distributes `hits` pulses as evenly as possible across `steps` with circular `rotation`.
#[inline]
pub fn euclidean_hit(step: u32, steps: u32, hits: u32, rotation: u32) -> bool {
    let n = steps.clamp(1, 32);
    let k = hits.min(n);
    if k == 0 {
        return false;
    }
    if k >= n {
        return true;
    }
    let idx = (step + n - (rotation % n)) % n;
    let curr = ((idx + 1) * k) / n;
    let prev = (idx * k) / n;
    curr > prev
}

/// Musical scale bitmasks (12 semitones, bit 0 = root).
pub const SCALES: [u16; 10] = [
    0b1111_1111_1111, // 0: Chromatic
    0b1010_1011_0101, // 1: Major (0,2,4,5,7,9,11)
    0b0101_1010_1101, // 2: Natural Minor (0,2,3,5,7,8,10)
    0b0110_1010_1101, // 3: Dorian (0,2,3,5,7,9,10)
    0b0101_1010_1011, // 4: Phrygian (0,1,3,5,7,8,10)
    0b1010_1101_0101, // 5: Lydian (0,2,4,6,7,9,11)
    0b0100_1010_1001, // 6: Minor Pentatonic (0,3,5,7,10)
    0b1001_1010_1101, // 7: Harmonic Minor (0,2,3,5,7,8,11)
    0b0001_1000_1101, // 8: Hirajoshi (0,2,3,7,8)
    0b0101_0101_0101, // 9: Whole Tone (0,2,4,6,8,10)
];

/// Quantizes a 1 V/oct voltage to the nearest note in the chosen scale + root semitone.
pub fn quantize_voct(voct: f32, scale_idx: usize, root: i32) -> f32 {
    let mask = SCALES[scale_idx.min(SCALES.len() - 1)];
    let root = root.rem_euclid(12);
    let exact_semi = sanitize(voct).clamp(-6.0, 6.0) * 12.0;
    let base = exact_semi.floor() as i32;

    let mut best_semi = base;
    let mut best_dist = 999.0_f32;
    for offset in -12..=12 {
        let candidate = base + offset;
        let degree = (candidate - root).rem_euclid(12);
        if (mask & (1 << degree)) != 0 {
            let d = (candidate as f32 - exact_semi).abs();
            if d < best_dist {
                best_dist = d;
                best_semi = candidate;
            }
        }
    }
    best_semi as f32 / 12.0
}

/// Pre-allocated circular delay line with cubic Hermite interpolation (zero alloc at runtime).
pub struct DelayLine {
    buf: Vec<f32>,
    mask: usize,
    write: usize,
}

impl DelayLine {
    /// Creates a power-of-two delay line holding at least `min_samples`.
    pub fn new(min_samples: usize) -> Self {
        let len = min_samples.next_power_of_two().max(16);
        Self {
            buf: vec![0.0; len],
            mask: len - 1,
            write: 0,
        }
    }

    pub fn clear(&mut self) {
        self.buf.fill(0.0);
        self.write = 0;
    }

    #[inline(always)]
    pub fn push(&mut self, sample: f32) {
        self.buf[self.write] = sanitize(sample);
        self.write = (self.write + 1) & self.mask;
    }

    /// Reads with fractional delay in samples (1.0 .. len-3) using 4-point Hermite interpolation.
    #[inline(always)]
    pub fn read_frac(&self, delay_samples: f32) -> f32 {
        let max_d = (self.buf.len() - 4) as f32;
        let d = delay_samples.clamp(1.0, max_d);
        let int_d = d as usize;
        let frac = d - int_d as f32;
        let idx1 = (self.write.wrapping_sub(int_d)) & self.mask;
        let idx0 = (idx1.wrapping_add(1)) & self.mask;
        let idx2 = (idx1.wrapping_sub(1)) & self.mask;
        let idx3 = (idx1.wrapping_sub(2)) & self.mask;

        let y0 = self.buf[idx0];
        let y1 = self.buf[idx1];
        let y2 = self.buf[idx2];
        let y3 = self.buf[idx3];

        let c0 = y1;
        let c1 = 0.5 * (y2 - y0);
        let c2 = y0 - 2.5 * y1 + 2.0 * y2 - 0.5 * y3;
        let c3 = 0.5 * (y3 - y0) + 1.5 * (y1 - y2);
        sanitize(((c3 * frac + c2) * frac + c1) * frac + c0)
    }
}
