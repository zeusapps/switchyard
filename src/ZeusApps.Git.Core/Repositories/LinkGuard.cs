namespace ZeusApps.Git.Repositories;

/// <summary>
/// The one check in front of every action that makes git write the working folder (step 9e): refuses when a junction, or a mounted
/// disk, stands at a committed path or at a folder above one, because git would write and delete behind it. A symbolic link is not
/// refused: git replaces the link itself. Committed paths are those of <c>HEAD</c>, of the index, and of what the action brings in.
/// <para>Only Windows has junctions, so elsewhere nothing is looked at. Git lists the paths; the folder itself is never listed, and
/// the app itself goes through no link. Git's <c>diff-files</c> reads the size and the time of committed files behind a junction, and
/// seldom their content, as <c>git status</c> does on every refresh; nothing there is changed. A folder that cannot be looked at
/// refuses the action too.</para>
/// </summary>
internal static class LinkGuard
{
    /// <summary>What an action brings in: whole commits (or stashes), and a range of commits that are replayed one by one (<c>onto..source</c>).</summary>
    public sealed record Incoming(IReadOnlyList<string> Commits, string? Replayed = null)
    {
        public static readonly Incoming Nothing = new([]);
    }

    /// <summary>How a path is looked at; a test replaces it to make a folder that cannot be looked at.</summary>
    internal static readonly AsyncLocal<Func<string, FolderTree.Standing>?> Look = new();

    /// <exception cref="WriteRefusedException">A junction is in the way, or a folder cannot be looked at. Nothing was changed.</exception>
    public static async Task RefuseAsync(GitClient git, string folder, string action, Incoming incoming, bool abort = false)
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        // The index without a look at the disk, and apart from it the files that are not on disk as they were: diff-files looks at
        // the files several at a time, where "ls-files -m" takes them one by one. It takes a junction for a folder, so it reads the size
        // and the time of the files behind one.
        var index = ReadAsync(git, folder, ["ls-files", "-z", "-s"]);
        var changed = ReadAsync(git, folder, ["diff-files", "--name-only", "-z", "--ignore-submodules=all"]);
        var trees = new[] { "HEAD" }.Concat(incoming.Commits).Select(commit => ReadTreeAsync(git, folder, commit)).ToList();
        var replayed = incoming.Replayed is { } range
            // Without the setting, git writes the lines about each signature between the paths.
            ? ReadAsync(git, folder, ["-c", "log.showSignature=false", "log", "--no-renames", "--name-only", "--format=", "-z", range, "--"])
            : null;

        var folders = new HashSet<string>(StringComparer.Ordinal);
        var files = new HashSet<string>(StringComparer.Ordinal);
        // The paths to look at themselves: what only comes in, what is not on disk as committed, and submodules.
        var places = new HashSet<string>(StringComparer.Ordinal);
        foreach (var record in await index)
        {
            // "<mode> <hash> <stage>\t<path>"
            var path = record[(record.IndexOf('\t', StringComparison.Ordinal) + 1)..];
            files.Add(path);
            AddFolders(folders, path);
            if (record.StartsWith("160000 ", StringComparison.Ordinal))
            {
                places.Add(path);
            }
        }

        places.UnionWith(await changed);
        for (var i = 0; i < trees.Count; i++)
        {
            foreach (var record in await trees[i])
            {
                // "<mode> <type> <hash>\t<path>"; every folder of the tree has a record of its own.
                var tab = record.IndexOf('\t', StringComparison.Ordinal);
                var path = record[(tab + 1)..];
                if (record.StartsWith("040000 ", StringComparison.Ordinal))
                {
                    folders.Add(path);
                }
                else if (!files.Contains(path) || record.StartsWith("160000 ", StringComparison.Ordinal))
                {
                    // In HEAD (the first tree) but not in the index, or only incoming.
                    places.Add(path);
                }
            }

            if (i == 0)
            {
                foreach (var record in await trees[0])
                {
                    files.Add(record[(record.IndexOf('\t', StringComparison.Ordinal) + 1)..]);
                }
            }
        }

