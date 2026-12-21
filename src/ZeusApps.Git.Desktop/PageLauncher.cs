using System.Diagnostics;

namespace ZeusApps.Git.Desktop;

/// <summary>Opens a web address in the user's default browser: Windows through the shell, macOS through <c>open</c>.</summary>
internal static class PageLauncher
{
    internal static ProcessStartInfo Describe(string address, bool windows, bool macOS)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
        {
            throw new InvalidOperationException("Only a secure web address is opened.");
        }

        if (windows)
        {
            return new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true };
        }

        if (macOS)
        {
            var info = new ProcessStartInfo("open") { UseShellExecute = false };
            info.ArgumentList.Add(uri.AbsoluteUri);
            return info;
        }

        throw new InvalidOperationException("Opening a page is supported on Windows and macOS.");
    }

    public static Task OpenAsync(string address)
    {
        using var process = Process.Start(Describe(address, OperatingSystem.IsWindows(), OperatingSystem.IsMacOS()));
        return Task.CompletedTask;
    }
}
