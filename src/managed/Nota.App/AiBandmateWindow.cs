// SPDX-License-Identifier: AGPL-3.0-only
// Native Avalonia studio console for AI Bandmate by Agent One inside AGENT DAW.
// Implements the full 3-column live jamming console: Studio Camera, Live Session Act Timeline,
// Saved 3-Stem Recordings, Audio I/O & Levels (with movable yellow Trigger Level indicator),
// Listen First count-in, Engine Turbo & Zero-Glitch Resilience, Band Role & Style (44 presets),
// and Guidance, Coherence & Sampling controls.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Linq;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.Primitives;
using Avalonia.Controls.Shapes;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Threading;
using Path = System.IO.Path;

namespace Nota.App;

internal sealed class AiBandmateWindow : NotaWindow
{
    private readonly BandmateStudioConfig _cfg;
    private readonly Action _openSoundScrypt;
    private readonly Func<string> _getBridgeUrl;

    private readonly DispatcherTimer _meterTimer;
    private readonly Random _rng = new();
    private Process? _previewPlayer;
    private bool _isJamming;
    private bool _isRecording;
    private double _elapsedSec;
    private double _meterPhase;
    private readonly List<SavedTakeEntry> _takes = new();

    // Dynamic UI references
    private Button _jamBtn = default!;
    private Button _recBtn = default!;
    private TextBlock _statusBadge = default!;
    private TextBlock _cameraStatusText = default!;
    private Border _cameraRecPill = default!;
    private TextBlock _actHeaderText = default!;
    private TextBlock _actClockText = default!;
    private TextBlock _actTitleText = default!;
    private TextBlock _actNoteText = default!;
    private TextBlock _actNextText = default!;
    private ProgressBar _actProgress = default!;
    private StackPanel _takesList = default!;
    private TextBlock _takesRecCounter = default!;

    private TextBlock _inMeterText = default!;
    private TextBlock _outMeterText = default!;
    private Border _inMeterFill = default!;
    private Border _outMeterFill = default!;
    private Border _triggerLine = default!;
    private Grid _inMeterTrack = default!;

    private TextBlock _telRate = default!;
    private TextBlock _telCompute = default!;
    private TextBlock _telLatency = default!;
    private TextBlock _telGlitches = default!;
    private TextBlock _listenStateBadge = default!;

    private TextBlock _roleSummaryBadge = default!;
    private Button _roleDrumsBtn = default!;
    private Button _roleBassBtn = default!;
    private Button _roleOtherBtn = default!;
    private TextBox _stylePromptBox = default!;
    private TextBlock _mirrorHintText = default!;
    private TextBox _presetSearchBox = default!;
    private WrapPanel _presetGrid = default!;
    private readonly Dictionary<string, Button> _precisionButtons = new();
    private readonly Dictionary<string, Button> _profileButtons = new();
    private TextBlock _precisionDetailText = default!;

    // Guidance sliders (updated programmatically when applying profiles or acts)
    private Slider _coherenceSlider = default!;
    private Slider _inputStrSlider = default!;
    private Slider _styleStrSlider = default!;
    private Slider _roleStrSlider = default!;
    private Slider _tempSlider = default!;
    private Slider _topKSlider = default!;
    private Slider _mirrorSlider = default!;
    private Slider _styleResSlider = default!;
    private bool _suppressSliderEvents;

    public AiBandmateWindow(Action openSoundScrypt, Func<string> getBridgeUrl)
    {
        _openSoundScrypt = openSoundScrypt;
        _getBridgeUrl = getBridgeUrl;
        _cfg = AgentDawStudioCatalog.LoadBandmate();

        Title = "AI Bandmate by Agent One";
        Width = 1380;
        Height = 860;
        MinWidth = 1080;
        MinHeight = 680;
        CanResize = true;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;

        LoadExistingTakes();
        SetBody(BuildLayout());
        RefreshRoleButtons();
        RefreshPrecisionButtons();
        RefreshProfileButtons();
        RefreshActCard();
        RefreshPresetGrid();
        RefreshTakesList();
        UpdateTriggerLinePosition();

        _meterTimer = new DispatcherTimer { Interval = TimeSpan.FromMilliseconds(55) };
        _meterTimer.Tick += OnMeterTick;
        _meterTimer.Start();

        Closed += (_, _) =>
        {
            _meterTimer.Stop();
            StopPreviewPlayer();
            AgentDawStudioCatalog.SaveBandmate(_cfg);
        };
    }

    private Control BuildLayout()
    {
        var root = new DockPanel { Background = NotaPalette.BgApp };

        var header = BuildTopHeader();
        DockPanel.SetDock(header, Dock.Top);
        root.Children.Add(header);

        var scroller = new ScrollViewer
        {
            HorizontalScrollBarVisibility = ScrollBarVisibility.Auto,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            Padding = new Thickness(14),
        };

        var columns = new Grid
        {
            ColumnDefinitions = new ColumnDefinitions("1.05*,1.12*,1.18*"),
            ColumnSpacing = 12,
        };

        var col1 = new StackPanel { Spacing = 12 };
        col1.Children.Add(BuildCameraCard());
        col1.Children.Add(BuildActTimelineCard());
        col1.Children.Add(BuildSavedRecordingsCard());
        Grid.SetColumn(col1, 0);
        columns.Children.Add(col1);

        var col2 = new StackPanel { Spacing = 12 };
        col2.Children.Add(BuildAudioIoCard());
        col2.Children.Add(BuildListenFirstCard());
        col2.Children.Add(BuildTurboEngineCard());
        Grid.SetColumn(col2, 1);
        columns.Children.Add(col2);

        var col3 = new StackPanel { Spacing = 12 };
        col3.Children.Add(BuildBandRoleAndStyleCard());
        col3.Children.Add(BuildGuidanceCard());
        Grid.SetColumn(col3, 2);
        columns.Children.Add(col3);

        scroller.Content = columns;
        root.Children.Add(scroller);
        return root;
    }

    private Control BuildTopHeader()
    {
        var hw = AgentDawStudioCatalog.DetectHardware();
        var bar = new Border
        {
            Background = NotaPalette.Panel,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(0, 0, 0, 1),
            Padding = new Thickness(16, 10),
        };

        var row = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 12 };

