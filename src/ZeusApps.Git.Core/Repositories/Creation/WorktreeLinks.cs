using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Repositories;

public enum LinkKind
{
    /// <summary>A Windows directory junction.</summary>
    Junction,

    /// <summary>A symbolic link to a folder.</summary>
    Folder,

    /// <summary>A symbolic link to a file.</summary>
    File,
}

/// <summary>
/// One link of a working folder. <c>Path</c> is relative, with forward slashes; <c>Target</c> is the absolute path that the link
/// points at. <c>Missing</c> says that nothing is there, <c>TargetIsFolder</c> that a folder is. <c>Ignored</c> says that git ignores
/// the link, <c>Tracked</c> that it is committed, so that a checkout makes it.
/// </summary>
public sealed record WorktreeLink(string Path, string Target, LinkKind Kind, bool Missing, bool TargetIsFolder, bool Ignored, bool Tracked)
{
    /// <summary>Names this link with this target. The interface sends it back, and never a path of its own.</summary>
    public string Id => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{Path}\0{Target}\0{Kind}")))[..32];
}

/// <summary>
/// The links of a working folder (design decision 7): those among the paths that <c>git status --ignored=matching</c> and the index
/// name, and those that lie directly in the folder, because git says nothing about a link whose target is empty or gone. No folder
/// tree is walked, so links inside ignored folders are not found.
/// </summary>
public static class LinkReader
{
    private static readonly string[] Status =
        ["-c", "core.fsmonitor=false", "status", "--porcelain=v2", "-z", "--untracked-files=all", "--ignored=matching"];

    private static readonly string[] Index = ["ls-files", "-z", "-s"];

    private static readonly EnumerationOptions Everything = new() { AttributesToSkip = 0, IgnoreInaccessible = false };

    public static async Task<IReadOnlyList<WorktreeLink>> ReadAsync(GitClient git, string folder, CancellationToken cancellationToken)
    {
        folder = RepositoryPath.Normalize(folder);
        var status = (await git.RunCheckedAsync(folder, Status, cancellationToken)).StandardOutputText;
        var index = (await git.RunCheckedAsync(folder, Index, cancellationToken)).StandardOutputText;
        var ignored = new HashSet<string>(StringComparer.Ordinal);
        var tracked = new HashSet<string>(StringComparer.Ordinal);
        var paths = new List<string>();
        var records = status.Split('\0');
        for (var i = 0; i < records.Length; i++)
        {
            var record = records[i];
            // The path is the last field, after a fixed number of fields for each kind of record; a rename is followed by the old path.
            var fields = record.Length == 0 ? 0 : record[0] switch { '1' => 8, '2' => 9, 'u' => 10, '?' or '!' => 1, _ => 0 };
            if (fields == 0)
            {
                continue;
            }

            var parts = record.Split(' ', fields + 1);
            if (parts.Length <= fields)
            {
                continue;
            }

            var path = parts[fields].TrimEnd('/');
            paths.Add(path);
            if (record[0] == '!')
            {
                ignored.Add(path);
            }

            i += record[0] == '2' ? 1 : 0;
        }

        foreach (var record in index.Split('\0'))
        {
            var tab = record.IndexOf('\t', StringComparison.Ordinal);
            if (tab > 0)
            {
                tracked.Add(record[(tab + 1)..]);
                if (record.StartsWith("120000 ", StringComparison.Ordinal))
                {
                    paths.Add(record[(tab + 1)..]);
                }
            }
        }

        // Each folder on the way of a path is listed once: that is far cheaper than a file call for every path that git names.
        var listings = new Dictionary<string, HashSet<string>?>(StringComparer.Ordinal) { [string.Empty] = ReadReparsePoints(folder, string.Empty) };
        // When the folder cannot be listed, git's paths are still looked at.
        paths.AddRange(listings[string.Empty] ?? []);
        var looked = new Dictionary<string, bool>(StringComparer.Ordinal);
        var links = new SortedDictionary<string, WorktreeLink>(StringComparer.Ordinal);
        foreach (var path in paths)
        {
            cancellationToken.ThrowIfCancellationRequested();
            // The first link on the way is the link; what lies behind it is not looked at.
            var end = 0;
            while (end >= 0)
            {
                end = path.IndexOf('/', end + 1);
                var part = end < 0 ? path : path[..end];
                if (part == ".git")
                {
                    break;
                }

                if (!looked.TryGetValue(part, out var isLink))
                {
                    var slash = part.LastIndexOf('/');
                    var parent = slash < 0 ? string.Empty : part[..slash];
                    if (!listings.TryGetValue(parent, out var names))
                    {
                        listings[parent] = names = ReadReparsePoints(folder, parent);
                    }

                    looked[part] = isLink = (names is null || names.Contains(Composed(part[(slash + 1)..])))
                        && Read(folder, part) is { } found && links.TryAdd(part, found);
                }

                if (isLink)
                {
                    break;
                }
            }
        }

        var result = new List<WorktreeLink>();
        foreach (var link in links.Values)
        {
            var isIgnored = ignored.Contains(link.Path);
            if (!isIgnored && !tracked.Contains(link.Path))
            {
                // Git's status says nothing about a link with nothing behind it, so git is asked.
                isIgnored = (await git.RunAsync(folder, ["check-ignore", "-q", "--", link.Path], cancellationToken)).ExitCode == 0;
            }

            result.Add(link with { Ignored = isIgnored, Tracked = tracked.Contains(link.Path) });
        }

        return result;
    }

