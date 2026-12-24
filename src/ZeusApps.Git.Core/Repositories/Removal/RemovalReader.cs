namespace ZeusApps.Git.Repositories;

public sealed record LostCommit(string Hash, string Subject);

/// <summary>Why a worktree cannot be removed. <c>Kind</c> is for the interface, <c>Message</c> is shown as it is.</summary>
public sealed record RemovalRefusal(string Kind, string Message, string? Folder = null);

/// <summary>The choice to delete the worktree's branch too. <c>Why</c> says why it cannot be chosen.</summary>
public sealed record BranchChoice(string Name, string Tip, bool CanDelete, string? Why);

/// <summary>
/// What a removal would lose and what stays (design decision 4), or why it is impossible. All paths are relative to the worktree,
/// with forward slashes; an ignored folder is one entry and ends in a slash.
/// </summary>
public sealed record RemovalRead(
    string Path,
    string? Branch,
    bool FolderGone,
    RemovalRefusal? Refusal,
    IReadOnlyList<string> Changes,
    IReadOnlyList<string> IgnoredFiles,
    IReadOnlyList<string> IgnoredFolders,
    IReadOnlyList<LostCommit> Commits,
    string? Operation,
    IReadOnlyList<string> Links,
    BranchChoice? BranchChoice)
{
    /// <summary>True when work would be lost. Ignored folders alone, such as build output, do not count.</summary>
    public bool LosesWork => Changes.Count > 0 || IgnoredFiles.Count > 0 || Commits.Count > 0 || Operation is not null;

    /// <summary>One key for each thing that would be lost, to tell whether something was added since the question.</summary>
    public IEnumerable<string> Keys =>
        Changes.Select(path => "f:" + path)
            .Concat(IgnoredFiles.Select(path => "f:" + path))
            .Concat(IgnoredFolders.Select(path => "d:" + path))
            .Concat(Commits.Select(commit => "c:" + commit.Hash))
            .Concat(Operation is null ? [] : ["o:" + Operation]);
}

/// <summary>Reads <see cref="RemovalRead"/>. Nothing is changed.</summary>
internal static class RemovalReader
{
    public const string NotListed = "notWorktree";
    public const string Main = "main";
    public const string Locked = "locked";
    public const string LinkedFolder = "linkedFolder";
    public const string Submodule = "submodule";
    public const string RepositoryInside = "repositoryInside";
    public const string Unreadable = "unreadable";
    public const string Mounted = "mounted";

    private static readonly string[] Status =
        ["-c", "core.fsmonitor=false", "-c", "core.longpaths=true", "status", "--porcelain=v2", "-z", "--ignored=matching", "--untracked-files=all"];

