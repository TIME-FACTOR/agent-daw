// SPDX-License-Identifier: AGPL-3.0-only
// Data models, 44 curated AI Bandmate presets, 6 SoundScrypt starter sketches,
// Zero-Glitch Adaptive Governor, hardware detection, JSON persistence, and 48 kHz WAV synthesizer
// for AI Bandmate by Agent One and SoundScrypt by Agent One inside AGENT DAW.

using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text.Json;

namespace Nota.App;

internal sealed record BandmatePreset(string Id, string Name, string RoleLabel, bool Drums, bool Bass, bool Other, string Prompt, string Category);

internal sealed record BandmateSamplingProfile(string Id, string Label, double Coherence, double InputStrength, double StyleStrength, double RoleStrength, double Temperature, int TopK);

internal sealed record BandmatePrecisionInfo(string Id, string Label, string Speedup, string Memory, string Description);

internal sealed record BandmateAct(string Title, string RoleLabel, int DurationSeconds, double Temperature, int TopK, double Coherence, string Note);

internal sealed record SoundScryptPreset(string Id, string Name, string Genre, int Bpm, string Key, string Scale, string VoiceBank, string Code);

internal sealed record SavedTakeEntry(string Id, string Title, string MixPath, string InputPath, string AccompPath, int DurationSeconds, long SizeKb);

internal sealed class BandmateStudioConfig
{
    public bool CameraEnabled { get; set; }
    public string CameraDevice { get; set; } = "System Camera (Default)";
    public bool CameraMirrored { get; set; } = true;
    public bool RecordVideoWithTake { get; set; } = true;

    public string InputDevice { get; set; } = "CoreAudio System Default";
    public string OutputDevice { get; set; } = "Headphones (System Default)";
    public double InputGainDb { get; set; } = 6.0;
    public double OutputVolumePct { get; set; } = 95.0;
    public double DryMonitorPct { get; set; } = 0.0;
    public double PocketOffsetFrames { get; set; } = 0.0;

    public bool ListenFirstEnabled { get; set; } = true;
    public double TriggerLevelDb { get; set; } = -24.0;
    public double ListenInSeconds { get; set; } = 4.0;

    public bool RoleDrums { get; set; } = true;
    public bool RoleBass { get; set; } = true;
    public bool RoleOther { get; set; } = false;
    public string StylePrompt { get; set; } = "Warm vintage acoustic indie session, brushed drums and woody upright bass";
    public double MirrorInputPct { get; set; } = 15.0;
    public int StyleResolution { get; set; } = 3;
    public bool AutoSetRoleOnPreset { get; set; } = true;
    public string SelectedPresetId { get; set; } = "indie-folk-unplugged";

    public string SamplingProfile { get; set; } = "acoustic_folk";
    public double Coherence { get; set; } = 0.980;
    public double InputStrength { get; set; } = 1.6;
    public double StyleStrength { get; set; } = 1.2;
    public double RoleStrength { get; set; } = 3.6;
    public double Temperature { get; set; } = 0.70;
    public int TopK { get; set; } = 10;

    public string PrecisionMode { get; set; } = "auto_mlx";
    public bool ZeroGlitchGovernor { get; set; } = true;
    public double GovernorBudgetMs { get; set; } = 30.0;
    public bool PrewarmPresetCache { get; set; } = true;
    public int RingBufferFrames { get; set; } = 2;
    public bool RealtimeWorkgroup { get; set; } = true;

    public int ActiveActIndex { get; set; } = 0;

    public string ActiveRoleSummary()
    {
        var parts = new List<string>();
        if (RoleBass) parts.Add("BASS");
        if (RoleDrums) parts.Add("DRUMS");
        if (RoleOther) parts.Add("OTHER");
        if (parts.Count == 0) return "NONE";
        if (parts.Count == 3) return "FULL BAND";
        return string.Join("+", parts);
    }
}

internal sealed class SoundScryptConfig
{
    public int Bpm { get; set; } = 124;
    public string Key { get; set; } = "F#";
    public string Scale { get; set; } = "minor";
    public string VoiceBank { get; set; } = "Hybrid Stack";
    public bool Looping { get; set; } = true;
    public bool RouteToBandmate { get; set; } = false;
    public string SelectedPresetId { get; set; } = "miami-sunrise-house";
    public string Code { get; set; } = AgentDawStudioCatalog.SoundScryptPresets[0].Code;
}

