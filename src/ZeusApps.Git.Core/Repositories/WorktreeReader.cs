namespace ZeusApps.Git.Repositories;

/// <summary>
/// A worktree of the repository. <see cref="Branch"/> is null when detached or bare. <see cref="Missing"/> is true when
/// its folder no longer exists.
/// </summary>
public sealed record WorktreeEntry(string Path, string? Head, string? Branch, bool Bare, bool Missing, bool IsCurrent);

public static class WorktreeReader
{
    public static async Task<IReadOnlyList<WorktreeEntry>> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Worktrees, cancellationToken);
        return Parse(result.StandardOutputText, location);
    }

    internal static List<WorktreeEntry> Parse(string text, RepositoryLocation location)
    {
        var entries = new List<WorktreeEntry>();
        string? path = null, head = null, branch = null;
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
                entries.Add(new WorktreeEntry(full, unborn ? null : head, branch, bare, !bare && !Directory.Exists(full), RepositoryPath.AreSame(full, location.TopFolder)));
            }

            path = head = branch = null;
            bare = false;
        }
    }
}
