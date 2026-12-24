namespace ZeusApps.Git.Repositories;

/// <summary>
/// A worktree of the repository. <see cref="Branch"/> is null when detached or bare. <see cref="Missing"/> is true when
/// its folder no longer exists.
/// </summary>
public sealed record WorktreeEntry(string Path, string? Head, string? Branch, bool Bare, bool Missing, bool IsCurrent)
{
    /// <summary>Why the worktree is locked in git, empty when no reason was given; null when it is not locked.</summary>
    public string? LockReason { get; init; }
}

public static class WorktreeReader
{
    /// <summary>
    /// True when the folder of a linked worktree is no longer one: the folder or its <c>.git</c> file is gone, or the file names a git
    /// folder that does not exist. Git must not run in such a folder: without the file it would use a repository above it.
    /// </summary>
    public static bool IsRemoved(string folder)
    {
        var marker = Path.Combine(folder, ".git");
        if (!File.Exists(marker))
        {
            return true;
        }

        try
        {
            return NamedGitFolder(folder, File.ReadAllText(marker)) is { } named && !Directory.Exists(named);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // Another program holds the file: it is there, so the worktree is not taken for removed.
            return false;
        }
    }

    /// <summary>The git folder that the text of a <c>.git</c> file names, or null when it names none.</summary>
    private static string? NamedGitFolder(string folder, string text)
    {
        const string Prefix = "gitdir:";
        return text.StartsWith(Prefix, StringComparison.Ordinal) ? Path.GetFullPath(text[Prefix.Length..].Trim(), folder) : null;
    }

    /// <summary>
    /// The git folder of a worktree (its <c>.git</c> folder, or the one that its <c>.git</c> file names), or null when the folder has
    /// no usable <c>.git</c> of its own (<see cref="IsRemoved"/>), so git must not run in it.
    /// </summary>
    public static string? GitFolderOf(string folder)
    {
        var marker = Path.Combine(folder, ".git");
        if (Directory.Exists(marker))
        {
            return marker;
        }

        try
        {
            return !IsRemoved(folder) ? NamedGitFolder(folder, File.ReadAllText(marker)) : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    /// <summary>True when the folder has a <c>.git</c> of its own, so git run there cannot find a repository above it.</summary>
    public static bool HasGitEntry(string folder)
    {
        var marker = Path.Combine(folder, ".git");
        return File.Exists(marker) || Directory.Exists(marker);
    }

    public static async Task<IReadOnlyList<WorktreeEntry>> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Worktrees, cancellationToken);
        return Parse(result.StandardOutputText, location);
    }

    internal static List<WorktreeEntry> Parse(string text, RepositoryLocation location)
    {
        var entries = new List<WorktreeEntry>();
        string? path = null, head = null, branch = null, lockReason = null;
        var bare = false;

        // With -z every field ends with NUL and an empty field ends the entry.
        foreach (var field in text.Split('\0'))
        {
            if (field.Length == 0)
            {
                Flush();
            }
            else if (field.StartsWith("worktree ", StringComparison.Ordinal))
            {
                Flush();
                path = field["worktree ".Length..];
            }
            else if (field.StartsWith("HEAD ", StringComparison.Ordinal))
            {
                head = field["HEAD ".Length..];
            }
            else if (field.StartsWith("branch ", StringComparison.Ordinal))
            {
                var name = field["branch ".Length..];
                branch = name.StartsWith("refs/heads/", StringComparison.Ordinal) ? name["refs/heads/".Length..] : name;
            }
            else if (field == "locked" || field.StartsWith("locked ", StringComparison.Ordinal))
            {
                lockReason = field["locked".Length..].TrimStart();
            }
            else if (field == "bare")
            {
                bare = true;
            }
        }

        Flush();
        return entries;

        void Flush()
        {
            if (path is not null)
            {
                var full = RepositoryPath.Normalize(path);
                var unborn = head is not null && head.All(c => c == '0');
                entries.Add(new WorktreeEntry(full, unborn ? null : head, branch, bare, !bare && !Directory.Exists(full), RepositoryPath.AreSame(full, location.TopFolder)) { LockReason = lockReason });
            }

            path = head = branch = lockReason = null;
            bare = false;
        }
    }
}
