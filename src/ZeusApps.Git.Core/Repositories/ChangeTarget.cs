namespace ZeusApps.Git.Repositories;

public enum ChangeTargetKind
{
    /// <summary>A commit against its first parent (or the empty tree for a root commit).</summary>
    Commit,

    /// <summary>A stash against the commit it was made on, with its untracked files.</summary>
    Stash,

    /// <summary>The working tree against the index, with untracked and conflicted files.</summary>
    Unstaged,

    /// <summary>The index against <c>HEAD</c>, or against the empty tree before the first commit.</summary>
    Staged,

    /// <summary>Two commits, or the second against the merge base of the two.</summary>
    Compare,

    /// <summary>
    /// A commit, or its merge base with <c>HEAD</c>, against the working tree, with staged, unstaged and untracked changes together.
    /// The commit is always the base, and nothing of this target can be staged, unstaged or discarded.
    /// </summary>
    CompareWorking,
}

/// <summary>
/// What a list of changes or a file's diff compares (decision 1). Commits are named by full hash only, so no value can become a
/// git option or a revision expression.
/// </summary>
public sealed record ChangeTarget(ChangeTargetKind Kind, string? Hash = null, string? Base = null, string? Other = null, bool SinceSplit = false)
{
    public static ChangeTarget ForCommit(string hash) => new(ChangeTargetKind.Commit, Hash: hash);

    public static ChangeTarget ForStash(string hash) => new(ChangeTargetKind.Stash, Hash: hash);

    public static ChangeTarget Unstaged { get; } = new(ChangeTargetKind.Unstaged);

    public static ChangeTarget Staged { get; } = new(ChangeTargetKind.Staged);

    public static ChangeTarget ForCompare(string baseHash, string otherHash, bool sinceSplit = false) =>
        new(ChangeTargetKind.Compare, Base: baseHash, Other: otherHash, SinceSplit: sinceSplit);

    public static ChangeTarget ForCompareWorking(string baseHash, bool sinceSplit = false) =>
        new(ChangeTargetKind.CompareWorking, Base: baseHash, SinceSplit: sinceSplit);

    /// <exception cref="ArgumentException">A hash the target needs is missing or is not a full hash.</exception>
    internal void Validate()
    {
        switch (Kind)
        {
            case ChangeTargetKind.Commit or ChangeTargetKind.Stash:
                RequireHash(Hash);
                break;
            case ChangeTargetKind.Compare:
                RequireHash(Base);
                RequireHash(Other);
                break;
            case ChangeTargetKind.CompareWorking:
                RequireHash(Base);
                break;
        }
    }

    private static void RequireHash(string? value)
    {
        if (value is null || !CommitSummaryReader.IsHash(value))
        {
            throw new ArgumentException("A full commit hash is expected.");
        }
    }
}