internal static class AgentDawStudioCatalog
{
    public static readonly BandmateSamplingProfile[] SamplingProfiles =
    {
        new("acoustic_folk", "Acoustic Folk", 0.980, 1.6, 1.2, 3.6, 0.70, 10),
        new("electronic_lock", "Electronic Lock", 0.985, 1.2, 1.8, 4.4, 0.85, 18),
        new("jazz_free", "Jazz Free", 0.880, 1.4, 1.1, 2.8, 1.25, 48),
        new("mac_defaults", "Mac Defaults", 0.960, 0.6, 1.4, 3.6, 1.00, 30),
    };

    public static readonly BandmatePrecisionInfo[] PrecisionModes =
    {
        new("auto_mlx", "Auto MLX", "Adaptive", "1.1–1.7 GB", "Selects Turbo 4-Bit on base Apple Silicon and Studio 8-Bit on M2–M5 Pro/Max."),
        new("int4_turbo", "Turbo 4-Bit", "~2.8× faster", "~1.1 GB RAM", "4-bit MLX quantization + fused Metal kernels: unlocks Live Jam on base M2–M5 & M1 Pro."),
        new("int8_studio", "Studio 8-Bit", "~1.8× faster", "~1.7 GB RAM", "8-bit MLX quantization: virtually lossless 48 kHz tone with wide thermal headroom."),
        new("fp16_reference", "Ref 16-Bit", "1.0× ref", "~2.7 GB RAM", "Full 16-bit reference checkpoint for M3/M4/M5 Max & Ultra studios."),
    };

    public static readonly BandmateAct[] DefaultActs =
    {
        new("Clean Acoustic Unplugged · Bass + Drums", "BASS+DRUMS", 90, 0.70, 10, 0.98, "Warm brushed drums & woody bass locked to your tempo."),
        new("Open Chorus Lift · Full Band", "FULL BAND", 60, 1.15, 24, 0.94, "Bringing OTHER in + crank Temp (1.15) for wide harmonic lift."),
        new("Breakdown Pocket · Drums Only", "DRUMS", 45, 0.85, 16, 0.97, "Strip back to tight percussion pocket for vocal or solo focus."),
    };

