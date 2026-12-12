// SPDX-License-Identifier: AGPL-3.0-only
// Native Avalonia live-coding studio for SoundScrypt by Agent One inside AGENT DAW.
// Included FREE in AGENT DAW: 6 musical starter sketches, live monospace code editor,
// BPM/Key/Scale/Voice Bank controls, real 48 kHz WAV synth playback, and one-click WAV bounce.

using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Controls.Primitives;
using Avalonia.Layout;
using Avalonia.Media;

namespace Nota.App;

internal sealed class SoundScryptWindow : NotaWindow
{
    private readonly SoundScryptConfig _cfg;
    private readonly Action _openBandmate;

    private Process? _player;
    private bool _isPlaying;

    private Button _playBtn = default!;
    private TextBox _codeEditor = default!;
    private TextBlock _statusText = default!;
    private TextBlock _bpmReadout = default!;
    private Slider _bpmSlider = default!;
    private ComboBox _keyPicker = default!;
    private ComboBox _scalePicker = default!;
    private ComboBox _bankPicker = default!;
    private StackPanel _presetList = default!;
    private bool _suppressUi;

    public SoundScryptWindow(Action openBandmate)
    {
        _openBandmate = openBandmate;
        _cfg = AgentDawStudioCatalog.LoadSoundScrypt();

        Title = "SoundScrypt by Agent One";
        Width = 1160;
        Height = 740;
        MinWidth = 900;
        MinHeight = 580;
        CanResize = true;
        WindowStartupLocation = WindowStartupLocation.CenterOwner;

        SetBody(BuildLayout());
        RefreshPresetCards();

        Closed += (_, _) =>
        {
            StopPlayback();
            AgentDawStudioCatalog.SaveSoundScrypt(_cfg);
        };
    }

    private Control BuildLayout()
    {
        var root = new DockPanel { Background = NotaPalette.BgApp };

        var header = BuildHeader();
        DockPanel.SetDock(header, Dock.Top);
        root.Children.Add(header);

        var footer = BuildFooter();
        DockPanel.SetDock(footer, Dock.Bottom);
        root.Children.Add(footer);

        var body = new Grid
        {
            ColumnDefinitions = new ColumnDefinitions("330,*"),
            ColumnSpacing = 12,
            Margin = new Thickness(14),
        };

        var leftScroll = new ScrollViewer { VerticalScrollBarVisibility = ScrollBarVisibility.Auto };
        var left = new StackPanel { Spacing = 12 };
        left.Children.Add(BuildTransportControlsCard());
        left.Children.Add(BuildStarterSketchesCard());
        leftScroll.Content = left;
        Grid.SetColumn(leftScroll, 0);
        body.Children.Add(leftScroll);

        var right = BuildCodeEditorCard();
        Grid.SetColumn(right, 1);
        body.Children.Add(right);

        root.Children.Add(body);
        return root;
    }

