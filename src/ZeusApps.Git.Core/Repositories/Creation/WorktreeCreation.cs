using System.ComponentModel;

namespace ZeusApps.Git.Repositories;

public enum StartKind
{
    /// <summary>The default branch, as the remote has it.</summary>
    Default,
    Commit,
    Branch,
    RemoteBranch,
}

/// <summary>Where New worktree was chosen: <c>Value</c> is a full hash, a branch name or a remote branch (<c>origin/x</c>).</summary>
public sealed record StartPoint(StartKind Kind, string? Value = null);

/// <summary>
/// The start of a new branch: <c>Label</c> is what the window calls it, <c>Commit</c> the commit (null when there is none) and
/// <c>FetchRemote</c> the remote to fetch first, null when a fetch cannot change the start.
/// </summary>
public sealed record StartCommit(string Label, string? Commit, string? Subject, string? FetchRemote);

/// <summary>What the window reads when it opens. The links are read apart, because they take longer.</summary>
public sealed record NewWorktree(StartCommit Start, string Name);

public enum NameAction
{
    /// <summary>No name, or one that cannot be used.</summary>
    None,

    /// <summary>A new branch that tracks nothing.</summary>
    New,

    /// <summary>The local branch of that name.</summary>
    Local,

    /// <summary>A new local branch that tracks the remote branch of that name.</summary>
    Track,

    /// <summary>Another worktree has the branch.</summary>
    Held,
}

/// <summary>
/// What a name would do. <c>Commit</c> is where the worktree would be, and <c>Source</c> the remote branch of
/// <see cref="NameAction.Track"/>. <c>Holder</c> is the worktree of <see cref="NameAction.Held"/>.
/// </summary>
public sealed record NameCheck(NameAction Action, string? Commit, string? Source, string? Holder, string? Problem, string? Folder, string? FolderProblem)
{
    /// <summary>The folder of the holder is gone; git still lists it.</summary>
    public bool HolderMissing { get; init; }
}

public sealed record CreationRequest(StartPoint Start, string Name, string? Folder, NameAction Action, string Commit, IReadOnlyList<string> Links);

public enum CreationOutcome
{
    Created,

    /// <summary>The name, the folder or the start is not as the window showed it. Nothing was made.</summary>
    Changed,

    /// <summary>Nothing was made.</summary>
    Failed,
}

public sealed record LinkNotMade(string Path, string Why);

/// <summary>
/// The end of a creation. For <see cref="CreationOutcome.Created"/>, <c>Message</c> is what git or a hook said although the worktree
/// is complete. <c>Left</c> names what a failed creation could not take back.
/// </summary>
public sealed record CreationResult(CreationOutcome Outcome, string Folder, string? Message = null)
{
    public IReadOnlyList<LinkNotMade> LinksNotMade { get; init; } = [];

    public IReadOnlyList<string> Left { get; init; } = [];

    /// <summary>The links on offer and the chosen ones, for the remembered choice.</summary>
    public IReadOnlyList<WorktreeLink> Offered { get; init; } = [];

    public IReadOnlyList<WorktreeLink> Chosen { get; init; } = [];
}

/// <summary>
/// Creates a worktree (design decisions 3 to 7). The caller holds the repository's write queue for <see cref="CreateAsync"/>. The
/// app deletes no file here: after a failure it takes back only the branch and the empty folders that the same run made.
/// </summary>
public sealed class WorktreeCreation(RepositoryFolder repository, string projectName)
{
    private static readonly string[] Reserved =
        ["CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8", "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9"];

    private const int ReadsAtOnce = 4;

    /// <summary>Links of this project were chosen before, so a creation reads the offer also when none is chosen now.</summary>
    public bool RemembersLinks { get; set; }

    /// <summary>For tests: runs after the checks, just before git makes the worktree.</summary>
    public Action<string>? BeforeAdd { get; set; }

    private sealed record Branches(IReadOnlyDictionary<string, string> Local, IReadOnlyDictionary<string, string> Remote, IReadOnlyList<string> Remotes);

    public async Task<NewWorktree> ReadAsync(StartPoint start, CancellationToken cancellationToken)
    {
        var branches = await ReadBranchesAsync(cancellationToken);
        var commit = await ReadStartAsync(start, branches, cancellationToken);
        var name = start.Kind switch
        {
            StartKind.Branch => start.Value!,
            StartKind.RemoteBranch => RemoteOf(start.Value!, branches.Remotes) is { } remote ? start.Value![(remote.Length + 1)..] : string.Empty,
            _ => string.Empty,
        };
        return new NewWorktree(commit, name);
    }

