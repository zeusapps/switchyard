namespace ZeusApps.Git.Repositories;

public enum FileDiffKind
{
    /// <summary>Lines to show. A pure rename or copy has none.</summary>
    Text,
    Binary,
    ModeOnly,
    SymbolicLink,
    Submodule,
    LineEndingsOnly,
    EmptyAdded,
    EmptyDeleted,

    /// <summary>A text file that differs only in whitespace, and whitespace is ignored.</summary>
    WhitespaceOnly,

    /// <summary>A side is over the size limit and the read was not forced.</summary>
    TooLarge,

    /// <summary>
    /// Git's status lists the file as changed but no diff has a line or mode to show: its recorded size or time is stale and its
    /// content is the same after line-ending conversion.
    /// </summary>
    StatusOnly,

    /// <summary>The file has no changes for this target (any more).</summary>
    Unchanged,
}

/// <summary>A bounded, signature-verified raster image side for a binary diff.</summary>
public sealed record ImagePreview(string MediaType, byte[] Data);

/// <summary>
/// One file's diff (decision 3). The lines hold the whole file once: <see cref="Kinds"/> has one character per line, a space for
/// an unchanged line, <c>-</c> for a removed one and <c>+</c> for an added one, and <see cref="Lines"/> the texts without line
/// endings. The old version is the lines that are not added, the new one the lines that are not removed; line numbers follow from
/// the kinds. For a symbolic link <see cref="OldTarget"/> and <see cref="NewTarget"/> are the link targets, for a submodule the
/// commits. Endings are <c>LF</c>, <c>CRLF</c> or <c>Mixed</c>, null without lines. Sizes are null where a side does not exist.
/// </summary>
public sealed record FileDiff(
    FileDiffKind Kind,
    ChangeKind Status,
    string Path,
    string? OldPath,
    string OldMode,
    string NewMode,
    string Kinds,
    IReadOnlyList<string> Lines,
    bool OldNoFinalNewline,
    bool NewNoFinalNewline,
    long? OldSize,
    long? NewSize,
    string? OldTarget,
    string? NewTarget,
    string? OldEndings,
    string? NewEndings,
    bool Conflicted,
    bool Untracked,
    ImagePreview? OldImage = null,
    ImagePreview? NewImage = null)
{
    internal static FileDiff Empty(FileDiffKind kind, ChangeKind status, string path, string? oldPath, string oldMode, string newMode) =>
        new(kind, status, path, oldPath, oldMode, newMode, string.Empty, [], false, false, null, null, null, null, null, null, false, false);
}