    /// <summary>
    /// The link at this relative path, if it is one that All files shows, without reading all links of the folder: each name is
    /// exactly an entry of its folder, no link and no repository of its own is on the way, and inside a folder that git ignores only
    /// a committed link counts. A link directly in the folder needs no git. <c>Ignored</c> and <c>Tracked</c> are not read.
    /// </summary>
    public static async Task<WorktreeLink?> FindAsync(GitClient git, string folder, string path, CancellationToken cancellationToken)
    {
        folder = RepositoryPath.Normalize(folder);
        var parts = path.Split('/');
        if (parts.Any(part => part is "" or "." or ".." || part.Equals(".git", StringComparison.OrdinalIgnoreCase) || part.Contains('\0')
            || OperatingSystem.IsWindows() && (part.Contains('\\') || part.Contains(':'))))
        {
            return null;
        }

        try
        {
            var current = folder;
            for (var i = 0; i < parts.Length; i++)
            {
                // The exact name: another case of it, or a short name of Windows, is not the link.
                var entry = new DirectoryInfo(FolderTree.Extended(current)).EnumerateFileSystemInfos("*", Everything)
                    .FirstOrDefault(found => Composed(found.Name) == parts[i]);
                if (entry is null)
                {
                    return null;
                }

                if (i == parts.Length - 1)
                {
                    break;
                }

                if (entry is not DirectoryInfo || FolderTree.IsLink(entry))
                {
                    return null;
                }

                current = Path.Combine(current, parts[i]);
                // Git does not name what is in a repository or a submodule of its own.
                if (Path.Exists(FolderTree.Extended(Path.Combine(current, ".git"))))
                {
                    return null;
                }
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }

        if (Read(folder, path) is not { } link)
        {
            return null;
        }

        // "./" keeps a name that starts with ":" from being read as a pathspec.
        if (parts.Length == 1
            || (await git.RunAsync(folder, ["check-ignore", "-q", "--", "./" + string.Join('/', parts[..^1])], cancellationToken)).ExitCode != 0)
        {
            return link;
        }

        var index = await git.RunCheckedAsync(folder, ["--literal-pathspecs", "ls-files", "-z", "--", path], cancellationToken);
        return index.StandardOutputText.Length > 0 ? link : null;
    }

    /// <summary>The names of the entries directly in a folder that can be links; null when the folder cannot be listed.</summary>
    private static HashSet<string>? ReadReparsePoints(string folder, string path)
    {
        var full = path.Length == 0 ? folder : System.IO.Path.Combine(folder, path.Replace('/', System.IO.Path.DirectorySeparatorChar));
        var names = new HashSet<string>(RepositoryPath.Comparer);
        try
        {
            names.UnionWith(new DirectoryInfo(FolderTree.Extended(full))
                .EnumerateFileSystemInfos("*", Everything)
                .Where(entry => (entry.Attributes & FileAttributes.ReparsePoint) != 0)
                .Select(entry => Composed(entry.Name)));
        }
        catch (DirectoryNotFoundException)
        {
            // Git still names a deleted file: there is nothing below a folder that is gone.
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }

        return names;
    }

    /// <summary>macOS can give a name from the disk in another Unicode form than git does.</summary>
    private static string Composed(string name) => OperatingSystem.IsMacOS() ? name.Normalize() : name;

    /// <summary>The link at a relative path of the folder, or null when what is there is no link with a target that can be named.</summary>
    public static WorktreeLink? Read(string folder, string path)
    {
        var full = System.IO.Path.Combine(folder, path.Replace('/', System.IO.Path.DirectorySeparatorChar));
        try
        {
            var extended = FolderTree.Extended(full);
            var attributes = File.GetAttributes(extended);
            FileSystemInfo entry = (attributes & FileAttributes.Directory) != 0 ? new DirectoryInfo(extended) : new FileInfo(extended);
            if (!FolderTree.IsLink(entry) || entry.LinkTarget is not { Length: > 0 } written)
            {
                return null;
            }

            if (written.StartsWith(@"\??\", StringComparison.Ordinal) || written.StartsWith(@"\\?\", StringComparison.Ordinal))
            {
                written = written[4..];
            }

            // A disk that is mounted on a folder has the name of a volume, which is no path to link to.
            if (written.StartsWith("Volume{", StringComparison.OrdinalIgnoreCase))
            {
                return null;
            }

            var target = RepositoryPath.Normalize(System.IO.Path.GetFullPath(written, System.IO.Path.GetDirectoryName(full)!));
            // A network target is not asked for: content of a repository must not make the app sign in to another computer.
            var remote = target.StartsWith(@"\\", StringComparison.Ordinal);
            var isFolder = !remote && Directory.Exists(target);
            var exists = remote || isFolder || File.Exists(target);
            var kind = OperatingSystem.IsWindows()
                ? (attributes & FileAttributes.Directory) == 0 ? LinkKind.File : FolderTree.IsJunction(full) ? LinkKind.Junction : LinkKind.Folder
                : isFolder ? LinkKind.Folder : LinkKind.File;
            return new WorktreeLink(path, target, kind, !exists, isFolder, false, false);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
        {
            return null;
        }
    }
}