    /// <summary>
    /// The links that other worktrees have and that point outside of the worktree that has them, one for each path and target.
    /// Committed links are not offered, because the checkout makes them.
    /// </summary>
    public async Task<IReadOnlyList<WorktreeLink>> ReadLinksAsync(CancellationToken cancellationToken)
    {
        var worktrees = (await repository.ReadWorktreesAsync(cancellationToken))
            .Where(entry => !entry.Bare && !entry.Missing && WorktreeReader.GitFolderOf(entry.Path) is not null)
            .ToList();
        using var slots = new SemaphoreSlim(ReadsAtOnce);
        // A few at a time, and taken in git's order whatever ends first.
        var read = await Task.WhenAll(worktrees.Select(async worktree =>
        {
            await slots.WaitAsync(cancellationToken);
            try
            {
                return (worktree.Path, Links: await LinkReader.ReadAsync(repository.Git, worktree.Path, cancellationToken));
            }
            catch (Exception e) when (e is GitException or IOException or UnauthorizedAccessException)
            {
                // One worktree that cannot be read does not hide the links of the others.
                return (worktree.Path, Links: []);
            }
            finally
            {
                slots.Release();
            }
        }));
        var links = new Dictionary<string, WorktreeLink>(StringComparer.Ordinal);
        foreach (var (path, found) in read)
        {
            foreach (var link in found)
            {
                if (!link.Tracked && !RepositoryPath.IsInside(link.Target, path))
                {
                    links.TryAdd(link.Id, link);
                }
            }
        }

        return [.. links.Values.OrderBy(link => link.Path, StringComparer.Ordinal).ThenBy(link => link.Target, StringComparer.Ordinal)];
    }

    public async Task<NameCheck> CheckAsync(StartPoint start, string name, string? folder, CancellationToken cancellationToken)
    {
        var branches = await ReadBranchesAsync(cancellationToken);
        var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
        if (name.Length == 0)
        {
            return new(NameAction.None, null, null, null, null, null, null);
        }

        NameCheck Refused(string problem) => new(NameAction.None, null, null, null, problem, null, null);
        NameAction action;
        string? commit, source = null;
        if (branches.Local.TryGetValue(name, out var tip))
        {
            if (worktrees.FirstOrDefault(entry => entry.Branch == name) is { } holder)
            {
                return new(NameAction.Held, tip, null, holder.Path, null, null, null) { HolderMissing = holder.Missing };
            }

            (action, commit) = (NameAction.Local, tip);
        }
        else
        {
            var check = await RefWriter.CheckNameAsync(repository.Git, repository.Location, RefKind.Branch, name, cancellationToken);
            if (!check.Valid)
            {
                return Refused(check.Reason ?? "The name cannot be used.");
            }

            // Refs are files and folders, and the usual file systems ignore case.
            if (branches.Local.Keys.FirstOrDefault(other => other.Equals(name, StringComparison.OrdinalIgnoreCase)
                    || other.StartsWith(name + "/", StringComparison.OrdinalIgnoreCase)
                    || name.StartsWith(other + "/", StringComparison.OrdinalIgnoreCase)) is { } clash)
            {
                return Refused($"The branch '{clash}' is in the way of this name.");
            }

            var preferred = start.Kind == StartKind.RemoteBranch && RemoteOf(start.Value!, branches.Remotes) is { } chosen ? chosen : "origin";
            source = branches.Remotes.OrderByDescending(remote => remote == preferred).ThenByDescending(remote => remote == "origin")
                .Select(remote => remote + "/" + name).FirstOrDefault(branches.Remote.ContainsKey);
            if (source is not null)
            {
                (action, commit) = (NameAction.Track, branches.Remote[source]);
            }
            else
            {
                (action, commit) = (NameAction.New, (await ReadStartAsync(start, branches, cancellationToken)).Commit);
                if (commit is null)
                {
                    return Refused("There is no commit to start from.");
                }
            }
        }

        var path = string.IsNullOrWhiteSpace(folder) ? DefaultFolder(worktrees, name) : folder;
        var problem = FolderProblem(path, worktrees);
        return new(action, commit, source, null, null, Path.IsPathFullyQualified(path) ? RepositoryPath.Normalize(path) : path, problem);
    }

