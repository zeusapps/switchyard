namespace ZeusApps.Git.Repositories;

public enum ChangeKind
{
    Added,
    Modified,
    Deleted,
    Renamed,
    Copied,
    TypeChanged,

    /// <summary>A file that is read in a version without being changed there.</summary>
    Unchanged,
}

/// <summary>
/// One changed file. Counts are null for a binary file and for a conflicted file. The blob IDs are all zeros where a side has
/// none, or where it is the working tree.
/// </summary>
public sealed record ChangedFile(
    ChangeKind Status,
    string Path,
    string? OldPath,
    string OldMode,
    string NewMode,
    string OldBlob,
    string NewBlob,
    int? Added,
    int? Removed,
    bool IsBinary,
    bool Untracked,
    bool Conflicted);

/// <summary>
/// The files of a change target and their totals. <see cref="CommonAncestor"/> is set for a comparison whose sides have one, and
/// <see cref="SinceSplitApplied"/> says whether the list is against it (it is not when it was asked for but the sides have none).
/// </summary>
public sealed record ChangeList(IReadOnlyList<ChangedFile> Files, int Added, int Removed, string? CommonAncestor = null, bool SinceSplitApplied = false);
