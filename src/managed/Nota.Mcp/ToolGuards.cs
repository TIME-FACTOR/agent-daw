// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Agent DAW: argument checks shared by the MCP tools.
//
// Every refusal is an McpException, because that is the only error whose message the MCP library
// passes on to the agent (any other exception reaches it as "An error occurred invoking 'x'."),
// and the message says what to send instead, so the agent can correct the call by itself.

using ModelContextProtocol;

namespace Nota.Mcp;

public static class ToolGuards
{
    /// <summary>The furthest beat a tool accepts: 1,000,000 beats is over five days at 120 BPM.</summary>
    public const double MaxBeat = 1_000_000;

    /// <summary>The shortest clip or range a tool accepts (a 1/64 note).</summary>
    public const double MinLength = 1.0 / 64;

    /// <summary>Longest name a tool stores (a track, clip or section name).</summary>
    public const int MaxName = 256;

    /// <summary>Audio the engine decodes (dr_wav reads WAV and AIFF, dr_flac, dr_mp3).</summary>
    public static readonly string[] AudioFiles = { ".wav", ".flac", ".mp3", ".aif", ".aiff" };

    public static McpException Refuse(string message) => new(message);

    /// <summary>A bad argument, as an McpException the agent can read (the ArgumentException inside
    /// keeps the kind of error for callers that check it).</summary>
    public static McpException Arg(string message, string? param = null) => new(message, new ArgumentException(message, param));

    /// <summary>A refusal because of the app's state (nothing saved yet, a model missing…).</summary>
    public static McpException State(string message) => new(message, new InvalidOperationException(message));

    /// <summary>A beat position on the timeline: finite and within 0..<see cref="MaxBeat"/>.</summary>
    public static double Beat(double value, string name)
    {
        if (!double.IsFinite(value) || value < 0 || value > MaxBeat)
            throw Refuse($"{name} must be a beat between 0 and {MaxBeat:0} (got {value}).");
        return value;
    }

    /// <summary>A length in beats: finite, at least <see cref="MinLength"/>, at most <see cref="MaxBeat"/>.</summary>
    public static double Length(double value, string name)
    {
        if (!double.IsFinite(value) || value < MinLength || value > MaxBeat)
            throw Refuse($"{name} must be a length between {MinLength} and {MaxBeat:0} beats (got {value}).");
        return value;
    }

    /// <summary>A finite number inside [min, max].</summary>
    public static double InRange(double value, double min, double max, string name)
    {
        if (!double.IsFinite(value) || value < min || value > max)
            throw Refuse($"{name} must be between {min} and {max} (got {value}).");
        return value;
    }

    /// <summary>A display name: trimmed, without control characters, at most <see cref="MaxName"/> long.</summary>
    public static string Name(string? value, string name, bool allowEmpty = true)
    {
        var s = (value ?? "").Trim();
        if (!allowEmpty && s.Length == 0) throw Refuse($"{name} must not be empty.");
        if (s.Length > MaxName) throw Refuse($"{name} is {s.Length} characters long; the most is {MaxName}.");
        if (s.Any(char.IsControl)) throw Refuse($"{name} must not contain control characters (tabs, line breaks).");
        return s;
    }

    /// <summary>A full path: "~/" is the home folder, "." and ".." are resolved, a relative path is
    /// refused (it would land wherever the app happened to start).</summary>
    public static string FullPath(string? path, string name)
    {
        if (string.IsNullOrWhiteSpace(path)) throw Refuse($"{name} is empty; send a full path.");
        if (path.IndexOf('\0') >= 0) throw Refuse($"{name} contains a NUL character.");
        var p = path.Trim();
        if (p == "~" || p.StartsWith("~/", StringComparison.Ordinal))
            p = Path.Join(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), p.Length > 1 ? p[2..] : "");
        if (!Path.IsPathFullyQualified(p))
            throw Refuse($"{name} must be a full path such as /Users/me/Music/kick.wav (got \"{path}\").");
        return Path.TrimEndingDirectorySeparator(Path.GetFullPath(p));
    }

    /// <summary>An existing file, of one of <paramref name="extensions"/> when given.</summary>
    public static string ExistingFile(string? path, string name, IReadOnlyCollection<string>? extensions = null)
    {
        var p = FullPath(path, name);
        if (Directory.Exists(p)) throw Refuse($"{name} is a folder, not a file: {p}");
        if (!File.Exists(p)) throw Refuse($"{name} does not exist: {p}");
        if (extensions is { Count: > 0 } && !extensions.Contains(Path.GetExtension(p), StringComparer.OrdinalIgnoreCase))
            throw Refuse($"{name} must be one of {string.Join(", ", extensions)} (got {Path.GetFileName(p)}).");
        return p;
    }

    /// <summary>An existing folder.</summary>
    public static string ExistingFolder(string? path, string name)
    {
        var p = FullPath(path, name);
        if (!Directory.Exists(p)) throw Refuse($"{name} is not an existing folder: {p}");
        return p;
    }

    /// <summary>A file to write: a full path whose folder exists, given <paramref name="extension"/>
    /// when it has another one, and refused when something is there already unless
    /// <paramref name="overwrite"/> (a folder is never overwritten).</summary>
    public static string NewFile(string? path, string extension, bool overwrite, string name)
    {
        var p = FullPath(path, name);
        if (!p.EndsWith(extension, StringComparison.OrdinalIgnoreCase)) p += extension;
        var dir = Path.GetDirectoryName(p);
        if (string.IsNullOrEmpty(dir) || !Directory.Exists(dir))
            throw Refuse($"The folder for {name} does not exist: {dir}");
        if (Directory.Exists(p)) throw Refuse($"{name} names a folder: {p}");
        if (File.Exists(p) && !overwrite)
            throw Refuse($"{p} already exists. Pick another name, or pass overwrite=true to replace it.");
        return p;
    }

    /// <summary>A folder to write into: created when missing; refused when a file is in the way.</summary>
    public static string OutputFolder(string? path, string name)
    {
        var p = FullPath(path, name);
        if (File.Exists(p)) throw Refuse($"{name} is a file, not a folder: {p}");
        try { Directory.CreateDirectory(p); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            throw Refuse($"Can't create {name} {p}: {e.Message}");
        }
        return p;
    }
}
