using System.Text.RegularExpressions;

namespace ZeusApps.Git.Distribution;

/// <summary>One file of a version: its size and lowercase SHA-256.</summary>
public sealed record ReleaseFile(long Size, string Sha256);

/// <summary>
/// What a version contains: the number, the commit it was built from, and every file with its size and hash. It is stored as
/// <c>versions/&lt;version&gt;/release.json</c> (which does not list itself) and, with the hash of the ZIP, as the release description.
/// </summary>
public sealed record ReleaseContract(string Version, string Commit, string Runtime, bool SelfContained, int Layout, Dictionary<string, ReleaseFile> Files)
{
    public const string WindowsRuntime = "win-x64";
    public const string ExecutableName = "switchyard.exe";

    public static System.Version Parse(string version) =>
        !string.IsNullOrEmpty(version) && version.Length <= 64 && Regex.IsMatch(version, @"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$") && System.Version.TryParse(version, out var parsed)
            ? parsed
            : throw new InvalidDataException("Expected MAJOR.MINOR.PATCH.");

    public string PackageName => $"switchyard-{Version}-{WindowsRuntime}.zip";

    public void Validate()
    {
        _ = Parse(Version);
        if (Runtime != WindowsRuntime || !SelfContained || Layout != Installation.SupportedLayout)
        {
            throw new InvalidDataException("This release needs a different installation layout.");
        }

        if (string.IsNullOrEmpty(Commit) || Commit.Length > 64 || Files is not { Count: > 0 and < 4096 } || !Files.ContainsKey(ExecutableName))
        {
            throw new InvalidDataException("The release description is incomplete.");
        }
    }
}

/// <summary>
/// The file published beside the ZIP: the contract and the ZIP's SHA-256. <c>TrialFeed</c> is set only in a package built for the trial in
/// docs/development.md; the release workflow refuses such a description and an official build does not offer it.
/// </summary>
public sealed record ReleaseDescription(ReleaseContract Contract, string ArchiveHash, string? TrialFeed = null);
