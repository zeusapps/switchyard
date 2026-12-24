namespace ZeusApps.Git.Repositories;

/// <summary>Where a repository lives, all in the system's own path form.</summary>
public sealed record RepositoryLocation(string TopFolder, string GitFolder, string CommonFolder)
{
    /// <summary>The key for write queues and shared watchers: one per repository, whatever the worktree.</summary>
    public string Key => RepositoryPath.Normalize(CommonFolder);
}

public enum OpenRefusal
{
    FolderMissing,
    NotARepository,
    BareOrGitFolder,

    /// <summary>Git refused for another reason. The message is git's standard error output, unchanged.</summary>
    GitFailed,
}

public sealed record OpenRepositoryResult(RepositoryLocation? Location, OpenRefusal? Refusal, string? Message)
{
    public bool Opened => Location is not null;
}

public static class RepositoryPath
{
    /// <summary>Both systems' usual file systems ignore case, so the same folder is the same tab whatever its spelling.</summary>
    public static StringComparer Comparer { get; } =
        OperatingSystem.IsWindows() || OperatingSystem.IsMacOS() ? StringComparer.OrdinalIgnoreCase : StringComparer.Ordinal;

    public static bool AreSame(string? first, string? second) =>
        first is not null && second is not null && Comparer.Equals(Normalize(first), Normalize(second));

    /// <summary>True when the path is the folder or lies below it, in the file system's case rule.</summary>
    public static bool IsInside(string path, string folder)
    {
        path = Normalize(path);
        folder = Normalize(folder);
        return Comparer.Equals(path, folder)
            || (path.Length > folder.Length && path[folder.Length] == Path.DirectorySeparatorChar && Comparer.Equals(path[..folder.Length], folder));
    }

    /// <summary>The full path in the system's form, without a trailing separator (except for a root).</summary>
    public static string Normalize(string path)
    {
        var full = Path.GetFullPath(path);
        var root = Path.GetPathRoot(full);
        return full.Length > (root?.Length ?? 0) ? full.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) : full;
    }
}

/// <summary>Decision 2: turns a chosen folder into a repository's identity, or says why it cannot be opened.</summary>
public static class RepositoryOpener
{
    public const string NotARepositoryMessage = "The folder is not a git repository.";
    public const string BareOrGitFolderMessage = "Bare repositories and git folders cannot be opened.";
    public const string FolderMissingMessage = "The folder does not exist.";

    public static async Task<OpenRepositoryResult> OpenAsync(GitClient git, string folder, CancellationToken cancellationToken = default)
    {
        if (!Directory.Exists(folder))
        {
            return Refused(OpenRefusal.FolderMissing, FolderMissingMessage);
        }

        var result = await git.RunAsync(folder, GitCommands.Identify, cancellationToken);
        var lines = result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries).Select(line => line.TrimEnd('\r')).ToArray();

        // The first two answers come before --show-toplevel, which fails in a bare repository and in a git folder.
        if (lines.Length >= 2 && (lines[0] == "true" || lines[1] == "true"))
        {
            return Refused(OpenRefusal.BareOrGitFolder, BareOrGitFolderMessage);
        }

        var error = result.StandardErrorText.Trim();
        if (result.ExitCode != 0)
        {
            return error.Contains("not a git repository (or any", StringComparison.OrdinalIgnoreCase)
                ? Refused(OpenRefusal.NotARepository, NotARepositoryMessage)
                : Refused(OpenRefusal.GitFailed, error);
        }

        if (lines.Length < 5)
        {
            return Refused(OpenRefusal.GitFailed, "git gave an unexpected answer: " + string.Join(" | ", lines));
        }

        var gitFolder = RepositoryPath.Normalize(lines[2]);
        var commonFolder = RepositoryPath.Normalize(lines[3]);
        return new OpenRepositoryResult(new RepositoryLocation(RepositoryPath.Normalize(lines[4]), gitFolder, commonFolder), null, null);
    }

    private static OpenRepositoryResult Refused(OpenRefusal refusal, string message) => new(null, refusal, message);
}
