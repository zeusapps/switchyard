using System.Text;
using System.Text.RegularExpressions;

namespace ZeusApps.Git.Repositories;

public enum BrokenReferenceKind
{
    LocalBranch,
    RemoteBranch,

    /// <summary><c>refs/remotes/&lt;remote&gt;/HEAD</c>, the pointer at the remote's default branch. The one kind that can be repaired.</summary>
    RemoteHead,
    Tag,
}

/// <summary>
/// A ref that git cannot read: its file is empty, holds bytes that are not a ref, or names an object that the repository does not have.
/// <see cref="Name"/> is the full name (<c>refs/remotes/origin/HEAD</c>). <see cref="Remote"/> is set for a remote branch and a remote
/// HEAD. <see cref="CanRepair"/> is true for a remote HEAD of a configured remote.
/// </summary>
public sealed record BrokenReference(string Name, BrokenReferenceKind Kind, string? Remote, bool CanRepair)
{
    private const string Heads = "refs/heads/";
    private const string Remotes = "refs/remotes/";
    private const string Tags = "refs/tags/";

    /// <summary>The remote of <c>refs/remotes/&lt;remote&gt;/HEAD</c>, or null when the name is anything else.</summary>
    public static string? RemoteOfHead(string name) =>
        name.StartsWith(Remotes, StringComparison.Ordinal) && name.EndsWith("/HEAD", StringComparison.Ordinal) && name.Length > Remotes.Length + "/HEAD".Length
            ? name[Remotes.Length..^"/HEAD".Length]
            : null;

    public static BrokenReference Describe(string name, IReadOnlyList<string> remotes)
    {
        if (RemoteOfHead(name) is { } remote)
        {
            return new BrokenReference(name, BrokenReferenceKind.RemoteHead, remote, remotes.Contains(remote, StringComparer.Ordinal));
        }

        if (name.StartsWith(Remotes, StringComparison.Ordinal))
        {
            var rest = name[Remotes.Length..];
            var owner = remotes.OrderByDescending(r => r.Length).FirstOrDefault(r => rest.StartsWith(r + "/", StringComparison.Ordinal)) ?? rest.Split('/')[0];
            return new BrokenReference(name, BrokenReferenceKind.RemoteBranch, owner, false);
        }

        return new BrokenReference(name, name.StartsWith(Tags, StringComparison.Ordinal) ? BrokenReferenceKind.Tag : BrokenReferenceKind.LocalBranch, null, false);
    }
}

/// <summary>The output of the reference list that the sidebar and the history share, and the refs that git left out of it.</summary>
internal sealed record ReferenceRead(string Text, IReadOnlyList<string> BrokenNames);

/// <summary>
/// Reads the refs once and names the broken ones. The first read is the normal one and costs nothing extra: exit 0 with nothing on
/// standard error means no ref is broken. Only when git warned or failed does this look further, and it never parses git's messages:
/// <list type="bullet">
/// <item>A loose ref file (read-only, only under <c>refs/heads</c>, <c>refs/remotes</c> and <c>refs/tags</c>) is broken when its content is
/// neither a <c>ref: </c> line nor a full object name. This is judged from the file alone, so a ref that another program writes during the
/// read is never named broken.</item>
/// <item>A ref whose object is missing stops the full listing (exit 128). The refs are then listed without opening objects,
/// <c>cat-file --batch-check</c> says which objects are missing, and the full listing is repeated for the usable names.</item>
/// </list>
/// </summary>
internal static partial class ReferenceStore
{
    private const int MaximumArgumentLength = 20000;

    [GeneratedRegex("^(?:[0-9a-fA-F]{40}|[0-9a-fA-F]{64})$")]
    private static partial Regex ObjectName();

    public static async Task<ReferenceRead> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var top = location.TopFolder;
        var first = await git.RunAsync(top, GitCommands.References, cancellationToken);
        if (first.ExitCode == 0 && first.StandardError.Length == 0)
        {
            return new ReferenceRead(first.StandardOutputText, []);
        }

