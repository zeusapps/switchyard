using System.Text;
using System.Text.RegularExpressions;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Repositories;

/// <summary>What a name is checked as.</summary>
public enum RefKind
{
    Branch,
    Tag,
}

/// <summary>Whether a name can be used as a new branch or tag name, and whether one of that name exists. <c>Reason</c> is for the user.</summary>
public sealed record RefNameCheck(bool Valid, bool Exists, string? Reason);

/// <summary>The commits that deleting a branch would leave on no branch, tag or remote branch: how many, and the subjects of the newest few.</summary>
public sealed record LostCommits(int Count, IReadOnlyList<string> Subjects);

/// <summary>
/// The quick writes of branches, tags and stashes (decisions 2 and 3 of step 8). Every write method runs with the repository's
/// write queue already held by the caller. Names are checked again here, and every existing branch, tag or stash is found again by
/// the hash that the interface showed: a different hash is a refusal ("look again") and nothing runs. Names and hashes reach git
/// only as separate arguments, and a name never starts with a dash.
/// </summary>
internal static partial class RefWriter
{
    public const int LostSubjects = 5;

    [GeneratedRegex("^(?:[0-9a-f]{40}|[0-9a-f]{64})$", RegexOptions.CultureInvariant | RegexOptions.IgnoreCase)]
    private static partial Regex FullHash();

    internal static string ChangedMessage(string what) => $"The {what} changed; look again.";

    /// <summary>A lease is empty (the remote branch was not there at the last fetch) or the full hash that it had.</summary>
    public static string RequireLease(string? lease) =>
        lease is null ? throw new ArgumentException("The last fetched hash is needed (empty when the remote branch was not there).", nameof(lease))
        : lease.Length == 0 ? lease
        : RequireHash(lease, "The lease has to be a full hash.");

    // ---- Names -----------------------------------------------------------------------------------------------------------

    public static async Task<RefNameCheck> CheckNameAsync(GitClient git, RepositoryLocation location, RefKind kind, string name, CancellationToken cancellationToken)
    {
        var label = kind == RefKind.Branch ? "branch" : "tag";
        if (!IsPlausible(name, out var reason))
        {
            return new RefNameCheck(false, false, name.Trim().Length == 0 ? null : $"'{Shown(name)}' is not a valid {label} name." + (reason is null ? string.Empty : " " + reason));
        }

        var arguments = kind == RefKind.Branch ? new[] { "check-ref-format", "--branch", name } : ["check-ref-format", "refs/tags/" + name];
        var format = await git.RunAsync(location.TopFolder, arguments, cancellationToken);
        if (format.ExitCode != 0)
        {
            return new RefNameCheck(false, false, $"'{Shown(name)}' is not a valid {label} name.");
        }

        var full = (kind == RefKind.Branch ? "refs/heads/" : "refs/tags/") + name;
        var exists = (await git.RunAsync(location.TopFolder, ["show-ref", "--verify", "--quiet", full], cancellationToken)).ExitCode == 0;
        return exists
            ? new RefNameCheck(true, true, $"A {label} named '{Shown(name)}' already exists.")
            : new RefNameCheck(true, false, null);
    }

    private static string Shown(string name) => name.Length > 100 ? name[..100] + "..." : name;

    /// <summary>The checks that need no git: what git would refuse anyway, and what it would read as something else (an option, <c>@{-1}</c>).</summary>
    private static bool IsPlausible(string name, out string? reason)
    {
        reason = null;
        if (name.Length == 0 || name.Trim().Length == 0)
        {
            return false;
        }

        if (name[0] == '-')
        {
            reason = "A name cannot start with '-'.";
            return false;
        }

        if (name is "HEAD" or "@" || name.Contains("@{", StringComparison.Ordinal))
        {
            reason = "That name is reserved.";
            return false;
        }

        return !name.Any(char.IsControl);
    }

