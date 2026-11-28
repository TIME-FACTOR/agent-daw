// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (c) 2026 Egor Khindikaynen (Nota). See LICENSES/ for license terms.
//
// Splash screen — a borderless, centred window shown the instant the app launches
// while the audio engine and services spin up (see App.OnFrameworkInitializationCompleted).
// It is dismissed the moment the main window is ready. No chrome, no taskbar entry.
// The card carries the release's own art (specs/074): SplashArtComposer turns the version
// into a composition, so every release opens with a picture of its own. The brand mark,
// version and an indeterminate progress bar (so the launch never looks frozen) sit on the
// plain ground beside it. If the art fails for any reason, the plain card from before is
// shown instead — the art never stands between the user and the app.

using System;
using Avalonia;
using Avalonia.Controls;
using AvDecorations = Avalonia.Controls.WindowDecorations;
using Avalonia.Controls.Primitives;
using Avalonia.Layout;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Platform;
using Nota.Application.Localization;

namespace Nota.App;

public sealed class SplashWindow : Window
{
    public SplashWindow()
    {
        WindowDecorations = AvDecorations.None;
        CanResize = false;
        ShowInTaskbar = false;
        Topmost = true;
        Width = SplashScene.Width;
        Height = SplashScene.Height;
        WindowStartupLocation = WindowStartupLocation.CenterScreen;
        Background = Brushes.Transparent;
        TransparencyLevelHint = new[] { WindowTransparencyLevel.Transparent };

        Content = Card(AppInfo.Version);
    }

    /// <summary>The splash card for <paramref name="version"/>: its art, or the plain card when
    /// the art fails. Also drawn by the theme preview's "splash" surface.</summary>
    internal static Control Card(string version)
    {
        try { return ArtCard(SplashArtComposer.Compose(version)); }
        catch { return PlainCard(); }
    }

    /// <summary>The release's art with the brand block on the plain ground of its text region.</summary>
    private static Control ArtCard(SplashScene scene)
    {
        var t = scene.TextRect;
        bool row = scene.Layout == SplashLayout.TextBottom;
        double barW = row ? 160 : t.W - 44;
        int logo = row ? 44 : 40;
        // The room the name has: the text column less its padding, and beside the mark in a row.
        double room = row ? t.W - 44 - logo - 14 : t.W - 44;

        var words = new StackPanel { Spacing = 4, VerticalAlignment = VerticalAlignment.Center };
        // A side column is too narrow for "AGENT DAW" on one line: the name stacks there.
        words.Children.Add(BrandWordmark.Fitted(row ? 21 : 19, room, stacked: !row, NotaPalette.TextPrimary));
        words.Children.Add(new TextBlock
        {
            Text = Loc.F("common.version", AppInfo.Version),
            FontSize = 12,
            Foreground = NotaPalette.TextTertiary,
        });
        words.Children.Add(Bar(barW, new Thickness(0, 8, 0, 0)));

        var brand = new StackPanel
        {
            Orientation = row ? Orientation.Horizontal : Orientation.Vertical,
            Spacing = 14,
            HorizontalAlignment = HorizontalAlignment.Left,
            VerticalAlignment = VerticalAlignment.Center,
        };
        brand.Children.Add(Logo(logo));
        brand.Children.Add(words);

        var text = new Border
        {
            Width = t.W,
            Height = t.H,
            Padding = new Thickness(22, 0),
            Child = brand,
        };
        Canvas.SetLeft(text, t.X);
        Canvas.SetTop(text, t.Y);

        var canvas = new Canvas { Width = SplashScene.Width, Height = SplashScene.Height };
        canvas.Children.Add(new SplashArtView(scene));
        canvas.Children.Add(text);

        // The 1px card edge, as before; the art itself is clipped to the same corner.
        return new Border
        {
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = NotaRadius.Card,
            ClipToBounds = true,
            Child = canvas,
        };
    }

    /// <summary>The splash before specs/074: logo, name, version and progress on a plain card.</summary>
    private static Control PlainCard()
    {
        var stack = new StackPanel
        {
            Spacing = 12,
            HorizontalAlignment = HorizontalAlignment.Center,
            VerticalAlignment = VerticalAlignment.Center,
        };
        var logo = Logo(84);
        logo.HorizontalAlignment = HorizontalAlignment.Center;
        stack.Children.Add(logo);
        var name = BrandWordmark.Fitted(25, SplashScene.Width - 48, stacked: false, NotaPalette.TextPrimary);
        name.HorizontalAlignment = HorizontalAlignment.Center;
        stack.Children.Add(name);
        stack.Children.Add(new TextBlock
        {
            Text = Loc.F("common.version", AppInfo.Version),
            FontSize = 11,
            Foreground = NotaPalette.TextTertiary,
            HorizontalAlignment = HorizontalAlignment.Center,
        });
        var bar = Bar(220, new Thickness(0, 10, 0, 0));
        bar.HorizontalAlignment = HorizontalAlignment.Center;
        stack.Children.Add(bar);

        // Rounded card on the transparent window, structured with a 1px border to match
        // the rest of the chrome (no drop shadow — this is a solid launch panel).
        return new Border
        {
            Background = NotaPalette.BgSunken,
            BorderBrush = NotaPalette.BorderDefault,
            BorderThickness = new Thickness(1),
            CornerRadius = NotaRadius.Card,
            Child = stack,
        };
    }

    private static Control Logo(double size) => new BrandMark(size) { HorizontalAlignment = HorizontalAlignment.Left };

    private static ProgressBar Bar(double width, Thickness margin) => new()
    {
        IsIndeterminate = true,
        Width = width,
        Height = 3,
        MinWidth = 0,
        Margin = margin,
        Foreground = NotaPalette.Accent,
        Background = NotaPalette.BorderDefault,
        HorizontalAlignment = HorizontalAlignment.Left,
    };
}
