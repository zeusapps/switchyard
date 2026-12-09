namespace ZeusApps.Git.Repositories;

public enum RowKind
{
    Commit,
    Stash,
}

/// <summary>
/// One row of the graph. A stash row has only its base commit as parent. Times are UTC; the interface shows them in
/// local time.
/// </summary>
public sealed record GraphRow(
    RowKind Kind,
    string Hash,
    IReadOnlyList<string> Parents,
    string AuthorName,
    string AuthorEmail,
    DateTimeOffset AuthorTime,
    DateTimeOffset CommitterTime,
    string Subject,
    string BodyPreview,
    string? StashName = null);

/// <summary>A stash as git lists it. BaseHash is the first parent: the commit the stash was made on.</summary>
public sealed record StashEntry(string Hash, string? BaseHash, string Name, DateTimeOffset Time, string Message);