    /// <param name="at">Where the worktree's files are now, when the folder was renamed for its removal.</param>
    public static async Task<RemovalRead> ReadAsync(RepositoryFolder repository, string path, CancellationToken cancellationToken, string? at = null)
    {
        path = RepositoryPath.Normalize(path);
        var folder = at is null ? path : RepositoryPath.Normalize(at);
        var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
        var index = 0;
        while (index < worktrees.Count && !RepositoryPath.AreSame(worktrees[index].Path, path))
        {
            index++;
        }

        var entry = index < worktrees.Count ? worktrees[index] : null;
        var empty = new RemovalRead(path, entry?.Branch, false, null, [], [], [], [], null, [], null);
        RemovalRead Refused(string kind, string message, string? folder = null) => empty with { Refusal = new RemovalRefusal(kind, message, folder) };

        if (entry is null)
        {
            return Refused(NotListed, "Git lists no worktree in this folder.");
        }

        if (index == 0 || entry.Bare)
        {
            return Refused(Main, "The main worktree cannot be removed.");
        }

        if (entry.LockReason is { } reason)
        {
            return Refused(Locked, reason.Length == 0 ? "The worktree is locked in git." : "The worktree is locked in git: " + reason);
        }

        if (RepositoryPath.IsInside(repository.Path, path) || RepositoryPath.IsInside(worktrees[0].Path, path))
        {
            return Refused(RepositoryInside, "The repository itself lies inside this folder.", path);
        }

        if (repository.FindWorktreeGitFolder(path) is not { } gitFolder)
        {
            return Refused(NotListed, "Git does not know which worktree this folder is.");
        }

        var modules = System.IO.Path.Combine(gitFolder, "modules");
        if (Directory.Exists(modules) && Directory.EnumerateFileSystemEntries(modules).Any())
        {
            return Refused(Submodule, "The worktree has submodules. Their commits could exist nowhere else.");
        }

        var gone = !Directory.Exists(folder) && !File.Exists(folder);
        var changes = new List<string>();
        var ignoredFiles = new List<string>();
        var ignoredFolders = new List<string>();
        var links = new List<string>();
        if (!gone)
        {
            if (FolderTree.IsLinkFolder(folder))
            {
                return Refused(LinkedFolder, "The worktree folder is a link. Nothing behind a link is removed.", path);
            }

            // Without a .git of its own that names this worktree, the folder holds something else, and git could answer for a repository above it.
            if (!File.Exists(System.IO.Path.Combine(folder, ".git")) || !RepositoryPath.AreSame(WorktreeReader.GitFolderOf(folder), gitFolder))
            {
                return Refused(NotListed, "The folder is not this worktree any more.", path);
            }

            FolderContent content;
            try
            {
                content = FolderTree.Walk(folder, cancellationToken);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                return Refused(Unreadable, "A folder cannot be read: " + e.Message);
            }

            if (Blocked(content) is { } refusal)
            {
                return empty with { Refusal = refusal };
            }

            links.AddRange(content.Links.Select(content.Relative).Order(StringComparer.Ordinal));
            // Both folders are named, so that git neither looks for a repository nor takes the files of another folder.
            string[] here = ["--git-dir=" + gitFolder, "--work-tree=" + folder];
            var status = await repository.Git.RunCheckedAsync(folder, [.. here, .. Status], cancellationToken);
            // Git goes on after a folder that it cannot open, and the list would not be all there is.
            if (status.StandardErrorText.Contains("could not open", StringComparison.OrdinalIgnoreCase))
            {
                return Refused(Unreadable, status.StandardErrorText.Trim());
            }

            Sort(status.StandardOutputText, links, changes, ignoredFiles, ignoredFolders);
            var marked = await repository.Git.RunCheckedAsync(folder, [.. here, "ls-files", "-v", "-z"], cancellationToken);
            AddHidden(marked.StandardOutputText, content, changes);
        }

        var commits = await ReadLostCommitsAsync(repository, entry.Head, cancellationToken);
        return empty with
        {
            FolderGone = gone,
            Changes = changes,
            IgnoredFiles = ignoredFiles,
            IgnoredFolders = ignoredFolders,
            Commits = commits,
            Operation = ReadOperation(new RepositoryLocation(folder, gitFolder, repository.Path)),
            Links = links,
            BranchChoice = entry.Branch is null ? null : await ReadBranchAsync(repository, entry.Branch, index, worktrees, cancellationToken),
        };
    }

    /// <summary>
    /// Git's status is silent about a file that it was told not to compare: assume-unchanged (a lower case tag) and skip-worktree
    /// (<c>S</c>). Each one that is in the folder is named; a file that a sparse checkout left out is not there.
    /// </summary>
    private static void AddHidden(string listing, FolderContent content, List<string> changes)
    {
        var hidden = listing.Split('\0')
            .Where(record => record.Length > 2 && (record[0] == 'S' || char.IsAsciiLetterLower(record[0])))
            .Select(record => record[2..])
            .ToList();
        if (hidden.Count == 0)
        {
            return;
        }

        var present = content.Files.Concat(content.Links).Select(content.Relative).ToHashSet(RepositoryPath.Comparer);
        var named = changes.ToHashSet(StringComparer.Ordinal);
        changes.AddRange(hidden.Where(path => present.Contains(path) && !named.Contains(path)));
    }

    public static RemovalRefusal? Blocked(FolderContent content)
    {
        if (content.Repositories.Count > 0)
        {
            var folder = content.Relative(content.Repositories[0]);
            return new(RepositoryInside, $"The folder '{folder}' is a repository or a submodule of its own. Its commits could exist nowhere else.", folder);
        }

        if (content.Mounted.Count > 0)
        {
            var folder = content.Relative(content.Mounted[0]);
            return new(Mounted, $"A disk is mounted on the folder '{folder}'.", folder);
        }

        return null;
    }

