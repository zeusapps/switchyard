using System.Globalization;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

/// <summary>The commits reachable from branches, remote branches, tags and HEAD, newest first, plus the stashes.</summary>
public sealed record History(IReadOnlyList<GraphRow> Rows, bool IncludesHead);

/// <summary>Decisions 3 and 3a: one git log pass, with the stashes merged in.</summary>
public static class HistoryReader
{
    public const int BodyPreviewLength = 200;

    private const int ChunkSize = 1 << 16;

    /// <summary>
    /// Reads the whole history, parsing the log while git writes it. A repository without commits gives no rows. Every name
    /// and hash is one string for the whole read.
    /// </summary>
    public static async Task<History> ReadAsync(GitClient git, RepositoryLocation location, IReadOnlyList<StashEntry> stashes, IEnumerable<string> tips, CancellationToken cancellationToken = default)
    {
        // The tips come from the list of refs that the sidebar shows; a ref that git cannot read is not among them.
        var tipList = tips.ToList();
        var includeHead = true;
        var (commits, result) = await ReadLogAsync(git, location, tipList, includeHead, cancellationToken);
        if (result.ExitCode != 0)
        {
            // An unborn HEAD (new repository, or a fresh orphan branch) cannot be named; the branches still can.
            var head = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
            if (head.ExitCode == 0)
            {
                throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "log");
            }

            // The rows of the failed attempt are dropped; the second pass starts from nothing.
            includeHead = false;
            (commits, result) = await ReadLogAsync(git, location, tipList, includeHead, cancellationToken);
            if (result.ExitCode != 0)
            {
                throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "log");
            }
        }

        return new History(MergeStashes(commits, stashes), includeHead);
    }

    private static async Task<(List<GraphRow> Rows, ProcessResult Result)> ReadLogAsync(GitClient git, RepositoryLocation location, IReadOnlyList<string> tips, bool includeHead, CancellationToken cancellationToken)
    {
        var parser = new CommitStreamParser();

        // Without a tip git log would read HEAD, which is not wanted here: a repository with no refs and no commit has no history.
        if (GitCommands.LogInput(tips, includeHead) is not { } input)
        {
            return ([], new ProcessResult(0, [], []));
        }

        var result = await git.RunStreamingAsync(
            location.TopFolder,
            GitCommands.History(),
            async stream =>
            {
                var chunk = new byte[ChunkSize];
                int read;
                while ((read = await stream.ReadAsync(chunk, cancellationToken)) > 0)
                {
                    parser.Feed(chunk.AsSpan(0, read));
                }
            },
            cancellationToken,
            input: input);
        return (parser.Complete(), result);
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
