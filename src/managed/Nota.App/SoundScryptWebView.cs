// SPDX-License-Identifier: AGPL-3.0-only
// Native SoundScrypt host inside AGENT DAW. Opens the real Walzer-derived SoundScrypt
// workstation UI (served from AgentDawBridgeServer) inside a native macOS WKWebView
// window with zero Chromium bloat, falling back to the system browser on other platforms.
// [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1]

using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Nota.Application.Localization;

namespace Nota.App;

internal static class SoundScryptWebView
{
    private const string ObjC = "/usr/lib/libobjc.dylib";
    private const string WebKitFramework = "/System/Library/Frameworks/WebKit.framework/WebKit";

    private static IntPtr _window = IntPtr.Zero;
    private static IntPtr _webView = IntPtr.Zero;
    private static bool _webKitLoaded;

    [StructLayout(LayoutKind.Sequential)]
    private struct NSPoint
    {
        public double X;
        public double Y;
        public NSPoint(double x, double y) { X = x; Y = y; }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NSSize
    {
        public double Width;
        public double Height;
        public NSSize(double w, double h) { Width = w; Height = h; }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct NSRect
    {
        public NSPoint Origin;
        public NSSize Size;
        public NSRect(double x, double y, double w, double h)
        {
            Origin = new NSPoint(x, y);
            Size = new NSSize(w, h);
        }
    }

    [DllImport(ObjC)] private static extern IntPtr objc_getClass(string name);
    [DllImport(ObjC)] private static extern IntPtr sel_registerName(string name);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern IntPtr Send(IntPtr target, IntPtr sel);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern IntPtr Send(IntPtr target, IntPtr sel, IntPtr arg);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern void SendBool(IntPtr target, IntPtr sel, [MarshalAs(UnmanagedType.I1)] bool arg);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern IntPtr SendInitWindow(
        IntPtr target, IntPtr sel, NSRect rect, nuint styleMask, nuint backing, [MarshalAs(UnmanagedType.I1)] bool defer);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern IntPtr SendInitWebView(
        IntPtr target, IntPtr sel, NSRect frame, IntPtr configuration);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern IntPtr SendColor(
        IntPtr target, IntPtr sel, double r, double g, double b, double a);

    private static IntPtr NSStringFrom(string text)
    {
        var ptr = Marshal.StringToCoTaskMemUTF8(text);
        try
        {
            return Send(objc_getClass("NSString"), sel_registerName("stringWithUTF8String:"), ptr);
        }
        finally
        {
            Marshal.FreeCoTaskMem(ptr);
        }
    }

    public static void Show(string url)
    {
        if (OperatingSystem.IsMacOS() && TryShowMacWindow(url))
            return;

        OpenInBrowser(url);
    }

    private static bool TryShowMacWindow(string url)
    {
        try
        {
            if (!_webKitLoaded)
            {
                _webKitLoaded = NativeLibrary.TryLoad(WebKitFramework, out _);
                if (!_webKitLoaded) return false;
            }

            if (_window == IntPtr.Zero)
            {
                var frame = new NSRect(120, 100, 1340, 840);
                // Titled | Closable | Miniaturizable | Resizable
                const nuint styleMask = 1 | 2 | 4 | 8;
                const nuint backingBuffered = 2;

                var nsWindowAlloc = Send(objc_getClass("NSWindow"), sel_registerName("alloc"));
                _window = SendInitWindow(
                    nsWindowAlloc,
                    sel_registerName("initWithContentRect:styleMask:backing:defer:"),
                    frame,
                    styleMask,
                    backingBuffered,
                    false);

                if (_window == IntPtr.Zero) return false;

                SendBool(_window, sel_registerName("setReleasedWhenClosed:"), false);
                Send(_window, sel_registerName("setTitle:"), NSStringFrom(Loc.T("main.soundscrypt_window_title")));
                Send(_window, sel_registerName("center"));

                // Dark titlebar & window background matching Walzer's --page (#0a0a0b).
                var darkAppearance = Send(
                    objc_getClass("NSAppearance"),
                    sel_registerName("appearanceNamed:"),
                    NSStringFrom("NSAppearanceNameDarkAqua"));
                if (darkAppearance != IntPtr.Zero)
                    Send(_window, sel_registerName("setAppearance:"), darkAppearance);

                var bg = SendColor(
                    objc_getClass("NSColor"),
                    sel_registerName("colorWithSRGBRed:green:blue:alpha:"),
                    10.0 / 255.0, 10.0 / 255.0, 11.0 / 255.0, 1.0);
                if (bg != IntPtr.Zero)
                    Send(_window, sel_registerName("setBackgroundColor:"), bg);

                var wkConfig = Send(Send(objc_getClass("WKWebViewConfiguration"), sel_registerName("alloc")), sel_registerName("init"));
                var wkAlloc = Send(objc_getClass("WKWebView"), sel_registerName("alloc"));
                _webView = SendInitWebView(
                    wkAlloc,
                    sel_registerName("initWithFrame:configuration:"),
                    new NSRect(0, 0, 1340, 840),
                    wkConfig);

                if (_webView == IntPtr.Zero) return false;

                // Autoresize width + height when the user resizes the window.
                Send(_webView, sel_registerName("setAutoresizingMask:"), (IntPtr)(2 | 16));
                Send(_window, sel_registerName("setContentView:"), _webView);

                LoadUrl(_webView, url);
            }

            Send(_window, sel_registerName("makeKeyAndOrderFront:"), IntPtr.Zero);
            return true;
        }
        catch
        {
            return false;
        }
    }

    private static void LoadUrl(IntPtr webView, string url)
    {
        var nsUrl = Send(objc_getClass("NSURL"), sel_registerName("URLWithString:"), NSStringFrom(url));
        var req = Send(objc_getClass("NSURLRequest"), sel_registerName("requestWithURL:"), nsUrl);
        Send(webView, sel_registerName("loadRequest:"), req);
    }

    public static void Close()
    {
        if (!OperatingSystem.IsMacOS() || _window == IntPtr.Zero) return;
        try { Send(_window, sel_registerName("close")); } catch { }
    }

    private static void OpenInBrowser(string url)
    {
        try
        {
            Process.Start(new ProcessStartInfo { FileName = url, UseShellExecute = true });
        }
        catch { }
    }
}
