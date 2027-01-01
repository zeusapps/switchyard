using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>Files with uncommitted changes. Untracked files count as added, renames as modified.</summary>
public sealed record StatusCounts(int Modified, int Added, int Deleted)
{
    /// <summary>The files with unresolved conflicts. They are also counted as modified.</summary>
    public int Conflicted { get; init; }

    /// <summary>How many files have changes.</summary>
    public int Total => Modified + Added + Deleted;

    public bool HasChanges => Total > 0;
}

/// <summary>
/// The counts, porcelain entries, and size and modification time of every file that status lists (decisions 6 and 8). The porcelain
/// entries distinguish index-only changes, such as staging an already modified file, when the counts and file attributes stay the same.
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

    /// <summary>The status records and file attributes of changed and untracked files. No file content is read.</summary>
    internal static string Fingerprint(string topFolder, string text)
    {
        var builder = new StringBuilder();
        foreach (var (path, record) in ChangedEntries(text))
        {
            var info = new FileInfo(Path.Combine(topFolder, path));
            builder.Append(record).Append('\0');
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

    /// <summary>One tracked file that status lists as changed in the working tree, with its index and working-tree modes and the index hash.</summary>
    internal sealed record TrackedChange(char Unstaged, string IndexMode, string WorkingMode, string IndexId, string Path);

    /// <summary>
    /// The tracked files that status lists as changed in the working tree: the unstaged letter is not a dot. Status is git's own
    /// answer for a file whose recorded size or time differs while its content, after line-ending conversion, is the same, and the
    /// diff reads leave such a file out. Unmerged entries are left out; their own group lists them.
    /// </summary>
    internal static IEnumerable<TrackedChange> TrackedChanges(string text)
    {
        foreach (var (path, record) in ChangedEntries(text))
        {
            if (record[0] is not ('1' or '2'))
            {
                continue;
            }

            var parts = record.Split(' ', record[0] == '1' ? 9 : 10);
            if (parts.Length >= 9 && parts[1].Length == 2 && parts[1][1] != '.')
            {
                yield return new TrackedChange(parts[1][1], parts[4], parts[5], parts[7], path);
            }
        }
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

    /// <summary>The paths with unresolved conflicts.</summary>
    internal static IEnumerable<string> ConflictedPaths(string text) =>
        ChangedEntries(text).Where(entry => entry.Record[0] == 'u').Select(entry => entry.Path);

    private static IEnumerable<(string Path, string Record)> ChangedEntries(string text)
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
                    yield return (field[2..], field);
                    break;
                case '1':
                    yield return (PathAfter(field, 8), field);
                    break;
                case '2':
                    var original = i + 1 < fields.Length ? fields[i + 1] : string.Empty;
                    yield return (PathAfter(field, 9), field + "\0" + original);
                    i++; // The original path of a rename or copy is a field of its own.
                    break;
                case 'u':
                    yield return (PathAfter(field, 10), field);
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
        int modified = 0, added = 0, deleted = 0, conflicted = 0;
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
                    conflicted++;
                    break;
            }
        }

        return new StatusCounts(modified, added, deleted) { Conflicted = conflicted };
    }
}