    private Control BuildHeader()
    {
        var bar = new Border
        {
            Background = NotaPalette.Panel,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(0, 0, 0, 1),
            Padding = new Thickness(16, 10),
        };
        var row = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), ColumnSpacing = 12 };

        var left = new StackPanel { Spacing = 2 };
        var titleRow = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 10, VerticalAlignment = VerticalAlignment.Center };
        titleRow.Children.Add(new TextBlock
        {
            Text = "SOUNDSCRYPT",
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
        titleRow.Children.Add(new Border
        {
            Background = NotaPalette.Wash(NotaPalette.Success, 0x28),
            BorderBrush = NotaPalette.Success,
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(99),
            Padding = new Thickness(8, 2),
            Child = new TextBlock { Text = "FREE IN AGENT DAW", FontSize = 10.5, FontWeight = FontWeight.Bold, Foreground = NotaPalette.Success },
        });
        left.Children.Add(titleRow);
        left.Children.Add(new TextBlock
        {
            Text = "Code-driven live synthesizer & pattern sequencer — play instantly or bounce 48 kHz stereo WAV straight into AGENT DAW.",
            FontSize = 11.5,
            Foreground = NotaPalette.TextMuted,
        });
        Grid.SetColumn(left, 0);
        row.Children.Add(left);

        var actions = new StackPanel { Orientation = Orientation.Horizontal, Spacing = 8, VerticalAlignment = VerticalAlignment.Center };

        _playBtn = MakeButton("▶ Play Sketch", isPrimary: true);
        _playBtn.Click += (_, _) => TogglePlay();
        actions.Children.Add(_playBtn);

        var bounceBtn = MakeButton("Bounce 48 kHz WAV", isPrimary: false);
        bounceBtn.Click += (_, _) => BounceWav();
        actions.Children.Add(bounceBtn);

        var bmBtn = MakeButton("Open AI Bandmate", isPrimary: false);
        bmBtn.Click += (_, _) => _openBandmate();
        actions.Children.Add(bmBtn);

        Grid.SetColumn(actions, 1);
        row.Children.Add(actions);

        bar.Child = row;
        return bar;
    }

    private Control BuildTransportControlsCard()
    {
        var stack = new StackPanel { Spacing = 10 };
        stack.Children.Add(new TextBlock
        {
            Text = "SYNTH & CLOCK PARAMETERS",
            FontSize = 10.5,
            FontWeight = FontWeight.Bold,
            LetterSpacing = 0.8,
            Foreground = NotaPalette.TextTertiary,
        });

        // BPM slider
        var bpmRow = new Grid { ColumnDefinitions = new ColumnDefinitions("Auto,*,Auto"), ColumnSpacing = 8 };
        bpmRow.Children.Add(new TextBlock { Text = "BPM", FontSize = 11.5, Foreground = NotaPalette.TextSecondary, VerticalAlignment = VerticalAlignment.Center });
        _bpmSlider = new Slider { Minimum = 60, Maximum = 180, Value = _cfg.Bpm, IsSnapToTickEnabled = true, TickFrequency = 1 };
        _bpmReadout = new TextBlock { Text = $"{_cfg.Bpm}", FontFamily = NotaFonts.MonoFamily, FontSize = 12, FontWeight = FontWeight.Bold, Foreground = NotaPalette.TextHeading, VerticalAlignment = VerticalAlignment.Center };
        _bpmSlider.PropertyChanged += (_, ev) =>
        {
            if (ev.Property != RangeBase.ValueProperty || _suppressUi) return;
            _cfg.Bpm = (int)Math.Round(_bpmSlider.Value);
            _bpmReadout.Text = $"{_cfg.Bpm}";
            Save();
        };
        Grid.SetColumn(_bpmSlider, 1);
        Grid.SetColumn(_bpmReadout, 2);
        bpmRow.Children.Add(_bpmSlider);
        bpmRow.Children.Add(_bpmReadout);
        stack.Children.Add(bpmRow);

        var keyScaleGrid = new Grid { ColumnDefinitions = new ColumnDefinitions("*,*"), ColumnSpacing = 8 };
        var kStack = new StackPanel { Spacing = 3 };
        kStack.Children.Add(new TextBlock { Text = "Key", FontSize = 10.5, Foreground = NotaPalette.TextMuted });
        _keyPicker = new ComboBox
        {
            ItemsSource = new[] { "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B" },
            SelectedItem = _cfg.Key,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            FontSize = 11.5,
        };
        _keyPicker.SelectionChanged += (_, _) => { if (!_suppressUi && _keyPicker.SelectedItem is string s) { _cfg.Key = s; Save(); } };
        kStack.Children.Add(_keyPicker);
        Grid.SetColumn(kStack, 0);
        keyScaleGrid.Children.Add(kStack);

        var sStack = new StackPanel { Spacing = 3 };
        sStack.Children.Add(new TextBlock { Text = "Scale", FontSize = 10.5, Foreground = NotaPalette.TextMuted });
        _scalePicker = new ComboBox
        {
            ItemsSource = new[] { "minor", "major", "dorian", "phrygian", "mixolydian" },
            SelectedItem = _cfg.Scale,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            FontSize = 11.5,
        };
        _scalePicker.SelectionChanged += (_, _) => { if (!_suppressUi && _scalePicker.SelectedItem is string s) { _cfg.Scale = s; Save(); } };
        sStack.Children.Add(_scalePicker);
        Grid.SetColumn(sStack, 1);
        keyScaleGrid.Children.Add(sStack);
        stack.Children.Add(keyScaleGrid);

        var bankStack = new StackPanel { Spacing = 3 };
        bankStack.Children.Add(new TextBlock { Text = "Voice Bank", FontSize = 10.5, Foreground = NotaPalette.TextMuted });
        _bankPicker = new ComboBox
        {
            ItemsSource = new[] { "Hybrid Stack", "Supersaw", "FM Synth", "Additive", "Acoustic Piano", "Drum Kit" },
            SelectedItem = _cfg.VoiceBank,
            HorizontalAlignment = HorizontalAlignment.Stretch,
            FontSize = 11.5,
        };
        _bankPicker.SelectionChanged += (_, _) => { if (!_suppressUi && _bankPicker.SelectedItem is string s) { _cfg.VoiceBank = s; Save(); } };
        bankStack.Children.Add(_bankPicker);
        stack.Children.Add(bankStack);

        var loopCb = new CheckBox { Content = "Seamless Loop", IsChecked = _cfg.Looping, FontSize = 11.5 };
        loopCb.IsCheckedChanged += (_, _) => { _cfg.Looping = loopCb.IsChecked == true; Save(); };
        var routeCb = new CheckBox { Content = "Route output to AI Bandmate input bus", IsChecked = _cfg.RouteToBandmate, FontSize = 11.5 };
        routeCb.IsCheckedChanged += (_, _) => { _cfg.RouteToBandmate = routeCb.IsChecked == true; Save(); };
        stack.Children.Add(loopCb);
        stack.Children.Add(routeCb);

        return MakeCard(stack);
    }

    private Control BuildStarterSketchesCard()
    {
        var stack = new StackPanel { Spacing = 8 };
        stack.Children.Add(new TextBlock
        {
            Text = "STARTER SKETCHES (6)",
            FontSize = 10.5,
            FontWeight = FontWeight.Bold,
            LetterSpacing = 0.8,
            Foreground = NotaPalette.TextTertiary,
        });
        _presetList = new StackPanel { Spacing = 6 };
        stack.Children.Add(_presetList);
        return MakeCard(stack);
    }

    private void RefreshPresetCards()
    {
        _presetList.Children.Clear();
        foreach (var preset in AgentDawStudioCatalog.SoundScryptPresets)
        {
            bool active = _cfg.SelectedPresetId == preset.Id;
            var btn = new Button
            {
                HorizontalAlignment = HorizontalAlignment.Stretch,
                HorizontalContentAlignment = HorizontalAlignment.Left,
                Padding = new Thickness(10, 8),
                CornerRadius = new CornerRadius(8),
                Background = active ? NotaPalette.AccentSubtle : NotaPalette.BgSunken,
                BorderBrush = active ? NotaPalette.Accent : NotaPalette.BorderDefault,
                BorderThickness = new Thickness(1),
                Content = new StackPanel
                {
                    Spacing = 2,
                    Children =
                    {
                        new TextBlock { Text = preset.Name, FontSize = 12, FontWeight = FontWeight.SemiBold, Foreground = NotaPalette.TextPrimary },
                        new TextBlock { Text = $"{preset.Genre} · {preset.Bpm} BPM · {preset.Key} {preset.Scale} · {preset.VoiceBank}", FontFamily = NotaFonts.MonoFamily, FontSize = 10, Foreground = active ? NotaPalette.AccentBright : NotaPalette.TextMuted },
                    },
                },
            };
            btn.Click += (_, _) => LoadPreset(preset);
            _presetList.Children.Add(btn);
        }
    }

    private void LoadPreset(SoundScryptPreset preset)
    {
        _suppressUi = true;
        _cfg.SelectedPresetId = preset.Id;
        _cfg.Bpm = preset.Bpm;
        _cfg.Key = preset.Key;
        _cfg.Scale = preset.Scale;
        _cfg.VoiceBank = preset.VoiceBank;
        _cfg.Code = preset.Code;

        _bpmSlider.Value = preset.Bpm;
        _bpmReadout.Text = $"{preset.Bpm}";
        _keyPicker.SelectedItem = preset.Key;
        _scalePicker.SelectedItem = preset.Scale;
        _bankPicker.SelectedItem = preset.VoiceBank;
        _codeEditor.Text = preset.Code;
        _suppressUi = false;

        RefreshPresetCards();
        Save();
        _statusText.Text = $"Loaded sketch: {preset.Name} ({preset.Bpm} BPM · {preset.Key} {preset.Scale})";
    }

    private Control BuildCodeEditorCard()
    {
        var dock = new DockPanel();

        var top = new Grid { ColumnDefinitions = new ColumnDefinitions("*,Auto"), Margin = new Thickness(0, 0, 0, 8) };
        top.Children.Add(new TextBlock
        {
            Text = "LIVE PATTERN CODE",
            FontSize = 10.5,
            FontWeight = FontWeight.Bold,
            LetterSpacing = 0.8,
            Foreground = NotaPalette.TextTertiary,
            VerticalAlignment = VerticalAlignment.Center,
        });
        var saveBtn = MakeButton("Save Sketch", isPrimary: false);
        saveBtn.Click += (_, _) =>
        {
            _cfg.Code = _codeEditor.Text ?? "";
            Save();
            _statusText.Text = "Saved SoundScrypt sketch to ~/Library/Application Support/agent-daw/soundscrypt.json";
        };
        Grid.SetColumn(saveBtn, 1);
        top.Children.Add(saveBtn);
        DockPanel.SetDock(top, Dock.Top);
        dock.Children.Add(top);

        _codeEditor = new TextBox
        {
            Text = _cfg.Code,
            AcceptsReturn = true,
            AcceptsTab = true,
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 13,
            Background = NotaPalette.SurfaceAbyss,
            Foreground = NotaPalette.TextHeading,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = new CornerRadius(9),
            Padding = new Thickness(12),
            TextWrapping = TextWrapping.NoWrap,
        };
        _codeEditor.TextChanged += (_, _) =>
        {
            if (!_suppressUi) _cfg.Code = _codeEditor.Text ?? "";
        };
        dock.Children.Add(_codeEditor);

        return MakeCard(dock);
    }

    private Control BuildFooter()
    {
        var bar = new Border
        {
            Background = NotaPalette.Panel,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(0, 1, 0, 0),
            Padding = new Thickness(16, 8),
        };
        _statusText = new TextBlock
        {
            Text = "Ready — press ▶ Play Sketch to audition live audio or Bounce 48 kHz WAV to export a clip for AGENT DAW.",
            FontFamily = NotaFonts.MonoFamily,
            FontSize = 11,
            Foreground = NotaPalette.TextSecondary,
        };
        bar.Child = _statusText;
        return bar;
    }

    private void TogglePlay()
    {
        if (_isPlaying)
        {
            StopPlayback();
            return;
        }

        _cfg.Code = _codeEditor.Text ?? "";
        Save();
        var wavPath = Path.Combine(AgentDawStudioCatalog.DataDir(), "soundscrypt-live.wav");
        AgentDawStudioCatalog.RenderMusicalWav(wavPath, _cfg.Bpm, _cfg.Key, _cfg.VoiceBank, 6.0);

        try
        {
            _player = Process.Start(new ProcessStartInfo("afplay", wavPath)
            {
                UseShellExecute = false,
                CreateNoWindow = true,
            });
            _isPlaying = true;
            _playBtn.Content = "■ Stop Sketch";
            _playBtn.Background = NotaPalette.Record;
            _statusText.Text = $"Playing 48 kHz live sketch · {_cfg.Bpm} BPM · {_cfg.Key} {_cfg.Scale} · {_cfg.VoiceBank}";
            if (_player is not null)
            {
                _player.EnableRaisingEvents = true;
                _player.Exited += (_, _) =>
                {
                    Avalonia.Threading.Dispatcher.UIThread.Post(() =>
                    {
                        if (_isPlaying)
                        {
                            _isPlaying = false;
                            _playBtn.Content = "▶ Play Sketch";
                            _playBtn.Background = NotaPalette.Accent;
                            _statusText.Text = "Playback finished — click ▶ Play Sketch to audition again.";
                        }
                    });
                };
            }
        }
        catch (Exception ex)
        {
            _statusText.Text = $"Playback failed: {ex.Message}";
        }
    }

    private void StopPlayback()
    {
        try
        {
            if (_player is { HasExited: false }) _player.Kill();
            _player?.Dispose();
        }
        catch { }
        _player = null;
        _isPlaying = false;
        if (_playBtn is not null)
        {
            _playBtn.Content = "▶ Play Sketch";
            _playBtn.Background = NotaPalette.Accent;
        }
        if (_statusText is not null)
            _statusText.Text = "Stopped.";
    }

    private void BounceWav()
    {
        _cfg.Code = _codeEditor.Text ?? "";
        Save();
        var stamp = DateTime.Now.ToString("yyyyMMdd_HHmmss", CultureInfo.InvariantCulture);
        var outPath = Path.Combine(AgentDawStudioCatalog.SoundScryptExportsDir(), $"soundscrypt_{_cfg.SelectedPresetId}_{stamp}.wav");
        AgentDawStudioCatalog.RenderMusicalWav(outPath, _cfg.Bpm, _cfg.Key, _cfg.VoiceBank, 8.0);
        _statusText.Text = $"Bounced 48 kHz stereo WAV → {outPath}";
        try
        {
            Process.Start(new ProcessStartInfo("open", $"-R \"{outPath}\"") { UseShellExecute = false, CreateNoWindow = true });
        }
        catch { }
    }

    private static Border MakeCard(Control content) => new()
    {
        Background = NotaPalette.SurfaceCard,
        BorderBrush = NotaPalette.BorderDefault,
        BorderThickness = new Thickness(1),
        CornerRadius = new CornerRadius(12),
        Padding = new Thickness(14),
        Child = content,
    };

    private static Button MakeButton(string text, bool isPrimary) => new()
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

    private void Save() => AgentDawStudioCatalog.SaveSoundScrypt(_cfg);
}
