using Microsoft.Extensions.Logging;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// The "Switchyard" shortcut in the user's Start menu, added at the first start of an installation and never again, so that a shortcut
/// the user deleted stays deleted. A shortcut that is already there is left alone, whatever it points to, so that the user's own or
/// another program's file is never replaced. Only Windows has one. A development build writes it only into a folder given with
/// <c>--start-menu</c>, never into the user's Start menu.
/// </summary>
internal static class StartMenuShortcut
{
    public const string FileName = AppInfo.DisplayName + ".lnk";

    /// <summary>
    /// Adds the shortcut at the installation's first start when none exists. Never throws: a shortcut is a convenience. A development
    /// build without <paramref name="folderOverride"/> does nothing. <paramref name="userStartMenu"/> replaces the user's folder in tests.
    /// </summary>
    public static void EnsureForInstallation(InstalledRelease installed, bool development, string? folderOverride, ILogger log, string? userStartMenu = null)
    {
        if (!OperatingSystem.IsWindows() || (development && folderOverride is null))
        {
            return;
        }

        try
        {
            if (!installed.Installation.ClaimStartMenuShortcut())
            {
                log.LogInformation("Start menu shortcut: offered at an earlier start");
                return;
            }

            var folder = folderOverride ?? userStartMenu ?? Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            var created = Ensure(folder, installed.Installation.Launcher, Write);
            log.LogInformation("Start menu shortcut: {Outcome}", created ? "added" : "left as it was");
        }
        catch (Exception e)
        {
            log.LogWarning(e, "The Start menu shortcut could not be added");
        }
    }

    private static void Write(string path, string target)
    {
        if (OperatingSystem.IsWindows())
        {
            WindowsShellLink.Create(path, target, target, AppInfo.DisplayName);
        }
    }

    /// <summary>Writes the shortcut with <paramref name="create"/> only when no file of that name exists. Returns whether it did.</summary>
    internal static bool Ensure(string folder, string launcher, Action<string, string> create)
    {
        var path = Path.Combine(folder, FileName);
        if (File.Exists(path))
        {
            return false;
        }

        Directory.CreateDirectory(folder);
        create(path, launcher);
        return true;
    }
}