    public static readonly BandmatePreset[] BandmatePresets =
    {
        new("70s-funk", "70s Funk", "bass+drums", true, true, false, "1970s dry studio funk rhythm section, tight pocket snare, syncopated slap bass", "Funk"),
        new("gentle-rain", "Gentle Rain", "other", false, false, true, "Warm felt piano and soft ambient tape pad over gentle rain texture", "Ambient"),
        new("basic-rock-kit", "Basic Rock Kit", "drums", true, false, false, "Punchy studio acoustic rock drum kit, live room overheads, crisp kick and snare", "Rock"),
        new("hazy-lofi-guitar", "Hazy Lo-Fi Guitar", "drums+other", true, false, true, "Dusty lo-fi boom bap drums with warm vinyl chorus jazz guitar chords", "Electronic"),
        new("plucked-upright", "Plucked Upright", "bass", false, true, false, "Warm woody plucked acoustic upright double bass, intimate close mic", "Jazz"),
        new("folksy-acoustic-guitar", "Folksy Acoustic Guitar", "other", false, false, true, "Warm vintage acoustic folk guitar fingerpicking, wooden studio room", "Acoustic"),
        new("indie-disco-guitar", "Indie Disco Guitar", "full", true, true, true, "Four-on-the-floor indie disco groove, funky octave bass and shimmering guitar", "Funk"),
        new("resonant-bow", "Resonant Bow", "bass+other", false, true, true, "Expressive bowed cello and deep upright bass drones, cinematic chamber warmth", "Ambient"),
        new("hypernormal", "Hypernormal", "full", true, true, true, "Crisp modern electronic art-pop rhythm section with analog poly synth arps", "Electronic"),
        new("djembe-dunun", "Djembe & Dunun", "drums", true, false, false, "Organic West African djembe and dunun hand percussion ensemble, live groove", "Percussion"),
        new("jig-fiddle-drum", "Jig Fiddle & Drum", "drums+other", true, false, true, "Energetic acoustic fiddle and bodhran frame drum session", "Acoustic"),
        new("rainy-day-chillhop", "Rainy Day Chillhop", "full", true, true, true, "Laid-back rainy day chillhop with Rhodes electric piano, muted bass and brushed snare", "Electronic"),
        new("fretless-fusion-bass", "Fretless Fusion Bass", "bass", false, true, false, "Singing fretless electric bass jazz-fusion lines with subtle chorus", "Jazz"),
        new("strung-out", "Strung Out", "other", false, false, true, "Lush indie chamber strings and tremolo electric guitar swells", "Ambient"),
        new("outrun-synthwave-pulse", "Outrun Synthwave Pulse", "full", true, true, true, "1980s outrun synthwave, gated reverb drums, rolling analog sawtooth bass, Juno pads", "Electronic"),
        new("miami-terrace-house", "Miami Terrace House", "bass+drums", true, true, false, "Sunrise Miami terrace house groove, warm 909 hats, rolling sub-bassline, subtle congas", "Electronic"),
        new("berlin-minimal-techno", "Berlin Minimal Techno", "bass+drums", true, true, false, "Hypnotic Berlin minimal techno, punchy sub kick, dubby rimshots and modular rumble", "Electronic"),
        new("deep-detroit-chords", "Deep Detroit Chords", "other", false, false, true, "Deep Detroit house dub synth chords with tape delay and warm analog filter motion", "Electronic"),
        new("uk-garage-2step", "UK Garage 2-Step", "bass+drums", true, true, false, "Swung London UK garage 2-step drums with warm Reese sub-bass", "Electronic"),
        new("liquid-dnb-rollers", "Liquid DnB Rollers", "full", true, true, true, "Fast liquid drum and bass breakbeats, smooth sub-bass and lush atmospheric pads", "Electronic"),
        new("afro-house-perc", "Afro House Percussion", "drums", true, false, false, "Driving Afro house shakers, log drums, talking drum fills and tight kick", "Percussion"),
        new("acid-303-baseline", "Acid 303 Bassline", "bass", false, true, false, "Resonant squelchy 303 acid synth bassline locked to club tempo", "Electronic"),
        new("french-touch-filter", "French Touch Filter", "full", true, true, true, "Filtered French house disco bass, crisp 909 clap and phaser Rhodes stabs", "Funk"),
        new("dub-techno-echo", "Dub Techno Echo", "bass+other", false, true, true, "Deep dub techno sub-bass with cavernous tape-delayed minor synth stabs", "Ambient"),
        new("neo-soul-pocket", "Neo-Soul Pocket", "full", true, true, true, "Unquantized Dilla-style neo-soul drum pocket, fat P-bass and warm Wurlitzer chords", "Funk"),
        new("motown-rhythm-section", "Motown Rhythm Section", "bass+drums", true, true, false, "Classic 1960s Motown tambourine snare groove and melodic flatwound Precision bass", "Funk"),
        new("boombap-mpc-crate", "Boom Bap MPC Crate", "bass+drums", true, true, false, "Dusty 90s MPC boom bap drums with warm filtered jazz bassline", "Funk"),
        new("modern-trap-808", "Modern Trap 808", "bass+drums", true, true, false, "Crisp hi-hat rolls, snappy clap and clean tuned 808 sub slides", "Electronic"),
        new("bossa-nova-brushed", "Bossa Nova Brushed", "full", true, true, true, "Rio bossa nova brushed snare, nylon guitar comping and warm acoustic bass", "Jazz"),
        new("midnight-jazz-trio", "Midnight Jazz Trio", "full", true, true, true, "Late-night jazz club trio, ride cymbal swing, walking upright bass and Rhodes comping", "Jazz"),
        new("latin-jazz-clave", "Latin Jazz Clave", "bass+drums", true, true, false, "Afro-Cuban tumbao bass and timbales with crisp clave and congas", "Percussion"),
        new("reggae-one-drop", "Reggae One-Drop", "full", true, true, true, "Roots reggae one-drop rimshot groove, heavy sub-bass and spring-reverb organ skank", "Funk"),
        new("afrobeat-lagos-horns", "Afrobeat Lagos Groove", "full", true, true, true, "Polyrhythmic Lagos Afrobeat drum kit, hypnotic bass and punchy brass stabs", "Percussion"),
        new("indie-folk-unplugged", "Clean Acoustic Unplugged", "bass+drums", true, true, false, "Warm brushed acoustic drums and woody upright bass locked to an intimate indie folk session", "Acoustic"),
        new("americana-railroad", "Americana Railroad", "full", true, true, true, "Train-beat brushed snare, upright bass and warm pedal steel guitar swells", "Acoustic"),
        new("shoegaze-wall", "Shoegaze Reverb Wall", "drums+other", true, false, true, "Dreamy shoegaze reverse-reverb guitar wash with driving live acoustic drums", "Rock"),
        new("post-punk-motorik", "Post-Punk Motorik", "bass+drums", true, true, false, "Driving Krautrock motorik beat with chorus-drenched post-punk picked bass", "Rock"),
        new("garage-rock-trio", "Garage Rock Trio", "bass+drums", true, true, false, "Raw tape-saturated garage rock drums and overdriven tube bass", "Rock"),
        new("prog-odd-meter", "Prog Fusion Kit", "bass+drums", true, true, false, "Articulate progressive rock drums and tight picked bass following complex accents", "Rock"),
        new("nordic-piano-pad", "Nordic Felt Piano", "other", false, false, true, "Intimate Nordic felt piano harmonics with subtle analog string shimmer", "Ambient"),
        new("modular-buchla-bloom", "Modular Buchla Bloom", "other", false, false, true, "Organic West Coast modular synth plucks and warm stereo tape echoes", "Ambient"),
        new("cumbia-psych-perc", "Psych Cumbia Groove", "bass+drums", true, true, false, "Psychedelic cumbia guiro, congas and bouncing vintage electric bass", "Percussion"),
        new("disco-strings-brass", "Disco Strings & Brass", "other", false, false, true, "Lush Philadelphia-style disco string runs and tight studio horn hits", "Funk"),
        new("club-vocal-chops", "House Organ & Pads", "other", false, false, true, "Classic M1 house organ chords with airy atmospheric synth pads", "Electronic"),
    };