    /// <summary>Throws <see cref="ArgumentException"/> for a name that cannot be used (a 400) and <see cref="WriteRefusedException"/> for one that exists (a 409).</summary>
    private static async Task EnsureFreeAsync(GitClient git, RepositoryLocation location, RefKind kind, string name)
    {
        var check = await CheckNameAsync(git, location, kind, name, CancellationToken.None);
        if (!check.Valid)
        {
            throw new ArgumentException(check.Reason ?? "The name cannot be used.", nameof(name));
        }

        if (check.Exists)
        {
            throw new WriteRefusedException(check.Reason!);
        }
    }

    /// <summary>A name that must already exist is still a plausible one: it never reaches git as an option.</summary>
    internal static void RequirePlausible(string name, RefKind kind)
    {
        if (!IsPlausible(name, out _))
        {
            throw new ArgumentException($"'{Shown(name)}' is not a {(kind == RefKind.Branch ? "branch" : "tag")} name.", nameof(name));
        }
    }

    // ---- Remotes and upstreams, shared with the network work ---------------------------------------------------------------

    /// <summary>A branch's upstream: its full name (<c>refs/remotes/origin/main</c>), the remote's name and the branch's name there (<c>refs/heads/main</c>).</summary>
    internal sealed record UpstreamInfo(string Full, string RemoteName, string RemoteRef);

