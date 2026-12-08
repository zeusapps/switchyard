using ZeusApps.Git.Processes;

namespace ZeusApps.Git;

public enum HostPlatform
{
    Windows,
    MacOS,
    Other,
}

/// <summary>
/// What the git search looks at. Every value is read when the search runs, so git installed after the app started is
/// found. Tests replace the members to exercise the macOS rules on Windows.
/// </summary>
public sealed record GitSearchEnvironment
{
    public HostPlatform Platform { get; init; } = CurrentPlatform();

    /// <summary>The value of the PATH variable at the time of the search.</summary>
    public Func<string?> PathVariable { get; init; } = () => Environment.GetEnvironmentVariable("PATH");

    public Func<string, bool> FileExists { get; init; } = File.Exists;

    /// <summary>The folders that hold program files on Windows, and the home folder on macOS.</summary>
    public Func<Environment.SpecialFolder, string> Folder { get; init; } = Environment.GetFolderPath;

    /// <summary>True when the Xcode command line tools are installed. Without them, /usr/bin/git only opens an installer.</summary>
    public Func<CancellationToken, Task<bool>> DeveloperToolsInstalled { get; init; } = DefaultDeveloperToolsInstalled;

    public static HostPlatform CurrentPlatform() =>
        OperatingSystem.IsWindows() ? HostPlatform.Windows : OperatingSystem.IsMacOS() ? HostPlatform.MacOS : HostPlatform.Other;

    private static async Task<bool> DefaultDeveloperToolsInstalled(CancellationToken cancellationToken)
    {
        try
        {
            var result = await new ProcessRunner().RunAsync(new ProcessRequest("/usr/bin/xcode-select", ["-p"]), cancellationToken);
            return result.ExitCode == 0;
        }
        catch (System.ComponentModel.Win32Exception)
        {
            return false;
        }
    }
}

/// <summary>Finds the git executable: PATH first, then the standard install locations.</summary>
public sealed class GitLocator(GitSearchEnvironment? environment = null)
{
    private const string MacStub = "/usr/bin/git";

    private readonly GitSearchEnvironment environment = environment ?? new GitSearchEnvironment();

    public async Task<string?> FindAsync(CancellationToken cancellationToken = default)
    {
        foreach (var candidate in Candidates())
        {
            if (!environment.FileExists(candidate))
            {
                continue;
            }

            if (environment.Platform == HostPlatform.MacOS && candidate == MacStub && !await environment.DeveloperToolsInstalled(cancellationToken))
            {
                continue;
            }

            return candidate;
        }

        return null;
    }

    private IEnumerable<string> Candidates()
    {
        var separator = environment.Platform == HostPlatform.Windows ? ';' : ':';
        var name = environment.Platform == HostPlatform.Windows ? "git.exe" : "git";
        foreach (var directory in (environment.PathVariable() ?? string.Empty).Split(separator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var folder = directory.Trim('"');
            if (IsRooted(folder))
            {
                yield return Join(folder, name);
            }
        }

        foreach (var candidate in StandardLocations())
        {
            yield return candidate;
        }

        bool IsRooted(string folder) => environment.Platform == HostPlatform.Windows
            ? folder.StartsWith(@"\\", StringComparison.Ordinal) || (folder.Length >= 3 && char.IsAsciiLetter(folder[0]) && folder[1] == ':')
            : folder.StartsWith('/');

        string Join(string folder, string file) => environment.Platform == HostPlatform.Windows
            ? Path.Combine(folder, file)
            : folder.TrimEnd('/') + "/" + file;
    }

    private IEnumerable<string> StandardLocations()
    {
        switch (environment.Platform)
        {
            case HostPlatform.Windows:
                foreach (var (folder, subfolder) in new[]
                {
                    (Environment.SpecialFolder.ProgramFiles, "Git"),
                    (Environment.SpecialFolder.ProgramFilesX86, "Git"),
                    (Environment.SpecialFolder.LocalApplicationData, @"Programs\Git"),
                })
                {
                    var root = environment.Folder(folder);
                    if (root.Length > 0)
                    {
                        yield return Path.Combine(root, subfolder, "cmd", "git.exe");
                    }
                }

                break;
            case HostPlatform.MacOS:
                yield return "/opt/homebrew/bin/git";
                yield return "/usr/local/bin/git";
                yield return "/Library/Developer/CommandLineTools/usr/bin/git";
                yield return "/Applications/Xcode.app/Contents/Developer/usr/bin/git";
                yield return MacStub;
                break;
            default:
                yield return "/usr/bin/git";
                yield return "/usr/local/bin/git";
                break;
        }
    }
}
