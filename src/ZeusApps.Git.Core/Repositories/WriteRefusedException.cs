namespace ZeusApps.Git.Repositories;

/// <summary>
/// A write that the app refused before running git, because of the state of the repository or of what the user saw: the file
/// changed since, a merge is in progress, nothing is staged, a line number is not a changed line. The message is for the user and
/// the answer is a 409. A path that is not valid is an <see cref="ArgumentException"/> instead.
/// </summary>
public sealed class WriteRefusedException(string message) : Exception(message)
{
    /// <summary>True when the file still holds conflict markers; a repeated request with <c>force</c> goes on (decision 5 of step 10).</summary>
    public bool Markers { get; init; }

    /// <summary>True when a repeated request with <c>force</c> goes on: the markers remain, or the file could not be read.</summary>
    public bool MayForce { get; init; }
}
