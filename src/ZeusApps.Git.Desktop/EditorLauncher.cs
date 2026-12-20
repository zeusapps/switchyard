using System.Diagnostics;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// Opens a file with the system's default application (decision 6 of step 10). Windows starts the file with the shell's default action; macOS
/// runs <c>open</c> with the path as one argument. The server has already refused paths outside the working tree, links and file types that
/// would run instead of open; this is only the platform part.
/// </summary>
internal static class EditorLauncher
{
    /// <summary>How the file is started on the system. Throws <see cref="InvalidOperationException"/> on a system that is not supported.</summary>
    internal static ProcessStartInfo Describe(string path, bool windows, bool macOS)
    {
        if (!Path.IsPathFullyQualified(path))
        {
            throw new InvalidOperationException("An absolute path is needed.");
        }

        if (windows)
        {
            return new ProcessStartInfo(path) { UseShellExecute = true };
        }

        if (macOS)
        {
            var info = new ProcessStartInfo("open") { UseShellExecute = false };
            info.ArgumentList.Add(path);
            return info;
        }

        throw new InvalidOperationException("Opening a file is supported on Windows and macOS.");
    }

    public static Task OpenAsync(string path, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        using var process = Process.Start(Describe(path, OperatingSystem.IsWindows(), OperatingSystem.IsMacOS()));
        return Task.CompletedTask;
    }
}
