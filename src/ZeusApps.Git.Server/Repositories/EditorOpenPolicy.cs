using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>The system whose rules decide which files may be opened.</summary>
internal enum EditorPlatform
{
    Windows,
    MacOS,
}

/// <summary>
/// Decision 6 of step 10: what the server refuses before it asks the window host to open a file with the system's default application.
/// Repository content is untrusted, so a file is opened only when it lies inside the working tree, is not a link (itself or through a
/// folder), is conflicted now, exists, and is not of a type that the system would run instead of open. Nothing under <c>.git</c> is
/// opened, and on Windows no name with a <c>:</c> (an alternate data stream).
/// </summary>
internal static class EditorOpenPolicy
{
    public const string WouldRun = "This file type would run, not open. Open it from your editor.";

    private static readonly string[] WindowsDenied =
    [
        ".ps1", ".lnk", ".url", ".scr", ".hta", ".msi", ".reg", ".jar", ".vbs", ".js", ".wsf", ".cpl", ".appref-ms",
        // Interpreted scripts, and types that install or launch something.
        ".py", ".pyw", ".pyz", ".rb", ".pl", ".php", ".sh", ".bash", ".zsh", ".psm1", ".psd1", ".ps1xml", ".ps2", ".ps2xml", ".psc1", ".psc2",
        ".msh", ".msh1", ".msh2", ".mshxml", ".ws", ".hlp", ".chm", ".inf", ".pif", ".scf", ".application", ".gadget", ".msp", ".appx", ".msix",
        ".appinstaller", ".diagcab", ".website", ".xbap", ".settingcontent-ms", ".vsto", ".xll", ".iqy", ".library-ms", ".searchconnector-ms", ".theme", ".themepack",
    ];

    /// <summary>What <c>PATHEXT</c> holds on a plain Windows, so the rule does not depend on the environment of the app. The real <c>PATHEXT</c> is added.</summary>
    private static readonly string[] WindowsDefaultPathExt = [".com", ".exe", ".bat", ".cmd", ".vbs", ".vbe", ".js", ".jse", ".wsf", ".wsh", ".msc"];

    private static readonly string[] MacDenied =
    [
        ".app", ".command", ".tool", ".terminal", ".workflow", ".sh", ".pkg", ".dmg",
        ".jar", ".fileloc", ".inetloc", ".webloc", ".py", ".rb", ".pl", ".php", ".zsh", ".bash", ".scpt", ".scptd", ".applescript",
        ".action", ".prefpane", ".kext", ".mpkg", ".osax", ".qlgenerator", ".saver", ".widget",
    ];

    public static EditorPlatform Current => OperatingSystem.IsMacOS() ? EditorPlatform.MacOS : EditorPlatform.Windows;

    /// <summary>True when the file name's type is on the list of the platform. The list for Windows holds the extensions of <c>PATHEXT</c> too.</summary>
    public static bool WouldRunFile(string fileName, EditorPlatform platform, string? pathExt = null)
    {
        if (platform == EditorPlatform.MacOS)
        {
            return MacDenied.Contains(Path.GetExtension(fileName), StringComparer.OrdinalIgnoreCase);
        }

        // Windows ignores trailing dots and spaces in a name.
        var extension = Path.GetExtension(fileName.TrimEnd('.', ' '));
        var denied = WindowsDenied.Concat(WindowsDefaultPathExt)
            .Concat((pathExt ?? Environment.GetEnvironmentVariable("PATHEXT") ?? string.Empty).Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
        return extension.Length > 0 && denied.Contains(extension, StringComparer.OrdinalIgnoreCase);
    }

    /// <summary>
    /// The full path of the file to open. A path that is not well formed is an <see cref="ArgumentException"/> (a 400); every refusal
    /// is a <see cref="WriteRefusedException"/> with a sentence for the user.
    /// </summary>
    public static string Check(string topFolder, string? path, EditorPlatform platform, IReadOnlyCollection<string> conflicted, string? pathExt = null)
    {
        if (string.IsNullOrEmpty(path) || path.Contains('\0'))
        {
            throw new ArgumentException("A path is needed.", nameof(path));
        }

        var top = RepositoryPath.Normalize(topFolder);
        var full = RepositoryPath.Normalize(Path.GetFullPath(Path.Combine(top, path)));
        if (!WatchRoots.IsInside(full, top) || RepositoryPath.Comparer.Equals(full, top))
        {
            throw new WriteRefusedException("The file is outside the repository.");
        }

        var relative = full[top.Length..].TrimStart(Path.DirectorySeparatorChar);
        var parts = relative.Split(Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries);
        if (platform == EditorPlatform.Windows && relative.Contains(':'))
        {
            throw new WriteRefusedException("This file name is not opened.");
        }

        if (parts.Any(part => string.Equals(part, ".git", StringComparison.OrdinalIgnoreCase)))
        {
            throw new WriteRefusedException("Files in the git folder are not opened.");
        }

        // The file must be conflicted right now: the action is for resolving conflicts, nothing else.
        var name = relative.Replace(Path.DirectorySeparatorChar, '/');
        if (!conflicted.Contains(name, RepositoryPath.Comparer))
        {
            throw new WriteRefusedException("That file is not conflicted; look again.");
        }

        // Every part below the working tree, so a link to a folder that leads out of it is refused as well as a link to a file.
        var current = top;
        foreach (var part in parts)
        {
            current = Path.Combine(current, part);
            if (new FileInfo(current).LinkTarget is not null)
            {
                throw new WriteRefusedException("A link is not opened. Open the file it points to from your editor.");
            }
        }

        if (!File.Exists(full))
        {
            throw new WriteRefusedException("The file does not exist.");
        }

        if (WouldRunFile(Path.GetFileName(full), platform, pathExt)
            || (platform == EditorPlatform.MacOS && !OperatingSystem.IsWindows() && (File.GetUnixFileMode(full) & (UnixFileMode.UserExecute | UnixFileMode.GroupExecute | UnixFileMode.OtherExecute)) != 0))
        {
            throw new WriteRefusedException(WouldRun);
        }

        return full;
    }
}
