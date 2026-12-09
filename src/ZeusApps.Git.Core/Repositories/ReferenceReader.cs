using System.Globalization;

namespace ZeusApps.Git.Repositories;

public enum ReferenceKind
{
    LocalBranch,
    RemoteBranch,
    Tag,
}

/// <summary>
/// A branch or tag. <see cref="Name"/> has no <c>refs/heads/</c>, <c>refs/remotes/</c> or <c>refs/tags/</c> prefix.
/// <see cref="TargetHash"/> is the commit, also for an annotated tag (peeled). <see cref="IsSymbolic"/> marks
/// <c>origin/HEAD</c> and similar, which the sidebar does not list.
/// </summary>
public sealed record GitReference(
    ReferenceKind Kind,
    string Name,
    string TargetHash,
    bool IsHead,
    string? Upstream,
    int Ahead,
    int Behind,
    bool UpstreamGone,
    bool IsSymbolic);

/// <summary>What HEAD points at. Branch is null when HEAD is detached; Hash is null before the first commit.</summary>
public sealed record HeadState(string? Hash, string? Branch);

public sealed record ReferenceSet(IReadOnlyList<GitReference> References, IReadOnlyList<string> Remotes, HeadState Head);

/// <summary>Decision 9: branches, remotes and tags with their tracking state, from one for-each-ref call.</summary>
public static class ReferenceReader
{
    private const string Heads = "refs/heads/";
    private const string Remotes = "refs/remotes/";
    private const string Tags = "refs/tags/";

    public static async Task<ReferenceSet> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var references = await git.RunCheckedAsync(location.TopFolder, GitCommands.References, cancellationToken);
        var remotes = await git.RunCheckedAsync(location.TopFolder, GitCommands.Remotes, cancellationToken);
        return new ReferenceSet(
            ParseReferences(references.StandardOutputText),
            remotes.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
            await ReadHeadAsync(git, location, cancellationToken));
    }

    public static async Task<HeadState> ReadHeadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var branch = await git.RunAsync(location.TopFolder, GitCommands.HeadBranch, cancellationToken);
        var commit = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
        var name = branch.ExitCode == 0 ? branch.StandardOutputText.Trim() : string.Empty;
        return new HeadState(
            commit.ExitCode == 0 ? commit.StandardOutputText.Trim() : null,
            name.StartsWith(Heads, StringComparison.Ordinal) ? name[Heads.Length..] : null);
    }

    internal static List<GitReference> ParseReferences(string text)
    {
        var references = new List<GitReference>();
        foreach (var record in text.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var fields = record.TrimStart('\n').Split(GitCommands.FieldSeparator);
            if (fields.Length < 7)
            {
                continue;
            }

            var full = fields[0];
            var (kind, name) = full switch
            {
                _ when full.StartsWith(Heads, StringComparison.Ordinal) => (ReferenceKind.LocalBranch, full[Heads.Length..]),
                _ when full.StartsWith(Remotes, StringComparison.Ordinal) => (ReferenceKind.RemoteBranch, full[Remotes.Length..]),
                _ when full.StartsWith(Tags, StringComparison.Ordinal) => (ReferenceKind.Tag, full[Tags.Length..]),
                _ => (ReferenceKind.Tag, string.Empty),
            };
            if (name.Length == 0)
            {
                continue;
            }

            var (ahead, behind, gone) = ParseTrack(fields[5]);
            var upstream = fields[4];
            references.Add(new GitReference(
                kind,
                name,
                fields[2].Length > 0 ? fields[2] : fields[1],
                fields[3] == "*",
                upstream.Length == 0 ? null : upstream.StartsWith(Remotes, StringComparison.Ordinal) ? upstream[Remotes.Length..] : upstream,
                ahead,
                behind,
                gone,
                fields[6].Length > 0));
        }

        return references;
    }

    /// <summary>Reads "ahead 1, behind 2", "ahead 1", "behind 2", "gone" or "".</summary>
    internal static (int Ahead, int Behind, bool Gone) ParseTrack(string track)
    {
        if (track == "gone")
        {
            return (0, 0, true);
        }

        int ahead = 0, behind = 0;
        foreach (var part in track.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var pieces = part.Split(' ');
            if (pieces.Length == 2 && int.TryParse(pieces[1], NumberStyles.None, CultureInfo.InvariantCulture, out var count))
            {
                if (pieces[0] == "ahead")
                {
                    ahead = count;
                }
                else if (pieces[0] == "behind")
                {
                    behind = count;
                }
            }
        }

        return (ahead, behind, false);
    }
}