    public async Task<CreationResult> CreateAsync(CreationRequest request, CancellationToken cancellationToken)
    {
        var check = await CheckAsync(request.Start, request.Name, request.Folder, cancellationToken);
        var folder = check.Folder ?? request.Folder ?? string.Empty;
        CreationResult Refused(CreationOutcome outcome, string why) => new(outcome, folder, why);
        if (check.Action == NameAction.Held)
        {
            var gone = check.HolderMissing ? ", whose folder is gone. Forget that worktree first" : string.Empty;
            return Refused(CreationOutcome.Changed, $"{request.Name} is checked out in the worktree {check.Holder}{gone}.");
        }

        if ((check.Problem ?? check.FolderProblem) is { } problem)
        {
            return Refused(CreationOutcome.Changed, problem);
        }

        // A new branch starts at the commit that was shown, also when the start moved meanwhile.
        var commit = RefWriter.RequireHash(request.Commit);
        if (check.Action != request.Action || (request.Action != NameAction.New && commit != check.Commit))
        {
            return Refused(CreationOutcome.Changed, "The branches changed; look again.");
        }

        if (await repository.ResolveAsync(commit + "^{commit}", cancellationToken) is null)
        {
            return Refused(CreationOutcome.Changed, "That commit no longer exists; look again.");
        }

        // Without a chosen or a remembered link the offer changes nothing, so it is not read.
        IReadOnlyList<WorktreeLink> offered = request.Links.Count > 0 || RemembersLinks ? await ReadLinksAsync(cancellationToken) : [];
        var chosen = offered.Where(link => request.Links.Contains(link.Id)).DistinctBy(link => link.Path).ToList();
        var made = MissingFolders(folder);
        BeforeAdd?.Invoke(folder);
        cancellationToken.ThrowIfCancellationRequested();

        // A new branch is made in a step of its own, which fails when the branch exists. So only a branch that this step made
        // is taken back after a failure, never one that another program made after the check.
        var ownBranch = request.Action != NameAction.Local;
        if (ownBranch)
        {
            // --no-track, or a branch made from origin/main would track main.
            var branched = await repository.WriteAsync("branch", "--no-track", "--", request.Name, commit);
            if (branched.ExitCode != 0)
            {
                return Refused(CreationOutcome.Failed, RepositoryWriter.Message(branched).TrimEnd());
            }
        }

        var result = await repository.WriteAsync("worktree", "add", "--", folder, request.Name);
        var said = result.ExitCode == 0 ? null : RepositoryWriter.Message(result).TrimEnd();

        // Git's list and the folder's .git file say whether the worktree is there: a failed hook also ends git with an error.
        var listed = (await repository.ReadWorktreesAsync(CancellationToken.None))
            .FirstOrDefault(entry => entry.Branch == request.Name && IsSameFolder(entry.Path, folder));
        if (listed is null || !File.Exists(Path.Combine(folder, ".git")))
        {
            return new(CreationOutcome.Failed, folder, said ?? "git made no worktree.")
            {
                Left = await TakeBackAsync(request.Name, ownBranch ? commit : null, folder, made),
            };
        }

        // Git lists the folder with its links resolved; the tab, its group and a later removal go by git's path.
        folder = RepositoryPath.Normalize(listed.Path);

        var messages = new List<string>();
        if (said is not null)
        {
            messages.Add(said);
        }

        if (request.Action == NameAction.Track)
        {
            var upstream = await repository.WriteAsync("branch", "--set-upstream-to=refs/remotes/" + check.Source, "--", request.Name);
            if (upstream.ExitCode != 0)
            {
                messages.Add($"The branch {request.Name} does not track {check.Source}: {RepositoryWriter.Message(upstream).TrimEnd()}");
            }
        }

        var notMade = chosen
            .Select(link => (link.Path, Why: LinkMaker.Make(folder, link)))
            .Where(link => link.Why is not null)
            .Select(link => new LinkNotMade(link.Path, link.Why!))
            .ToList();
        if (request.Links.Count > chosen.Count)
        {
            notMade.Add(new("A chosen link", "It is not on offer any more."));
        }

        return new(CreationOutcome.Created, folder, messages.Count == 0 ? null : string.Join('\n', messages))
        {
            LinksNotMade = notMade,
            Offered = offered,
            Chosen = chosen,
        };
    }

    /// <summary>The folder <c>&lt;Project&gt;-worktrees/&lt;last part of the name&gt;</c> beside the main worktree.</summary>
    private string DefaultFolder(IReadOnlyList<WorktreeEntry> worktrees, string name)
    {
        var main = worktrees.Count > 0 ? worktrees[0].Path : repository.Path;
        return Path.Combine(Path.GetDirectoryName(main) ?? main, projectName + "-worktrees", FolderName(name));
    }