    /// <summary>
    /// Git walks into a folder link as if it were a folder, and lists what lies behind it. That is not part of the worktree and stays,
    /// so untracked and ignored entries at or under a link are left out; the link itself is listed as one. A tracked file is always named.
    /// </summary>
    private static void Sort(string status, List<string> links, List<string> changes, List<string> ignoredFiles, List<string> ignoredFolders)
    {
        bool BehindLink(string path)
        {
            var plain = path.TrimEnd('/');
            return links.Any(link => RepositoryPath.Comparer.Equals(plain, link)
                || (plain.Length > link.Length && plain[link.Length] == '/' && RepositoryPath.Comparer.Equals(plain[..link.Length], link)));
        }

        var fields = status.Split('\0');
        for (var i = 0; i < fields.Length; i++)
        {
            var field = fields[i];
            if (field.Length < 3)
            {
                continue;
            }

            switch (field[0])
            {
                case '?':
                    if (!BehindLink(field[2..]))
                    {
                        changes.Add(field[2..]);
                    }

                    break;
                case '!':
                    var path = field[2..];
                    if (!BehindLink(path))
                    {
                        (path.EndsWith('/') ? ignoredFolders : ignoredFiles).Add(path);
                    }

                    break;
                case '1':
                    changes.Add(After(field, 8));
                    break;
                case '2':
                    changes.Add(After(field, 9));
                    i++; // The original path of a rename or copy is a field of its own.
                    break;
                case 'u':
                    changes.Add(After(field, 10));
                    break;
            }
        }

        static string After(string field, int spaces) => field.Split(' ', spaces + 1)[spaces];
    }

    /// <summary>The commits of <c>HEAD</c> that no branch, tag or remote has, newest first.</summary>
    private static async Task<IReadOnlyList<LostCommit>> ReadLostCommitsAsync(RepositoryFolder repository, string? head, CancellationToken cancellationToken)
    {
        if (head is null)
        {
            return [];
        }

        var log = await repository.ReadCheckedAsync(
            cancellationToken, "-c", "log.showSignature=false", "-c", "i18n.logOutputEncoding=UTF-8",
            "log", "-z", "--format=%H%x1f%s", head, "--not", "--branches", "--tags", "--remotes", "--");
        return [.. log.Split('\0', StringSplitOptions.RemoveEmptyEntries)
            .Select(record => record.Split(GitCommands.FieldSeparator, 2))
            .Where(parts => parts.Length == 2)
            .Select(parts => new LostCommit(parts[0], parts[1]))];
    }

    private static string? ReadOperation(RepositoryLocation location) =>
        OperationReader.Read(location)?.Kind
        ?? (File.Exists(System.IO.Path.Combine(location.GitFolder, "CHERRY_PICK_HEAD")) ? "cherry-pick"
            : File.Exists(System.IO.Path.Combine(location.GitFolder, "REVERT_HEAD")) ? "revert"
            : null);

    /// <param name="index">The entry of the worktree that goes, or -1 when git does not list it any more.</param>
    public static async Task<BranchChoice?> ReadBranchAsync(RepositoryFolder repository, string name, int index, IReadOnlyList<WorktreeEntry> worktrees, CancellationToken cancellationToken)
    {
        var full = "refs/heads/" + name;
        if (await repository.ResolveAsync(full, cancellationToken) is not { } tip)
        {
            // A branch without a commit yet: there is nothing to delete.
            return null;
        }

        BranchChoice No(string why) => new(name, tip, false, why);
        if (worktrees.Where((other, i) => i != index && other.Branch == name).Any())
        {
            return No("The branch is checked out in another worktree too.");
        }

        var main = await repository.ReadDefaultBranchAsync(cancellationToken);
        if (main?.Local == name)
        {
            return No("This is the default branch.");
        }

        if (main is not null && await repository.IsAncestorAsync(tip, main.Reference, cancellationToken))
        {
            return new(name, tip, true, null);
        }

        var (_, upstream) = await RefWriter.ReadUpstreamAsync(repository.Git, repository.Location, name, cancellationToken);
        if (upstream is not null
            && await repository.ResolveAsync(upstream.Full, cancellationToken) is not null
            && await repository.IsAncestorAsync(tip, upstream.Full, cancellationToken))
        {
            return new(name, tip, true, null);
        }

        if (main is null)
        {
            return No("No default branch was found.");
        }

        var count = (await repository.ReadCheckedAsync(cancellationToken, "rev-list", "--count", main.Reference + ".." + full, "--")).Trim();
        return No(count == "1" ? $"git does not find 1 commit of it in {main.Name}." : $"git does not find {count} commits of it in {main.Name}.");
    }
}
