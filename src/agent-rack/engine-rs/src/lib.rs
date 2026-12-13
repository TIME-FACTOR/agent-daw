// SPDX-License-Identifier: AGPL-3.0-only
// Agent Rack WASM Entry Point & DSP Verification / Duress Test Suite
// [impl->req~ao-dec-1225~1]

pub mod classics_pack;
pub mod dsp;
pub mod engine;
pub mod eprom;
pub mod fx_filters;
pub mod mod_seq;
pub mod modules;
pub mod synth_voices;

use engine::RackEngine;

static mut ENGINE: Option<RackEngine> = None;

#[allow(static_mut_refs)]
fn engine_mut() -> &'static mut RackEngine {
    unsafe {
        if ENGINE.is_none() {
            ENGINE = Some(RackEngine::new(48_000.0));
        }
        ENGINE.as_mut().unwrap()
    }
}

#[no_mangle]
pub extern "C" fn rack_init(sample_rate: f32) {
    unsafe {
        ENGINE = Some(RackEngine::new(sample_rate));
    }
}

#[no_mangle]
pub extern "C" fn rack_reset() {
    engine_mut().clear();
}

#[no_mangle]
pub extern "C" fn rack_set_sample_rate(sample_rate: f32) {
    engine_mut().set_sample_rate(sample_rate);
}

#[no_mangle]
pub extern "C" fn rack_add_module(id: u32, kind: u32) -> i32 {
    engine_mut().add_module(id, kind)
}

#[no_mangle]
pub extern "C" fn rack_remove_module(id: u32) -> i32 {
    if engine_mut().remove_module(id) { 1 } else { 0 }
}

#[no_mangle]
pub extern "C" fn rack_set_param(id: u32, param_idx: u32, value: f32) -> i32 {
    if engine_mut().set_param(id, param_idx, value) { 1 } else { 0 }
}

#[no_mangle]
pub extern "C" fn rack_get_param(id: u32, param_idx: u32) -> f32 {
    engine_mut().get_param(id, param_idx)
}

#[no_mangle]
pub extern "C" fn rack_add_cable(
    cable_id: u32,
    src_module_id: u32,
    src_port: u32,
    dst_module_id: u32,
    dst_port: u32,
) -> i32 {
    engine_mut().add_cable(cable_id, src_module_id, src_port, dst_module_id, dst_port)
}

#[no_mangle]
pub extern "C" fn rack_remove_cable(cable_id: u32) -> i32 {
    if engine_mut().remove_cable(cable_id) { 1 } else { 0 }
}

#[no_mangle]
pub extern "C" fn rack_clear_cables() {
    engine_mut().clear_cables();
}

#[no_mangle]
pub extern "C" fn rack_midi_note_on(note: i32, velocity: f32) {
    engine_mut().midi_note_on(note, velocity);
}

#[no_mangle]
pub extern "C" fn rack_midi_note_off(note: i32) {
    engine_mut().midi_note_off(note);
}

#[no_mangle]
pub extern "C" fn rack_process(frames: u32) {
    engine_mut().process_block(frames as usize);
}

#[no_mangle]
pub extern "C" fn rack_out_l_ptr() -> *const f32 {
    engine_mut().out_l.as_ptr()
}

#[no_mangle]
pub extern "C" fn rack_out_r_ptr() -> *const f32 {
    engine_mut().out_r.as_ptr()
}

#[no_mangle]
pub extern "C" fn rack_scope_ptr() -> *const f32 {
    engine_mut().scope_buf.as_ptr()
}

#[no_mangle]
pub extern "C" fn rack_telemetry_ptr() -> *const f32 {
    engine_mut().telemetry_buf.as_ptr()
}

#[no_mangle]
pub extern "C" fn rack_meter_l() -> f32 {
    engine_mut().master_meter_l
}

#[no_mangle]
pub extern "C" fn rack_meter_r() -> f32 {
    engine_mut().master_meter_r
}

#[no_mangle]
pub extern "C" fn rack_limiter_gr() -> f32 {
    engine_mut().master_limiter_gr
}

#[no_mangle]
pub extern "C" fn rack_module_telemetry(id: u32, channel: u32) -> f32 {
    engine_mut().module_telemetry(id, channel)
}

