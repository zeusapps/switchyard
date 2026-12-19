using System.Runtime.InteropServices;
using System.Runtime.Versioning;
using static ZeusApps.Git.Desktop.ObjectiveCRuntime;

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

    /// <summary>Brings the window in front on Windows. Call it on the window's thread.</summary>
    [SupportedOSPlatform("windows")]
    public static void BringWindow(IntPtr windowHandle) => WindowsForeground.Bring(windowHandle);

    /// <summary>
    /// Brings the app in front on macOS. Call it on the main thread. Takes no window handle: the window library has none on macOS,
    /// and reading it there throws.
    /// </summary>
    [SupportedOSPlatform("macos")]
    public static void ActivateApp() => MacActivation.Activate();

    /// <summary>Sets the Dock icon from a PNG file. Call it on the main thread. An unreadable file leaves the default icon.</summary>
    [SupportedOSPlatform("macos")]
    public static void SetApplicationIcon(string pngPath) => MacActivation.SetIcon(pngPath);

    /// <summary>Replaces the menu bar that the window library builds, so that it names Switchyard and has an Edit menu. Call it on the main thread once the window exists.</summary>
    [SupportedOSPlatform("macos")]
    public static void InstallMacMenu() => MacMenu.Install(AppInfo.DisplayName);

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

    /// <summary>[NSApp activateIgnoringOtherApps:YES] through the Objective-C runtime.</summary>
    [SupportedOSPlatform("macos")]
    private static class MacActivation
    {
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
            var path = NewString(pngPath);
            var image = SendMessage(SendMessage(GetClass("NSImage"), RegisterSelector("alloc")), RegisterSelector("initWithContentsOfFile:"), path);
            if (app != IntPtr.Zero && image != IntPtr.Zero)
            {
                SendMessage(app, RegisterSelector("setApplicationIconImage:"), image);
            }
        }
    }
}