    public static async Task<IReadOnlyList<string>> ReadRemotesAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default) =>
        [.. (await git.RunCheckedAsync(location.TopFolder, GitCommands.Remotes, cancellationToken)).StandardOutputText
            .Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)];

    /// <summary>Whether the local branch exists, and what it tracks (null when it tracks nothing).</summary>
    public static async Task<(bool Exists, UpstreamInfo? Upstream)> ReadUpstreamAsync(GitClient git, RepositoryLocation location, string branch, CancellationToken cancellationToken = default)
    {
        var listing = await git.RunCheckedAsync(
            location.TopFolder,
            ["for-each-ref", "--format=%(refname)%1f%(upstream)%1f%(upstream:remotename)%1f%(upstream:remoteref)", "refs/heads/" + branch],
            cancellationToken);
        var fields = listing.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries)
            .Select(line => line.TrimEnd('\r').Split(GitCommands.FieldSeparator))
            .FirstOrDefault(parts => parts.Length >= 4 && parts[0] == "refs/heads/" + branch);
        return fields is null ? (false, null) : (true, fields[1].Length == 0 ? null : new UpstreamInfo(fields[1], fields[2], fields[3]));
    }

    // ---- Hashes ----------------------------------------------------------------------------------------------------------

    public static string RequireHash(string? hash, string what = "A full commit hash is needed.")
    {
        if (hash is null || !FullHash().IsMatch(hash))
        {
            throw new ArgumentException(what, nameof(hash));
        }

        return hash.ToLowerInvariant();
    }

    /// <summary>The object that a revision names now, or null.</summary>
    public static async Task<string?> ResolveAsync(GitClient git, RepositoryLocation location, string revision, CancellationToken cancellationToken = default)
    {
        var result = await git.RunAsync(location.TopFolder, ["rev-parse", "--verify", "-q", revision], cancellationToken);
        return result.ExitCode == 0 ? result.StandardOutputText.Trim() : null;
    }

    /// <summary>Refuses with "look again" unless the revision names exactly the object that the interface showed.</summary>
    public static async Task ExpectAsync(GitClient git, RepositoryLocation location, string revision, string? hash, string what)
    {
        var expected = RequireHash(hash, "The hash that was shown is needed.");
        var now = await ResolveAsync(git, location, revision);
        if (!string.Equals(now, expected, StringComparison.OrdinalIgnoreCase))
        {
            throw new WriteRefusedException(ChangedMessage(what));
        }
    }

    public static Task ExpectBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash)
    {
        RequirePlausible(name, RefKind.Branch);
        return ExpectAsync(git, location, "refs/heads/" + name + "^{commit}", hash, "branches");
    }

    public static Task ExpectTagAsync(GitClient git, RepositoryLocation location, string name, string? hash)
    {
        RequirePlausible(name, RefKind.Tag);
        return ExpectAsync(git, location, "refs/tags/" + name + "^{commit}", hash, "tags");
    }

    private static async Task<string> RequireCommitAsync(GitClient git, RepositoryLocation location, string? hash)
    {
        var full = RequireHash(hash);
        if (await ResolveAsync(git, location, full + "^{commit}") is null)
        {
            throw new WriteRefusedException("That commit no longer exists; look again.");
        }

        return full;
    }

    // ---- Branches --------------------------------------------------------------------------------------------------------

    public static async Task CreateBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash, bool checkout)
    {
        await EnsureFreeAsync(git, location, RefKind.Branch, name);
        var commit = await RequireCommitAsync(git, location, hash);
        if (checkout)
        {
            await RefuseCheckoutAsync(git, location, commit);
        }

        string[] command = checkout ? ["switch", "-c", name, commit] : ["branch", name, commit];
        await git.RunWriteCheckedAsync(location.TopFolder, command);
    }

    public static async Task CheckoutBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash)
    {
        await ExpectBranchAsync(git, location, name, hash);
        await RefuseCheckoutAsync(git, location, RequireHash(hash));
        await SwitchAsync(git, location, name);
    }

    /// <summary>Switches to a local branch that the caller has checked, links included (<see cref="LinkGuard"/>).</summary>
    internal static Task SwitchAsync(GitClient git, RepositoryLocation location, string name) =>
        git.RunWriteCheckedAsync(location.TopFolder, ["switch", "--no-guess", name]);

    private static Task RefuseCheckoutAsync(GitClient git, RepositoryLocation location, string commit) =>
        LinkGuard.RefuseAsync(git, location.TopFolder, "Check out", new([commit]));

    /// <summary>
    /// Checks out a remote branch (<c>origin/feature</c>): the local branch that tracks it when there is one, a new local branch
    /// that tracks it when there is none of that name, and a refusal when a local branch of that name tracks something else.
    /// </summary>
    public static async Task CheckoutRemoteBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash)
    {
        RequirePlausible(name, RefKind.Branch);
        var remotes = await ReadRemotesAsync(git, location);
        var remote = remotes.Where(candidate => name.StartsWith(candidate + "/", StringComparison.Ordinal) && name.Length > candidate.Length + 1)
            .OrderByDescending(candidate => candidate.Length).FirstOrDefault()
            ?? throw new ArgumentException($"'{Shown(name)}' is not a remote branch.", nameof(name));
        var local = name[(remote.Length + 1)..];
        await ExpectAsync(git, location, "refs/remotes/" + name, hash, "branches");

        var (exists, upstream) = await ReadUpstreamAsync(git, location, local);
        if (!exists)
        {
            await EnsureFreeAsync(git, location, RefKind.Branch, local);
            await RefuseCheckoutAsync(git, location, RequireHash(hash));
            await git.RunWriteCheckedAsync(location.TopFolder, ["switch", "-c", local, "--track", name]);
            return;
        }

        if (upstream?.Full != "refs/remotes/" + name)
        {
            throw new WriteRefusedException($"A local branch '{local}' already exists and does not track {name}.");
        }

        await RefuseCheckoutAsync(git, location, "refs/heads/" + local);
        await SwitchAsync(git, location, local);
    }

    public static async Task RenameBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash, string newName)
    {
        await ExpectBranchAsync(git, location, name, hash);
        if (!string.Equals(name, newName, StringComparison.OrdinalIgnoreCase))
        {
            await EnsureFreeAsync(git, location, RefKind.Branch, newName);
        }
        else if (name == newName)
        {
            throw new WriteRefusedException("The name did not change.");
        }
        else
        {
            var check = await CheckNameAsync(git, location, RefKind.Branch, newName, CancellationToken.None);
            if (!check.Valid)
            {
                throw new ArgumentException(check.Reason, nameof(newName));
            }
        }

        // -M only for a change of letter case, where git sees the same branch under another name on a case-insensitive file system;
        // every other rename uses -m, which never overwrites a branch that exists.
        var flag = string.Equals(name, newName, StringComparison.OrdinalIgnoreCase) ? "-M" : "-m";
        await git.RunWriteCheckedAsync(location.TopFolder, ["branch", flag, name, newName]);
    }

    /// <summary>
    /// The commits that only this branch holds, from <c>rev-list &lt;hash&gt; --not --exclude=&lt;name&gt; --branches --remotes --tags</c>:
    /// everything the branch has that no other branch, remote branch or tag has. The hash must be the branch's hash now.
    /// </summary>
    public static async Task<LostCommits> ReadLostAsync(GitClient git, RepositoryLocation location, string name, string? hash, CancellationToken cancellationToken = default)
    {
        await ExpectBranchAsync(git, location, name, hash);
        return await ReadLostCoreAsync(git, location, name, RequireHash(hash), cancellationToken);
    }

    /// <summary>As <see cref="ReadLostAsync"/> for a branch whose hash the caller has just checked.</summary>
    private static Task<LostCommits> ReadLostCoreAsync(GitClient git, RepositoryLocation location, string name, string full, CancellationToken cancellationToken) =>
        ReadCommitsAsync(git, location, [full, "--not", "--exclude=" + name, "--branches", "--remotes", "--tags", "--"], cancellationToken);

    /// <summary>How many commits a revision range holds, and the subjects of the newest <see cref="LostSubjects"/> of them.</summary>
    public static async Task<LostCommits> ReadCommitsAsync(GitClient git, RepositoryLocation location, string[] range, CancellationToken cancellationToken)
    {
        var count = await git.RunCheckedAsync(location.TopFolder, ["rev-list", "--count", .. range], cancellationToken);
        var total = int.Parse(count.StandardOutputText.Trim(), System.Globalization.CultureInfo.InvariantCulture);
        if (total == 0)
        {
            return new LostCommits(0, []);
        }

        var subjects = await git.RunCheckedAsync(location.TopFolder, ["log", "-n", LostSubjects.ToString(System.Globalization.CultureInfo.InvariantCulture), "--format=%s", .. range], cancellationToken);
        return new LostCommits(total, [.. subjects.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)]);
    }

    /// <summary>
    /// Deletes a local branch. The checked-out branch is refused. A branch with commits that no other branch or tag holds is
    /// deleted only with <paramref name="force"/>, which the interface sets after its question, with the same hash. A branch
    /// that loses nothing is deleted with <c>-D</c> too: git's own <c>-d</c> compares with <c>HEAD</c> only, and the reachability
    /// check here is the stronger one.
    /// </summary>
    public static async Task DeleteBranchAsync(GitClient git, RepositoryLocation location, string name, string? hash, bool force)
    {
        await ExpectBranchAsync(git, location, name, hash);
        var head = await ReferenceReader.ReadHeadAsync(git, location);
        if (head.Branch == name)
        {
            throw new WriteRefusedException("The checked-out branch cannot be deleted.");
        }

        var lost = await ReadLostCoreAsync(git, location, name, RequireHash(hash), CancellationToken.None);
        if (lost.Count > 0 && !force)
        {
            throw new WriteRefusedException(lost.Count == 1
                ? "One commit is on no other branch or tag. Confirm to delete the branch."
                : $"{lost.Count} commits are on no other branch or tag. Confirm to delete the branch.");
        }

        await git.RunWriteCheckedAsync(location.TopFolder, ["branch", "-D", name]);
    }

    /// <summary>
    /// Moves a branch that no worktree has checked out forward to <paramref name="source"/> (a full ref name), with git's local fetch.
    /// Git itself refuses, under its own lock, a move that is not a fast-forward and a branch that a worktree has checked out or is
    /// rebasing, so a commit that another program makes meanwhile is kept. <c>--show-forced-updates</c> keeps the fast-forward check when
    /// the user's <c>fetch.showForcedUpdates</c> is off. Never <c>update-ref</c>, never a <c>+</c> refspec, and
    /// the user's <c>fetch</c> settings add no tags and no prune.
    /// </summary>
    public static Task<ProcessResult> FastForwardRefAsync(GitClient git, RepositoryLocation location, string source, string branch) =>
        git.RunWriteAsync(
            location.TopFolder,
            ["fetch", "--show-forced-updates", "--no-tags", "--no-prune", "--no-write-fetch-head", "--no-recurse-submodules", ".", $"{source}:refs/heads/{branch}"]);

    // ---- Tags ------------------------------------------------------------------------------------------------------------

    /// <summary>Creates a lightweight tag, or an annotated one when there is a message. The message goes to git on standard input.</summary>
    public static async Task CreateTagAsync(GitClient git, RepositoryLocation location, string name, string? hash, string? message)
    {
        await EnsureFreeAsync(git, location, RefKind.Tag, name);
        var commit = await RequireCommitAsync(git, location, hash);
        if (string.IsNullOrWhiteSpace(message))
        {
            await git.RunWriteCheckedAsync(location.TopFolder, ["tag", name, commit]);
            return;
        }

        await git.RunWriteCheckedAsync(
            location.TopFolder,
            ["tag", "-a", "--cleanup=whitespace", "-F", "-", name, commit],
            new UTF8Encoding(false).GetBytes(message));
    }

    public static async Task DeleteTagAsync(GitClient git, RepositoryLocation location, string name, string? hash)
    {
        await ExpectTagAsync(git, location, name, hash);
        await git.RunWriteCheckedAsync(location.TopFolder, ["tag", "-d", name]);
    }

    // ---- Stashes ---------------------------------------------------------------------------------------------------------

    /// <summary>Stashes staged, unstaged and untracked changes (ignored files stay). A clean working tree is refused.</summary>
    public static async Task StashAsync(GitClient git, RepositoryLocation location, string? message)
    {
        var status = await git.RunCheckedAsync(location.TopFolder, ["status", "--porcelain"]);
        if (status.StandardOutputText.Trim().Length == 0)
        {
            throw new WriteRefusedException("There are no changes to stash.");
        }

        await LinkGuard.RefuseAsync(git, location.TopFolder, "Stash", LinkGuard.Incoming.Nothing);

        string[] command = string.IsNullOrWhiteSpace(message)
            ? ["stash", "push", "--include-untracked"]
            : ["stash", "push", "--include-untracked", "-m", message];
        await git.RunWriteCheckedAsync(location.TopFolder, command);
    }

    /// <summary>Pops, applies or drops <c>stash@{index}</c>, but only when it is the stash with this hash.</summary>
    public static async Task StashActionAsync(GitClient git, RepositoryLocation location, string action, int index, string? hash)
    {
        if (index < 0)
        {
            throw new ArgumentException("A stash number is needed.", nameof(index));
        }

        var stash = $"stash@{{{index}}}";
        await ExpectAsync(git, location, stash, hash, "stashes");
        if (action != "drop")
        {
            // A stash brings in its working tree, its index and, with untracked files, a third commit that holds them.
            var commit = RequireHash(hash);
            List<string> commits = [commit, commit + "^2"];
            if (await ResolveAsync(git, location, commit + "^3") is not null)
            {
                commits.Add(commit + "^3");
            }

            await LinkGuard.RefuseAsync(git, location.TopFolder, action == "pop" ? "Pop" : "Apply", new(commits));
        }

        await git.RunWriteCheckedAsync(location.TopFolder, ["stash", action, stash]);
    }
}
