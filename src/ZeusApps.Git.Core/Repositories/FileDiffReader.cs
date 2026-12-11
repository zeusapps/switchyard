using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Decisions 3 and 4: one file's diff from one <c>git diff</c> with the whole file as context, so the answer holds the file's
/// lines once. A side over <see cref="SizeLimit"/> is not read unless forced.
/// </summary>
public static class FileDiffReader
{
    /// <summary>The size above which either side of a file is not read without being asked (5 MiB).</summary>
    public const long SizeLimit = 5 * 1024 * 1024;

    private sealed record Found(DiffRecord Record, string[] Revisions, bool WorkingTree, bool NoIndex, bool Untracked, bool Conflicted);

    /// <exception cref="ArgumentException">A hash of the target is not a full hash, or a path is empty, rooted or leaves the repository.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static async Task<FileDiff> ReadAsync(
        GitClient git,
        RepositoryLocation location,
        ChangeTarget target,
        string path,
        string? oldPath,
        bool ignoreWhitespace,
        bool force,
        CancellationToken cancellationToken = default)
    {
        ValidatePath(path);
        if (oldPath is not null)
        {
            ValidatePath(oldPath);
        }

        var plan = await ChangePlan.CreateAsync(git, location, target, cancellationToken);
        using var index = plan.Passes.Any(pass => pass.WorkingTree) ? IndexCopy.Create(location) : null;
        string[] paths = oldPath is null || oldPath == path ? [path] : [path, oldPath];
        Found? found = null;
        foreach (var pass in plan.Passes)
        {
            found = await FindAsync(git, location, pass, path, paths, index?.Environment, cancellationToken);
            if (found is not null)
            {
                break;
            }
        }

        if (found is null && plan.IncludeUntrackedFiles)
        {
            found = await FindUntrackedAsync(git, location, path, cancellationToken);
        }

        if (found is null)
        {
            return FileDiff.Empty(FileDiffKind.Unchanged, ChangeKind.Modified, path, oldPath, DiffRecord.NoMode, DiffRecord.NoMode);
        }

        var record = found.Record;
        var (oldSize, newSize) = await ReadSizesAsync(git, location, found, cancellationToken);
        var header = FileDiff.Empty(FileDiffKind.Text, StatusOf(record), record.Path, record.OldPath, record.OldMode, record.NewMode) with
        {
            OldSize = oldSize,
            NewSize = newSize,
            Conflicted = found.Conflicted,
            Untracked = found.Untracked,
        };

        if (!force && (oldSize > SizeLimit || newSize > SizeLimit)
            && !await AnySideBinaryAsync(git, location, found, oldSize, newSize, cancellationToken))
        {
            return header with { Kind = FileDiffKind.TooLarge };
        }

        var arguments = found.NoIndex ? GitCommands.DiffNoIndex(record.Path, ignoreWhitespace) : GitCommands.DiffPatch(found.Revisions, paths, ignoreWhitespace);
        var result = await git.RunAsync(location.TopFolder, arguments, cancellationToken, found.WorkingTree ? index?.Environment : null);
        if (result.ExitCode != 0 && !(found.NoIndex && result.ExitCode == 1))
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode);
        }

        var patch = PatchParser.Parse(result.StandardOutputText);
        var kind = Classify(record, patch, ignoreWhitespace, found.WorkingTree);
        header = header with
        {
            Kind = kind,
            OldNoFinalNewline = patch.OldNoFinalNewline,
            NewNoFinalNewline = patch.NewNoFinalNewline,
            OldEndings = patch.OldEndings,
            NewEndings = patch.NewEndings,
        };

        return kind switch
        {
            FileDiffKind.Text => header with { Kinds = patch.Kinds, Lines = patch.Lines },
            FileDiffKind.SymbolicLink => header with
            {
                OldTarget = record.OldMode == DiffRecord.SymbolicLink ? Join(patch, includeAdded: false) : null,
                NewTarget = record.NewMode == DiffRecord.SymbolicLink ? Join(patch, includeRemoved: false) : null,
            },
            FileDiffKind.Submodule => header with
            {
                OldTarget = record.OldMode == DiffRecord.Submodule ? Commit(Join(patch, includeAdded: false)) : null,
                NewTarget = record.NewMode == DiffRecord.Submodule ? Commit(Join(patch, includeRemoved: false)) : null,
            },
            _ => header,
        };
    }

    private static FileDiffKind Classify(DiffRecord record, ParsedPatch patch, bool ignoreWhitespace, bool workingTree)
    {
        if (patch.IsBinary)
        {
            return FileDiffKind.Binary;
        }

        if (record.OldMode == DiffRecord.Submodule || record.NewMode == DiffRecord.Submodule)
        {
            return FileDiffKind.Submodule;
        }

        if (record.OldMode == DiffRecord.SymbolicLink || record.NewMode == DiffRecord.SymbolicLink)
        {
            return FileDiffKind.SymbolicLink;
        }

        if (patch.HasChanges)
        {
            return patch.OnlyLineEndingsDiffer && patch.OldNoFinalNewline == patch.NewNoFinalNewline ? FileDiffKind.LineEndingsOnly : FileDiffKind.Text;
        }

        // The patch holds no changed line: what remains is a change that has no lines to show.
        if (record.Status == 'A')
        {
            return FileDiffKind.EmptyAdded;
        }

        if (record.Status == 'D')
        {
            return FileDiffKind.EmptyDeleted;
        }

        var modesDiffer = record.OldMode != record.NewMode;
        var contentSame = (record.OldId == record.NewId && !IsZero(record.OldId)) || (record.Status is 'R' or 'C' && record.Score == 100);

        // The working tree side has no blob ID, so a changed mode with no lines is taken as a mode change.
        if (contentSame || (workingTree && modesDiffer))
        {
            return modesDiffer ? FileDiffKind.ModeOnly : FileDiffKind.Text;
        }

        return ignoreWhitespace ? FileDiffKind.WhitespaceOnly : FileDiffKind.Text;
    }

    private static ChangeKind StatusOf(DiffRecord record) => ChangeReader.KindOf(record.Status);

    /// <summary>The lines of a side, joined: the old side has the lines that are not added, the new side those that are not removed.</summary>
    private static string Join(ParsedPatch patch, bool includeAdded = true, bool includeRemoved = true)
    {
        var builder = new StringBuilder();
        for (var i = 0; i < patch.Kinds.Length; i++)
        {
            if ((patch.Kinds[i] == '+' && !includeAdded) || (patch.Kinds[i] == '-' && !includeRemoved))
            {
                continue;
            }

            if (builder.Length > 0)
            {
                builder.Append('\n');
            }

            builder.Append(patch.Lines[i]);
        }

        return builder.ToString();
    }

    /// <summary>The commit of a "Subproject commit" line, without git's mark for a modified submodule.</summary>
    private static string? Commit(string text)
    {
        const string prefix = "Subproject commit ";
        var line = text.Split('\n').FirstOrDefault(l => l.StartsWith(prefix, StringComparison.Ordinal));
        return line?[prefix.Length..].Replace("-dirty", string.Empty, StringComparison.Ordinal).Trim();
    }

    private static async Task<Found?> FindAsync(GitClient git, RepositoryLocation location, DiffPass pass, string path, string[] paths, IReadOnlyDictionary<string, string>? environment, CancellationToken cancellationToken)
    {
        var records = await ReadRawAsync(git, location, pass.Revisions, paths, pass.WorkingTree ? environment : null, cancellationToken);
        if (pass.WorkingTree && records.Any(r => r.Path == path && r.Status == 'U'))
        {
            // A conflicted file is shown as the working tree file against HEAD, with its conflict markers.
            string[] revisions = ["HEAD"];
            var record = Pick(await ReadRawAsync(git, location, revisions, paths, environment, cancellationToken), path);
            return record is null ? null : new Found(record, revisions, true, false, false, true);
        }

        var picked = Pick(records, path);
        return picked is null ? null : new Found(picked, pass.Revisions, pass.WorkingTree, false, pass.Untracked, false);
    }

    private static DiffRecord? Pick(List<DiffRecord> records, string path) =>
        records.FirstOrDefault(record => record.Path == path && record.Status != 'U');

    private static async Task<List<DiffRecord>> ReadRawAsync(GitClient git, RepositoryLocation location, string[] revisions, string[] paths, IReadOnlyDictionary<string, string>? environment, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.DiffRaw(revisions, paths), cancellationToken, environment);
        return DiffRecordParser.Parse(result.StandardOutputText);
    }

    private static async Task<Found?> FindUntrackedAsync(GitClient git, RepositoryLocation location, string path, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.UntrackedPath(path), cancellationToken);
        if (!result.StandardOutputText.Split('\0').Contains(path, StringComparer.Ordinal))
        {
            return null;
        }

        var (mode, _, _) = UntrackedFiles.Describe(location.TopFolder, path);
        var zero = new string('0', 40);
        var record = new DiffRecord('A', 0, DiffRecord.NoMode, mode, zero, zero, path, null, null, null, false);
        return new Found(record, [], true, true, true, false);
    }

    private static bool IsZero(string id) => id.All(c => c == '0');

    private static bool HasBlob(string mode, string id) => mode is not (DiffRecord.NoMode or DiffRecord.Submodule) && !IsZero(id);

    private static async Task<(long? Old, long? New)> ReadSizesAsync(GitClient git, RepositoryLocation location, Found found, CancellationToken cancellationToken)
    {
        var record = found.Record;
        using var group = new ReadGroup(cancellationToken);
        var oldTask = group.Add(token => HasBlob(record.OldMode, record.OldId) ? BlobSizeAsync(git, location, record.OldId, token) : Task.FromResult<long?>(null));
        var newTask = group.Add(token => found.WorkingTree
            ? Task.FromResult(WorkingFileSize(location, record))
            : HasBlob(record.NewMode, record.NewId) ? BlobSizeAsync(git, location, record.NewId, token) : Task.FromResult<long?>(null));
        await group.WaitAsync();
        return (await oldTask, await newTask);
    }

    private static long? WorkingFileSize(RepositoryLocation location, DiffRecord record)
    {
        if (record.NewMode is DiffRecord.NoMode or DiffRecord.Submodule)
        {
            return null;
        }

        var info = new FileInfo(Path.Combine(location.TopFolder, record.Path));
        return info.Exists ? info.Length : null;
    }

    private static async Task<long?> BlobSizeAsync(GitClient git, RepositoryLocation location, string id, CancellationToken cancellationToken)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.ObjectSize(id), cancellationToken);
        return long.TryParse(result.StandardOutputText.Trim(), out var size) ? size : null;
    }

    /// <summary>
    /// Git prints a binary file as one line, however large it is, so a big binary file is not "too large". The first bytes of
    /// each side that is over the limit are checked with git's own rule.
    /// </summary>
    private static async Task<bool> AnySideBinaryAsync(GitClient git, RepositoryLocation location, Found found, long? oldSize, long? newSize, CancellationToken cancellationToken)
    {
        var record = found.Record;
        if (oldSize > SizeLimit && await BlobLooksBinaryAsync(git, location, record.OldId, cancellationToken))
        {
            return true;
        }

        if (newSize > SizeLimit)
        {
            return found.WorkingTree
                ? UntrackedFiles.LooksBinary(location.TopFolder, record.Path)
                : await BlobLooksBinaryAsync(git, location, record.NewId, cancellationToken);
        }

        return false;
    }

    private sealed class EnoughRead : Exception;

    private static async Task<bool> BlobLooksBinaryAsync(GitClient git, RepositoryLocation location, string id, CancellationToken cancellationToken)
    {
        var buffer = new byte[UntrackedFiles.BinaryProbeLength];
        var length = 0;
        try
        {
            await git.RunStreamingAsync(
                location.TopFolder,
                GitCommands.ObjectContent(id),
                async stream =>
                {
                    int read;
                    while (length < buffer.Length && (read = await stream.ReadAsync(buffer.AsMemory(length), cancellationToken)) > 0)
                    {
                        length += read;
                    }

                    if (length >= buffer.Length)
                    {
                        // The rest of a big blob is not needed; ending the consumer ends the git process.
                        throw new EnoughRead();
                    }
                },
                cancellationToken);
        }
        catch (EnoughRead)
        {
        }

        return buffer.AsSpan(0, length).Contains((byte)0);
    }

    private static void ValidatePath(string path)
    {
        if (path.Length == 0 || path.Contains('\0') || Path.IsPathRooted(path) || path[0] is '/' or '\\'
            || path.Split('/', '\\').Any(segment => segment == ".."))
        {
            throw new ArgumentException("A path inside the repository is expected.", nameof(path));
        }
    }
}
