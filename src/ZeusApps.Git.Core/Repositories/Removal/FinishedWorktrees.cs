namespace ZeusApps.Git.Repositories;

/// <summary>Why a linked worktree looks finished (design decision 6).</summary>
public enum FinishedReason
{
    /// <summary>Its folder is gone.</summary>
    FolderGone,

    /// <summary>Its branch has commits of its own and its tip is in the default branch.</summary>
    Merged,

    /// <summary>The branch that its branch tracks no longer exists on the remote.</summary>
    UpstreamGone,
}

public static class FinishedWorktrees
{
    /// <summary>The linked worktrees that look finished, by their path. Two git calls for all branches, besides the default branch.</summary>
    public static async Task<IReadOnlyDictionary<string, FinishedReason>> ReadAsync(
        RepositoryFolder repository,
        IReadOnlyList<WorktreeEntry> worktrees,
        ReferenceSet references,
        CancellationToken cancellationToken)
    {
        var found = new Dictionary<string, FinishedReason>(RepositoryPath.Comparer);
        var linked = worktrees.Skip(1).Where(entry => !entry.Bare).ToList();
        foreach (var entry in linked.Where(entry => entry.Missing))
        {
            found[entry.Path] = FinishedReason.FolderGone;
        }

        var branches = references.References.Where(reference => reference.Kind == ReferenceKind.LocalBranch).ToDictionary(reference => reference.Name, StringComparer.Ordinal);
        var candidates = linked.Where(entry => !entry.Missing && entry.Branch is not null && branches.ContainsKey(entry.Branch)).ToList();
        if (candidates.Count == 0)
        {
            return found;
        }

        var main = await repository.ReadDefaultBranchAsync(cancellationToken);
        candidates.RemoveAll(entry => entry.Branch == main?.Local);
        var merged = new List<WorktreeEntry>();
        if (main is not null && candidates.Count > 0)
        {
            var names = (await repository.ReadCheckedAsync(cancellationToken, "for-each-ref", "--merged=" + main.Reference, "--format=%(refname)", "refs/heads"))
                .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .ToHashSet(StringComparer.Ordinal);
            merged = [.. candidates.Where(entry => names.Contains("refs/heads/" + entry.Branch))];
        }

        if (merged.Count > 0)
        {
            var own = await ReadWithOwnWorkAsync(repository, [.. merged.Select(entry => "refs/heads/" + entry.Branch)], references.Remotes, cancellationToken);
            foreach (var entry in merged.Where(entry => own.Contains("refs/heads/" + entry.Branch)))
            {
                found[entry.Path] = FinishedReason.Merged;
            }
        }

        foreach (var entry in candidates.Where(entry => branches[entry.Branch!].UpstreamGone))
        {
            found.TryAdd(entry.Path, FinishedReason.UpstreamGone);
        }

        return found;
    }

    /// <summary>
    /// The branches whose reflog shows a commit made on them, or that they were made from a remote branch of their own name. A branch
    /// with no entry at all counts too, where git keeps reflogs for branches: a new branch has one there, and git drops the entries of
    /// old work after a while.
    /// </summary>
    private static async Task<HashSet<string>> ReadWithOwnWorkAsync(RepositoryFolder repository, string[] branches, IReadOnlyList<string> remotes, CancellationToken cancellationToken)
    {
        var log = await repository.ReadCheckedAsync(cancellationToken, ["-c", "log.showSignature=false", "log", "-g", "--format=%gD%x1f%gs", .. branches, "--"]);
        var own = new HashSet<string>(StringComparer.Ordinal);
        var unlogged = branches.ToHashSet(StringComparer.Ordinal);
        foreach (var line in log.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            var parts = line.Split(GitCommands.FieldSeparator, 2);
            if (parts.Length == 2 && parts[0].LastIndexOf("@{", StringComparison.Ordinal) is var at and > 0)
            {
                unlogged.Remove(parts[0][..at]);
                if (MadeACommit(parts[1]) || MadeFromItsRemote(parts[1], parts[0][..at], remotes))
                {
                    own.Add(parts[0][..at]);
                }
            }
        }

        // Asked only now, so that the usual read of the sidebar starts no process for it.
        if (unlogged.Count > 0 && await KeepsReflogsAsync(repository, cancellationToken))
        {
            own.UnionWith(unlogged);
        }

        return own;
    }

    /// <summary>
    /// Whether git writes a reflog for a new branch: <c>core.logAllRefUpdates</c> is true or <c>always</c>, or it is not set and the
    /// repository is not bare. Without reflogs a missing entry says nothing.
    /// </summary>
    private static async Task<bool> KeepsReflogsAsync(RepositoryFolder repository, CancellationToken cancellationToken)
    {
        // Exit code 1 means that neither is set. The last value of a name wins, and a name without a value means true.
        var result = await repository.ReadAsync(cancellationToken, "config", "-z", "--get-regexp", @"^core\.(logallrefupdates|bare)$");
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var record in result.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = record.Split('\n', 2);
            values[parts[0]] = parts.Length == 2 ? parts[1] : "true";
        }

        return values.TryGetValue("core.logallrefupdates", out var log)
            ? IsTrue(log) || log.Equals("always", StringComparison.OrdinalIgnoreCase)
            : !(values.TryGetValue("core.bare", out var bare) && IsTrue(bare));

        static bool IsTrue(string value) =>
            value.ToLowerInvariant() is "true" or "yes" or "on" || (int.TryParse(value, out var number) && number != 0);
    }

    /// <summary>The reflog entry of a branch that was made from <c>origin/its-name</c>, however git spelled that.</summary>
    private static bool MadeFromItsRemote(string subject, string branch, IReadOnlyList<string> remotes)
    {
        const string Created = "branch: Created from ";
        if (!subject.StartsWith(Created, StringComparison.Ordinal))
        {
            return false;
        }

        var from = ReferenceReader.ShortUpstream(subject[Created.Length..]);
        return remotes.Any(remote => from == remote + "/" + branch["refs/heads/".Length..]);
    }

    /// <summary>A reflog entry of a commit, a cherry-pick, a revert, an applied patch or a merge with a commit of its own.</summary>
    private static bool MadeACommit(string subject) =>
        subject.StartsWith("commit", StringComparison.Ordinal)
        || subject.StartsWith("cherry-pick", StringComparison.Ordinal)
        || subject.StartsWith("revert", StringComparison.Ordinal)
        || subject.StartsWith("am:", StringComparison.Ordinal)
        || (subject.StartsWith("merge ", StringComparison.Ordinal) && subject.Contains("Merge made by", StringComparison.Ordinal));
}
