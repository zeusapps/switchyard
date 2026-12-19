using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Drafts;

/// <summary>A program that was found. A command script (<c>.cmd</c>, <c>.bat</c>) has to run through <c>cmd.exe</c>.</summary>
public sealed record ResolvedProgram(string Path, bool IsCommandScript);

/// <summary>
/// What the search for a client program looks at. Every value is read when the search runs. Tests replace the members to
/// exercise both platforms' rules on one system.
/// </summary>
public sealed record ProgramSearchEnvironment
{
    public HostPlatform Platform { get; init; } = GitSearchEnvironment.CurrentPlatform();

    public Func<string?> PathVariable { get; init; } = () => Environment.GetEnvironmentVariable("PATH");

    public Func<string, bool> FileExists { get; init; } = File.Exists;

    /// <summary>The user's home folder.</summary>
    public Func<string> HomeFolder { get; init; } = () => Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);

    /// <summary>The roaming application data folder on Windows, where npm puts global programs. Empty elsewhere.</summary>
    public Func<string> RoamingFolder { get; init; } = () => Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData);

    /// <summary>
    /// Asks the user's login shell where a program is (<c>command -v</c>), or returns null. An app that was started from the Finder
    /// does not have the path that the user's terminal has.
    /// </summary>
    public Func<string, CancellationToken, Task<string?>> LoginShellLookup { get; init; } = DefaultLoginShellLookupAsync;

    private static async Task<string?> DefaultLoginShellLookupAsync(string name, CancellationToken cancellationToken)
    {
        var shell = Environment.GetEnvironmentVariable("SHELL");
        if (string.IsNullOrEmpty(shell) || !File.Exists(shell))
        {
            shell = "/bin/zsh";
        }

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(TimeSpan.FromSeconds(5));
        try
        {
            // The name is one of our own constants, so nothing here can be changed from outside.
            var result = await new ProcessRunner().RunAsync(new ProcessRequest(shell, ["-lc", "command -v " + name]), timeout.Token);
            if (result.ExitCode != 0)
            {
                return null;
            }

            // A login shell may print its own messages first. The answer is the last line that is an absolute path.
            return result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .LastOrDefault(line => line.StartsWith('/'));
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or OperationCanceledException && !cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }
}

/// <summary>Finds a client program by name: <c>PATH</c> first, then the usual folders, then (on macOS) the login shell. Results are cached until <see cref="Forget"/>.</summary>
public sealed class ProgramLocator(ProgramSearchEnvironment? environment = null)
{
    private readonly ProgramSearchEnvironment environment = environment ?? new ProgramSearchEnvironment();
    private readonly Lock gate = new();
    private readonly Dictionary<string, ResolvedProgram?> found = [];

    /// <summary>Drops what was found, so the next search looks again.</summary>
    public void Forget()
    {
        lock (gate)
        {
            found.Clear();
        }
    }

    public async Task<ResolvedProgram?> FindAsync(string name, CancellationToken cancellationToken = default)
    {
        lock (gate)
        {
            if (found.TryGetValue(name, out var cached))
            {
                return cached;
            }
        }

        var result = FindInFolders(name);
        if (result is null && environment.Platform == HostPlatform.MacOS)
        {
            var path = await environment.LoginShellLookup(name, cancellationToken);
            if (path is not null && environment.FileExists(path))
            {
                result = new ResolvedProgram(path, false);
            }
        }

        // A miss is kept too, so the login shell is asked once. The caller calls Forget to look again, for example after a failed draft.
        lock (gate)
        {
            found[name] = result;
        }

        return result;
    }

    private ResolvedProgram? FindInFolders(string name)
    {
        var windows = environment.Platform == HostPlatform.Windows;
        var separator = windows ? ';' : ':';
        var folders = (environment.PathVariable() ?? string.Empty)
            .Split(separator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(folder => folder.Trim('"'))
            .Where(IsRooted)
            .Concat(UsualFolders());
        foreach (var folder in folders)
        {
            foreach (var extension in windows ? new[] { ".exe", ".cmd" } : [string.Empty])
            {
                var candidate = Join(folder, name + extension);
                if (environment.FileExists(candidate))
                {
                    return new ResolvedProgram(candidate, extension == ".cmd");
                }
            }
        }

        return null;
    }

    private IEnumerable<string> UsualFolders()
    {
        var home = environment.HomeFolder();
        switch (environment.Platform)
        {
            case HostPlatform.Windows:
                if (home.Length > 0)
                {
                    yield return Join(home, @".local\bin");
                }

                var roaming = environment.RoamingFolder();
                if (roaming.Length > 0)
                {
                    yield return Join(roaming, "npm");
                }

                break;
            default:
                if (home.Length > 0)
                {
                    yield return Join(home, ".local/bin");
                }

                yield return "/opt/homebrew/bin";
                yield return "/usr/local/bin";
                break;
        }
    }

    private bool IsRooted(string folder) => environment.Platform == HostPlatform.Windows
        ? folder.StartsWith(@"\\", StringComparison.Ordinal) || (folder.Length >= 3 && char.IsAsciiLetter(folder[0]) && folder[1] == ':')
        : folder.StartsWith('/');

    private string Join(string folder, string file) => environment.Platform == HostPlatform.Windows
        ? folder.TrimEnd('\\') + "\\" + file
        : folder.TrimEnd('/') + "/" + file;
}

/// <summary>Builds the process request for a client program, so that no text of the prompt can reach a command line.</summary>
public static class ProgramCommand
{
    /// <summary>
    /// A program starts directly. A command script starts through <c>cmd.exe /d /s /c</c> with the whole line wrapped in one more pair
    /// of quotes, which is what <c>/s</c> removes, so a script path with spaces or parentheses survives. Arguments for a script have
    /// to be plain (letters, digits and <c>. _ - = : / \</c>), because <c>cmd.exe</c> interprets every other character. An empty
    /// argument is passed as <c>""</c>.
    /// </summary>
    public static ProcessRequest Create(ResolvedProgram program, IReadOnlyList<string> arguments, string? workingDirectory = null, byte[]? input = null)
    {
        if (!program.IsCommandScript)
        {
            return new ProcessRequest(program.Path, arguments) { WorkingDirectory = workingDirectory, Input = input };
        }

        foreach (var argument in arguments)
        {
            if (!argument.All(IsPlain))
            {
                throw new ArgumentException("An argument for a command script has to be plain text.", nameof(arguments));
            }
        }

        if (program.Path.Contains('"') || program.Path.Contains('%'))
        {
            throw new ArgumentException("The path of a command script cannot contain quotes or percent signs.", nameof(program));
        }

        var comspec = Environment.GetEnvironmentVariable("ComSpec");
        var line = $"/d /s /c \"\"{program.Path}\"" + string.Concat(arguments.Select(argument => " " + (argument.Length == 0 ? "\"\"" : argument))) + "\"";
        return new ProcessRequest(string.IsNullOrEmpty(comspec) ? "cmd.exe" : comspec, [])
        {
            RawArguments = line,
            WorkingDirectory = workingDirectory,
            Input = input,
        };
    }

    private static bool IsPlain(char c) => char.IsAsciiLetterOrDigit(c) || c is '.' or '_' or '-' or '=' or ':' or '/' or '\\';
}