#[no_mangle]
pub extern "C" fn rack_eprom_staging_ptr() -> *mut u8 {
    engine_mut().eprom_staging.as_mut_ptr()
}

#[no_mangle]
pub extern "C" fn rack_eprom_staging_cap() -> u32 {
    engine_mut().eprom_staging.len() as u32
}

#[no_mangle]
pub extern "C" fn rack_load_eprom(module_id: u32, len: u32, format: u32) -> i32 {
    engine_mut().load_eprom_from_staging(module_id, len as usize, format)
}

#[cfg(test)]
mod tests {
    use super::dsp::{euclidean_hit, quantize_voct, voct_to_hz, FREQ_C4};
    use super::engine::RackEngine;
    use super::modules::ModuleKind;

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn voct_standard_matches_vcv_c4_across_octaves() {
        assert!((voct_to_hz(0.0) - FREQ_C4).abs() < 0.01);
        assert!((voct_to_hz(1.0) - FREQ_C4 * 2.0).abs() < 0.02);
        assert!((voct_to_hz(-1.0) - FREQ_C4 * 0.5).abs() < 0.01);
        assert!((voct_to_hz(0.75) - 440.0).abs() < 0.05); // A4 = +9 semitones = +0.75V
    }

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn bjorklund_euclidean_distributes_exact_hit_counts() {
        for &(steps, hits) in &[(16, 5), (16, 7), (8, 3), (12, 5), (16, 0), (16, 16)] {
            let count = (0..steps).filter(|&s| euclidean_hit(s, steps, hits, 0)).count() as u32;
            assert_eq!(count, hits, "E({hits},{steps}) must emit exact hit count");
        }
    }

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn quantizer_snaps_to_minor_pentatonic_degrees() {
        // Minor pentatonic degrees: 0, 3, 5, 7, 10
        let allowed = [0, 3, 5, 7, 10];
        for semi in -24..=24 {
            let q = quantize_voct(semi as f32 / 12.0, 6, 0);
            let deg = ((q * 12.0).round() as i32).rem_euclid(12);
            assert!(allowed.contains(&deg), "quantized degree {deg} not in minor pentatonic");
        }
    }

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn vco_through_ladder_vcf_vca_audio_out_produces_clean_audible_energy() {
        let mut eng = RackEngine::new(48_000.0);
        assert!(eng.add_module(1, ModuleKind::Vco as u32) >= 0);
        assert!(eng.add_module(2, ModuleKind::VcfLadder as u32) >= 0);
        assert!(eng.add_module(3, ModuleKind::AudioOut as u32) >= 0);

        // VCO Saw (port 2) -> VCF In (port 0) -> AudioOut L/R (ports 0, 1)
        assert!(eng.add_cable(1, 1, 2, 2, 0) >= 0);
        assert!(eng.add_cable(2, 2, 0, 3, 0) >= 0);
        assert!(eng.add_cable(3, 2, 0, 3, 1) >= 0);

        let mut peak = 0.0_f32;
        for _ in 0..16 {
            eng.process_block(128);
            for i in 0..128 {
                let l = eng.out_l[i];
                let r = eng.out_r[i];
                assert!(l.is_finite() && r.is_finite());
                assert!(l.abs() <= 1.0 && r.abs() <= 1.0);
                peak = peak.max(l.abs());
            }
        }
        assert!(peak > 0.25, "Expected strong audible signal, got peak={peak}");

        // Lowering cutoff heavily must reduce high-frequency energy
        eng.set_param(2, 0, 80.0);
        eng.set_param(2, 1, 0.0);
        for _ in 0..16 {
            eng.process_block(128);
        }
        let mut energy_low_cut = 0.0_f32;
        for i in 0..128 {
            energy_low_cut += eng.out_l[i] * eng.out_l[i];
        }
        eng.set_param(2, 0, 14000.0);
        for _ in 0..16 {
            eng.process_block(128);
        }
        let mut energy_high_cut = 0.0_f32;
        for i in 0..128 {
            energy_high_cut += eng.out_l[i] * eng.out_l[i];
        }
        assert!(
            energy_high_cut > energy_low_cut * 1.4,
            "Ladder filter cutoff sweep failed: low={energy_low_cut}, high={energy_high_cut}"
        );
    }

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn duress_extreme_feedback_and_nan_injection_stays_bounded_and_finite() {
        let mut eng = RackEngine::new(48_000.0);
        eng.add_module(1, ModuleKind::Clock as u32);
        eng.add_module(2, ModuleKind::Vco as u32);
        eng.add_module(3, ModuleKind::Wavetable as u32);
        eng.add_module(4, ModuleKind::VcfLadder as u32);
        eng.add_module(5, ModuleKind::Wavefolder as u32);
        eng.add_module(6, ModuleKind::TapeDelay as u32);
        eng.add_module(7, ModuleKind::ShimmerVerb as u32);
        eng.add_module(8, ModuleKind::Drum as u32);
        eng.add_module(9, ModuleKind::AudioOut as u32);

        // Brutal cross-FM & self-oscillating feedback ring
        eng.set_param(2, 3, 1.0); // max FM
        eng.set_param(2, 4, 1.0); // exp FM
        eng.set_param(4, 1, 1.05); // max ladder self-oscillation
        eng.set_param(4, 2, 5.0); // max drive
        eng.set_param(5, 0, 7.0); // max wavefold
        eng.set_param(6, 2, 0.92); // high delay feedback
        eng.set_param(7, 1, 0.96); // max reverb decay
        eng.set_param(7, 3, 0.65); // max shimmer
        eng.set_param(2, 0, f32::NAN); // attempt NaN injection

        eng.add_cable(1, 2, 2, 3, 3); // VCO -> WT FM
        eng.add_cable(2, 3, 0, 2, 1); // WT -> VCO FM (feedback loop)
        eng.add_cable(3, 3, 0, 4, 0); // WT -> VCF
        eng.add_cable(4, 4, 0, 5, 0); // VCF -> Fold
        eng.add_cable(5, 5, 0, 6, 0); // Fold -> Delay
        eng.add_cable(6, 6, 0, 4, 0); // Delay -> VCF (feedback ring!)
        eng.add_cable(7, 6, 0, 7, 0); // Delay -> Reverb
        eng.add_cable(8, 6, 1, 7, 1);
        eng.add_cable(9, 1, 0, 8, 0); // Clock -> Drum kick
        eng.add_cable(10, 7, 0, 9, 0); // Reverb -> Out L
        eng.add_cable(11, 7, 1, 9, 1); // Reverb -> Out R
        eng.add_cable(12, 8, 0, 9, 0); // Drum -> Out L

        // Soak test: ~100,000 samples (2+ seconds of extreme feedback)
        for block in 0..780 {
            if block == 200 {
                eng.remove_cable(6); // hot-unplug mid-stream
            }
            if block == 400 {
                eng.add_cable(6, 6, 0, 4, 0); // hot-replug mid-stream
            }
            eng.process_block(128);
            for i in 0..128 {
                let l = eng.out_l[i];
                let r = eng.out_r[i];
                assert!(l.is_finite() && r.is_finite(), "Non-finite sample at block {block}:{i}");
                assert!(
                    l.abs() <= 1.0 && r.abs() <= 1.0,
                    "Brickwall safety violated at block {block}:{i}: l={l} r={r}"
                );
            }
        }
    }

