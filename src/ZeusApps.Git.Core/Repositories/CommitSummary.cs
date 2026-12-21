using System.Globalization;

namespace ZeusApps.Git.Repositories;

public sealed record Signature(string Name, string Email, DateTimeOffset Time);

/// <summary>The full message and both signatures of one commit (or stash), read when it is selected.</summary>
public sealed record CommitSummary(string Hash, IReadOnlyList<string> Parents, Signature Author, Signature Committer, string Message);

public static class CommitSummaryReader
{
    /// <summary>Reads one commit by its full hash.</summary>
    /// <exception cref="ArgumentException">The text is not a full hash.</exception>
    public static async Task<CommitSummary> ReadAsync(GitClient git, RepositoryLocation location, string hash, CancellationToken cancellationToken = default)
    {
        if (!IsHash(hash))
        {
            throw new ArgumentException("A full commit hash is expected.", nameof(hash));
        }

        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Show(hash), cancellationToken);
        var fields = result.StandardOutputText.Split(GitCommands.FieldSeparator);
        if (fields.Length < 9)
        {
            throw new GitException("git gave an unexpected answer for " + hash, 0, "show");
        }

        return new CommitSummary(
            fields[0].Trim(),
            fields[1].Split(' ', StringSplitOptions.RemoveEmptyEntries),
            new Signature(fields[2], fields[3], ParseDate(fields[4])),
            new Signature(fields[5], fields[6], ParseDate(fields[7])),
            fields[8].TrimEnd('\n', '\r'));
    }

    internal static bool IsHash(string text) => text.Length is 40 or 64 && text.All(char.IsAsciiHexDigit);

    private static DateTimeOffset ParseDate(string text) =>
        DateTimeOffset.TryParse(text, CultureInfo.InvariantCulture, DateTimeStyles.None, out var value) ? value : DateTimeOffset.UnixEpoch;
}