    public static readonly SoundScryptPreset[] SoundScryptPresets =
    {
        new("miami-sunrise-house", "Miami Sunrise House", "Melodic House", 124, "F#", "minor", "Hybrid Stack",
"""
// SoundScrypt by Agent One — Miami Sunrise House (124 BPM, F# minor)
setcpm(124 / 4)
stack(
  s("bd*4").gain(0.95),
  s("~ cp ~ cp").room(0.25),
  s("hh*8").gain("0.35 0.65 0.45 0.8"),
  note("f#2 ~ f#2 a2 b2 ~ c#3 a2").s("supersaw").lpf(900).decay(0.25),
  chord("<F#m9 Dmaj7 Bm7 C#m7>").voicing().s("piano").room(0.45).gain(0.6)
)
"""),
        new("berlin-sub-hypnosis", "Berlin Sub Hypnosis", "Minimal Techno", 132, "C", "minor", "FM Synth",
"""
// SoundScrypt by Agent One — Berlin Sub Hypnosis (132 BPM, C minor)
setcpm(132 / 4)
stack(
  s("bd*4").gain(1.0),
  s("~ oh ~ oh").gain(0.55),
  s("~ ~ rim ~").delay(0.35),
  note("c2 c2 eb2 c2 g1 c2 f2 eb2").s("fm").lpf(sine.range(320, 1400).slow(4))
)
"""),
        new("late-night-rhodes", "Late-Night Piano Sketch", "Neo-Soul / Chillhop", 88, "Eb", "dorian", "Grand Piano",
"""
// SoundScrypt by Agent One — Late-Night Piano Sketch (88 BPM, Eb dorian)
setcpm(88 / 4)
stack(
  s("bd ~ ~ bd ~ ~ bd ~").gain(0.85),
  s("~ ~ sd ~ ~ ~ sd ~").room(0.2),
  chord("<Ebm9 Ab13 Fm7 Bb7>").voicing().s("piano").gain(0.75).room(0.5),
  note("eb2 ~ bb1 ~ ab1 ~ f1 ~").s("additive").lpf(600)
)
"""),
        new("analog-synthwave-drive", "Analog Synthwave Drive", "Synthwave", 112, "A", "minor", "Supersaw",
"""
// SoundScrypt by Agent One — Analog Synthwave Drive (112 BPM, A minor)
setcpm(112 / 4)
stack(
  s("bd ~ sd ~ bd bd sd ~").room(0.4),
  note("a1*8 f1*8 c2*8 g1*8").s("supersaw").lpf(750),
  note("a4 c5 e5 g5 e5 c5").s("supersaw").delay(0.4).gain(0.5)
)
"""),
        new("ukg-swing-pocket", "2-Step Swing Pocket", "UK Garage", 130, "G", "minor", "Drum Kit",
"""
// SoundScrypt by Agent One — 2-Step Swing Pocket (130 BPM, G minor)
setcpm(130 / 4)
stack(
  s("bd ~ ~ bd ~ ~ ~ ~").swing(0.18),
  s("~ ~ cp ~ ~ ~ cp ~").swing(0.18),
  s("hh*8").swing(0.22).gain(0.45),
  note("g1 ~ ~ bb1 c2 ~ f1 ~").s("fm").lpf(550)
)
"""),
        new("ambient-tape-bloom", "Ambient Tape Bloom", "Ambient", 74, "D", "major", "Additive",
"""
// SoundScrypt by Agent One — Ambient Tape Bloom (74 BPM, D major)
setcpm(74 / 4)
stack(
  chord("<Dmaj9 Gmaj7 Bm9 Asus4>").voicing().s("additive").slow(2).room(0.85),
  note("d4 f#4 a4 e5 a4 f#4").s("piano").slow(2).delay(0.6).gain(0.45)
)
"""),
    };

