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
/// <c>origin/HEAD</c> and similar, which the sidebar does not list. <see cref="OtherUpstream"/> is the upstream's name (<c>origin/develop</c>)
/// and <see cref="OtherUpstreamRemote"/> its remote when the local branch tracks a remote branch of another name than its own (a push goes
/// there); both come from git's own remote name and remote ref, and are null otherwise.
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
    bool IsSymbolic,
    string? OtherUpstream = null,
    string? OtherUpstreamRemote = null);

/// <summary>What HEAD points at. Branch is null when HEAD is detached; Hash is null before the first commit.</summary>
public sealed record HeadState(string? Hash, string? Branch);

public sealed record ReferenceSet(IReadOnlyList<GitReference> References, IReadOnlyList<string> Remotes, HeadState Head);

/// <summary>Decision 9: branches, remotes and tags with their tracking state, from one for-each-ref call.</summary>
public static class ReferenceReader
{
    private const string Heads = "refs/heads/";
    private const string Remotes = "refs/remotes/";
    private const string Tags = "refs/tags/";

    /// <summary>The form of an upstream that the interface shows: a remote-tracking branch without <c>refs/remotes/</c> (<c>origin/develop</c>), anything else as it is.</summary>
    public static string ShortUpstream(string full) => full.StartsWith(Remotes, StringComparison.Ordinal) ? full[Remotes.Length..] : full;

    public static async Task<ReferenceSet> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        using var group = new ReadGroup(cancellationToken);
        var references = group.Add(token => git.RunCheckedAsync(location.TopFolder, GitCommands.References, token));
        var remotes = group.Add(token => git.RunCheckedAsync(location.TopFolder, GitCommands.Remotes, token));
        var head = group.Add(token => ReadHeadAsync(git, location, token));
        await group.WaitAsync();
        return Build((await references).StandardOutputText, (await remotes).StandardOutputText, await head);
    }

    /// <summary>The reference set from the output of for-each-ref and remote, and the state of HEAD.</summary>
    internal static ReferenceSet Build(string referencesText, string remotesText, HeadState head) => new(
        ParseReferences(referencesText),
        remotesText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
        head);

    public static async Task<HeadState> ReadHeadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var branchTask = git.RunAsync(location.TopFolder, GitCommands.HeadBranch, cancellationToken);
        var commitTask = git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
        await Task.WhenAll(branchTask, commitTask);
        var branch = await branchTask;
        var commit = await commitTask;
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
            if (fields.Length < 9)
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
            var shortUpstream = upstream.Length == 0 ? null : ShortUpstream(upstream);
            // A local upstream has the remote name ".", and a branch that tracks nothing has none.
            var isOther = kind == ReferenceKind.LocalBranch && fields[7].Length > 0 && fields[7] != "." && fields[8] != Heads + name;
            references.Add(new GitReference(
                kind,
                name,
                fields[2].Length > 0 ? fields[2] : fields[1],
                fields[3] == "*",
                shortUpstream,
                ahead,
                behind,
                gone,
                fields[6].Length > 0,
                isOther ? shortUpstream : null,
                isOther ? fields[7] : null));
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
