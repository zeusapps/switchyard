using System.Globalization;

namespace ZeusApps.Git.Repositories;

/// <summary>The commits reachable from branches, remote branches, tags and HEAD, newest first, plus the stashes.</summary>
public sealed record History(IReadOnlyList<GraphRow> Rows, bool IncludesHead);

/// <summary>Decisions 3 and 3a: one git log pass, with the stashes merged in.</summary>
public static class HistoryReader
{
    public const int BodyPreviewLength = 200;

    /// <summary>Reads the whole history. A repository without commits gives no rows.</summary>
    public static async Task<History> ReadAsync(GitClient git, RepositoryLocation location, IReadOnlyList<StashEntry> stashes, CancellationToken cancellationToken = default)
    {
        var includeHead = true;
        var result = await git.RunAsync(location.TopFolder, GitCommands.History(includeHead), cancellationToken);
        if (result.ExitCode != 0)
        {
            // An unborn HEAD (new repository, or a fresh orphan branch) cannot be named; the branches still can.
            var head = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
            if (head.ExitCode == 0)
            {
                throw new GitException(result.StandardErrorText.Trim(), result.ExitCode);
            }

            includeHead = false;
            result = await git.RunCheckedAsync(location.TopFolder, GitCommands.History(includeHead), cancellationToken);
        }

        var commits = ParseCommits(result.StandardOutputText);
        return new History(MergeStashes(commits, stashes), includeHead);
    }

    internal static List<GraphRow> ParseCommits(string text)
    {
        var rows = new List<GraphRow>();
        var rest = text.AsSpan();
        Span<Range> fields = stackalloc Range[8];
        while (!rest.IsEmpty)
        {
            var end = rest.IndexOf('\0');
            var record = end < 0 ? rest : rest[..end];
            rest = end < 0 ? default : rest[(end + 1)..];
            record = record.TrimStart('\n');

            // Seven separators give eight fields; the body is the last one.
            var count = 0;
            var start = 0;
            while (count < 7)
            {
                var next = record[start..].IndexOf(GitCommands.FieldSeparator);
                if (next < 0)
                {
                    break;
                }

                fields[count++] = start..(start + next);
                start += next + 1;
            }

            if (count < 7)
            {
                continue;
            }

            var bodyLength = record[start..].IndexOf(GitCommands.FieldSeparator);
            fields[7] = start..(bodyLength < 0 ? record.Length : start + bodyLength);

            rows.Add(new GraphRow(
                RowKind.Commit,
                new string(record[fields[0]]),
                SplitHashes(new string(record[fields[1]])),
                new string(record[fields[2]]),
                new string(record[fields[3]]),
                ParseSeconds(record[fields[4]]),
                ParseSeconds(record[fields[5]]),
                new string(record[fields[6]]),
                Preview(record[fields[7]])));
        }

        return rows;
    }

    /// <summary>The body on one line, cut to <see cref="BodyPreviewLength"/> characters without splitting a surrogate pair.</summary>
    internal static string Preview(ReadOnlySpan<char> body)
    {
        Span<char> buffer = stackalloc char[BodyPreviewLength];
        var length = 0;
        var pendingSpace = false;
        var overflow = false;
        foreach (var c in body)
        {
            if (char.IsWhiteSpace(c))
            {
                pendingSpace = length > 0;
                continue;
            }

            if (pendingSpace)
            {
                if (length == BodyPreviewLength)
                {
                    overflow = true;
                    break;
                }

                buffer[length++] = ' ';
                pendingSpace = false;
            }

            if (length == BodyPreviewLength)
            {
                overflow = true;
                break;
            }

            buffer[length++] = c;
        }

        if (overflow && char.IsHighSurrogate(buffer[length - 1]))
        {
            length--;
        }

        return new string(buffer[..length]);
    }

    public static async Task<IReadOnlyList<StashEntry>> ReadStashesAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Stashes, cancellationToken);
        return ParseStashes(result.StandardOutputText);
    }

    internal static List<StashEntry> ParseStashes(string text)
    {
        var stashes = new List<StashEntry>();
        foreach (var record in text.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var fields = record.TrimStart('\n').Split(GitCommands.FieldSeparator);
            if (fields.Length < 5)
            {
                continue;
            }

            var parents = SplitHashes(fields[1]);
            stashes.Add(new StashEntry(fields[0], parents.Length > 0 ? parents[0] : null, fields[2], ParseSeconds(fields[3]), fields[4]));
        }

        return stashes;
    }

    /// <summary>
    /// Puts each stash among the commits by time, always above the commit it was made on. Stashes with the same position
    /// keep git's order, newest first.
    /// </summary>
    internal static List<GraphRow> MergeStashes(List<GraphRow> commits, IReadOnlyList<StashEntry> stashes)
    {
        if (stashes.Count == 0)
        {
            return commits;
        }

        var indexOf = new Dictionary<string, int>(commits.Count, StringComparer.Ordinal);
        for (var i = 0; i < commits.Count; i++)
        {
            indexOf.TryAdd(commits[i].Hash, i);
        }

        var placed = new List<(int Position, int Order, GraphRow Row)>();
        for (var order = 0; order < stashes.Count; order++)
        {
            var stash = stashes[order];
            var position = 0;
            while (position < commits.Count && commits[position].CommitterTime > stash.Time)
            {
                position++;
            }

            if (stash.BaseHash is not null && indexOf.TryGetValue(stash.BaseHash, out var baseIndex))
            {
                position = Math.Min(position, baseIndex);
            }

            placed.Add((position, order, ToRow(stash)));
        }

        placed.Sort((a, b) => a.Position != b.Position ? a.Position.CompareTo(b.Position) : a.Order.CompareTo(b.Order));

        var merged = new List<GraphRow>(commits.Count + placed.Count);
        var next = 0;
        for (var i = 0; i <= commits.Count; i++)
        {
            while (next < placed.Count && placed[next].Position == i)
            {
                merged.Add(placed[next++].Row);
            }

            if (i < commits.Count)
            {
                merged.Add(commits[i]);
            }
        }

        return merged;
    }

    private static GraphRow ToRow(StashEntry stash) => new(
        RowKind.Stash,
        stash.Hash,
        stash.BaseHash is null ? [] : [stash.BaseHash],
        string.Empty,
        string.Empty,
        stash.Time,
        stash.Time,
        stash.Message,
        string.Empty,
        stash.Name);

    private static string[] SplitHashes(string field) => field.Split(' ', StringSplitOptions.RemoveEmptyEntries);

    internal static DateTimeOffset ParseSeconds(ReadOnlySpan<char> seconds) =>
        long.TryParse(seconds, NumberStyles.None, CultureInfo.InvariantCulture, out var value) ? DateTimeOffset.FromUnixTimeSeconds(value) : DateTimeOffset.UnixEpoch;
}