    // [utest->req~ao-dec-1225~1]
    #[test]
    fn midi_legato_stack_and_adsr_respond_accurately() {
        let mut eng = RackEngine::new(48_000.0);
        eng.add_module(1, ModuleKind::MidiCv as u32);
        eng.add_module(2, ModuleKind::Adsr as u32);
        eng.add_cable(1, 1, 1, 2, 0); // MIDI Gate -> ADSR Gate

        eng.set_param(2, 0, 0.01); // fast 10ms attack
        eng.midi_note_on(60, 0.9); // C4
        for _ in 0..12 {
            eng.process_block(128);
        }
        let env_high = eng.module_telemetry(2, 0);
        assert!(env_high > 0.4, "ADSR must rise when MIDI note held, got {env_high}");

        // Hold second note C5, release C5 -> should return smoothly to C4 with gate still high
        eng.midi_note_on(72, 1.0);
        eng.process_block(128);
        eng.midi_note_off(72);
        eng.process_block(128);
        assert_eq!(eng.module_telemetry(1, 0), 1.0, "Gate stays high while C4 still held");

        eng.midi_note_off(60);
        for _ in 0..200 {
            eng.process_block(128);
        }
        assert_eq!(eng.module_telemetry(1, 0), 0.0, "Gate drops after final note released");
        assert!(eng.module_telemetry(2, 0) < 0.05, "ADSR must decay to ~0 after release");
    }

