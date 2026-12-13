// SPDX-License-Identifier: AGPL-3.0-only
// Local Bring-Your-Own-ROM (BYO-ROM) Chip Vault for AGENT DAW.
// Stores user-dropped .bin/.rom/.zip EPROM dumps strictly locally under NotaPaths.SubDir("ChipVault"),
// ships zero copyrighted manufacturer ROMs, and provides 100% original CC0 Virtual EPROM starter chips.
// [impl->req~ao-dec-1237~1] [impl->req~ao-dec-1238~1]

using System;
using System.Collections.Generic;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Nota.Infrastructure;

namespace Nota.App;

public sealed record ChipBandmateEraHint(
    string EraLabel,
    string StylePrompt,
    string OfficialPresetId,
    string[] CompanionRoles,
    string Note);

public sealed record ChipVaultEntry(
    string Id,
    string Name,
    string SourceFile,
    bool BuiltIn,
    string License,
    string Category,      // "drum-eprom" | "wave-eprom" | "dsp-firmware" | "patch-rom" | "databend-raw"
    string Format,        // "mulaw8" | "u8" | "i8" | "pcm12" | "firmware"
    int FormatCode,       // 0=mulaw8, 1=u8, 2=i8, 3=pcm12
    int ByteLength,
    string Sha256,
    string Crc32,
    int Slices,
    int RecommendedClockHz,
    string? EmulatorEngine, // e.g. "gearmulator:osirus", "gearmulator:je8086", "gearmulator:vavra", "munt:mt32", null
    string HardwareFamily,
    ChipBandmateEraHint BandmateHint,
    string ImportedAtUtc);

