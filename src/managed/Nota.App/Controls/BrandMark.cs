// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
// Modified for Agent DAW: the Agent One symbol and the AGENT DAW wordmark.
//
// The symbol is one white PNG (assets/brand/agent-one-symbol.png) used as an opacity mask over a
// theme brush, so it is ink on every theme and follows a live switch without a rebuild. The
// wordmark is live text in Michroma — the face of the Agent One wordmark — never an image.

using System;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Platform;

namespace Nota.App;

/// <summary>The Agent One symbol in a theme brush.</summary>
internal sealed class AgentOneSymbol : Control
{
    private static Bitmap? _mask;
    private static bool _loaded;

    public static readonly StyledProperty<IBrush?> FillProperty =
        AvaloniaProperty.Register<AgentOneSymbol, IBrush?>(nameof(Fill));

    static AgentOneSymbol() => AffectsRender<AgentOneSymbol>(FillProperty);

    public AgentOneSymbol(double size = 16)
    {
        Width = size;
        Height = size;
    }

    /// <summary>The brush the symbol is drawn in; the heading ink when unset.</summary>
    public IBrush? Fill { get => GetValue(FillProperty); set => SetValue(FillProperty, value); }

    private static Bitmap? Mask()
    {
        if (_loaded) return _mask;
        _loaded = true;
        try
        {
            using var s = AssetLoader.Open(new Uri("avares://Nota.App/Assets/agent-one-symbol.png"));
            _mask = new Bitmap(s);
        }
        catch { /* decorative: the wordmark still reads without it */ }
        return _mask;
    }

    public override void Render(DrawingContext ctx)
    {
        if (Mask() is not { } mask) return;
        var rect = new Rect(Bounds.Size);
        using (ctx.PushOpacityMask(new ImageBrush(mask) { Stretch = Stretch.Uniform }, rect))
            ctx.FillRectangle(Fill ?? NotaPalette.TextHeading, rect);
    }
}

/// <summary>"AGENT DAW" set in Michroma.</summary>
internal static class BrandWordmark
{
    public const string Text = "AGENT DAW";

    public static TextBlock Create(double size, IBrush? brush = null) => new()
    {
        Text = Text,
        FontFamily = NotaFonts.BrandFamily,
        FontSize = size,
        FontWeight = FontWeight.Normal,
        LetterSpacing = size * 0.08,
        Foreground = brush ?? NotaPalette.TextHeading,
        VerticalAlignment = VerticalAlignment.Center,
    };

    /// <summary>The wordmark inside <paramref name="maxWidth"/>: on two lines ("AGENT" over "DAW")
    /// when <paramref name="stacked"/>, and scaled down, never up, when it still would not fit, so
    /// the name is never clipped in a narrow column.</summary>
    public static Control Fitted(double size, double maxWidth, bool stacked, IBrush? brush = null)
    {
        Control mark;
        if (stacked)
        {
            var lines = new StackPanel { Spacing = Math.Round(size * 0.18) };
            foreach (var word in Text.Split(' '))
            {
                var line = Create(size, brush);
                line.Text = word;
                lines.Children.Add(line);
            }
            mark = lines;
        }
        else mark = Create(size, brush);
        return new Viewbox
        {
            Stretch = Stretch.Uniform,
            StretchDirection = StretchDirection.DownOnly,
            MaxWidth = Math.Max(1, maxWidth),
            HorizontalAlignment = HorizontalAlignment.Left,
            Child = mark,
        };
    }

    /// <summary>The symbol and the wordmark side by side, for the title bar.</summary>
    public static StackPanel Lockup(double symbol, double text, IBrush? brush = null)
    {
        var row = new StackPanel { Orientation = Orientation.Horizontal, Spacing = Math.Round(symbol * 0.5), VerticalAlignment = VerticalAlignment.Center };
        row.Children.Add(new AgentOneSymbol(symbol) { Fill = brush, VerticalAlignment = VerticalAlignment.Center });
        row.Children.Add(Create(text, brush));
        return row;
    }
}

/// <summary>The app mark on the welcome, About and splash screens: the Agent One symbol on a
/// raised tile.</summary>
internal sealed class BrandMark : Border
{
    public BrandMark(double size = 56)
    {
        Width = size;
        Height = size;
        CornerRadius = new CornerRadius(size * 12 / 56);
        BorderThickness = new Thickness(1);
        Background = NotaPalette.SurfaceCard;
        BorderBrush = NotaPalette.BorderDefault;
        Child = new AgentOneSymbol(Math.Round(size * 0.62))
        {
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
        };
    }
}