        var broken = new SortedSet<string>(LooseBrokenNames(location.CommonFolder), StringComparer.Ordinal);
        var text = first.StandardOutputText;
        if (first.ExitCode != 0)
        {
            // An unreadable ref store (a damaged packed-refs, for example) fails here with git's message.
            var listed = ParseNames((await git.RunCheckedAsync(top, GitCommands.ReferenceNames, cancellationToken)).StandardOutputText);
            var missing = await MissingObjectsAsync(git, top, listed.Select(pair => pair.Object), cancellationToken);
            var usable = listed.Where(pair => !missing.Contains(pair.Object)).ToList();
            if (usable.Count == listed.Count)
            {
                throw new GitException(first.StandardErrorText.Trim(), first.ExitCode, "for-each-ref");
            }

            broken.UnionWith(listed.Where(pair => missing.Contains(pair.Object)).Select(pair => pair.Name));
            text = await ReadNamedAsync(git, top, usable.Select(pair => pair.Name), cancellationToken);
        }

        return new ReferenceRead(text, [.. broken]);
    }

    private static List<(string Name, string Object)> ParseNames(string text)
    {
        var pairs = new List<(string, string)>();
        foreach (var record in text.Split('\0', StringSplitOptions.RemoveEmptyEntries))
        {
            var fields = record.TrimStart('\n').Split(GitCommands.FieldSeparator);
            if (fields.Length == 2)
            {
                pairs.Add((fields[0], fields[1]));
            }
        }

        return pairs;
    }

    private static async Task<HashSet<string>> MissingObjectsAsync(GitClient git, string top, IEnumerable<string> objects, CancellationToken cancellationToken)
    {
        var distinct = objects.Distinct(StringComparer.Ordinal).ToList();
        var missing = new HashSet<string>(StringComparer.Ordinal);
        if (distinct.Count == 0)
        {
            return missing;
        }

        var result = await git.RunReadWithInputAsync(top, GitCommands.ObjectTypes, Encoding.UTF8.GetBytes(string.Join('\n', distinct) + "\n"), cancellationToken);
        foreach (var line in result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var parts = line.TrimEnd('\r').Split(' ');
            if (parts.Length == 2 && parts[1] == "missing")
            {
                missing.Add(parts[0]);
            }
        }

        return missing;
    }

    /// <summary>The full listing of exactly these refs, in as many commands as the command line allows. Names are sorted, so the pieces join in git's order.</summary>
    private static async Task<string> ReadNamedAsync(GitClient git, string top, IEnumerable<string> names, CancellationToken cancellationToken)
    {
        var text = new StringBuilder();
        var batch = new List<string>();
        var length = 0;
        async Task FlushAsync()
        {
            if (batch.Count > 0)
            {
                text.Append((await git.RunCheckedAsync(top, GitCommands.ReferencesOf(batch), cancellationToken)).StandardOutputText);
                batch.Clear();
                length = 0;
            }
        }

        foreach (var name in names)
        {
            if (length + name.Length + 1 > MaximumArgumentLength)
            {
                await FlushAsync();
            }

            batch.Add(name);
            length += name.Length + 1;
        }

        await FlushAsync();
        return text.ToString();
    }

    /// <summary>
    /// The names of the loose ref files whose content is neither a symbolic ref (a dangling <c>ref:</c> line is not damage: git leaves it
    /// out too) nor a full object name. Lock files and names that git does not accept as refs (a component that starts with a dot) are
    /// not refs.
    /// </summary>
    internal static IEnumerable<string> LooseBrokenNames(string commonFolder)
    {
        foreach (var area in new[] { "heads", "remotes", "tags" })
        {
            var root = Path.Combine(commonFolder, "refs", area);
            if (!Directory.Exists(root))
            {
                continue;
            }

            List<string> files;
            try
            {
                files = [.. Directory.EnumerateFiles(root, "*", SearchOption.AllDirectories)];
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                continue;
            }

            foreach (var file in files)
            {
                var relative = Path.GetRelativePath(commonFolder, file).Replace(Path.DirectorySeparatorChar, '/');
                if (!relative.EndsWith(".lock", StringComparison.Ordinal) && !relative.Split('/').Any(part => part.StartsWith('.')) && !IsWholeRef(file))
                {
                    yield return relative;
                }
            }
        }
    }

    /// <summary>True when the file holds a <c>ref: </c> line or an object name. A file that cannot be read now is not judged.</summary>
    private static bool IsWholeRef(string file)
    {
        try
        {
            var content = File.ReadAllText(file, Encoding.UTF8).Trim();
            return content.StartsWith("ref:", StringComparison.Ordinal) || ObjectName().IsMatch(content);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return true;
        }
    }
}