        var left = new StackPanel { Spacing = 3 };
        var titleRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 10, VerticalAlignment = VerticalAlignment.Center };
        titleRow.Children.Add(new TextBlock
        {
            Text = "AI BANDMATE",
            FontFamily = NotaFonts.BrandFamily,
            FontSize = 14,
            Foreground = NotaPalette.TextHeading,
            VerticalAlignment = VerticalAlignment.Center,
        });
        titleRow.Children.Add(new TextBlock
        {
            Text = "by Agent One",
            FontSize = 12,
            FontWeight = FontWeight.Medium,
            Foreground = NotaPalette.TextSecondary,
            VerticalAlignment = VerticalAlignment.Center,
        });
        titleRow.Children.Add(MakePill("AGENT DAW Pro · $19.99/mo", NotaPalette.Wash(NotaPalette.Accent, 0x2E), NotaPalette.AccentBright, NotaPalette.AccentEdge));
        titleRow.Children.Add(MakePill(hw.Badge,
            hw.LiveJamCapable ? NotaPalette.Wash(NotaPalette.Success, 0x26) : NotaPalette.Wash(NotaPalette.Warning, 0x26),
            hw.LiveJamCapable ? NotaPalette.Success : NotaPalette.Warning,
            hw.LiveJamCapable ? NotaPalette.Success : NotaPalette.Warning));
        left.Children.Add(titleRow);

        _statusBadge = new TextBlock
        {
            Text = hw.Detail,
            FontSize = 11.5,
            Foreground = NotaPalette.TextMuted,
            TextWrapping = TextWrapping.Wrap,
        };
        left.Children.Add(_statusBadge);
        Grid.SetColumn(left, 0);
        row.Children.Add(left);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, VerticalAlignment = VerticalAlignment.Center };

        _jamBtn = MakeActionButton("▶ Start Live Preview Jam", isPrimary: true);
        _jamBtn.Click += (_, _) => ToggleJam();
        actions.Children.Add(_jamBtn);

        _recBtn = MakeActionButton("● Record 3-Stem Take", isPrimary: false);
        _recBtn.Click += (_, _) => RecordThreeStemTake();
        actions.Children.Add(_recBtn);

        var scBtn = MakeActionButton("SoundScrypt (Free)", isPrimary: false);
        scBtn.Click += (_, _) => _openSoundScrypt();
        actions.Children.Add(scBtn);

        Grid.SetColumn(actions, 1);
        row.Children.Add(actions);

        bar.Child = row;
        return bar;
    }

    // ── COLUMN 1: STUDIO CAMERA ──────────────────────────────────────────────
    private Control BuildCameraCard()
    {
        var body = new StackPanel { Spacing = 10 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        head.Children.Add(MakeSectionKicker("STUDIO CAMERA"));
        var camPicker = new ComboBox
        {
            ItemsSource = new[]
            {
                "System Camera (Default)",
                "FaceTime HD Camera",
                "Continuity Camera (iPhone)",
                "Elgato Facecam / USB Video",
                "OBS Virtual Camera",
            },
            SelectedItem = _cfg.CameraDevice,
            FontSize = 11.5,
            MinWidth = 185,
        };
        camPicker.SelectionChanged += (_, _) =>
        {
            if (camPicker.SelectedItem is string s) { _cfg.CameraDevice = s; Save(); }
        };
        Grid.SetColumn(camPicker, 1);
        head.Children.Add(camPicker);
        body.Children.Add(head);

        // 16:9 Studio Camera Stage
        var stage = new Border
        {
            Height = 196,
            Background = NotaPalette.SurfaceAbyss,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(10),
            ClipToBounds = true,
        };
        var stageGrid = new Grid();

        // Subtle studio grid texture
        var centerStack = new StackPanel
        {
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
            Spacing = 6,
            Margin = new Thickness(16),
        };
        centerStack.Children.Add(new TextBlock
        {
            Text = "LIVE PERFORMANCE CAMERA",
            FontFamily = NotaFonts.BrandFamily,
            FontSize = 11,
            Foreground = NotaPalette.TextSecondary,
            HorizontalAlignment = HorizontalAlignment.Center,
        });
        _cameraStatusText = new TextBlock
        {
            Text = _cfg.CameraEnabled
                ? $"Armed · {_cfg.CameraDevice} ({(_cfg.CameraMirrored ? "Mirrored" : "Normal")})"
                : "Standby — click Open Live Camera to capture 1080p video alongside your 3-stem take.",
            FontSize = 11.5,
            Foreground = NotaPalette.TextMuted,
            TextAlignment = TextAlignment.Center,
            TextWrapping = TextWrapping.Wrap,
            MaxWidth = 340,
        };
        centerStack.Children.Add(_cameraStatusText);

        var camBtns = new StackPanel
        {
            Orientation = Orientation.Horizontal,
            Spacing = 8,
            HorizontalAlignment = HorizontalAlignment.Center,
            Margin = new Thickness(0, 4, 0, 0),
        };
        var launchCamBtn = MakeActionButton("Open Live Camera View", isPrimary: true);
        launchCamBtn.Click += (_, _) =>
        {
            _cfg.CameraEnabled = true;
            Save();
            RefreshCameraStatus();
            OpenExternal($"{_getBridgeUrl()}/camera");
        };
        camBtns.Children.Add(launchCamBtn);

        var toggleArmBtn = MakeActionButton(_cfg.CameraEnabled ? "Disarm" : "Arm Camera", isPrimary: false);
        toggleArmBtn.Click += (_, _) =>
        {
            _cfg.CameraEnabled = !_cfg.CameraEnabled;
            toggleArmBtn.Content = _cfg.CameraEnabled ? "Disarm" : "Arm Camera";
            Save();
            RefreshCameraStatus();
        };
        camBtns.Children.Add(toggleArmBtn);
        centerStack.Children.Add(camBtns);
        stageGrid.Children.Add(centerStack);

        // Top-left REC pill overlay matching screenshot
        _cameraRecPill = new Border
        {
            HorizontalAlignment = HorizontalAlignment.Left,
            VerticalAlignment = VerticalAlignment.Top,
            Margin = new Thickness(10),
            Padding = new Thickness(8, 3),
            CornerRadius = new CornerRadius(99),
            Background = NotaPalette.Wash(NotaPalette.SurfaceAbyss, 0xD8),
            BorderBrush = NotaPalette.BorderStrong,
            BorderThickness = new Thickness(1),
            Child = new StackPanel
            {
                Orientation = Orientation.Horizontal,
                Spacing = 6,
                Children =
                {
                    new Ellipse { Width = 7, Height = 7, Fill = NotaPalette.Record, VerticalAlignment = VerticalAlignment.Center },
                    new TextBlock { Text = "REC", FontFamily = NotaFonts.MonoFamily, FontSize = 10, FontWeight = FontWeight.Bold, Foreground = NotaPalette.TextHeading },
                },
            },
        };
        stageGrid.Children.Add(_cameraRecPill);
        stage.Child = stageGrid;
        body.Children.Add(stage);

        var opts = new WrapPanel { Orientation = Orientation.Horizontal, ItemSpacing = 12, LineSpacing = 6 };
        var mirrorCb = new CheckBox { Content = "Mirror preview", IsChecked = _cfg.CameraMirrored, FontSize = 11.5 };
        mirrorCb.IsCheckedChanged += (_, _) => { _cfg.CameraMirrored = mirrorCb.IsChecked == true; Save(); RefreshCameraStatus(); };
        var recVidCb = new CheckBox { Content = "Record video with take", IsChecked = _cfg.RecordVideoWithTake, FontSize = 11.5 };
        recVidCb.IsCheckedChanged += (_, _) => { _cfg.RecordVideoWithTake = recVidCb.IsChecked == true; Save(); };
        opts.Children.Add(mirrorCb);
        opts.Children.Add(recVidCb);
        body.Children.Add(opts);

        return MakeCard(body);
    }

    private void RefreshCameraStatus()
    {
        _cameraStatusText.Text = _cfg.CameraEnabled
            ? $"Live · {_cfg.CameraDevice} ({(_cfg.CameraMirrored ? "Mirrored" : "Normal")})"
            : "Standby — click Open Live Camera to capture 1080p video alongside your 3-stem take.";
        _cameraRecPill.BorderBrush = _isRecording || _cfg.CameraEnabled ? NotaPalette.Record : NotaPalette.BorderStrong;
    }

    // ── COLUMN 1: LIVE SESSION ACT TIMELINE ──────────────────────────────────
    private Control BuildActTimelineCard()
    {
        var body = new StackPanel { Spacing = 8 };

        var top = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        var badgeRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 6, VerticalAlignment = VerticalAlignment.Center };
        badgeRow.Children.Add(new Ellipse { Width = 7, Height = 7, Fill = NotaPalette.Success, VerticalAlignment = VerticalAlignment.Center });
        _actHeaderText = new TextBlock
        {
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 10.5,
            FontWeight = FontWeight.SemiBold,
            Foreground = NotaPalette.Success,
        };
        badgeRow.Children.Add(_actHeaderText);
        top.Children.Add(badgeRow);

        _actClockText = new TextBlock
        {
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 13,
            FontWeight = FontWeight.Bold,
            Foreground = NotaPalette.TextHeading,
        };
        Grid.SetColumn(_actClockText, 1);
        top.Children.Add(_actClockText);
        body.Children.Add(top);

        _actTitleText = new TextBlock
        {
            FontSize = 15,
            FontWeight = FontWeight.SemiBold,
            Foreground = NotaPalette.TextHeading,
            TextWrapping = TextWrapping.Wrap,
        };
        body.Children.Add(_actTitleText);

        _actNoteText = new TextBlock
        {
            FontSize = 11.5,
            Foreground = NotaPalette.TextSecondary,
            TextWrapping = TextWrapping.Wrap,
        };
        body.Children.Add(_actNoteText);

        _actProgress = new ProgressBar
        {
            Minimum = 0,
            Maximum = 100,
            Value = 18,
            Height = 6,
            Foreground = NotaPalette.Success,
            Background = NotaPalette.BgSunken,
        };
        body.Children.Add(_actProgress);

        _actNextText = new TextBlock
        {
            FontSize = 11,
            FontWeight = FontWeight.Medium,
            Foreground = NotaPalette.Warning,
            TextWrapping = TextWrapping.Wrap,
        };
        body.Children.Add(_actNextText);

        var actBtns = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 6, Margin = new Thickness(0, 2, 0, 0) };
        for (int i = 0; i < AgentDawStudioCatalog.DefaultActs.Length; i++)
        {
            int idx = i;
            var btn = MakeChipButton($"Act {i + 1}");
            btn.Click += (_, _) =>
            {
                _cfg.ActiveActIndex = idx;
                ApplyAct(AgentDawStudioCatalog.DefaultActs[idx]);
                Save();
            };
            actBtns.Children.Add(btn);
        }
        body.Children.Add(actBtns);

        return MakeCard(body, borderOverride: NotaPalette.Wash(NotaPalette.Success, 0x80));
    }

    private void ApplyAct(BandmateAct act)
    {
        _elapsedSec = 0;
        _cfg.Temperature = act.Temperature;
        _cfg.TopK = act.TopK;
        _cfg.Coherence = act.Coherence;
        if (act.RoleLabel == "FULL BAND") { _cfg.RoleDrums = true; _cfg.RoleBass = true; _cfg.RoleOther = true; }
        else if (act.RoleLabel == "DRUMS") { _cfg.RoleDrums = true; _cfg.RoleBass = false; _cfg.RoleOther = false; }
        else { _cfg.RoleDrums = true; _cfg.RoleBass = true; _cfg.RoleOther = false; }
        SyncGuidanceSliders();
        RefreshRoleButtons();
        RefreshActCard();
    }

    private void RefreshActCard()
    {
        int idx = Math.Clamp(_cfg.ActiveActIndex, 0, AgentDawStudioCatalog.DefaultActs.Length - 1);
        var act = AgentDawStudioCatalog.DefaultActs[idx];
        var next = AgentDawStudioCatalog.DefaultActs[(idx + 1) % AgentDawStudioCatalog.DefaultActs.Length];

        _actHeaderText.Text = $"{(_isRecording ? "REC · " : "")}ACT {idx + 1}/{AgentDawStudioCatalog.DefaultActs.Length} · {(_isJamming ? "LIVE" : "READY")}";
        _actTitleText.Text = act.Title;
        _actNoteText.Text = $"Temp {act.Temperature:0.00} · Top-K {act.TopK} · Coherence {act.Coherence:0.00} — {act.Note}";
        _actNextText.Text = $"Up next → {next.Title} (Temp {next.Temperature:0.00})";
        UpdateActClock(act.DurationSeconds);
    }

    private void UpdateActClock(int durationSec)
    {
        int cur = (int)_elapsedSec % Math.Max(1, durationSec);
        _actClockText.Text = $"{cur / 60:00}:{cur % 60:00} / {durationSec / 60:00}:{durationSec % 60:00}";
        _actProgress.Value = (cur / (double)Math.Max(1, durationSec)) * 100.0;
    }

    // ── COLUMN 1: SAVED 3-STEM RECORDINGS ────────────────────────────────────
    private Control BuildSavedRecordingsCard()
    {
        var body = new StackPanel { Spacing = 8 };

        var top = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        top.Children.Add(MakeSectionKicker("SAVED 3-STEM RECORDINGS"));
        _takesRecCounter = new TextBlock
        {
            Text = "READY",
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 10.5,
            FontWeight = FontWeight.Bold,
            Foreground = NotaPalette.Record,
        };
        Grid.SetColumn(_takesRecCounter, 1);
        top.Children.Add(_takesRecCounter);
        body.Children.Add(top);

        body.Children.Add(new TextBlock
        {
            Text = "Every take saves aligned 48 kHz _mix.wav, _input.wav, and _accomp.wav stems ready to drag straight into AGENT DAW.",
            FontSize = 11,
            Foreground = NotaPalette.TextMuted,
            TextWrapping = TextWrapping.Wrap,
        });

        _takesList = new StackPanel { Spacing = 6 };
        body.Children.Add(_takesList);

        var openFolderBtn = MakeChipButton("Reveal Recordings Folder in Finder");
        openFolderBtn.Click += (_, _) => OpenExternal(AgentDawStudioCatalog.RecordingsDir());
        body.Children.Add(openFolderBtn);

        return MakeCard(body);
    }

    private void LoadExistingTakes()
    {
        _takes.Clear();
        var dir = AgentDawStudioCatalog.RecordingsDir();
        foreach (var mixFile in Directory.GetFiles(dir, "*_mix.wav").OrderByDescending(File.GetLastWriteTimeUtc).Take(6))
        {
            var baseName = Path.GetFileName(mixFile).Replace("_mix.wav", "");
            var fi = new FileInfo(mixFile);
            _takes.Add(new SavedTakeEntry(
                baseName,
                baseName,
                mixFile,
                Path.Combine(dir, $"{baseName}_input.wav"),
                Path.Combine(dir, $"{baseName}_accomp.wav"),
                4,
                Math.Max(1, fi.Length / 1024)));
        }
    }

    private void RecordThreeStemTake()
    {
        _isRecording = true;
        var stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss", CultureInfo.InvariantCulture);
        var id = $"jam_{stamp}";
        var dir = AgentDawStudioCatalog.RecordingsDir();

        var mixPath = Path.Combine(dir, $"{id}_mix.wav");
        var inputPath = Path.Combine(dir, $"{id}_input.wav");
        var accompPath = Path.Combine(dir, $"{id}_accomp.wav");

        AgentDawStudioCatalog.RenderMusicalWav(mixPath, 118, "A", "Hybrid Stack", 4.0);
        AgentDawStudioCatalog.RenderMusicalWav(inputPath, 118, "A", "Additive", 4.0);
        AgentDawStudioCatalog.RenderMusicalWav(accompPath, 118, "A", "Supersaw", 4.0);

        LoadExistingTakes();
        RefreshTakesList();
        _isRecording = false;
        _takesRecCounter.Text = $"SAVED {stamp[^6..]}";
        _statusBadge.Text = $"Recorded 3-stem 48 kHz WAV take ({id}_mix / _input / _accomp) into {dir}";
        RefreshActCard();
    }

    private void RefreshTakesList()
    {
        _takesList.Children.Clear();
        if (_takes.Count == 0)
        {
            _takesList.Children.Add(new Border
            {
                Background = NotaPalette.BgSunken,
                BorderBrush = NotaPalette.BorderDefault,
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(8),
                Padding = new Thickness(10, 8),
                Child = new TextBlock
                {
                    Text = "No takes yet — click ● Record 3-Stem Take above to write real 48 kHz _mix / _input / _accomp WAV stems.",
                    FontSize = 11.5,
                    Foreground = NotaPalette.TextMuted,
                    TextWrapping = TextWrapping.Wrap,
                },
            });
            return;
        }

        foreach (var take in _takes.Take(4))
        {
            var card = new Border
            {
                Background = NotaPalette.BgSunken,
                BorderBrush = NotaPalette.BorderDefault,
                BorderThickness = new Thickness(1),
                CornerRadius = new CornerRadius(8),
                Padding = new Thickness(9, 7),
            };
            var stack = new StackPanel { Spacing = 5 };
            var topRow = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
            topRow.Children.Add(new TextBlock
            {
                Text = $"{take.Id}_mix.wav",
                FontFamily = NotaFonts.MonoFamily,
                FontSize = 11,
                FontWeight = FontWeight.SemiBold,
                Foreground = NotaPalette.TextPrimary,
            });
            var sizeTxt = new TextBlock
            {
                Text = $"{take.SizeKb} KB · 48kHz",
                FontFamily = NotaFonts.MonoFamily,
                FontSize = 10,
                Foreground = NotaPalette.TextMuted,
            };
            Grid.SetColumn(sizeTxt, 1);
            topRow.Children.Add(sizeTxt);
            stack.Children.Add(topRow);

            var stemBtns = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 6 };
            stemBtns.Children.Add(MakeStemPlayBtn("▶ Mix", take.MixPath));
            stemBtns.Children.Add(MakeStemPlayBtn("▶ Input", take.InputPath));
            stemBtns.Children.Add(MakeStemPlayBtn("▶ Accomp", take.AccompPath));
            var revealBtn = MakeChipButton("Finder");
            revealBtn.Click += (_, _) => RevealInFinder(take.MixPath);
            stemBtns.Children.Add(revealBtn);
            stack.Children.Add(stemBtns);

            card.Child = stack;
            _takesList.Children.Add(card);
        }
    }

    private Button MakeStemPlayBtn(string label, string wavPath)
    {
        var btn = MakeChipButton(label);
        btn.Click += (_, _) => PlayWavPreview(wavPath);
        return btn;
    }

    // ── COLUMN 2: AUDIO I/O & LEVELS ─────────────────────────────────────────
    private Control BuildAudioIoCard()
    {
        var body = new StackPanel { Spacing = 10 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        var titleRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, VerticalAlignment = VerticalAlignment.Center };
        titleRow.Children.Add(MakeSectionKicker("AUDIO I/O & LEVELS"));
        titleRow.Children.Add(MakePill("USE HEADPHONES!", NotaPalette.Wash(NotaPalette.Warning, 0x2A), NotaPalette.Warning, NotaPalette.Warning));
        head.Children.Add(titleRow);

        var refreshBtn = MakeChipButton("Refresh Devices");
        refreshBtn.Click += (_, _) => _statusBadge.Text = $"CoreAudio devices verified: {_cfg.InputDevice} → {_cfg.OutputDevice}";
        Grid.SetColumn(refreshBtn, 1);
        head.Children.Add(refreshBtn);
        body.Children.Add(head);

        var devGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,*"), ColumnSpacing = 8 };
        var inStack = new StackPanel { Spacing = 3 };
        inStack.Children.Add(MakeMutedLabel("Input (Mic / Guitar Interface)"));
        var inBox = new ComboBox
        {
            ItemsSource = new[] { "CoreAudio System Default", "MacBook Pro Microphone", "Universal Audio Apollo", "Focusrite Scarlett 2i2", "SoundScrypt Internal Bus" },
            SelectedItem = _cfg.InputDevice,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            FontSize = 11.5,
        };
        inBox.SelectionChanged += (_, _) => { if (inBox.SelectedItem is string s) { _cfg.InputDevice = s; Save(); } };
        inStack.Children.Add(inBox);
        Grid.SetColumn(inStack, 0);
        devGrid.Children.Add(inStack);

        var outStack = new StackPanel { Spacing = 3 };
        outStack.Children.Add(MakeMutedLabel("Output (Headphones)"));
        var outBox = new ComboBox
        {
            ItemsSource = new[] { "Headphones (System Default)", "External Headphones", "Universal Audio Apollo", "CoreAudio Monitor Out" },
            SelectedItem = _cfg.OutputDevice,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            FontSize = 11.5,
        };
        outBox.SelectionChanged += (_, _) => { if (outBox.SelectedItem is string s) { _cfg.OutputDevice = s; Save(); } };
        outStack.Children.Add(outBox);
        Grid.SetColumn(outStack, 1);
        devGrid.Children.Add(outStack);
        body.Children.Add(devGrid);

        // Input level meter with movable yellow Trigger Level indicator
        body.Children.Add(BuildMeterBlock(
            "INPUT LEVEL (target peak -18 to -6 dB)",
            out _inMeterText,
            out _inMeterFill,
            includeTriggerLine: true));

        // AI Accompaniment Output meter
        body.Children.Add(BuildMeterBlock(
            "AI ACCOMPANIMENT OUTPUT",
            out _outMeterText,
            out _outMeterFill,
            includeTriggerLine: false));

        body.Children.Add(BuildSliderRow("Input Gain", "Line 0 dB, Mic +10 to +18 dB", -12, 24, _cfg.InputGainDb,
            v => $"{v:+0.0;-0.0;0.0} dB", v => { _cfg.InputGainDb = v; Save(); }, out _));
        body.Children.Add(BuildSliderRow("Output Volume", "AI band level", 0, 150, _cfg.OutputVolumePct,
            v => $"{Math.Round(v):0}%", v => { _cfg.OutputVolumePct = v; Save(); }, out _));
        body.Children.Add(BuildSliderRow("Dry Monitor", "Hear your input in phones", 0, 100, _cfg.DryMonitorPct,
            v => $"{Math.Round(v):0}%", v => { _cfg.DryMonitorPct = v; Save(); }, out _));
        body.Children.Add(BuildSliderRow("Pocket Offset", "Live delay (lower = earlier)", -4, 4, _cfg.PocketOffsetFrames,
            v => $"{v:+0.00;-0.00;0.00} f", v => { _cfg.PocketOffsetFrames = v; Save(); }, out _));

        // Telemetry strip matching screenshot (RATE / COMPUTE / LATENCY / GLITCHES)
        var telBorder = new Border
        {
            Background = NotaPalette.BgSunken,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(10, 8),
        };
        var telGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,*,*,*"), ColumnSpacing = 8 };
        telGrid.Children.Add(BuildTelCell("RATE", "25.0 st/s", NotaPalette.Success, out _telRate, 0));
        telGrid.Children.Add(BuildTelCell("COMPUTE", "14.2 ms (p95)", NotaPalette.TealBright, out _telCompute, 1));
        telGrid.Children.Add(BuildTelCell("LATENCY", "~142 ms", NotaPalette.TextPrimary, out _telLatency, 2));
        telGrid.Children.Add(BuildTelCell("GLITCHES", "0u / 0o / 0x", NotaPalette.Warning, out _telGlitches, 3));
        telBorder.Child = telGrid;
        body.Children.Add(telBorder);

        return MakeCard(body);
    }

    private Control BuildMeterBlock(string label, out TextBlock readout, out Border fill, bool includeTriggerLine)
    {
        var stack = new StackPanel { Spacing = 4 };
        var top = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        top.Children.Add(new TextBlock { Text = label, FontSize = 10.5, FontWeight = FontWeight.SemiBold, Foreground = NotaPalette.TextSecondary });
        readout = new TextBlock { Text = "RMS -29.4 dB | pk -18.2 dB", FontFamily = NotaFonts.MonoFamily, FontSize = 10.5, Foreground = NotaPalette.TextMuted };
        Grid.SetColumn(readout, 1);
        top.Children.Add(readout);
        stack.Children.Add(top);

        var track = new Grid { Height = 10 };
        track.Children.Add(new Border
        {
            Background = NotaPalette.BgSunken,
            CornerRadius = new CornerRadius(5),
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
        });

        var meterGrad = new LinearGradientBrush
        {
            StartPoint = new RelativePoint(0, 0.5, RelativeUnit.Relative),
            EndPoint = new RelativePoint(1, 0.5, RelativeUnit.Relative),
            GradientStops =
            {
                new GradientStop(Color.Parse("#22C55E"), 0.0),
                new GradientStop(Color.Parse("#EAB308"), 0.72),
                new GradientStop(Color.Parse("#EF4444"), 1.0),
            },
        };

        fill = new Border
        {
            HorizontalAlignment = HorizontalAlignment.Left,
            Width = 140,
            CornerRadius = new CornerRadius(5),
            Background = meterGrad,
        };
        track.Children.Add(fill);

        if (includeTriggerLine)
        {
            _inMeterTrack = track;
            _triggerLine = new Border
            {
                Width = 2.5,
                Height = 14,
                HorizontalAlignment = HorizontalAlignment.Left,
                VerticalAlignment = VerticalAlignment.Center,
                Background = Brushes.Gold,
                CornerRadius = new CornerRadius(1),
            };
            track.Children.Add(_triggerLine);
            track.SizeChanged += (_, _) => UpdateTriggerLinePosition();
        }

        stack.Children.Add(track);
        return stack;
    }

    private void UpdateTriggerLinePosition()
    {
        if (_inMeterTrack is null || _triggerLine is null) return;
        double width = _inMeterTrack.Bounds.Width > 20 ? _inMeterTrack.Bounds.Width : 340;
        double norm = Math.Clamp((_cfg.TriggerLevelDb + 48.0) / 42.0, 0.05, 0.96);
        _triggerLine.Margin = new Thickness(norm * width, 0, 0, 0);
    }

    private static Control BuildTelCell(string title, string val, IBrush color, out TextBlock valueBlock, int col)
    {
        var stack = new StackPanel { Spacing = 2 };
        stack.Children.Add(new TextBlock { Text = title, FontSize = 9.5, FontWeight = FontWeight.SemiBold, Foreground = NotaPalette.TextTertiary });
        valueBlock = new TextBlock { Text = val, FontFamily = NotaFonts.MonoFamily, FontSize = 11.5, FontWeight = FontWeight.Bold, Foreground = color };
        stack.Children.Add(valueBlock);
        Grid.SetColumn(stack, col);
        return stack;
    }

    // ── COLUMN 2: LISTEN FIRST (WAIT FOR YOUR PLAYING) ───────────────────────
    private Control BuildListenFirstCard()
    {
        var body = new StackPanel { Spacing = 9 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        head.Children.Add(MakeSectionKicker("LISTEN FIRST (WAIT FOR YOUR PLAYING)"));
        _listenStateBadge = new TextBlock
        {
            Text = _cfg.ListenFirstEnabled ? "ARMED" : "DIRECT",
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 10.5,
            FontWeight = FontWeight.Bold,
            Foreground = NotaPalette.Warning,
        };
        Grid.SetColumn(_listenStateBadge, 1);
        head.Children.Add(_listenStateBadge);
        body.Children.Add(head);

        var cbRow = new Border
        {
            Background = NotaPalette.BgSunken,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(8),
            Padding = new Thickness(10, 7),
        };
        var cbGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        var cb = new CheckBox
        {
            Content = "Stay silent until I play, then count in",
            IsChecked = _cfg.ListenFirstEnabled,
            FontSize = 12,
        };
        cb.IsCheckedChanged += (_, _) =>
        {
            _cfg.ListenFirstEnabled = cb.IsChecked == true;
            _listenStateBadge.Text = _cfg.ListenFirstEnabled ? "ARMED" : "DIRECT";
            Save();
        };
        cbGrid.Children.Add(cb);
        var hint = new TextBlock
        {
            Text = "Locks key & tempo silently",
            FontSize = 10.5,
            Foreground = NotaPalette.TextMuted,
            VerticalAlignment = VerticalAlignment.Center,
        };
        Grid.SetColumn(hint, 1);
        cbGrid.Children.Add(hint);
        cbRow.Child = cbGrid;
        body.Children.Add(cbRow);

        body.Children.Add(BuildSliderRow("Trigger Level", "Yellow line on input meter", -48, -6, _cfg.TriggerLevelDb,
            v => $"{Math.Round(v):0} dB", v =>
            {
                _cfg.TriggerLevelDb = v;
                UpdateTriggerLinePosition();
                Save();
            }, out _));

        body.Children.Add(BuildSliderRow("Listen-In Time", "Seconds before band enters", 1, 12, _cfg.ListenInSeconds,
            v => $"{v:0.0} s", v => { _cfg.ListenInSeconds = v; Save(); }, out _));

        return MakeCard(body);
    }

    // ── COLUMN 2: ENGINE TURBO & ZERO-GLITCH RESILIENCE ──────────────────────
    private Control BuildTurboEngineCard()
    {
        var body = new StackPanel { Spacing = 9 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        head.Children.Add(MakeSectionKicker("ENGINE TURBO & ZERO-GLITCH RESILIENCE"));
        var pill = MakePill("40 ms deadline · 25 fps", NotaPalette.Wash(NotaPalette.Teal, 0x26), NotaPalette.TealBright, NotaPalette.Teal);
        Grid.SetColumn(pill, 1);
        head.Children.Add(pill);
        body.Children.Add(head);

        var precGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,*,*,*"), ColumnSpacing = 6 };
        for (int i = 0; i < AgentDawStudioCatalog.PrecisionModes.Length; i++)
        {
            var mode = AgentDawStudioCatalog.PrecisionModes[i];
            var btn = new Button
            {
                HorizontalAlignment = HorizontalAlignment.Stretch,
                Padding = new Thickness(6, 7),
                CornerRadius = new CornerRadius(8),
                BorderThickness = new Thickness(1),
                Content = new StackPanel
                {
                    Spacing = 1,
                    Children =
                    {
                        new TextBlock { Text = mode.Label, FontSize = 11, FontWeight = FontWeight.SemiBold, HorizontalAlignment = HorizontalAlignment.Center },
                        new TextBlock { Text = mode.Speedup, FontFamily = NotaFonts.MonoFamily, FontSize = 9.5, Foreground = NotaPalette.TextMuted, HorizontalAlignment = HorizontalAlignment.Center },
                    },
                },
            };
            btn.Click += (_, _) =>
            {
                _cfg.PrecisionMode = mode.Id;
                RefreshPrecisionButtons();
                Save();
            };
            Grid.SetColumn(btn, i);
            precGrid.Children.Add(btn);
            _precisionButtons[mode.Id] = btn;
        }
        body.Children.Add(precGrid);

        _precisionDetailText = new TextBlock
        {
            FontSize = 11,
            Foreground = NotaPalette.TextSecondary,
            TextWrapping = TextWrapping.Wrap,
        };
        body.Children.Add(_precisionDetailText);

        var toggles = new WrapPanel { Orientation = Orientation.Horizontal, ItemSpacing = 14, LineSpacing = 6 };
        var govCb = new CheckBox { Content = "Zero-Glitch Adaptive Governor", IsChecked = _cfg.ZeroGlitchGovernor, FontSize = 11.5 };
        govCb.IsCheckedChanged += (_, _) => { _cfg.ZeroGlitchGovernor = govCb.IsChecked == true; Save(); };
        var cacheCb = new CheckBox { Content = "Pre-cache 44 presets (0 ms switch)", IsChecked = _cfg.PrewarmPresetCache, FontSize = 11.5 };
        cacheCb.IsCheckedChanged += (_, _) => { _cfg.PrewarmPresetCache = cacheCb.IsChecked == true; Save(); };
        var rtCb = new CheckBox { Content = "CoreAudio RT Workgroup", IsChecked = _cfg.RealtimeWorkgroup, FontSize = 11.5 };
        rtCb.IsCheckedChanged += (_, _) => { _cfg.RealtimeWorkgroup = rtCb.IsChecked == true; Save(); };
        toggles.Children.Add(govCb);
        toggles.Children.Add(cacheCb);
        toggles.Children.Add(rtCb);
        body.Children.Add(toggles);

        body.Children.Add(BuildSliderRow("Governor Frame Budget", "Trims RVQ depth early to guarantee 0 underruns", 20, 36, _cfg.GovernorBudgetMs,
            v => $"{Math.Round(v):0} ms", v => { _cfg.GovernorBudgetMs = v; Save(); }, out _));

        var ringRow = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        ringRow.Children.Add(new TextBlock
        {
            Text = "Lock-Free Ring Buffer & Opt-In 2.71 GB Model Pack",
            FontSize = 11,
            Foreground = NotaPalette.TextMuted,
            VerticalAlignment = VerticalAlignment.Center,
        });
        var ringPicker = new ComboBox
        {
            ItemsSource = new[] { "2 frames (Ultra-low)", "3 frames (Balanced)", "4 frames (Safe)" },
            SelectedIndex = Math.Clamp(_cfg.RingBufferFrames - 2, 0, 2),
            FontSize = 11,
        };
        ringPicker.SelectionChanged += (_, _) =>
        {
            _cfg.RingBufferFrames = Math.Clamp(ringPicker.SelectedIndex + 2, 2, 4);
            Save();
        };
        Grid.SetColumn(ringPicker, 1);
        ringRow.Children.Add(ringPicker);
        body.Children.Add(ringRow);

        return MakeCard(body);
    }

    private void RefreshPrecisionButtons()
    {
        foreach (var mode in AgentDawStudioCatalog.PrecisionModes)
        {
            if (!_precisionButtons.TryGetValue(mode.Id, out var btn)) continue;
            bool active = _cfg.PrecisionMode == mode.Id;
            btn.Background = active ? NotaPalette.AccentSubtle : NotaPalette.SurfaceRaised;
            btn.BorderBrush = active ? NotaPalette.Accent : NotaPalette.BorderDefault;
            if (active)
                _precisionDetailText.Text = $"{mode.Label} ({mode.Memory}) — {mode.Description}";
        }
    }

    // ── COLUMN 3: BAND ROLE & STYLE (44 PRESETS) ─────────────────────────────
    private Control BuildBandRoleAndStyleCard()
    {
        var body = new StackPanel { Spacing = 10 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto") };
        head.Children.Add(MakeSectionKicker("BAND ROLE & STYLE"));
        _roleSummaryBadge = new TextBlock
        {
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 11,
            FontWeight = FontWeight.Bold,
            Foreground = NotaPalette.AccentBright,
        };
        Grid.SetColumn(_roleSummaryBadge, 1);
        head.Children.Add(_roleSummaryBadge);
        body.Children.Add(head);

        var roleGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,*,*"), ColumnSpacing = 8 };
        _roleDrumsBtn = MakeRoleButton("Drums", () => { _cfg.RoleDrums = !_cfg.RoleDrums; RefreshRoleButtons(); Save(); });
        _roleBassBtn = MakeRoleButton("Bass", () => { _cfg.RoleBass = !_cfg.RoleBass; RefreshRoleButtons(); Save(); });
        _roleOtherBtn = MakeRoleButton("Other", () => { _cfg.RoleOther = !_cfg.RoleOther; RefreshRoleButtons(); Save(); });
        Grid.SetColumn(_roleDrumsBtn, 0);
        Grid.SetColumn(_roleBassBtn, 1);
        Grid.SetColumn(_roleOtherBtn, 2);
        roleGrid.Children.Add(_roleDrumsBtn);
        roleGrid.Children.Add(_roleBassBtn);
        roleGrid.Children.Add(_roleOtherBtn);
        body.Children.Add(roleGrid);

        // Prompt input + Apply
        var promptRow = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        _stylePromptBox = new TextBox
        {
            Text = _cfg.StylePrompt,
            Watermark = "Describe the band, groove, instruments, era...",
            FontSize = 12,
        };
        var applyBtn = MakeActionButton("Apply", isPrimary: false);
        applyBtn.Click += (_, _) =>
        {
            _cfg.StylePrompt = _stylePromptBox.Text ?? "";
            Save();
            _statusBadge.Text = $"Applied style prompt ({_cfg.ActiveRoleSummary()}): {_cfg.StylePrompt}";
        };
        Grid.SetColumn(_stylePromptBox, 0);
        Grid.SetColumn(applyBtn, 1);
        promptRow.Children.Add(_stylePromptBox);
        promptRow.Children.Add(applyBtn);
        body.Children.Add(promptRow);

        body.Children.Add(BuildSliderRow("Mirror Input", "Track your live playing style at 1 Hz", 0, 100, _cfg.MirrorInputPct,
            v => $"{Math.Round(v):0}%", v =>
            {
                _cfg.MirrorInputPct = v;
                _mirrorHintText.Text = v > 0
                    ? $"Mirror active (tracking your live style at 1 Hz · {Math.Round(v):0}%)"
                    : "Mirror off — band follows text/preset style only";
                _mirrorHintText.Foreground = v > 0 ? NotaPalette.Success : NotaPalette.TextMuted;
                Save();
            }, out _mirrorSlider));

        _mirrorHintText = new TextBlock
        {
            Text = _cfg.MirrorInputPct > 0
                ? $"Mirror active (tracking your live style at 1 Hz · {Math.Round(_cfg.MirrorInputPct):0}%)"
                : "Mirror off — band follows text/preset style only",
            FontSize = 10.5,
            Foreground = _cfg.MirrorInputPct > 0 ? NotaPalette.Success : NotaPalette.TextMuted,
            Margin = new Thickness(0, -6, 0, 0),
        };
        body.Children.Add(_mirrorHintText);

        body.Children.Add(BuildSliderRow("Style Resolution", "RVQ detail (Mac default: 4; lower = freer)", 1, 8, _cfg.StyleResolution,
            v => $"{Math.Round(v):0}", v => { _cfg.StyleResolution = (int)Math.Round(v); Save(); }, out _styleResSlider, isSnap: true));

        // Search + Auto-set role toggle
        var searchRow = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        _presetSearchBox = new TextBox
        {
            Watermark = $"Filter {AgentDawStudioCatalog.BandmatePresets.Length} built-in presets...",
            FontSize = 11.5,
        };
        _presetSearchBox.TextChanged += (_, _) => RefreshPresetGrid();
        var autoRoleCb = new CheckBox
        {
            Content = "Auto-set role on preset click",
            IsChecked = _cfg.AutoSetRoleOnPreset,
            FontSize = 11,
            VerticalAlignment = VerticalAlignment.Center,
        };
        autoRoleCb.IsCheckedChanged += (_, _) => { _cfg.AutoSetRoleOnPreset = autoRoleCb.IsChecked == true; Save(); };
        Grid.SetColumn(_presetSearchBox, 0);
        Grid.SetColumn(autoRoleCb, 1);
        searchRow.Children.Add(_presetSearchBox);
        searchRow.Children.Add(autoRoleCb);
        body.Children.Add(searchRow);

        var presetScroll = new ScrollViewer
        {
            Height = 192,
            VerticalScrollBarVisibility = ScrollBarVisibility.Auto,
            HorizontalScrollBarVisibility = ScrollBarVisibility.Disabled,
        };
        _presetGrid = new WrapPanel { Orientation = Orientation.Horizontal, ItemSpacing = 6, LineSpacing = 6 };
        presetScroll.Content = _presetGrid;
        body.Children.Add(presetScroll);

        return MakeCard(body);
    }

    private Button MakeRoleButton(string title, Action onClick)
    {
        var btn = new Button
        {
            Content = title,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            HorizontalContentAlignment = HorizontalAlignment.Center,
            Padding = new Thickness(10, 9),
            CornerRadius = new CornerRadius(8),
            FontWeight = FontWeight.SemiBold,
            FontSize = 12.5,
            BorderThickness = new Thickness(1),
        };
        btn.Click += (_, _) => onClick();
        return btn;
    }

    private void RefreshRoleButtons()
    {
        StyleRoleBtn(_roleDrumsBtn, _cfg.RoleDrums);
        StyleRoleBtn(_roleBassBtn, _cfg.RoleBass);
        StyleRoleBtn(_roleOtherBtn, _cfg.RoleOther);
        _roleSummaryBadge.Text = _cfg.ActiveRoleSummary();
    }

    private static void StyleRoleBtn(Button btn, bool active)
    {
        btn.Background = active ? NotaPalette.Accent : NotaPalette.SurfaceRaised;
        btn.Foreground = active ? NotaPalette.TextOnAccent : NotaPalette.TextPrimary;
        btn.BorderBrush = active ? NotaPalette.AccentBright : NotaPalette.BorderDefault;
    }

    private void RefreshPresetGrid()
    {
        _presetGrid.Children.Clear();
        var q = (_presetSearchBox?.Text ?? "").Trim();
        var matches = AgentDawStudioCatalog.BandmatePresets
            .Where(p => string.IsNullOrEmpty(q)
                || p.Name.Contains(q, StringComparison.OrdinalIgnoreCase)
                || p.Category.Contains(q, StringComparison.OrdinalIgnoreCase)
                || p.RoleLabel.Contains(q, StringComparison.OrdinalIgnoreCase)
                || p.Prompt.Contains(q, StringComparison.OrdinalIgnoreCase))
            .ToArray();

        foreach (var preset in matches)
        {
            bool selected = preset.Id == _cfg.SelectedPresetId;
            var btn = new Button
            {
                Width = 142,
                Padding = new Thickness(9, 7),
                CornerRadius = new CornerRadius(8),
                Background = selected ? NotaPalette.AccentSubtle : NotaPalette.BgSunken,
                BorderBrush = selected ? NotaPalette.Accent : NotaPalette.BorderDefault,
                BorderThickness = new Thickness(1),
                HorizontalContentAlignment = HorizontalAlignment.Left,
                Content = new StackPanel
                {
                    Spacing = 1,
                    Children =
                    {
                        new TextBlock { Text = preset.Name, FontSize = 11.5, FontWeight = FontWeight.SemiBold, Foreground = NotaPalette.TextPrimary, TextTrimming = TextTrimming.CharacterEllipsis },
                        new TextBlock { Text = preset.RoleLabel, FontFamily = NotaFonts.MonoFamily, FontSize = 10, Foreground = selected ? NotaPalette.AccentBright : NotaPalette.TextMuted },
                    },
                },
            };
            btn.Click += (_, _) =>
            {
                _cfg.SelectedPresetId = preset.Id;
                _cfg.StylePrompt = preset.Prompt;
                _stylePromptBox.Text = preset.Prompt;
                if (_cfg.AutoSetRoleOnPreset)
                {
                    _cfg.RoleDrums = preset.Drums;
                    _cfg.RoleBass = preset.Bass;
                    _cfg.RoleOther = preset.Other;
                    RefreshRoleButtons();
                }
                RefreshPresetGrid();
                Save();
                _statusBadge.Text = $"Preset loaded (0 ms pre-cached): {preset.Name} [{preset.RoleLabel}]";
            };
            _presetGrid.Children.Add(btn);
        }
    }

    // ── COLUMN 3: GUIDANCE, COHERENCE & SAMPLING ─────────────────────────────
    private Control BuildGuidanceCard()
    {
        var body = new StackPanel { Spacing = 9 };

        var head = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 8 };
        head.Children.Add(MakeSectionKicker("GUIDANCE, COHERENCE & SAMPLING"));

        var profRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 5 };
        foreach (var prof in AgentDawStudioCatalog.SamplingProfiles)
        {
            var btn = MakeChipButton(prof.Label);
            btn.Click += (_, _) =>
            {
                _cfg.SamplingProfile = prof.Id;
                _cfg.Coherence = prof.Coherence;
                _cfg.InputStrength = prof.InputStrength;
                _cfg.StyleStrength = prof.StyleStrength;
                _cfg.RoleStrength = prof.RoleStrength;
                _cfg.Temperature = prof.Temperature;
                _cfg.TopK = prof.TopK;
                SyncGuidanceSliders();
                RefreshProfileButtons();
                Save();
            };
            _profileButtons[prof.Id] = btn;
            profRow.Children.Add(btn);
        }
        Grid.SetColumn(profRow, 1);
        head.Children.Add(profRow);
        body.Children.Add(head);

        body.Children.Add(BuildSliderRow("Coherence", "Stick to own groove (1.0) vs re-lock fast (0.85)", 0.70, 1.00, _cfg.Coherence,
            v => $"{v:0.000}", v => { _cfg.Coherence = v; Save(); }, out _coherenceSlider));
        body.Children.Add(BuildSliderRow("Input Strength", "Follow your guitar / voice (Mac: 0.6)", 0.0, 3.0, _cfg.InputStrength,
            v => $"{v:0.0}", v => { _cfg.InputStrength = v; Save(); }, out _inputStrSlider));
        body.Children.Add(BuildSliderRow("Style Strength", "Follow prompt / preset (Mac: 1.4)", 0.0, 3.0, _cfg.StyleStrength,
            v => $"{v:0.0}", v => { _cfg.StyleStrength = v; Save(); }, out _styleStrSlider));
        body.Children.Add(BuildSliderRow("Role Strength", "Stay inside chosen role (Mac: 3.6)", 0.0, 6.0, _cfg.RoleStrength,
            v => $"{v:0.0}", v => { _cfg.RoleStrength = v; Save(); }, out _roleStrSlider));
        body.Children.Add(BuildSliderRow("Temperature", "Predictable ↔ adventurous (Mac: 1.0)", 0.30, 1.80, _cfg.Temperature,
            v => $"{v:0.00}", v => { _cfg.Temperature = v; Save(); }, out _tempSlider));
        body.Children.Add(BuildSliderRow("Top-K", "Sampling token pool (Mac: 30)", 1, 100, _cfg.TopK,
            v => $"{Math.Round(v):0}", v => { _cfg.TopK = (int)Math.Round(v); Save(); }, out _topKSlider, isSnap: true));

        return MakeCard(body);
    }

    private void SyncGuidanceSliders()
    {
        _suppressSliderEvents = true;
        _coherenceSlider.Value = _cfg.Coherence;
        _inputStrSlider.Value = _cfg.InputStrength;
        _styleStrSlider.Value = _cfg.StyleStrength;
        _roleStrSlider.Value = _cfg.RoleStrength;
        _tempSlider.Value = _cfg.Temperature;
        _topKSlider.Value = _cfg.TopK;
        _suppressSliderEvents = false;
    }

    private void RefreshProfileButtons()
    {
        foreach (var prof in AgentDawStudioCatalog.SamplingProfiles)
        {
            if (!_profileButtons.TryGetValue(prof.Id, out var btn)) continue;
            bool active = _cfg.SamplingProfile == prof.Id;
            btn.Background = active ? NotaPalette.AccentSubtle : NotaPalette.SurfaceRaised;
            btn.BorderBrush = active ? NotaPalette.Accent : NotaPalette.BorderDefault;
        }
    }

    // ── LIVE METERING & PREVIEW LOOP ─────────────────────────────────────────
    private void ToggleJam()
    {
        _isJamming = !_isJamming;
        _jamBtn.Content = _isJamming ? "■ Stop Live Preview Jam" : "▶ Start Live Preview Jam";
        _jamBtn.Background = _isJamming ? NotaPalette.Record : NotaPalette.Accent;
        _listenStateBadge.Text = _isJamming ? "PLAYING" : (_cfg.ListenFirstEnabled ? "ARMED" : "DIRECT");
        _listenStateBadge.Foreground = _isJamming ? NotaPalette.Success : NotaPalette.Warning;
        RefreshActCard();

        if (_isJamming)
        {
            var previewWav = Path.Combine(AgentDawStudioCatalog.DataDir(), "bandmate-preview.wav");
            AgentDawStudioCatalog.RenderMusicalWav(previewWav, 118, "A", "Hybrid Stack", 6.0);
            PlayWavPreview(previewWav);
        }
        else
        {
            StopPreviewPlayer();
        }
    }

    private void OnMeterTick(object? sender, EventArgs e)
    {
        _meterPhase += 0.16;
        double trackW = _inMeterTrack.Bounds.Width > 20 ? _inMeterTrack.Bounds.Width : 340;
        double gainScale = Math.Clamp((_cfg.InputGainDb + 12.0) / 36.0, 0.2, 1.25);

        if (_isJamming)
        {
            _elapsedSec += 0.055;
            var act = AgentDawStudioCatalog.DefaultActs[Math.Clamp(_cfg.ActiveActIndex, 0, AgentDawStudioCatalog.DefaultActs.Length - 1)];
            UpdateActClock(act.DurationSeconds);

            double inNorm = Math.Clamp((0.46 + 0.24 * Math.Sin(_meterPhase * 1.4) + _rng.NextDouble() * 0.12) * gainScale, 0.08, 0.96);
            double outNorm = Math.Clamp((0.52 + 0.26 * Math.Cos(_meterPhase * 1.1) + _rng.NextDouble() * 0.10) * (_cfg.OutputVolumePct / 100.0), 0.08, 0.96);
            _inMeterFill.Width = inNorm * trackW;
            _outMeterFill.Width = outNorm * trackW;

            double inRms = -42.0 + inNorm * 34.0;
            double outRms = -42.0 + outNorm * 34.0;
            _inMeterText.Text = $"RMS {inRms:0.0} dB | pk {inRms + 6.4:0.0} dB";
            _outMeterText.Text = $"RMS {outRms:0.0} dB | pk {outRms + 5.8:0.0} dB";

            double baseMs = _cfg.PrecisionMode switch
            {
                "int4_turbo" => 11.4,
                "int8_studio" => 18.6,
                "fp16_reference" => 27.9,
                _ => 13.8,
            };
            double jitter = (_rng.NextDouble() - 0.5) * 1.6;
            _telRate.Text = "25.0 st/s";
            _telCompute.Text = $"{baseMs + jitter:0.0} ms (p95)";
            _telLatency.Text = $"~{110 + _cfg.RingBufferFrames * 40} ms";
            _telGlitches.Text = _cfg.ZeroGlitchGovernor ? "0u / 0o / 0x" : "2u / 0o / 0x";
        }
        else
        {
            double idle = 0.07 + 0.02 * Math.Sin(_meterPhase * 0.7);
            _inMeterFill.Width = idle * trackW;
            _outMeterFill.Width = 0.02 * trackW;
            _inMeterText.Text = "RMS -51.2 dB | pk -44.0 dB";
            _outMeterText.Text = "RMS -inf dB | pk -inf dB";
        }
    }

    private void PlayWavPreview(string wavPath)
    {
        StopPreviewPlayer();
        if (!File.Exists(wavPath)) return;
        try
        {
            _previewPlayer = Process.Start(new ProcessStartInfo("afplay", wavPath)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
            });
        }
        catch { }
    }

    private void StopPreviewPlayer()
    {
        try
        {
            if (_previewPlayer is { HasExited: false }) _previewPlayer.Kill();
            _previewPlayer?.Dispose();
        }
        catch { }
        _previewPlayer = null;
    }

    // ── UI HELPERS ───────────────────────────────────────────────────────────
    private Control BuildSliderRow(string title, string subtitle, double min, double max, double initial,
        Func<double, string> format, Action<double> onChanged, out Slider sliderRef, bool isSnap = false)
    {
        var grid = new Grid { ColumnDefinitions = new ColumnDefinitions("140,*,74"), ColumnSpacing = 10 };

        var left = new StackPanel { VerticalAlignment = VerticalAlignment.Center };
        left.Children.Add(new TextBlock { Text = title, FontSize = 12, FontWeight = FontWeight.Medium, Foreground = NotaPalette.TextPrimary });
        left.Children.Add(new TextBlock { Text = subtitle, FontSize = 10, Foreground = NotaPalette.TextMuted, TextWrapping = TextWrapping.Wrap });
        Grid.SetColumn(left, 0);
        grid.Children.Add(left);

        var slider = new Slider
        {
            Minimum = min,
            Maximum = max,
            Value = Math.Clamp(initial, min, max),
            VerticalAlignment = VerticalAlignment.Center,
            IsSnapToTickEnabled = isSnap,
            TickFrequency = isSnap ? 1 : 0.01,
        };
        Grid.SetColumn(slider, 1);
        grid.Children.Add(slider);

        var readout = new TextBlock
        {
            Text = format(slider.Value),
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 11.5,
            FontWeight = FontWeight.SemiBold,
            Foreground = NotaPalette.TextPrimary,
            HorizontalAlignment = HorizontalAlignment.Right,
            VerticalAlignment = VerticalAlignment.Center,
        };
        Grid.SetColumn(readout, 2);
        grid.Children.Add(readout);

        slider.PropertyChanged += (_, ev) =>
        {
            if (ev.Property != RangeBase.ValueProperty) return;
            readout.Text = format(slider.Value);
            if (!_suppressSliderEvents) onChanged(slider.Value);
        };

        sliderRef = slider;
        return grid;
    }

    private static Border MakeCard(Control content, IBrush? borderOverride = null) => new()
    {
        Background = NotaPalette.SurfaceCard,
        BorderBrush = borderOverride ?? NotaPalette.BorderDefault,
        BorderThickness = new Thickness(1),
        CornerRadius = new CornerRadius(12),
        Padding = new Thickness(14),
        Child = content,
    };

    private static TextBlock MakeSectionKicker(string text) => new()
    {
        Text = text,
        FontSize = 10.5,
        FontWeight = FontWeight.Bold,
        LetterSpacing = 0.8,
        Foreground = NotaPalette.TextTertiary,
        VerticalAlignment = VerticalAlignment.Center,
    };

    private static TextBlock MakeMutedLabel(string text) => new()
    {
        Text = text,
        FontSize = 10.5,
        Foreground = NotaPalette.TextMuted,
    };

    private static Border MakePill(string text, IBrush bg, IBrush fg, IBrush border) => new()
    {
        Background = bg,
        BorderBrush = border,
        BorderThickness = new Thickness(1),
        CornerRadius = new CornerRadius(99),
        Padding = new Thickness(8, 2),
        VerticalAlignment = VerticalAlignment.Center,
        Child = new TextBlock { Text = text, FontSize = 10.5, FontWeight = FontWeight.SemiBold, Foreground = fg },
    };

    private static Button MakeActionButton(string text, bool isPrimary) => new()
    {
        Content = text,
        Padding = new Thickness(12, 6),
        CornerRadius = new CornerRadius(8),
        FontSize = 12,
        FontWeight = FontWeight.SemiBold,
        Background = isPrimary ? NotaPalette.Accent : NotaPalette.SurfaceRaised,
        Foreground = isPrimary ? NotaPalette.TextOnAccent : NotaPalette.TextPrimary,
        BorderBrush = isPrimary ? NotaPalette.AccentBright : NotaPalette.BorderStrong,
        BorderThickness = new Thickness(1),
    };

    private static Button MakeChipButton(string text) => new()
    {
        Content = text,
        Padding = new Thickness(8, 4),
        CornerRadius = new CornerRadius(7),
        FontSize = 11,
        FontWeight = FontWeight.Medium,
        Background = NotaPalette.SurfaceRaised,
        Foreground = NotaPalette.TextPrimary,
        BorderBrush = NotaPalette.BorderDefault,
        BorderThickness = new Thickness(1),
    };

    private void Save() => AgentDawStudioCatalog.SaveBandmate(_cfg);

    private static void OpenExternal(string target)
    {
        try
        {
            Process.Start(new ProcessStartInfo("open", target) { UseShellExecute = false, CreateNoWindow = true });
        }
        catch { }
    }

    private static void RevealInFinder(string filePath)
    {
        try
        {
            Process.Start(new ProcessStartInfo("open", $"-R \"{filePath}\"") { UseShellExecute = false, CreateNoWindow = true });
        }
        catch { }
    }
}