    public static string DataDir()
    {
        var dir = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
            "agent-daw");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public static string RecordingsDir()
    {
        var dir = Path.Combine(DataDir(), "recordings");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public static string SoundScryptExportsDir()
    {
        var dir = Path.Combine(DataDir(), "soundscrypt-exports");
        Directory.CreateDirectory(dir);
        return dir;
    }

    public static (bool LiveJamCapable, string Badge, string Detail) DetectHardware()
    {
        bool arm64 = RuntimeInformation.OSArchitecture == Architecture.Arm64;
        if (OperatingSystem.IsMacOS() && arm64)
            return (true, "Apple Silicon · Live Jam + Offline Stems", "Turbo 4-Bit / Studio 8-Bit MLX ready for 48 kHz real-time Live Jam.");
        return (false, $"{RuntimeInformation.OSArchitecture} · Offline Stem Accompaniment",
            "Live 48 kHz streaming requires Apple Silicon M2+ / Pro / Max; Offline Stem Accompaniment & full studio preview run right here on this Mac.");
    }

    public static BandmateStudioConfig LoadBandmate()
    {
        var path = Path.Combine(DataDir(), "ai-bandmate.json");
        try
        {
            if (File.Exists(path))
                return JsonSerializer.Deserialize<BandmateStudioConfig>(File.ReadAllText(path)) ?? new BandmateStudioConfig();
        }
        catch { }
        return new BandmateStudioConfig();
    }

    public static void SaveBandmate(BandmateStudioConfig cfg)
    {
        try
        {
            var path = Path.Combine(DataDir(), "ai-bandmate.json");
            File.WriteAllText(path, JsonSerializer.Serialize(cfg, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch { }
    }

    public static SoundScryptConfig LoadSoundScrypt()
    {
        var path = Path.Combine(DataDir(), "soundscrypt.json");
        try
        {
            if (File.Exists(path))
                return JsonSerializer.Deserialize<SoundScryptConfig>(File.ReadAllText(path)) ?? new SoundScryptConfig();
        }
        catch { }
        return new SoundScryptConfig();
    }

    public static void SaveSoundScrypt(SoundScryptConfig cfg)
    {
        try
        {
            var path = Path.Combine(DataDir(), "soundscrypt.json");
            File.WriteAllText(path, JsonSerializer.Serialize(cfg, new JsonSerializerOptions { WriteIndented = true }));
        }
        catch { }
    }

    /// <summary>Synthesizes a real 48 kHz 16-bit stereo PCM WAV musical sketch so Bounce & Play produce real audio immediately.</summary>
    public static string RenderMusicalWav(string outputPath, int bpm, string key, string voiceBank, double durationSeconds = 4.0)
    {
        const int sr = 48_000;
        int totalFrames = Math.Max(sr, (int)(sr * durationSeconds));
        var pcm = new short[totalFrames * 2];
        double rootHz = key switch
        {
            "C" => 130.81, "C#" => 138.59, "D" => 146.83, "Eb" => 155.56, "E" => 164.81,
            "F" => 174.61, "F#" => 185.00, "G" => 196.00, "Ab" => 207.65, "A" => 220.00,
            "Bb" => 233.08, "B" => 246.94, _ => 185.00,
        };
        double beatSec = 60.0 / Math.Clamp(bpm, 40, 220);
        double[] chordRatios = { 1.0, 1.1892, 1.4983, 1.7818 }; // minor 7th voicing

        for (int i = 0; i < totalFrames; i++)
        {
            double t = i / (double)sr;
            double beatPos = (t % beatSec) / beatSec;
            int step = (int)(t / (beatSec * 0.5)) % 8;

            // Punchy four-on-the-floor / pocket kick
            double kickEnv = Math.Exp(-beatPos * 14.0);
            double kickFreq = 50.0 + 95.0 * Math.Exp(-beatPos * 28.0);
            double kick = Math.Sin(2.0 * Math.PI * kickFreq * (t % beatSec)) * kickEnv * 0.42;

            // Warm synth / chord layer depending on voice bank
            double chord = 0;
            double noteEnv = Math.Exp(-((t % (beatSec * 0.5)) / (beatSec * 0.5)) * 3.5);
            double stepMul = step switch { 0 => 1.0, 2 => 1.1892, 4 => 1.3348, 6 => 1.4983, _ => 1.0 };
            for (int c = 0; c < chordRatios.Length; c++)
            {
                double f = rootHz * chordRatios[c] * (voiceBank == "FM Synth" ? stepMul : 1.0);
                double ph = 2.0 * Math.PI * f * t;
                double sig = voiceBank switch
                {
                    "Supersaw" => (Math.Sin(ph) + 0.5 * Math.Sin(ph * 2.005) + 0.33 * Math.Sin(ph * 2.995)) * 0.45,
                    "FM Synth" => Math.Sin(ph + 1.8 * Math.Sin(ph * 2.0)) * 0.65,
                    "Additive" => (Math.Sin(ph) + 0.4 * Math.Sin(ph * 3.0) + 0.2 * Math.Sin(ph * 5.0)) * 0.5,
                    _ => Math.Sin(ph) * 0.65 + Math.Sin(ph * 2.0) * 0.25,
                };
                chord += sig;
            }
            chord = (chord / chordRatios.Length) * (0.28 + 0.16 * noteEnv);

            double stereoSpread = Math.Sin(2.0 * Math.PI * 0.25 * t) * 0.08;
            double l = Math.Clamp(kick + chord * (1.0 - stereoSpread), -0.95, 0.95);
            double r = Math.Clamp(kick + chord * (1.0 + stereoSpread), -0.95, 0.95);
            pcm[i * 2] = (short)(l * 32767.0);
            pcm[i * 2 + 1] = (short)(r * 32767.0);
        }

        Directory.CreateDirectory(Path.GetDirectoryName(outputPath)!);
        using var fs = File.Create(outputPath);
        using var bw = new BinaryWriter(fs);
        int dataBytes = pcm.Length * 2;
        bw.Write("RIFF"u8);
        bw.Write(36 + dataBytes);
        bw.Write("WAVE"u8);
        bw.Write("fmt "u8);
        bw.Write(16);
        bw.Write((short)1); // PCM
        bw.Write((short)2); // Stereo
        bw.Write(sr);
        bw.Write(sr * 4);
        bw.Write((short)4);
        bw.Write((short)16);
        bw.Write("data"u8);
        bw.Write(dataBytes);
        foreach (short s in pcm) bw.Write(s);
        return outputPath;
    }
}
