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

    private sealed class ImageTooLarge : Exception;

    private sealed record Found(DiffRecord Record, string[] Revisions, bool WorkingTree, bool NoIndex, bool Untracked, bool Conflicted);

    /// <exception cref="ArgumentException">A hash of the target is not a full hash, or a path is empty, rooted or leaves the repository.</exception>
    /// <exception cref="GitException">Git failed; its message is the exception's message.</exception>
    public static Task<FileDiff> ReadAsync(
        GitClient git,
        RepositoryLocation location,
        ChangeTarget target,
        string path,
        string? oldPath,
        bool ignoreWhitespace,
        bool force,
        CancellationToken cancellationToken = default) =>
        ReadAsync(git, location, target, path, oldPath, ignoreWhitespace, force, null, cancellationToken);

    /// <summary>Like the public overload; <paramref name="patchBytes"/> receives the bytes of the git diff that the answer was made from, so a patch can be built from the very text that was shown.</summary>
    internal static async Task<FileDiff> ReadAsync(
        GitClient git,
        RepositoryLocation location,
        ChangeTarget target,
        string path,
        string? oldPath,
        bool ignoreWhitespace,
        bool force,
        Action<byte[]>? patchBytes,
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

        if (target.Kind == ChangeTargetKind.CompareWorking)
        {
            found = await AdjustForCommitAsync(git, location, found, path, cancellationToken);
        }
        else if (found is null && plan.IncludeUntrackedFiles)
        {
            found = await FindUntrackedAsync(git, location, path, cancellationToken);
        }

        if (found is null)
        {
            var listed = await FindStatusOnlyAsync(git, location, target, path, cancellationToken);
            if (listed is not null)
            {
                return FileDiff.Empty(FileDiffKind.StatusOnly, ChangeKind.Modified, path, null, listed.IndexMode, listed.WorkingMode);
            }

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

        var imageCandidate = record.IsBinary || IsRasterPath(record.Path) || record.OldPath is not null && IsRasterPath(record.OldPath);
        var modeOnly = record.OldId == record.NewId && !IsZero(record.OldId) && record.OldMode != record.NewMode;
        var (oldImage, newImage) = imageCandidate && !modeOnly
            ? await ReadImagesAsync(git, location, found, oldSize, newSize, cancellationToken)
            : (null, null);

        if (!force && (oldSize > SizeLimit || newSize > SizeLimit)
            && !await AnySideBinaryAsync(git, location, found, oldSize, newSize, cancellationToken))
        {
            if (oldImage is not null || newImage is not null)
            {
                return header with { Kind = FileDiffKind.Binary, OldImage = oldImage, NewImage = newImage };
            }

            return header with { Kind = FileDiffKind.TooLarge };
        }

        var arguments = found.NoIndex ? GitCommands.DiffNoIndex(record.Path, ignoreWhitespace) : GitCommands.DiffPatch(found.Revisions, paths, ignoreWhitespace);
        var result = await git.RunAsync(location.TopFolder, arguments, cancellationToken, found.WorkingTree ? index?.Environment : null);
        if (result.ExitCode != 0 && !(found.NoIndex && result.ExitCode == 1))
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "diff");
        }

        patchBytes?.Invoke(result.StandardOutput);
        var patch = PatchParser.Parse(result.StandardOutputText);
        var kind = Classify(record, patch, ignoreWhitespace, found.WorkingTree);
        if (oldImage is not null || newImage is not null)
        {
            // Git may not identify a pure rename or copy of an image as binary because it has no changed bytes.
            kind = FileDiffKind.Binary;
        }

        header = header with
        {
            Kind = kind,
            OldNoFinalNewline = patch.OldNoFinalNewline,
            NewNoFinalNewline = patch.NewNoFinalNewline,
            OldEndings = patch.OldEndings,
            NewEndings = patch.NewEndings,
            OldImage = oldImage,
            NewImage = newImage,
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

    /// <summary>The status entry of a file that git lists as changed although no diff has anything to show (see <see cref="FileDiffKind.StatusOnly"/>).</summary>
    private static async Task<StatusReader.TrackedChange?> FindStatusOnlyAsync(GitClient git, RepositoryLocation location, ChangeTarget target, string path, CancellationToken cancellationToken)
    {
        if (target.Kind is not ChangeTargetKind.Unstaged)
        {
            return null;
        }

        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.StatusOf(path), cancellationToken);
        return StatusReader.TrackedChanges(result.StandardOutputText).FirstOrDefault(change => change.Path == path);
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

        return Untracked(location, path);
    }

    private static Found Untracked(RepositoryLocation location, string path)
    {
        var (mode, _, _) = UntrackedFiles.Describe(location.TopFolder, path);
        var zero = new string('0', 40);
        var record = new DiffRecord('A', 0, DiffRecord.NoMode, mode, zero, zero, path, null, null, null, false);
        return new Found(record, [], true, true, true, false);
    }

    /// <summary>
    /// What <see cref="ChangeReader"/> does for the list of a commit against the working tree, for one path: one that the commit has
    /// and that is untracked now is shown as untracked, and a conflicted one is marked.
    /// </summary>
    private static async Task<Found?> AdjustForCommitAsync(GitClient git, RepositoryLocation location, Found? found, string path, CancellationToken cancellationToken)
    {
        var status = await git.RunCheckedAsync(location.TopFolder, GitCommands.StatusOf(path), cancellationToken);
        var text = status.StandardOutputText;
        if ((found is null || found.Record.Status == 'D') && StatusReader.UntrackedPaths(text).Contains(path, StringComparer.Ordinal))
        {
            return Untracked(location, path);
        }

        return found is not null && StatusReader.ConflictedPaths(text).Contains(path, StringComparer.Ordinal)
            ? found with { Conflicted = true }
            : found;
    }

    private static bool IsZero(string id) => id.All(c => c == '0');

    private static bool HasBlob(string mode, string id) => mode is not (DiffRecord.NoMode or DiffRecord.Submodule) && !IsZero(id);

    private static async Task<(ImagePreview? Old, ImagePreview? New)> ReadImagesAsync(
        GitClient git, RepositoryLocation location, Found found, long? oldSize, long? newSize, CancellationToken cancellationToken)
    {
        var record = found.Record;
        var oldTask = ReadImageBlobAsync(git, location, record.OldId, record.OldMode, oldSize, cancellationToken);
        var newTask = found.WorkingTree
            ? ReadWorkingImageAsync(location.TopFolder, record.Path, record.NewMode, newSize, cancellationToken)
            : ReadImageBlobAsync(git, location, record.NewId, record.NewMode, newSize, cancellationToken);
        await Task.WhenAll(oldTask, newTask);
        return (await oldTask, await newTask);
    }

    internal static async Task<ImagePreview?> ReadImageBlobAsync(
        GitClient git, RepositoryLocation location, string id, string mode, long? size, CancellationToken cancellationToken)
    {
        if (mode is not ("100644" or "100755") || !HasBlob(mode, id) || size is null or < 0 or > SizeLimit)
        {
            return null;
        }

        var buffer = new MemoryStream((int)size.Value);
        try
        {
            await git.RunStreamingAsync(location.TopFolder, GitCommands.ObjectContent(id), async stream =>
            {
                var bytes = new byte[8192];
                while (buffer.Length <= SizeLimit)
                {
                    var read = await stream.ReadAsync(bytes.AsMemory(), cancellationToken);
                    if (read == 0)
                    {
                        break;
                    }

                    if (buffer.Length + read > SizeLimit)
                    {
                        throw new ImageTooLarge();
                    }

                    await buffer.WriteAsync(bytes.AsMemory(0, read), cancellationToken);
                }
            }, cancellationToken);
        }
        catch (ImageTooLarge)
        {
            return null;
        }
        catch (GitException)
        {
            return null;
        }

        return Preview(buffer.ToArray());
    }

    internal static async Task<ImagePreview?> ReadWorkingImageAsync(
        string topFolder, string path, string mode, long? size, CancellationToken cancellationToken)
    {
        if (mode is not ("100644" or "100755") || size is null or < 0 or > SizeLimit)
        {
            return null;
        }

        var fullPath = Path.GetFullPath(Path.Combine(topFolder, path));
        if (!IsContainedPath(topFolder, fullPath) || ContainsLink(topFolder, fullPath))
        {
            return null;
        }

        try
        {
            await using var stream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 8192, FileOptions.Asynchronous | FileOptions.SequentialScan);
            if (stream.Length > SizeLimit)
            {
                return null;
            }

            var bytes = new byte[(int)stream.Length];
            var offset = 0;
            while (offset < bytes.Length)
            {
                var read = await stream.ReadAsync(bytes.AsMemory(offset), cancellationToken);
                if (read == 0)
                {
                    return null;
                }

                offset += read;
            }

            if (stream.ReadByte() != -1)
            {
                return null;
            }

            return Preview(bytes);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException)
        {
            return null;
        }
    }

    private static ImagePreview? Preview(byte[] bytes)
    {
        var span = bytes.AsSpan();
        if (span.StartsWith(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a }))
        {
            return new ImagePreview("image/png", bytes);
        }

        if (span.StartsWith(new byte[] { 0xff, 0xd8, 0xff }))
        {
            return new ImagePreview("image/jpeg", bytes);
        }

        if (span.StartsWith("GIF87a"u8) || span.StartsWith("GIF89a"u8))
        {
            return new ImagePreview("image/gif", bytes);
        }

        if (span.Length >= 12 && span[..4].SequenceEqual("RIFF"u8) && span[8..12].SequenceEqual("WEBP"u8))
        {
            return new ImagePreview("image/webp", bytes);
        }

        return null;
    }

    internal static bool IsRasterPath(string path) => Path.GetExtension(path).ToLowerInvariant() is ".png" or ".jpg" or ".jpeg" or ".gif" or ".webp";

    internal static bool IsContainedPath(string root, string path)
    {
        var relative = Path.GetRelativePath(Path.GetFullPath(root), path);
        return relative != "." && !Path.IsPathRooted(relative) && relative.Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar).All(part => part != "..");
    }

    /// <summary>The deletion-safety rule: <paramref name="full"/> is inside <paramref name="top"/>, and no folder between them is a link.</summary>
    internal static bool IsInsideWithoutLinkAbove(string top, string full)
    {
        if (!IsContainedPath(top, full))
        {
            return false;
        }

        var parent = Path.GetDirectoryName(full)!;
        return RepositoryPath.Comparer.Equals(RepositoryPath.Normalize(parent), RepositoryPath.Normalize(top)) || !ContainsLink(top, parent);
    }

    internal static bool ContainsLink(string root, string fullPath)
    {
        var relative = Path.GetRelativePath(Path.GetFullPath(root), fullPath);
        var current = Path.GetFullPath(root);
        foreach (var segment in relative.Split(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar))
        {
            current = Path.Combine(current, segment);
            FileSystemInfo info = Directory.Exists(current) ? new DirectoryInfo(current) : new FileInfo(current);
            try
            {
                if (info.LinkTarget is not null || (info.Attributes & FileAttributes.ReparsePoint) != 0)
                {
                    return true;
                }
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return true;
            }
        }

        return false;
    }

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

    internal static async Task<long?> BlobSizeAsync(GitClient git, RepositoryLocation location, string id, CancellationToken cancellationToken)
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

    internal static async Task<bool> BlobLooksBinaryAsync(GitClient git, RepositoryLocation location, string id, CancellationToken cancellationToken)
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

    internal static void ValidatePath(string path)
    {
        var windowsDriveRooted = path.Length >= 3
            && (path[0] is >= 'A' and <= 'Z' or >= 'a' and <= 'z')
            && path[1] == ':'
            && path[2] is '/' or '\\';
        if (path.Length == 0 || path.Contains('\0') || Path.IsPathRooted(path) || windowsDriveRooted || path[0] is '/' or '\\'
            || path.Split('/', '\\').Any(segment => segment == ".."))
        {
            throw new ArgumentException("A path inside the repository is expected.", nameof(path));
        }
    }
}