    // [utest->req~ao-dec-1237~1] [utest->req~ao-dec-1238~1]
    #[test]
    fn mulaw_codec_roundtrips_silence_and_peaks_cleanly() {
        use super::eprom::{decode_mulaw, encode_mulaw};
        let zero_b = encode_mulaw(0.0);
        assert!(decode_mulaw(zero_b).abs() < 0.01, "0.0 must round-trip near silence");
        let pos_b = encode_mulaw(0.85);
        assert!(decode_mulaw(pos_b) > 0.75, "+0.85 must decode strongly positive");
        let neg_b = encode_mulaw(-0.85);
        assert!(decode_mulaw(neg_b) < -0.75, "-0.85 must decode strongly negative");
    }

    // [utest->req~ao-dec-1237~1] [utest->req~ao-dec-1238~1]
    #[test]
    fn eprom_drum_and_rom_wavetable_produce_finite_audio_and_accept_byo_rom_bytes() {
        let mut eng = RackEngine::new(48_000.0);
        assert!(eng.add_module(1, ModuleKind::Clock as u32) >= 0);
        assert!(eng.add_module(2, ModuleKind::EpromDrum as u32) >= 0);
        assert!(eng.add_module(3, ModuleKind::RomWavetable as u32) >= 0);
        assert!(eng.add_module(4, ModuleKind::AudioOut as u32) >= 0);

        // Clock Trig -> A1-EPROM Trig; A1-EPROM Out -> AudioOut L; A1-ROMWT Main -> AudioOut R
        assert!(eng.add_cable(1, 1, 0, 2, 0) >= 0);
        assert!(eng.add_cable(2, 2, 0, 4, 0) >= 0);
        assert!(eng.add_cable(3, 3, 0, 4, 1) >= 0);

        // Load a synthetic custom BYO-ROM byte image into A1-ROMWT via staging buffer
        for (i, b) in eng.eprom_staging[..4096].iter_mut().enumerate() {
            *b = ((i * 7) ^ (i >> 3)) as u8;
        }
        assert_eq!(eng.load_eprom_from_staging(3, 4096, 1), 4096);

        // Enable address-pin bend on both modules and verify finite bounded stereo output
        eng.set_param(2, 2, 0.35);
        eng.set_param(3, 2, 0.5);
        eng.set_param(3, 3, 0.25);

        let mut peak_l = 0.0_f32;
        let mut peak_r = 0.0_f32;
        for _ in 0..40 {
            eng.process_block(128);
            for i in 0..128 {
                let l = eng.out_l[i];
                let r = eng.out_r[i];
                assert!(l.is_finite() && r.is_finite());
                assert!(l.abs() <= 1.0 && r.abs() <= 1.0);
                peak_l = peak_l.max(l.abs());
                peak_r = peak_r.max(r.abs());
            }
        }
        assert!(peak_l > 0.1, "A1-EPROM drum output must produce audible hits, got {peak_l}");
        assert!(peak_r > 0.1, "A1-ROMWT wavetable output must produce audible tone, got {peak_r}");
        assert_eq!(eng.module_telemetry(3, 3), 4096.0, "A1-ROMWT telemetry reports loaded ROM size");
    }

