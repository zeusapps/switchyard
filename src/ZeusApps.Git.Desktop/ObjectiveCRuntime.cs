using System.Runtime.InteropServices;
using System.Runtime.Versioning;

namespace ZeusApps.Git.Desktop;

/// <summary>The few calls into the Objective-C runtime that the macOS window code needs, shared by the Dock icon, the activation and the menu bar.</summary>
[SupportedOSPlatform("macos")]
internal static class ObjectiveCRuntime
{
    private const string Library = "/usr/lib/libobjc.A.dylib";

    [DllImport(Library, EntryPoint = "objc_getClass")]
    public static extern IntPtr GetClass([MarshalAs(UnmanagedType.LPUTF8Str)] string name);

    [DllImport(Library, EntryPoint = "sel_registerName")]
    public static extern IntPtr RegisterSelector([MarshalAs(UnmanagedType.LPUTF8Str)] string name);

    [DllImport(Library, EntryPoint = "objc_msgSend")]
    public static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector);

    [DllImport(Library, EntryPoint = "objc_msgSend")]
    public static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, [MarshalAs(UnmanagedType.I1)] bool argument);

    [DllImport(Library, EntryPoint = "objc_msgSend")]
    public static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, IntPtr argument);

    [DllImport(Library, EntryPoint = "objc_msgSend")]
    public static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, nuint argument);

    [DllImport(Library, EntryPoint = "objc_msgSend")]
    public static extern IntPtr SendMessage(IntPtr receiver, IntPtr selector, IntPtr first, IntPtr second, IntPtr third);

    /// <summary>An NSString with the text. It is autoreleased, and the native copy of the text is freed once the string exists.</summary>
    public static IntPtr NewString(string text)
    {
        var utf8 = Marshal.StringToCoTaskMemUTF8(text);
        try
        {
            return SendMessage(GetClass("NSString"), RegisterSelector("stringWithUTF8String:"), utf8);
        }
        finally
        {
            Marshal.FreeCoTaskMem(utf8);
        }
    }
}
