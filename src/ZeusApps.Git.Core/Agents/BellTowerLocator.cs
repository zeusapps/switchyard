using System.ComponentModel;
using System.Diagnostics;
using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Agents;

/// <summary>
/// What the search for Bell Tower's program looks at. Every value is read when the search runs. Tests replace the members, so that
/// no test starts the user's Bell Tower.
/// </summary>
public sealed record BellTowerEnvironment
{
    /// <summary>
    /// The environment variable that names the program to use instead of the search. The browser tests set it, so that their backend
    /// finds their stand-in or nothing.
    /// </summary>
    public const string ProgramVariable = "SWITCHYARD_BELL_TOWER";

    /// <summary>The program to use and no other, or null to search. A file that does not exist means there is no Bell Tower.</summary>
    public Func<string?> Program { get; init; } = () => Environment.GetEnvironmentVariable(ProgramVariable);

    /// <summary>Whether Bell Tower can run on this system. It is a Windows program, so elsewhere nothing is searched for.</summary>
    public bool Supported { get; init; } = OperatingSystem.IsWindows();

    /// <summary>How <c>PATH</c> is searched.</summary>
    public ProgramSearchEnvironment Path { get; init; } = new();

    /// <summary>The user's local application data folder.</summary>
    public Func<string> LocalApplicationFolder { get; init; } = () => Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);

    /// <summary>The program files of the running processes named <c>bell-tower</c>.</summary>
    public Func<IEnumerable<string>> RunningPrograms { get; init; } = DefaultRunningPrograms;

    private static List<string> DefaultRunningPrograms()
    {
        var paths = new List<string>();
        foreach (var process in Process.GetProcessesByName(BellTowerLocator.Name))
        {
            using (process)
            {
                try
                {
                    if (process.MainModule?.FileName is { } path)
                    {
                        paths.Add(path);
                    }
                }
                catch (Exception e) when (e is Win32Exception or InvalidOperationException)
                {
                    // Another user's or an elevated process, or one that has just ended.
                }
            }
        }

        return paths;
    }
}

/// <summary>
/// Finds the launcher of Bell Tower: on <c>PATH</c>, then in its usual installation folder, then beside a running
/// <c>bell-tower</c> process. The answer is always the launcher at the top of an installation, which chooses the version.
/// </summary>
public static class BellTowerLocator
{
    public const string Name = "bell-tower";

    public static async Task<ResolvedProgram?> FindAsync(BellTowerEnvironment environment, CancellationToken cancellationToken = default)
    {
        var search = environment.Path;
        if (environment.Program() is { Length: > 0 } named)
        {
            return search.FileExists(named) ? new ResolvedProgram(named, false) : null;
        }

        if (!environment.Supported)
        {
            return null;
        }

        // A new locator each time: it keeps a miss, and Bell Tower can be installed or added to PATH while the app runs.
        if (await new ProgramLocator(search).FindAsync(Name, cancellationToken) is { } onPath && Launcher(onPath.Path, search.FileExists) is { } fromPath)
        {
            return onPath with { Path = fromPath };
        }

        var file = OperatingSystem.IsWindows() ? Name + ".exe" : Name;
        var local = environment.LocalApplicationFolder();
        if (local.Length > 0)
        {
            var usual = System.IO.Path.Combine(local, "Programs", "ZeusApps.BellTower", file);
            if (search.FileExists(usual))
            {
                return new ResolvedProgram(usual, false);
            }
        }

        foreach (var running in environment.RunningPrograms())
        {
            if (search.FileExists(running) && Launcher(running, search.FileExists) is { } fromProcess)
            {
                return new ResolvedProgram(fromProcess, false);
            }
        }

        return null;
    }

    /// <summary>
    /// For a program in a version folder (<c>root/versions/x/bell-tower</c>), the launcher in the root, or null when there is none: a
    /// file of a version folder is never run. Any other program is its own answer.
    /// </summary>
    private static string? Launcher(string program, Func<string, bool> exists)
    {
        var versions = System.IO.Path.GetDirectoryName(System.IO.Path.GetDirectoryName(program));
        if (versions is null || !string.Equals(System.IO.Path.GetFileName(versions), "versions", StringComparison.OrdinalIgnoreCase))
        {
            return program;
        }

        var root = System.IO.Path.GetDirectoryName(versions);
        if (root is null)
        {
            return null;
        }

        var launcher = System.IO.Path.Combine(root, System.IO.Path.GetFileName(program));
        return exists(launcher) ? launcher : null;
    }
}