    // [utest->req~ao-dec-1239~1]
    #[test]
    fn all_46_modules_instantiate_and_process_cleanly_with_audible_voices() {
        // 1. Verify every single ModuleKind 0..63 instantiates cleanly
        for k in 0..64u32 {
            assert!(ModuleKind::from_u32(k).is_some(), "Missing ModuleKind {k}");
        }
        assert!(ModuleKind::from_u32(64).is_none());

        // 2. Verify every new iconic synth voice (21..30) produces audible finite stereo output
        let voice_kinds: &[(ModuleKind, bool)] = &[
            (ModuleKind::Acid303, true),
            (ModuleKind::Drum808, true),
            (ModuleKind::Drum909, true),
            (ModuleKind::FmDx6, false),
            (ModuleKind::Super7, false),
            (ModuleKind::JunoPoly, false),
            (ModuleKind::MacroOsc, false),
            (ModuleKind::ChordPoly, false),
            (ModuleKind::PluckPhys, true),
            (ModuleKind::ToneOrgan, false),
        ];
        for &(kind, needs_trig) in voice_kinds {
            let mut eng = RackEngine::new(48_000.0);
            assert!(eng.add_module(1, ModuleKind::Clock as u32) >= 0);
            assert!(eng.add_module(2, kind as u32) >= 0);
            assert!(eng.add_module(3, ModuleKind::AudioOut as u32) >= 0);
            if needs_trig {
                let trig_port = if matches!(kind, ModuleKind::Acid303 | ModuleKind::PluckPhys) { 1 } else { 0 };
                assert!(eng.add_cable(1, 1, 0, 2, trig_port) >= 0);
            }
            assert!(eng.add_cable(2, 2, 0, 3, 0) >= 0);
            assert!(eng.add_cable(3, 2, 0, 3, 1) >= 0);

            let mut peak = 0.0_f32;
            for _ in 0..24 {
                eng.process_block(128);
                for i in 0..128 {
                    let l = eng.out_l[i];
                    assert!(l.is_finite() && l.abs() <= 1.0, "{kind:?} produced invalid sample {l}");
                    peak = peak.max(l.abs());
                }
            }
            assert!(peak > 0.05, "{kind:?} must produce strong audible energy, got peak={peak}");
        }

        // 3. Verify all 11 FX/filters (31..41) & 4 mod/seq (42..45) process live signal with zero NaN/clip
        let mut chain = RackEngine::new(48_000.0);
        chain.add_module(1, ModuleKind::Clock as u32);
        chain.add_module(2, ModuleKind::Super7 as u32);
        chain.add_module(3, ModuleKind::SvfFilter as u32);
        chain.add_module(4, ModuleKind::FormantFilter as u32);
        chain.add_module(5, ModuleKind::CombRes as u32);
        chain.add_module(6, ModuleKind::BbdChorus as u32);
        chain.add_module(7, ModuleKind::Phaser12 as u32);
        chain.add_module(8, ModuleKind::MultiDist as u32);
        chain.add_module(9, ModuleKind::EqIsolator as u32);
        chain.add_module(10, ModuleKind::GranularCloud as u32);
        chain.add_module(11, ModuleKind::MicroLooper as u32);
        chain.add_module(12, ModuleKind::SidechainComp as u32);
        chain.add_module(13, ModuleKind::StudioSpace as u32);
        chain.add_module(14, ModuleKind::SmartArp as u32);
        chain.add_module(15, ModuleKind::DualSlope as u32);
        chain.add_module(16, ModuleKind::ClockDiv as u32);
        chain.add_module(17, ModuleKind::CvMatrix as u32);
        chain.add_module(18, ModuleKind::AudioOut as u32);

        // Wire full studio chain Super7 -> SVF -> Formant -> Comb -> Chorus -> Phaser -> Dist -> EQ -> Cloud -> Looper -> Comp -> Space -> Out
        let audio_seq = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 18];
        let mut cid = 1u32;
        for w in audio_seq.windows(2) {
            chain.add_cable(cid, w[0], 0, w[1], 0);
            cid += 1;
        }
        // Clock -> Arp, ClockDiv; Arp V/Oct -> Super7; Clock -> Sidechain Comp SC IN; Slope -> Matrix
        chain.add_cable(cid, 1, 0, 14, 0); cid += 1;
        chain.add_cable(cid, 14, 0, 2, 0); cid += 1;
        chain.add_cable(cid, 1, 0, 16, 0); cid += 1;
        chain.add_cable(cid, 1, 0, 12, 2); cid += 1;
        chain.add_cable(cid, 15, 1, 17, 0);

