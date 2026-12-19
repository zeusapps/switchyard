using System.Runtime.InteropServices;
using System.Runtime.Versioning;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// Bringing a window in front of other programs, which both systems restrict. These are the only operating-system calls of the
/// single-instance feature; the rest of Desktop runs the same on both systems.
/// </summary>
internal static class WindowActivation
{
    /// <summary>Called by the process that was started last, which holds the foreground right: lets the owner's process take the foreground. Does nothing on macOS.</summary>
    public static void AllowForeground(int processId)
    {
        if (OperatingSystem.IsWindows())
        {
            WindowsForeground.Allow(processId);
        }
    }

    /// <summary>Brings the window or the app in front. Call it on the window's thread.</summary>
    public static void Bring(IntPtr windowHandle)
    {
        if (OperatingSystem.IsWindows())
        {
            WindowsForeground.Bring(windowHandle);
        }
        else if (OperatingSystem.IsMacOS())
        {
            MacActivation.Activate();
        }
    }

    /// <summary>Sets the Dock icon from a PNG file. macOS only, on the window's thread; the window library has no icon on macOS. A missing or unreadable file leaves the default icon.</summary>
    public static void SetApplicationIcon(string pngPath)
    {
        if (OperatingSystem.IsMacOS() && File.Exists(pngPath))
        {
            MacActivation.SetIcon(pngPath);
        }
    }

    [SupportedOSPlatform("windows")]
    private static class WindowsForeground
    {
        public static void Allow(int processId) => AllowSetForegroundWindow(processId);

        public static void Bring(IntPtr handle)
        {
            if (handle != IntPtr.Zero)
            {
                SetForegroundWindow(handle);
            }
        }

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool AllowSetForegroundWindow(int processId);

        [DllImport("user32.dll")]
        [return: MarshalAs(UnmanagedType.Bool)]
        private static extern bool SetForegroundWindow(IntPtr handle);
    }

    /// <summary>[NSApp activateIgnoringOtherApps:YES] through the Objective-C runtime. Not tried on a real Mac yet.</summary>
    [SupportedOSPlatform("macos")]
    private static class MacActivation
    {
        private const string ObjectiveC = "/usr/lib/libobjc.A.dylib";

        public static void Activate()
        {
            var app = SendMessage(GetClass("NSApplication"), RegisterSelector("sharedApplication"));
            if (app != IntPtr.Zero)
            {
                SendMessage(app, RegisterSelector("activateIgnoringOtherApps:"), true);
            }
        }

        /// <summary>[NSApp setApplicationIconImage:[[NSImage alloc] initWithContentsOfFile:path]].</summary>
        public static void SetIcon(string pngPath)
        {
            var app = SendMessage(GetClass("NSApplication"), RegisterSelector("sharedApplication"));
            var path = SendMessage(GetClass("NSString"), RegisterSelector("stringWithUTF8String:"), Marshal.StringToCoTaskMemUTF8(pngPath));
            var image = SendMessage(SendMessage(GetClass("NSImage"), RegisterSelector("alloc")), RegisterSelector("initWithContentsOfFile:"), path);
            if (app != IntPtr.Zero && image != IntPtr.Zero)
            {
                SendMessage(app, RegisterSelector("setApplicationIconImage:"), image);
            }
        }

        [DllImport(ObjectiveC, EntryPoint = "objc_getClass")]
        private static extern IntPtr GetClass([MarshalAs(UnmanagedType.LPUTF8Str)] string name);

        [DllImport(ObjectiveC, EntryPoint = "sel_registerName")]
        private static extern IntPtr RegisterSelector([MarshalAs(UnmanagedType.LPUTF8Str)] string name);

        [DllImport(ObjectiveC, EntryPoint = "objc_msgSend")]
        private static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector);

        [DllImport(ObjectiveC, EntryPoint = "objc_msgSend")]
        private static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, [MarshalAs(UnmanagedType.I1)] bool argument);

        [DllImport(ObjectiveC, EntryPoint = "objc_msgSend")]
        private static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, IntPtr argument);
    }
}
