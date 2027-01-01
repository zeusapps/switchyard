namespace ZeusApps.Git.Repositories;

/// <summary>Decision 2: the files that a change target changed, from one <c>git diff --raw --numstat</c> per pair of sides.</summary>
public static class ChangeReader
{
    /// <exception cref="ArgumentException">A hash of the target is not a full hash.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<ChangeList> ReadAsync(GitClient git, RepositoryLocation location, ChangeTarget target, CancellationToken cancellationToken = default)
    {
        var plan = await ChangePlan.CreateAsync(git, location, target, cancellationToken);
        var files = new List<ChangedFile>();
        using var index = plan.Passes.Any(pass => pass.WorkingTree) ? IndexCopy.Create(location) : null;
        foreach (var pass in plan.Passes)
        {
            var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.DiffList(pass.Revisions), cancellationToken, pass.WorkingTree ? index?.Environment : null);
            AddFiles(files, DiffRecordParser.Parse(result.StandardOutputText), pass.Untracked, target.Kind);
        }

        if (plan.IncludeUntrackedFiles)
        {
            var status = await git.RunCheckedAsync(location.TopFolder, GitCommands.Status, cancellationToken);
            var untracked = StatusReader.UntrackedPaths(status.StandardOutputText).ToList();
            if (target.Kind == ChangeTargetKind.CompareWorking)
            {
                AdjustForCommit(files, untracked, status.StandardOutputText);
            }
            else
            {
                AddStatusOnlyFiles(files, status.StandardOutputText);
            }

            foreach (var path in untracked)
            {
                var (mode, lines, binary) = UntrackedFiles.Describe(location.TopFolder, path);
                var zero = new string('0', 40);
                files.Add(new ChangedFile(ChangeKind.Added, path, null, DiffRecord.NoMode, mode, zero, zero, lines, lines is null ? null : 0, binary, Untracked: true, Conflicted: false));
            }
        }

        files.Sort((a, b) => string.CompareOrdinal(a.Path, b.Path));
        return new ChangeList(
            files,
            files.Sum(file => file.Added ?? 0),
            files.Sum(file => file.Removed ?? 0),
            plan.CommonAncestor,
            plan.SinceSplitApplied);
    }

    internal static ChangeKind KindOf(char status) => status switch
    {
        'A' => ChangeKind.Added,
        'D' => ChangeKind.Deleted,
        'R' => ChangeKind.Renamed,
        'C' => ChangeKind.Copied,
        'T' => ChangeKind.TypeChanged,
        _ => ChangeKind.Modified,
    };

    /// <summary>
    /// A diff of a commit against the working tree knows the index's paths only. So a path that the commit has and that is untracked
    /// now comes as deleted; it is taken out, to be listed once, as untracked. Such a diff marks no conflict either, so status does.
    /// </summary>
    private static void AdjustForCommit(List<ChangedFile> files, List<string> untracked, string statusText)
    {
        var onDisk = new HashSet<string>(untracked, StringComparer.Ordinal);
        files.RemoveAll(file => file.Status == ChangeKind.Deleted && onDisk.Contains(file.Path));
        var conflicted = new HashSet<string>(StatusReader.ConflictedPaths(statusText), StringComparer.Ordinal);
        for (var i = 0; i < files.Count; i++)
        {
            if (conflicted.Contains(files[i].Path))
            {
                files[i] = files[i] with { Added = null, Removed = null, Conflicted = true };
            }
        }
    }

    /// <summary>
    /// A file that git's status lists as changed but the diff leaves out (its recorded size or time is stale and its content is the
    /// same after line-ending conversion) is listed with no lines, so the list agrees with the count. The index is not refreshed.
    /// </summary>
    private static void AddStatusOnlyFiles(List<ChangedFile> files, string statusText)
    {
        var listed = new HashSet<string>(files.SelectMany(file => file.OldPath is null ? [file.Path] : new[] { file.Path, file.OldPath }), StringComparer.Ordinal);
        foreach (var change in StatusReader.TrackedChanges(statusText))
        {
            if (listed.Add(change.Path))
            {
                var kind = KindOf(change.Unstaged);
                files.Add(new ChangedFile(kind, change.Path, null, change.IndexMode, change.WorkingMode, change.IndexId, change.IndexId, 0, 0, false, false, false));
            }
        }
    }

    private static void AddFiles(List<ChangedFile> files, List<DiffRecord> records, bool untracked, ChangeTargetKind kind)
    {
        // An unmerged path comes as an unmerged entry and often as a second entry for the same path; it is listed once.
        var conflicted = new HashSet<string>(records.Where(record => record.Status == 'U').Select(record => record.Path), StringComparer.Ordinal);
        var listedConflicts = new HashSet<string>(StringComparer.Ordinal);
        foreach (var record in records)
        {
            if (conflicted.Contains(record.Path))
            {
                // The staged list leaves them out; they are the working tree's own group.
                if (kind != ChangeTargetKind.Staged && listedConflicts.Add(record.Path))
                {
                    files.Add(new ChangedFile(ChangeKind.Modified, record.Path, null, record.OldMode, record.NewMode, record.OldId, record.NewId, null, null, false, false, Conflicted: true));
                }

                continue;
            }

            files.Add(new ChangedFile(
                KindOf(record.Status),
                record.Path,
                record.OldPath,
                record.OldMode,
                record.NewMode,
                record.OldId,
                record.NewId,
                record.Added,
                record.Removed,
                record.IsBinary,
                untracked,
                false));
        }
    }
}
