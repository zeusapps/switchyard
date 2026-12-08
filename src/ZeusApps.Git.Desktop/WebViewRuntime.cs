using System.Runtime.InteropServices;

namespace ZeusApps.Git.Desktop;

public sealed record WebViewRuntimeStatus(bool Available, string? Version)
{
    public const string DownloadPage = "https://developer.microsoft.com/microsoft-edge/webview2/";
}

/// <summary>
/// Checks for the Windows WebView2 runtime with the same loader function that the window library uses. The library installs the
/// runtime itself when it finds none: it downloads a setup program into the current folder and runs it. The app never allows that,
/// so this check runs first and a missing runtime stops the start.
/// </summary>
public static class WebViewRuntime
{
    private const int Ok = 0;

    [UnmanagedFunctionPointer(CallingConvention.StdCall)]
    private delegate int GetAvailableVersion([MarshalAs(UnmanagedType.LPWStr)] string? browserExecutableFolder, out IntPtr version);

    /// <summary>Throws when the window cannot be created because the runtime is missing. Does nothing on other systems.</summary>
    public static void Require() => Require(OperatingSystem.IsWindows(), Find);

    internal static void Require(bool isWindows, Func<WebViewRuntimeStatus> find)
    {
        if (isWindows && !find().Available)
        {
            throw new InvalidOperationException(
                $"The WebView2 runtime is not installed, so the window cannot be created. Install it from {WebViewRuntimeStatus.DownloadPage} and start the app again.");
        }
    }

    /// <summary>Asks the loader shipped with the window library. The WEBVIEW2_BROWSER_EXECUTABLE_FOLDER variable is honored, as it is by the window.</summary>
    public static WebViewRuntimeStatus Find()
    {
        var loader = LoaderPaths().FirstOrDefault(File.Exists);
        if (loader is null || !NativeLibrary.TryLoad(loader, out var library))
        {
            return new WebViewRuntimeStatus(false, null);
        }

        try
        {
            if (!NativeLibrary.TryGetExport(library, "GetAvailableCoreWebView2BrowserVersionString", out var export))
            {
                return new WebViewRuntimeStatus(false, null);
            }

            var function = Marshal.GetDelegateForFunctionPointer<GetAvailableVersion>(export);
            var result = function(null, out var version);
            try
            {
                return result == Ok && version != IntPtr.Zero
                    ? new WebViewRuntimeStatus(true, Marshal.PtrToStringUni(version))
                    : new WebViewRuntimeStatus(false, null);
            }
            finally
            {
                if (version != IntPtr.Zero)
                {
                    Marshal.FreeCoTaskMem(version);
                }
            }
        }
        finally
        {
            NativeLibrary.Free(library);
        }
    }

    private static IEnumerable<string> LoaderPaths()
    {
        var architecture = RuntimeInformation.ProcessArchitecture == Architecture.Arm64 ? "win-arm64" : "win-x64";
        yield return Path.Combine(AppContext.BaseDirectory, "WebView2Loader.dll");
        yield return Path.Combine(AppContext.BaseDirectory, "runtimes", architecture, "native", "WebView2Loader.dll");
    }
}
