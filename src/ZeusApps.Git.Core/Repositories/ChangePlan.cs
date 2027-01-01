namespace ZeusApps.Git.Repositories;

/// <summary>
/// One <c>git diff</c> over a pair of sides. The revisions are the arguments between the options and the paths: two hashes, or
/// <c>--cached</c>, or nothing for the index against the working tree, or one hash for that commit against the working tree.
/// </summary>
internal sealed record DiffPass(string[] Revisions, bool Untracked = false, bool WorkingTree = false);

/// <summary>What a target is read as (decisions 1 and 2): the diffs to run and whether untracked files join them.</summary>
internal sealed record ChangePlan(IReadOnlyList<DiffPass> Passes, bool IncludeUntrackedFiles, string? CommonAncestor, bool SinceSplitApplied)
{
    private const string EmptyTreeSha1 = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

    private const string EmptyTreeSha256 = "6ef19b41225c5369f1c104d45d8d85efa9b057b53b14b4b9b939dd74decc5321";

    /// <summary>The empty tree, in the object format that the length of the hash shows.</summary>
    public static string EmptyTree(string hash) => hash.Length == 64 ? EmptyTreeSha256 : EmptyTreeSha1;

    public static async Task<ChangePlan> CreateAsync(GitClient git, RepositoryLocation location, ChangeTarget target, CancellationToken cancellationToken)
    {
        target.Validate();
        switch (target.Kind)
        {
            case ChangeTargetKind.Commit:
                {
                    var (commit, parents) = await ReadCommitAsync(git, location, target.Hash!, cancellationToken);
                    return new ChangePlan([new DiffPass([parents.Length > 0 ? parents[0] : EmptyTree(commit), commit])], false, null, false);
                }

            case ChangeTargetKind.Stash:
                {
                    var (commit, parents) = await ReadCommitAsync(git, location, target.Hash!, cancellationToken);
                    var passes = new List<DiffPass> { new([parents.Length > 0 ? parents[0] : EmptyTree(commit), commit]) };
                    if (parents.Length > 2)
                    {
                        passes.Add(new DiffPass([EmptyTree(commit), parents[2]], Untracked: true));
                    }

                    return new ChangePlan(passes, false, null, false);
                }

            case ChangeTargetKind.Unstaged:
                return new ChangePlan([new DiffPass([], WorkingTree: true)], true, null, false);
            case ChangeTargetKind.Staged:
                return new ChangePlan([new DiffPass(["--cached"])], false, null, false);
            case ChangeTargetKind.CompareWorking:
                {
                    // Before the first commit of a branch there is no HEAD to split from, so the plain comparison is made.
                    var head = await ReadHeadCommitAsync(git, location, cancellationToken);
                    var ancestor = head is null ? null : await ReadMergeBaseAsync(git, location, target.Base!, head, cancellationToken);
                    var applied = target.SinceSplit && ancestor is not null;
                    return new ChangePlan([new DiffPass([applied ? ancestor! : target.Base!], WorkingTree: true)], true, ancestor, applied);
                }

            default:
                {
                    var ancestor = await ReadMergeBaseAsync(git, location, target.Base!, target.Other!, cancellationToken);
                    var applied = target.SinceSplit && ancestor is not null;
                    return new ChangePlan([new DiffPass([applied ? ancestor! : target.Base!, target.Other!])], false, ancestor, applied);
                }
        }
    }

    /// <summary>The commit that the hash names and its parents. A hash that is not a commit fails with git's message.</summary>
    internal static async Task<(string Commit, string[] Parents)> ReadCommitAsync(GitClient git, RepositoryLocation location, string hash, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.RevListParents(hash), cancellationToken);
        var ids = result.StandardOutputText.Split([' ', '\n', '\r'], StringSplitOptions.RemoveEmptyEntries);
        if (ids.Length == 0 || !ids.All(CommitSummaryReader.IsHash))
        {
            throw new GitException("git gave an unexpected answer for " + hash, 0, "rev-list");
        }

        return (ids[0], ids[1..]);
    }

    /// <summary>The commit of <c>HEAD</c>, or null when it names none.</summary>
    private static async Task<string?> ReadHeadCommitAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
        if (result.ExitCode == 1)
        {
            return null;
        }

        if (result.ExitCode != 0)
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "rev-parse");
        }

        return result.StandardOutputText.Trim();
    }

    /// <summary>The merge base of the two commits (git's first one when there are several), or null when they have none.</summary>
    private static async Task<string?> ReadMergeBaseAsync(GitClient git, RepositoryLocation location, string left, string right, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, GitCommands.MergeBase(left, right), cancellationToken);
        if (result.ExitCode == 1 && result.StandardOutput.Length == 0)
        {
            return null;
        }

        if (result.ExitCode != 0)
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "merge-base");
        }

        var line = result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).FirstOrDefault();
        return line is not null && CommitSummaryReader.IsHash(line) ? line : null;
    }
}