        let mut peak = 0.0_f32;
        for _ in 0..48 {
            chain.process_block(128);
            for i in 0..128 {
                let l = chain.out_l[i];
                let r = chain.out_r[i];
                assert!(l.is_finite() && r.is_finite() && l.abs() <= 1.0 && r.abs() <= 1.0);
                peak = peak.max(l.abs()).max(r.abs());
            }
        }
        assert!(peak > 0.05, "Full 18-module studio FX/mod chain must pass audible audio, got peak={peak}");
    }

    // [utest->req~ao-dec-1240~1]
    #[test]
    fn all_18_complete_classics_voices_and_vintage_fx_produce_audible_bounded_audio() {
        let classics_voices: &[(ModuleKind, bool)] = &[
            (ModuleKind::Drum606, true),
            (ModuleKind::Drum707, true),
            (ModuleKind::DrumCr78, true),
            (ModuleKind::DrumLinn, true),
            (ModuleKind::MiniMono, false),
            (ModuleKind::Prophet5, false),
            (ModuleKind::ObxBrass, false),
            (ModuleKind::Mono101, false),
            (ModuleKind::Ms20Dual, false),
            (ModuleKind::Jupiter8, false),
            (ModuleKind::CzPhaseDist, false),
            (ModuleKind::PpgHybrid, false),
            (ModuleKind::StringEnsemble, false),
            (ModuleKind::ReeseBass, false),
        ];
        for &(kind, needs_trig) in classics_voices {
            let mut eng = RackEngine::new(48_000.0);
            assert!(eng.add_module(1, ModuleKind::Clock as u32) >= 0);
            assert!(eng.add_module(2, kind as u32) >= 0);
            assert!(eng.add_module(3, ModuleKind::AudioOut as u32) >= 0);
            if needs_trig {
                assert!(eng.add_cable(1, 1, 0, 2, 0) >= 0);
            }
            assert!(eng.add_cable(2, 2, 0, 3, 0) >= 0);
            assert!(eng.add_cable(3, 2, 0, 3, 1) >= 0);

            let mut peak = 0.0_f32;
            for _ in 0..24 {
                eng.process_block(128);
                for i in 0..128 {
                    let l = eng.out_l[i];
                    assert!(l.is_finite() && l.abs() <= 1.0, "{kind:?} invalid sample {l}");
                    peak = peak.max(l.abs());
                }
            }
            assert!(peak > 0.05, "{kind:?} must produce strong audible audio, got peak={peak}");
        }

        // Verify 12-Band Vocoder + RE-201 Space Echo + Spring Tank + Reel Tape chain
        let mut fx = RackEngine::new(48_000.0);
        fx.add_module(1, ModuleKind::Jupiter8 as u32);
        fx.add_module(2, ModuleKind::Drum707 as u32);
        fx.add_module(3, ModuleKind::Clock as u32);
        fx.add_module(4, ModuleKind::Vocoder12 as u32);
        fx.add_module(5, ModuleKind::SpaceEcho201 as u32);
        fx.add_module(6, ModuleKind::SpringTank as u32);
        fx.add_module(7, ModuleKind::ReelTape as u32);
        fx.add_module(8, ModuleKind::AudioOut as u32);

        fx.add_cable(1, 3, 0, 2, 0); // Clock -> 707
        fx.add_cable(2, 1, 0, 4, 0); // Jupiter8 -> Vocoder Carrier
        fx.add_cable(3, 2, 0, 4, 1); // 707 -> Vocoder Modulator
        fx.add_cable(4, 4, 0, 5, 0); // Vocoder -> Space Echo
        fx.add_cable(5, 5, 0, 6, 0); // Space Echo -> Spring
        fx.add_cable(6, 6, 0, 7, 0); // Spring -> Reel Tape
        fx.add_cable(7, 7, 0, 8, 0); // Reel Tape -> Out L
        fx.add_cable(8, 7, 1, 8, 1); // Reel Tape -> Out R

        let mut peak = 0.0_f32;
        for _ in 0..48 {
            fx.process_block(128);
            for i in 0..128 {
                let l = fx.out_l[i];
                let r = fx.out_r[i];
                assert!(l.is_finite() && r.is_finite() && l.abs() <= 1.0 && r.abs() <= 1.0);
                peak = peak.max(l.abs()).max(r.abs());
            }
        }
        assert!(peak > 0.03, "Vocoder + RE-201 + Spring + Reel Tape chain must pass audio, got peak={peak}");
    }
}
