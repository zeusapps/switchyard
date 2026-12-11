using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>Files with uncommitted changes. Untracked files count as added, renames as modified.</summary>
public sealed record StatusCounts(int Modified, int Added, int Deleted)
{
    public bool HasChanges => Modified + Added + Deleted > 0;
}

/// <summary>
/// The counts together with the size and modification time of every file that status lists (decision 8). Editing a file that is
/// already modified leaves the status output as it was; this tells the difference.
/// </summary>
internal sealed record StatusRead(StatusCounts Counts, string Files);

public static class StatusReader
{
    public static async Task<StatusCounts> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default) =>
        (await ReadWithFilesAsync(git, location, cancellationToken)).Counts;

    internal static async Task<StatusRead> ReadWithFilesAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Status, cancellationToken);
        var text = result.StandardOutputText;
        return new StatusRead(Parse(text), Fingerprint(location.TopFolder, text));
    }

    /// <summary>The paths of the changed and untracked files, from the path in the status output. File attributes only; no content is read.</summary>
    internal static string Fingerprint(string topFolder, string text)
    {
        var builder = new StringBuilder();
        foreach (var path in ChangedPaths(text))
        {
            var info = new FileInfo(Path.Combine(topFolder, path));
            builder.Append(path).Append('\t');
            if (info.Exists)
            {
                builder.Append(info.Length).Append('\t').Append(info.LastWriteTimeUtc.Ticks);
            }
            else
            {
                builder.Append('-');
            }

            builder.Append('\n');
        }

        return builder.ToString();
    }

    /// <summary>The paths of untracked files (not folders that hold another repository).</summary>
    internal static IEnumerable<string> UntrackedPaths(string text)
    {
        foreach (var field in text.Split('\0'))
        {
            if (field.Length > 2 && field[0] == '?' && field[1] == ' ' && !field.EndsWith('/'))
            {
                yield return field[2..];
            }
        }
    }

    private static IEnumerable<string> ChangedPaths(string text)
    {
        var fields = text.Split('\0');
        for (var i = 0; i < fields.Length; i++)
        {
            var field = fields[i];
            if (field.Length < 3)
            {
                continue;
            }

            switch (field[0])
            {
                case '?':
                    yield return field[2..];
                    break;
                case '1':
                    yield return PathAfter(field, 8);
                    break;
                case '2':
                    yield return PathAfter(field, 9);
                    i++; // The original path of a rename or copy is a field of its own.
                    break;
                case 'u':
                    yield return PathAfter(field, 10);
                    break;
            }
        }
    }

    /// <summary>The text after the given number of spaces; the path is the last field and may hold spaces itself.</summary>
    private static string PathAfter(string field, int spaces)
    {
        var index = -1;
        for (var n = 0; n < spaces; n++)
        {
            index = field.IndexOf(' ', index + 1);
            if (index < 0)
            {
                return string.Empty;
            }
        }

        return field[(index + 1)..];
    }

    internal static StatusCounts Parse(string text)
    {
        int modified = 0, added = 0, deleted = 0;
        var fields = text.Split('\0');
        for (var i = 0; i < fields.Length; i++)
        {
            var field = fields[i];
            if (field.Length == 0)
            {
                continue;
            }

            switch (field[0])
            {
                case '?':
                    added++;
                    break;
                case '1' or '2' when field.Length >= 4:
                    var x = field[2];
                    var y = field[3];
                    if (x == 'D' || y == 'D')
                    {
                        deleted++;
                    }
                    else if (x == 'A' || y == 'A')
                    {
                        added++;
                    }
                    else
                    {
                        modified++;
                    }

                    if (field[0] == '2')
                    {
                        i++; // The original path of a rename or copy is a field of its own.
                    }

                    break;
                case 'u':
                    modified++;
                    break;
            }
        }

        return new StatusCounts(modified, added, deleted);
    }
}