    /// <summary>The last part of a branch name, with what a Windows folder cannot have replaced by a dash.</summary>
    internal static string FolderName(string branch)
    {
        var last = branch[(branch.LastIndexOf('/') + 1)..];
        var name = new string([.. last.Select(c => c is '<' or '>' or ':' or '"' or '/' or '\\' or '|' or '?' or '*' || char.IsControl(c) ? '-' : c)]);
        var trimmed = name.TrimEnd('.', ' ');
        name = trimmed + new string('-', name.Length - trimmed.Length);
        return Reserved.Contains(name.Split('.')[0], StringComparer.OrdinalIgnoreCase) ? name + "-" : name;
    }

    private string? FolderProblem(string folder, IReadOnlyList<WorktreeEntry> worktrees)
    {
        if (!Path.IsPathFullyQualified(folder) || folder.Contains('\0'))
        {
            return "Give the full path of a folder.";
        }

        try
        {
            folder = RepositoryPath.Normalize(folder);
            if (File.Exists(folder))
            {
                return "A file is at this path.";
            }

            if (worktrees.FirstOrDefault(entry => !entry.Bare && RepositoryPath.AreSame(entry.Path, folder)) is { Missing: true })
            {
                return "Git still lists a worktree at this folder. Forget that worktree first.";
            }

            var real = Real(folder);
            if (RepositoryPath.IsInside(real, Real(repository.Path)))
            {
                return "The folder is inside the repository's git folder.";
            }

            if (worktrees.FirstOrDefault(entry => !entry.Bare && RepositoryPath.IsInside(real, Real(entry.Path))) is { } inside)
            {
                return $"The folder is inside the worktree {inside.Path}.";
            }

            for (var parent = Path.GetDirectoryName(folder); parent is not null; parent = Path.GetDirectoryName(parent))
            {
                if (File.Exists(parent))
                {
                    return $"{parent} is a file, so no folder can be made there.";
                }
            }

            if (!Directory.Exists(folder))
            {
                return null;
            }

            if (FolderTree.IsLinkFolder(folder))
            {
                return "The folder is a link.";
            }

            return Directory.EnumerateFileSystemEntries(folder).Any() ? "The folder is not empty." : null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
        {
            return "The folder cannot be used: " + e.Message;
        }
    }

    /// <summary>Whether both paths lead to one folder, also when one of them goes through a link.</summary>
    private static bool IsSameFolder(string first, string second)
    {
        try
        {
            return RepositoryPath.AreSame(Real(first), Real(second));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return RepositoryPath.AreSame(first, second);
        }
    }

    /// <summary>The path with every link on the way replaced by its target.</summary>
    private static string Real(string path, int depth = 0)
    {
        var full = RepositoryPath.Normalize(path);
        var resolved = Path.GetPathRoot(full)!;
        foreach (var part in full[resolved.Length..].Split(Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries))
        {
            resolved = Path.Combine(resolved, part);
            var info = new DirectoryInfo(resolved);
            if (depth < 40 && info.Exists && info.LinkTarget is { } target && !target.StartsWith("Volume{", StringComparison.OrdinalIgnoreCase))
            {
                resolved = Real(Path.GetFullPath(target, Path.GetDirectoryName(resolved)!), depth + 1);
            }
        }

        return resolved;
    }

    /// <summary>The folders, deepest first, that do not exist yet and that git would make.</summary>
    private static List<string> MissingFolders(string folder)
    {
        var missing = new List<string>();
        for (var current = folder; current is not null && !Directory.Exists(current); current = Path.GetDirectoryName(current))
        {
            missing.Add(current);
        }

        return missing;
    }

    /// <summary>
    /// Takes back what a failed run made: the branch while it is at the starting commit and no worktree has it, and the empty folders.
    /// No file is deleted. Returns what is left, for the message.
    /// </summary>
    private async Task<IReadOnlyList<string>> TakeBackAsync(string branch, string? commit, string folder, List<string> made)
    {
        var left = new List<string>();
        try
        {
            if (commit is not null && await repository.ResolveAsync("refs/heads/" + branch, CancellationToken.None) is not null)
            {
                var held = (await repository.ReadWorktreesAsync(CancellationToken.None)).Any(entry => entry.Branch == branch);
                // Git deletes the ref only while it is at this commit.
                if (held || (await repository.WriteAsync("update-ref", "-d", "refs/heads/" + branch, commit)).ExitCode != 0)
                {
                    left.Add($"The branch {branch}");
                }
            }

            foreach (var one in made)
            {
                // Git removes the folder itself after some failures; its parents are still to be taken back.
                if (!Directory.Exists(one))
                {
                    continue;
                }

                if (Directory.EnumerateFileSystemEntries(one).Any() || FolderTree.IsLinkFolder(one))
                {
                    break;
                }

                Directory.Delete(one, recursive: false);
            }
        }
        catch (Exception e) when (e is GitException or Win32Exception or IOException or UnauthorizedAccessException)
        {
            // What could not be taken back is named below.
        }

        if (made.Contains(folder) && Directory.Exists(folder))
        {
            left.Add($"The folder {folder}");
        }

        return left;
    }

    private async Task<Branches> ReadBranchesAsync(CancellationToken cancellationToken)
    {
        var listing = await repository.ReadCheckedAsync(cancellationToken, "for-each-ref", "--format=%(refname)%1f%(objectname)%1f%(symref)", "refs/heads", "refs/remotes");
        var local = new Dictionary<string, string>(StringComparer.Ordinal);
        var remote = new Dictionary<string, string>(StringComparer.Ordinal);
        foreach (var line in listing.Split('\n', StringSplitOptions.RemoveEmptyEntries))
        {
            var fields = line.TrimEnd('\r').Split('\u001f');
            if (fields.Length < 3 || fields[2].Length > 0)
            {
                continue;
            }

            if (fields[0].StartsWith("refs/heads/", StringComparison.Ordinal))
            {
                local[fields[0]["refs/heads/".Length..]] = fields[1];
            }
            else
            {
                remote[fields[0]["refs/remotes/".Length..]] = fields[1];
            }
        }

        var remotes = (await repository.ReadCheckedAsync(cancellationToken, "remote"))
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return new(local, remote, remotes);
    }

    private static string? RemoteOf(string branch, IReadOnlyList<string> remotes) =>
        remotes.Where(remote => branch.StartsWith(remote + "/", StringComparison.Ordinal)).OrderByDescending(remote => remote.Length).FirstOrDefault();

    private async Task<StartCommit> ReadStartAsync(StartPoint start, Branches branches, CancellationToken cancellationToken)
    {
        string label;
        string? commit, remote = null;
        switch (start.Kind)
        {
            case StartKind.Commit:
                commit = await repository.ResolveAsync(RefWriter.RequireHash(start.Value) + "^{commit}", cancellationToken);
                label = "commit";
                break;
            case StartKind.Branch:
                label = start.Value ?? string.Empty;
                commit = branches.Local.GetValueOrDefault(label);
                break;
            case StartKind.RemoteBranch:
                label = start.Value ?? string.Empty;
                commit = branches.Remote.GetValueOrDefault(label);
                remote = RemoteOf(label, branches.Remotes);
                break;
            default:
                (label, commit, remote) = await ReadDefaultAsync(branches, cancellationToken);
                break;
        }

        var subject = commit is null ? null : (await repository.ReadCheckedAsync(cancellationToken, "log", "-1", "--no-show-signature", "--format=%s", commit, "--")).Trim();
        return new(label, commit, subject, remote);
    }

    /// <summary>
    /// The default branch as the remote has it (<c>origin</c>, else the first remote): the branch of its <c>HEAD</c>, else
    /// <c>main</c>, else <c>master</c>. Without one, the local <c>main</c> or <c>master</c>, else what the main worktree has.
    /// </summary>
    private async Task<(string Label, string? Commit, string? Remote)> ReadDefaultAsync(Branches branches, CancellationToken cancellationToken)
    {
        var remote = branches.Remotes.Contains("origin") ? "origin" : branches.Remotes.FirstOrDefault();
        if (remote is not null)
        {
            var head = await repository.ReadAsync(cancellationToken, "symbolic-ref", "-q", $"refs/remotes/{remote}/HEAD");
            var target = head.ExitCode == 0 ? head.StandardOutputText.Trim() : string.Empty;
            var named = target.StartsWith("refs/remotes/", StringComparison.Ordinal) ? target["refs/remotes/".Length..] : string.Empty;
            foreach (var candidate in new[] { named, remote + "/main", remote + "/master" })
            {
                if (branches.Remote.TryGetValue(candidate, out var tip))
                {
                    return (candidate, tip, remote);
                }
            }
        }

        foreach (var name in new[] { "main", "master" })
        {
            if (branches.Local.TryGetValue(name, out var tip))
            {
                return (name, tip, remote);
            }
        }

        var current = await repository.ReadAsync(cancellationToken, "symbolic-ref", "-q", "--short", "HEAD");
        return (current.ExitCode == 0 ? current.StandardOutputText.Trim() : "HEAD", await repository.ResolveAsync("HEAD^{commit}", cancellationToken), remote);
    }
}
