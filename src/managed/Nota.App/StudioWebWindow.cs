// SPDX-License-Identifier: AGPL-3.0-only
// The native window SoundScrypt and Agent Rack open in: an NSWindow with a WKWebView on macOS,
// the system browser elsewhere.
//
// The tools keep playing behind other windows, because an artist plays them while working in
// AGENT DAW. They stop when their window is closed: the page is told with a
// "studio-window-closed" event, since a closed window and a covered one look the same to it.
// [impl->req~ao-dec-1218~1] [impl->req~ao-dec-1219~1] [impl->req~ao-dec-1227~1] [impl->req~ao-dec-1228~1]

using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using Avalonia.Threading;
using Nota.Application.Localization;

namespace Nota.App;

internal sealed class StudioWebWindow(string titleKey, double width, double height)
{
    private const string ObjC = "/usr/lib/libobjc.dylib";
    private const string WebKitFramework = "/System/Library/Frameworks/WebKit.framework/WebKit";

    private static bool _webKitLoaded;
    private IntPtr _window = IntPtr.Zero;
    private IntPtr _webView = IntPtr.Zero;
    private DispatcherTimer? _closeWatch;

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

    [DllImport(ObjC, EntryPoint = "objc_msgSend")] [return: MarshalAs(UnmanagedType.I1)]
    private static extern bool AskBool(IntPtr target, IntPtr sel);
    [DllImport(ObjC, EntryPoint = "objc_msgSend")] private static extern void SendTwo(IntPtr target, IntPtr sel, IntPtr a, IntPtr b);

    public void Show(string url)
    {
        if (OperatingSystem.IsMacOS() && TryShowMacWindow(url))
            return;
        OpenInBrowser(url);
    }

    private bool TryShowMacWindow(string url)
    {
        try
        {
            if (!_webKitLoaded)
            {
                _webKitLoaded = NativeLibrary.TryLoad(WebKitFramework, out _);
                if (!_webKitLoaded) return false;
            }

            if (_window == IntPtr.Zero && !Create(url)) return false;

            Send(_window, sel_registerName("makeKeyAndOrderFront:"), IntPtr.Zero);
            WatchForClose();
            return true;
        }
        catch
        {
            return false;
        }
    }

    private bool Create(string url)
    {
        // Titled | Closable | Miniaturizable | Resizable
        const nuint styleMask = 1 | 2 | 4 | 8;
        const nuint backingBuffered = 2;
        _window = SendInitWindow(
            Send(objc_getClass("NSWindow"), sel_registerName("alloc")),
            sel_registerName("initWithContentRect:styleMask:backing:defer:"),
            new NSRect(100, 80, width, height), styleMask, backingBuffered, false);
        if (_window == IntPtr.Zero) return false;

        SendBool(_window, sel_registerName("setReleasedWhenClosed:"), false);
        Send(_window, sel_registerName("setTitle:"), NSStringFrom(Loc.T(titleKey)));
        Send(_window, sel_registerName("center"));

        // Dark title bar and window background, so nothing flashes before the page draws.
        var dark = Send(objc_getClass("NSAppearance"), sel_registerName("appearanceNamed:"), NSStringFrom("NSAppearanceNameDarkAqua"));
        if (dark != IntPtr.Zero) Send(_window, sel_registerName("setAppearance:"), dark);
        var black = SendColor(objc_getClass("NSColor"), sel_registerName("colorWithSRGBRed:green:blue:alpha:"), 0, 0, 0, 1);
        if (black != IntPtr.Zero) Send(_window, sel_registerName("setBackgroundColor:"), black);

        var config = Send(Send(objc_getClass("WKWebViewConfiguration"), sel_registerName("alloc")), sel_registerName("init"));
        // Sound may start without a click: Producer presses Play from Agent One, and SoundScrypt
        // builds a song's engine before Play so that Play is heard at once.
        Send(config, sel_registerName("setMediaTypesRequiringUserActionForPlayback:"), IntPtr.Zero);

        _webView = SendInitWebView(
            Send(objc_getClass("WKWebView"), sel_registerName("alloc")),
            sel_registerName("initWithFrame:configuration:"),
            new NSRect(0, 0, width, height), config);
        if (_webView == IntPtr.Zero) return false;

        // Autoresize width + height when the user resizes the window.
        Send(_webView, sel_registerName("setAutoresizingMask:"), (IntPtr)(2 | 16));
        Send(_window, sel_registerName("setContentView:"), _webView);

        var nsUrl = Send(objc_getClass("NSURL"), sel_registerName("URLWithString:"), NSStringFrom(url));
        Send(_webView, sel_registerName("loadRequest:"), Send(objc_getClass("NSURLRequest"), sel_registerName("requestWithURL:"), nsUrl));
        return true;
    }

    // Closed means neither on screen nor in the Dock. A hidden application keeps its windows.
    private void WatchForClose()
    {
        if (_closeWatch is not null) return;
        _closeWatch = new DispatcherTimer(TimeSpan.FromMilliseconds(400), DispatcherPriority.Background, (_, _) =>
        {
            if (AskBool(_window, sel_registerName("isVisible"))
                || AskBool(_window, sel_registerName("isMiniaturized"))
                || AskBool(Send(objc_getClass("NSApplication"), sel_registerName("sharedApplication")), sel_registerName("isHidden")))
                return;
            _closeWatch?.Stop();
            _closeWatch = null;
            Tell("studio-window-closed");
        });
        _closeWatch.Start();
    }

    private void Tell(string eventName) => SendTwo(
        _webView,
        sel_registerName("evaluateJavaScript:completionHandler:"),
        NSStringFrom($"window.dispatchEvent(new Event('{eventName}'))"),
        IntPtr.Zero);

    public void Close()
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