        if (replayed is not null)
        {
            foreach (var record in await replayed)
            {
                var path = record.TrimStart('\n');
                if (path.Length > 0 && !files.Contains(path))
                {
                    places.Add(path);
                }
            }
        }

        foreach (var path in places)
        {
            AddFolders(folders, path);
        }

        folders.UnionWith(places);
        RefuseLinks(folder, action, folders, abort);
    }

    private static void RefuseLinks(string top, string action, HashSet<string> paths, bool abort)
    {
        var look = Look.Value ?? FolderTree.At;
        // Ordinal order puts a folder before what is in it, so the path to a link is looked at from the top down.
        var ordered = paths.ToArray();
        Array.Sort(ordered, StringComparer.Ordinal);
        // The folders below which nothing is: no folder, a file, or a symbolic link, which git replaces itself.
        var ends = new HashSet<string>(StringComparer.Ordinal);
        foreach (var path in ordered)
        {
            var slash = path.LastIndexOf('/');
            if (slash >= 0 && ends.Contains(path[..slash]))
            {
                ends.Add(path);
                continue;
            }

            FolderTree.Standing standing;
            try
            {
                standing = look(Path.Combine(top, path));
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                throw new WriteRefusedException(
                    $"{action} did not run, and nothing was changed. '{path}' cannot be looked at, so a link may stand there. To fix it, allow access to '{path}' and try again.");
            }

            if (standing == FolderTree.Standing.OtherLink)
            {
                throw new WriteRefusedException(LinkMessage(action, path, LinkReader.Read(top, path)?.Target, abort));
            }

            if (standing != FolderTree.Standing.Folder)
            {
                ends.Add(path);
            }
        }
    }

    /// <summary>What a refusal at a link says: what did not run, what stands where, and how to fix it.</summary>
    /// <param name="target">The folder that the link points at, or null when it cannot be read.</param>
    internal static string LinkMessage(string action, string path, string? target, bool abort)
    {
        var link = target is null ? "a link" : $"a link to {target}";
        // The target stands once, so that a long path does not fill the message.
        var files = target is null ? "behind the link" : "in that folder";
        var kept = target is null ? "behind it" : "in that folder";
        var message = $"{action} did not run, and nothing was changed. '{path}' in this worktree is {link}, but the repository has committed files under '{path}'. "
            + $"Git would write and delete files {files}. To fix it, remove the link '{path}' (the files {kept} stay) and try again.";
        return abort ? $"{message} Do not abort in a terminal while the link stands: that would overwrite the files {files}." : message;
    }

    private static void AddFolders(HashSet<string> folders, string path)
    {
        // From the innermost folder out: the folders above one that is there already are there too.
        for (var end = path.LastIndexOf('/'); end > 0 && folders.Add(path[..end]); end = path.LastIndexOf('/', end - 1))
        {
        }
    }

    private static async Task<string[]> ReadAsync(GitClient git, string folder, string[] arguments) =>
        // core.fscache is what an installed Git for Windows has; without it a look at many files is several times slower.
        (await git.RunCheckedAsync(folder, ["-c", "core.fsmonitor=false", "-c", "core.fscache=true", .. arguments])).StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries);

    private static async Task<string[]> ReadTreeAsync(GitClient git, string folder, string commit)
    {
        var result = await git.RunAsync(folder, ["ls-tree", "-r", "-t", "-z", "--full-tree", commit, "--"]);
        if (result.ExitCode == 0)
        {
            return result.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries);
        }

        // Before the first commit there is no tree. Any other failure must not look like an empty one.
        if (commit == "HEAD" && (await git.RunAsync(folder, ["rev-parse", "--verify", "-q", "HEAD"])).ExitCode != 0)
        {
            return [];
        }

        throw new GitException(RepositoryWriter.Message(result), result.ExitCode, "ls-tree");
    }
}