public sealed class ChipVaultService
{
    public const int MaxImportBytes = 4 * 1024 * 1024; // 4 MB safety cap per EPROM/zip upload
    private const int MaxZipExtractedBytes = 4 * 1024 * 1024;

    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        WriteIndented = true,
    };

    private readonly string _vaultDir;
    private readonly string _manifestPath;
    private readonly object _lock = new();
    private readonly List<ChipVaultEntry> _builtIns;
    private readonly Dictionary<string, byte[]> _builtInBytes = new(StringComparer.OrdinalIgnoreCase);

    public ChipVaultService(string? customVaultDir = null)
    {
        _vaultDir = customVaultDir ?? NotaPaths.SubDir("ChipVault");
        _manifestPath = Path.Combine(_vaultDir, "chip-vault-manifest.json");
        _builtIns = BuildStarterChips();
    }

    public string VaultDirectory => _vaultDir;

    public IReadOnlyList<ChipVaultEntry> ListAll()
    {
        lock (_lock)
        {
            var userEntries = LoadUserManifestUnlocked();
            var combined = new List<ChipVaultEntry>(_builtIns.Count + userEntries.Count);
            combined.AddRange(_builtIns);
            combined.AddRange(userEntries);
            return combined;
        }
    }

    public ChipVaultEntry? FindById(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        return ListAll().FirstOrDefault(e => string.Equals(e.Id, id, StringComparison.OrdinalIgnoreCase));
    }

    public byte[]? ReadRawBytes(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return null;
        if (_builtInBytes.TryGetValue(id, out var builtIn))
            return builtIn;

        lock (_lock)
        {
            var entry = LoadUserManifestUnlocked()
                .FirstOrDefault(e => string.Equals(e.Id, id, StringComparison.OrdinalIgnoreCase));
            if (entry is null) return null;
            var path = Path.Combine(_vaultDir, $"{entry.Id}.bin");
            return File.Exists(path) ? File.ReadAllBytes(path) : null;
        }
    }

    public bool DeleteUserChip(string id)
    {
        if (string.IsNullOrWhiteSpace(id)) return false;
        if (_builtInBytes.ContainsKey(id)) return false; // Never delete built-in CC0 starters

        lock (_lock)
        {
            var list = LoadUserManifestUnlocked();
            var idx = list.FindIndex(e => string.Equals(e.Id, id, StringComparison.OrdinalIgnoreCase));
            if (idx < 0) return false;
            var removed = list[idx];
            list.RemoveAt(idx);
            SaveUserManifestUnlocked(list);
            var binPath = Path.Combine(_vaultDir, $"{removed.Id}.bin");
            if (File.Exists(binPath))
            {
                try { File.Delete(binPath); } catch { }
            }
            return true;
        }
    }

    public (bool Ok, string? Error, List<ChipVaultEntry> Imported) ImportPayload(string filename, byte[] rawBytes)
    {
        if (rawBytes is null || rawBytes.Length == 0)
            return (false, "Empty file.", new List<ChipVaultEntry>());
        if (rawBytes.Length > MaxImportBytes)
            return (false, $"File exceeds {MaxImportBytes / (1024 * 1024)} MB safety limit.", new List<ChipVaultEntry>());

        var safeSource = SanitizeFileName(string.IsNullOrWhiteSpace(filename) ? "custom-chip.bin" : filename);
        var ext = Path.GetExtension(safeSource).ToLowerInvariant();
        var extractedFiles = new List<(string Name, byte[] Bytes)>();

        if (ext == ".zip" || (rawBytes.Length >= 4 && rawBytes[0] == 0x50 && rawBytes[1] == 0x4B && rawBytes[2] == 0x03 && rawBytes[3] == 0x04))
        {
            try
            {
                using var ms = new MemoryStream(rawBytes, writable: false);
                using var archive = new ZipArchive(ms, ZipArchiveMode.Read, leaveOpen: false);
                long extractedTotal = 0;
                foreach (var entry in archive.Entries)
                {
                    if (string.IsNullOrEmpty(entry.Name)) continue;
                    var innerExt = Path.GetExtension(entry.Name).ToLowerInvariant();
                    if (innerExt is not (".bin" or ".rom" or ".epm" or ".ic" or ".syx" or ".u1" or ".u2" or ".u3" or ".raw" or ""))
                        continue;
                    if (entry.Length <= 0 || entry.Length > MaxZipExtractedBytes) continue;
                    extractedTotal += entry.Length;
                    if (extractedTotal > MaxZipExtractedBytes) break;

                    using var es = entry.Open();
                    using var outMs = new MemoryStream();
                    es.CopyTo(outMs);
                    var bytes = outMs.ToArray();
                    if (bytes.Length >= 64)
                    {
                        var label = $"{Path.GetFileNameWithoutExtension(safeSource)} / {SanitizeFileName(entry.Name)}";
                        extractedFiles.Add((label, bytes));
                    }
                    if (extractedFiles.Count >= 16) break;
                }
            }
            catch (Exception ex)
            {
                return (false, $"Could not unpack ZIP archive: {ex.Message}", new List<ChipVaultEntry>());
            }

            if (extractedFiles.Count == 0)
                return (false, "No readable .bin/.rom EPROM images found inside ZIP.", new List<ChipVaultEntry>());
        }
        else
        {
            extractedFiles.Add((safeSource, rawBytes));
        }

        var imported = new List<ChipVaultEntry>();
        lock (_lock)
        {
            Directory.CreateDirectory(_vaultDir);
            var list = LoadUserManifestUnlocked();
            foreach (var (name, data) in extractedFiles)
            {
                var sha = ComputeSha256Hex(data);
                var existing = list.FirstOrDefault(e => string.Equals(e.Sha256, sha, StringComparison.OrdinalIgnoreCase));
                if (existing is not null)
                {
                    imported.Add(existing);
                    continue;
                }

                var entry = ClassifyChip(name, data, sha);
                var binPath = Path.Combine(_vaultDir, $"{entry.Id}.bin");
                File.WriteAllBytes(binPath, data);
                list.Add(entry);
                imported.Add(entry);
            }
            SaveUserManifestUnlocked(list);
        }

        return (true, null, imported);
    }

    public static ChipVaultEntry ClassifyChip(string sourceName, byte[] data, string? precomputedSha = null)
    {
        var sha = precomputedSha ?? ComputeSha256Hex(data);
        var crc = ComputeCrc32Hex(data);
        var low = sourceName.ToLowerInvariant();
        var slug = MakeSlug(Path.GetFileNameWithoutExtension(sourceName));
        var id = $"user-{slug}-{sha[..8]}";

        // 1. Hardware DSP Synth / FX Firmware detection (BYO-ROM for optional GPLv3 Gearmulator / munt)
        if (MatchesAny(low, "virus", "osirus", "ostirus"))
        {
            var isTi = low.Contains("ti");
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 44100,
                isTi ? "gearmulator:ostirus" : "gearmulator:osirus", "Access Virus (Motorola DSP56300)",
                new ChipBandmateEraHint("2000s Berlin Trance & Melodic Techno", "2000s Berlin melodic techno driving bass and crisp club drums", "bass_drums_other_015", new[] { "drums", "bass" }, "Bandmate locks to Drums + Bass so your Virus lead/pad owns the harmonic space."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "jp8000", "jp-8000", "jp8080", "je8086"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 44100,
                "gearmulator:je8086", "Roland JP-8000 / JP-8080 Supersaw",
                new ChipBandmateEraHint("1997 Supersaw Trance & French House", "late 90s euphoric trance and French house groove with punchy bass", "bass_drums_029", new[] { "drums", "bass" }, "Bandmate drives tight 90s club rhythm while JP-8000 supersaws soar on top."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "microq", "micro-q", "waldorf_q", "vavra"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 44100,
                "gearmulator:vavra", "Waldorf microQ / Q",
                new ChipBandmateEraHint("2000s German Electronica & Electro", "crisp German minimal electronica with rubbery bassline", "bass_drums_other_015", new[] { "drums", "bass" }, "Use Bandmate Drums + Bass against Waldorf wavetable/VA textures."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "microwave", "xenia"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 44100,
                "gearmulator:xenia", "Waldorf Microwave II / XT",
                new ChipBandmateEraHint("1998 Metallic Wavetable & IDM", "late 90s hypnotic IDM and dub techno rhythm section", "bass_drums_other_001", new[] { "drums", "bass" }, "Bandmate lays deep dub-techno pocket under Microwave wavetable sweeps."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "nord", "clavia", "nodal"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 44100,
                "gearmulator:nodalred2x", "Clavia Nord Lead / Rack 2x",
                new ChipBandmateEraHint("Late 90s Electro-Pop & House", "punchy late 90s indie electronic groove with warm bass", "bass_drums_other_043", new[] { "drums", "bass" }, "Bandmate locks Drums + Bass to frame biting Nord VA leads."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "jd990", "jd-990", "jd800", "d-50", "d50", "mt32", "mt-32", "sc-88", "sc88"))
        {
            var eng = MatchesAny(low, "mt32", "mt-32") ? "munt:mt32" : "gearmulator:jade";
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 32000,
                eng, "Roland LA / JV / JD Digital Synth",
                new ChipBandmateEraHint("Late 80s / Early 90s Synth-Pop & Ambient", "lush 90s city pop and cinematic synthwave rhythm section", "bass_drums_other_027", new[] { "drums", "bass" }, "Bandmate adds warm bass and pocket drums under classic Roland digital pads."),
                DateTime.UtcNow.ToString("O"));
        }
        if (MatchesAny(low, "lexicon", "pcm70", "pcm80", "pcm90", "eventide", "h3000", "spx90"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "dsp-firmware", "firmware", 1, data.Length, sha, crc, 8, 32000,
                "dsp-fx:reference", "Classic Studio FX Processor Firmware (Databend-Ready)",
                new ChipBandmateEraHint("80s/90s Studio Dub & Shimmer", "spacious dub house and atmospheric studio groove", "bass_drums_other_001", new[] { "drums", "bass", "other" }, "Inspect FX firmware as raw glitch wavetables in A1-ROMWT while Bandmate jams."),
                DateTime.UtcNow.ToString("O"));
        }

        // 2. Vintage Drum Machine EPROMs (µ-law / 8-bit / 12-bit PCM)
        if (MatchesAny(low, "dmx", "linn", "lm1", "lm2", "drumtraks", "sp12", "sp-12", "tr-707", "tr707", "tr-727", "tr909", "rx11", "rx15", "rz1", "bohm", "simmons", "drum", "perc", "kit"))
        {
            var is12Bit = MatchesAny(low, "sp12", "sp-12", "mpc60", "s900", "s950");
            var clock = is12Bit ? 26040 : MatchesAny(low, "linn", "dmx") ? 28000 : 25000;
            var family = MatchesAny(low, "dmx") ? "Oberheim DMX (8-bit µ-Law EPROM)"
                : MatchesAny(low, "linn", "lm1", "lm2") ? "LinnDrum / LM-1 (8-bit µ-Law EPROM)"
                : MatchesAny(low, "sp12", "sp-12") ? "E-mu SP-12 (12-bit 26 kHz EPROM)"
                : MatchesAny(low, "drumtraks") ? "Sequential Drumtraks (8-bit EPROM)"
                : "Vintage Drum Machine EPROM";
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "drum-eprom", is12Bit ? "pcm12" : "mulaw8", is12Bit ? 3 : 0, data.Length, sha, crc, 8, clock,
                null, family,
                new ChipBandmateEraHint("1981–1986 Electro Funk & Golden-Era Hip-Hop", "1980s analog electro funk slap bass and Rhodes chords without extra drums", "bass_drums_023", new[] { "bass", "other" }, "Bandmate locks to Bass + Other so your authentic EPROM drum machine owns the beat."),
                DateTime.UtcNow.ToString("O"));
        }

        // 3. Vintage Wavetable / Wave ROMs (Ensoniq ESQ-1/SQ-80, PPG, Casio MT/SK, Korg DW)
        if (MatchesAny(low, "wav", "wave", "ppg", "esq", "sq80", "vfx", "dw8000", "kawai", "casio", "sk5", "mt-540", "sound_rom"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "wave-eprom", "u8", 1, data.Length, sha, crc, 8, 31250,
                null, "8-bit Digital Wavetable / Wave ROM",
                new ChipBandmateEraHint("1985 Digital Hybrid Wave & Coldwave", "80s outrun synthwave gated drums and pulsing analog bass", "bass_drums_029", new[] { "drums", "bass" }, "Sweep raw 8-bit wave frames in A1-ROMWT while Bandmate locks to Drums + Bass."),
                DateTime.UtcNow.ToString("O"));
        }

        // 4. Patch / Voice ROMs (DX7, Prophet, Matrix)
        if (MatchesAny(low, "dx7", "tx81", "voice", "patch", "syx", "prophet", "matrix"))
        {
            return new ChipVaultEntry(
                id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
                "patch-rom", "u8", 1, data.Length, sha, crc, 8, 32000,
                null, "Vintage Voice / Patch Bank ROM",
                new ChipBandmateEraHint("1983 FM Pop & Midnight Soul", "warm 80s Wurlitzer soul and tight funk drums", "bass_drums_other_044", new[] { "drums", "bass" }, "Audition FM textures or scan the raw voice bytes in A1-ROMWT + SoundScrypt."),
                DateTime.UtcNow.ToString("O"));
        }

        // 5. Universal Fallback: Raw Binary Circuit-Bend / Databend ROM (ANY .bin works!)
        return new ChipVaultEntry(
            id, CleanDisplayName(sourceName), sourceName, false, "User BYO-ROM (Local Only)",
            "databend-raw", "u8", 1, data.Length, sha, crc, 8, 22050,
            null, "Raw Hardware EPROM (Databend / Glitch Wavetable Mode)",
            new ChipBandmateEraHint("Experimental Glitch Techno & Circuit-Bent Modular", "dark Berlin progressive techno rhythm section with hypnotic sub bass", "bass_drums_other_015", new[] { "drums", "bass" }, "Any OS or firmware chip becomes an instant glitch wavetable in A1-ROMWT and SoundScrypt."),
            DateTime.UtcNow.ToString("O"));
    }

    private List<ChipVaultEntry> BuildStarterChips()
    {
        var list = new List<ChipVaultEntry>();

        // Starter 1: CC0 8-bit µ-Law Electro Drum Kit (32 KB — 27C256 size)
        var dmxBytes = SynthesizeCc0DrumChip(seed: 0xC001_D404, punch: 1.0);
        RegisterStarter(list, "a1-electro-dmx-cc0", "A1-81 Electro µ-Law Kit (CC0 Starter)",
            "drum-eprom", "mulaw8", 0, 26040, "Agent One CC0 Virtual EPROM (27C256)",
            new ChipBandmateEraHint("1981 Electro Funk & Classic Hip-Hop", "1980s analog electro funk bass and glassy synth stabs, no drums", "bass_drums_023", new[] { "bass", "other" }, "Bandmate plays Bass + Other while A1-EPROM drives crunchy 8-bit µ-law drums."),
            dmxBytes);

        // Starter 2: CC0 12-bit Boom-Bap Grit Drum Kit (32 KB)
        var spBytes = SynthesizeCc0DrumChip(seed: 0x5912_B00B, punch: 1.25);
        RegisterStarter(list, "a1-sp12-grit-cc0", "A1-85 12-Bit Dusty Drum Chip (CC0 Starter)",
            "drum-eprom", "mulaw8", 0, 22050, "Agent One CC0 Virtual EPROM (12-Bit Grit)",
            new ChipBandmateEraHint("1985 Golden-Era Boom Bap & Soul", "dusty jazz Rhodes chords and warm upright bassline, no drums", "bass_drums_other_009", new[] { "bass", "other" }, "Slow A1-EPROM clock below 14 kHz for authentic pitched-down SP aliasing."),
            spBytes);

        // Starter 3: CC0 PPG/ESQ-1 Style 64-Frame Digital Wave ROM (16 KB)
        var waveBytes = SynthesizeCc0WaveChip(harmonicTilt: 1.0);
        RegisterStarter(list, "a1-ppg-wave-cc0", "A1-84 PPG/Hybrid Wave ROM (CC0 Starter)",
            "wave-eprom", "u8", 1, 31250, "Agent One CC0 Virtual Wave EPROM (64 Frames)",
            new ChipBandmateEraHint("1984 Hybrid Digital Wave & Synthwave", "driving 80s synthwave gated drums and pulsing octave bass", "bass_drums_029", new[] { "drums", "bass" }, "Patch LFO to Page Scan in A1-ROMWT for classic glassy digital wave sweeps."),
            waveBytes);

        // Starter 4: CC0 Circuit-Bent Glitch Firmware ROM (16 KB)
        var glitchBytes = SynthesizeCc0GlitchChip();
        RegisterStarter(list, "a1-glitch-os-cc0", "A1-99 Databend Glitch OS Chip (CC0 Starter)",
            "databend-raw", "u8", 1, 18000, "Agent One CC0 Synthetic Firmware Databend ROM",
            new ChipBandmateEraHint("Berlin Industrial & Glitch Techno", "hypnotic Berlin techno drums and acid 303 sub bass", "bass_drums_other_015", new[] { "drums", "bass" }, "Modulate Address Bend in A1-ROMWT or SoundScrypt rom().bend() for metallic rhythms."),
            glitchBytes);

        // Starter 5: CC0 Metallic FM & Bell Wave ROM (16 KB)
        var fmBytes = SynthesizeCc0WaveChip(harmonicTilt: 2.35);
        RegisterStarter(list, "a1-fm-bell-cc0", "A1-83 FM Glass & Bell ROM (CC0 Starter)",
            "wave-eprom", "u8", 1, 32000, "Agent One CC0 FM Spectral Wave EPROM",
            new ChipBandmateEraHint("1983 FM City Pop & Ambient", "pastel 80s city pop rhythm section with groovy fretless bass", "bass_drums_other_027", new[] { "drums", "bass" }, "Use with A1-ROMWT + Shimmer FDN Reverb for instant 80s digital bell pads."),
            fmBytes);

        return list;
    }

    private void RegisterStarter(
        List<ChipVaultEntry> list,
        string id,
        string name,
        string category,
        string format,
        int formatCode,
        int clockHz,
        string family,
        ChipBandmateEraHint hint,
        byte[] bytes)
    {
        _builtInBytes[id] = bytes;
        list.Add(new ChipVaultEntry(
            id, name, $"{id}.bin", true, "CC0-1.0 (Original Agent One Virtual EPROM)",
            category, format, formatCode, bytes.Length, ComputeSha256Hex(bytes), ComputeCrc32Hex(bytes),
            8, clockHz, null, family, hint, "2026-12-13T00:00:00Z"));
    }

    private static byte EncodeMuLaw(double sample)
    {
        var clamped = Math.Clamp(sample, -1.0, 1.0);
        byte sign = clamped < 0 ? (byte)0x80 : (byte)0x00;
        int mag = (int)(Math.Abs(clamped) * 32635.0) + 0x84;
        if (mag > 32767) mag = 32767;
        byte exp = 7;
        int mask = 0x4000;
        while (exp > 0 && (mag & mask) == 0) { exp--; mask >>= 1; }
        byte mant = (byte)((mag >> (exp + 3)) & 0x0F);
        return (byte)~(sign | (exp << 4) | mant);
    }

    private static byte[] SynthesizeCc0DrumChip(uint seed, double punch)
    {
        const int sliceLen = 4096;
        var bytes = new byte[sliceLen * 8];
        uint state = seed == 0 ? 1u : seed;
        double NextNoise()
        {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            return ((state & 0xFFFF) / 32768.0) - 1.0;
        }
        const double sr = 26040.0;
        const double twoPi = Math.PI * 2.0;

        // 0: Kick
        double ph = 0;
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            ph += (45.0 + 195.0 * punch * Math.Exp(-t * 40.0)) / sr;
            double click = i < 24 ? (1.0 - i / 24.0) * 0.55 : 0.0;
            bytes[i] = EncodeMuLaw(Math.Tanh((Math.Sin(ph * twoPi) * Math.Exp(-t * 14.0) * 1.15 * punch) + click));
        }
        // 1: Snare
        ph = 0;
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            ph += (185.0 + 65.0 * Math.Exp(-t * 50.0)) / sr;
            double s = Math.Sin(ph * twoPi) * Math.Exp(-t * 21.0) * 0.65 + NextNoise() * Math.Exp(-t * 15.0) * 0.88;
            bytes[sliceLen + i] = EncodeMuLaw(Math.Tanh(s * punch));
        }
        // 2: Rim
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            double s = (Math.Sin(t * 465.0 * twoPi) * 0.65 + Math.Sin(t * 1680.0 * twoPi) * 0.5 + NextNoise() * 0.25) * Math.Exp(-t * 68.0);
            bytes[2 * sliceLen + i] = EncodeMuLaw(Math.Tanh(s * 1.3));
        }
        // 3: Clap
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            double env = t < 0.011 ? 1.0 : t < 0.022 ? 0.88 : t < 0.034 ? 0.95 : Math.Exp(-(t - 0.034) * 20.0);
            bytes[3 * sliceLen + i] = EncodeMuLaw(NextNoise() * env * 0.92);
        }
        // 4 & 5: Closed / Open Hats
        double[] ratios = { 1.0, 1.342, 1.618, 2.071, 2.411, 2.893 };
        for (int h = 0; h < 2; h++)
        {
            double decay = h == 0 ? 52.0 : 7.5;
            double baseF = h == 0 ? 320.0 : 335.0;
            for (int i = 0; i < sliceLen; i++)
            {
                double t = i / sr;
                double m = 0;
                foreach (var r in ratios) m += ((t * baseF * r) % 1.0) < 0.5 ? 1.0 : -1.0;
                double s = (m / 6.0 * 0.62 + NextNoise() * 0.38) * Math.Exp(-t * decay);
                bytes[(4 + h) * sliceLen + i] = EncodeMuLaw(s);
            }
        }
        // 6: Tom
        ph = 0;
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            ph += (90.0 + 135.0 * Math.Exp(-t * 24.0)) / sr;
            bytes[6 * sliceLen + i] = EncodeMuLaw(Math.Tanh(Math.Sin(ph * twoPi) * Math.Exp(-t * 11.0) * 1.1));
        }
        // 7: Cowbell
        for (int i = 0; i < sliceLen; i++)
        {
            double t = i / sr;
            double sq1 = ((t * 540.0) % 1.0) < 0.5 ? 0.55 : -0.55;
            double sq2 = ((t * 800.0) % 1.0) < 0.5 ? 0.55 : -0.55;
            bytes[7 * sliceLen + i] = EncodeMuLaw((sq1 + sq2) * Math.Exp(-t * 16.0));
        }
        return bytes;
    }

    private static byte[] SynthesizeCc0WaveChip(double harmonicTilt)
    {
        const int frames = 64;
        const int frameLen = 256;
        var bytes = new byte[frames * frameLen];
        const double twoPi = Math.PI * 2.0;
        for (int f = 0; f < frames; f++)
        {
            double bank = f / (double)(frames - 1);
            for (int x = 0; x < frameLen; x++)
            {
                double ph = x / (double)frameLen;
                double mod = Math.Sin(ph * (2.0 + Math.Floor(bank * 5.0)) * harmonicTilt * twoPi) * bank * 1.4;
                double s = Math.Sin(ph * twoPi + mod) * 0.65
                         + Math.Sin(ph * 3.0 * twoPi) * bank * 0.3
                         + Math.Sin(ph * (6.0 + Math.Floor(bank * 8.0)) * twoPi) * bank * 0.25;
                int u8 = (int)Math.Clamp(Math.Round(Math.Clamp(s, -1.0, 1.0) * 127.0 + 128.0), 0, 255);
                bytes[f * frameLen + x] = (byte)u8;
            }
        }
        return bytes;
    }

    private static byte[] SynthesizeCc0GlitchChip()
    {
        // Deterministic pseudo-opcode byte patterns that sound rhythmic & metallic when scanned as wavetables
        var bytes = new byte[16384];
        for (int i = 0; i < bytes.Length; i++)
        {
            int page = i >> 8;
            int pos = i & 0xFF;
            int v = ((pos * (page + 3)) ^ ((pos >> 2) * (page * 7 + 11)) ^ ((i >> 5) & 0xAA)) & 0xFF;
            bytes[i] = (byte)v;
        }
        return bytes;
    }

    private List<ChipVaultEntry> LoadUserManifestUnlocked()
    {
        if (!File.Exists(_manifestPath)) return new List<ChipVaultEntry>();
        try
        {
            var json = File.ReadAllText(_manifestPath);
            return JsonSerializer.Deserialize<List<ChipVaultEntry>>(json, JsonOpts) ?? new List<ChipVaultEntry>();
        }
        catch
        {
            return new List<ChipVaultEntry>();
        }
    }

    private void SaveUserManifestUnlocked(List<ChipVaultEntry> entries)
    {
        Directory.CreateDirectory(_vaultDir);
        var tmp = _manifestPath + ".tmp";
        File.WriteAllText(tmp, JsonSerializer.Serialize(entries, JsonOpts));
        File.Move(tmp, _manifestPath, overwrite: true);
    }

    private static bool MatchesAny(string text, params string[] needles)
    {
        foreach (var n in needles)
            if (text.Contains(n, StringComparison.Ordinal)) return true;
        return false;
    }

    private static string SanitizeFileName(string name)
    {
        var safe = Path.GetFileName(name);
        foreach (var c in Path.GetInvalidFileNameChars()) safe = safe.Replace(c, '_');
        return string.IsNullOrWhiteSpace(safe) ? "chip.bin" : safe;
    }

    private static string CleanDisplayName(string sourceName)
    {
        var s = Path.GetFileNameWithoutExtension(sourceName).Replace('_', ' ').Replace('-', ' ').Trim();
        return string.IsNullOrWhiteSpace(s) ? sourceName : s;
    }

    private static string MakeSlug(string input)
    {
        var sb = new StringBuilder();
        foreach (var c in input.ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(c)) sb.Append(c);
            else if (sb.Length > 0 && sb[^1] != '-') sb.Append('-');
            if (sb.Length >= 28) break;
        }
        return sb.ToString().Trim('-') is { Length: > 0 } slug ? slug : "chip";
    }

    private static string ComputeSha256Hex(byte[] data)
    {
        var hash = SHA256.HashData(data);
        return Convert.ToHexString(hash).ToLowerInvariant();
    }

    private static string ComputeCrc32Hex(byte[] data)
    {
        uint crc = 0xFFFF_FFFFu;
        foreach (var b in data)
        {
            crc ^= b;
            for (int k = 0; k < 8; k++)
                crc = (crc & 1) != 0 ? (crc >> 1) ^ 0xEDB8_8320u : (crc >> 1);
        }
        return (~crc).ToString("x8");
    }
}
