namespace ZeusApps.Git.Repositories;

/// <summary>The default branch: its full ref, the name it is shown with, and the name of the local branch of it.</summary>
public sealed record DefaultBranch(string Reference, string Name, string Local);

/// <summary>
/// Git for the repository as a whole, run on its common folder, so that it works while a worktree is renamed or gone. <c>HEAD</c>
/// there is that of the main worktree.
/// </summary>
public sealed class RepositoryFolder(GitClient git, string commonFolder)
{
    public GitClient Git { get; } = git;

    public string Path { get; } = RepositoryPath.Normalize(commonFolder);

    public RepositoryLocation Location => new(Path, Path, Path);

    private string[] Arguments(string[] arguments) => ["--git-dir=" + Path, .. arguments];

    public Task<Processes.ProcessResult> ReadAsync(CancellationToken cancellationToken, params string[] arguments) =>
        Git.RunAsync(Path, Arguments(arguments), cancellationToken);

    public async Task<string> ReadCheckedAsync(CancellationToken cancellationToken, params string[] arguments) =>
        (await Git.RunCheckedAsync(Path, Arguments(arguments), cancellationToken)).StandardOutputText;

    public Task<Processes.ProcessResult> WriteAsync(params string[] arguments) => Git.RunWriteAsync(Path, Arguments(arguments));

    /// <summary>Git's list; the first entry is the main worktree.</summary>
    public async Task<IReadOnlyList<WorktreeEntry>> ReadWorktreesAsync(CancellationToken cancellationToken) =>
        WorktreeReader.Parse(await ReadCheckedAsync(cancellationToken, GitCommands.Worktrees), Location);

    public async Task<string?> ResolveAsync(string revision, CancellationToken cancellationToken)
    {
        var result = await ReadAsync(cancellationToken, "rev-parse", "--verify", "-q", revision);
        return result.ExitCode == 0 ? result.StandardOutputText.Trim() : null;
    }

    public async Task<bool> IsAncestorAsync(string commit, string of, CancellationToken cancellationToken)
    {
        var result = await ReadAsync(cancellationToken, "merge-base", "--is-ancestor", commit, of);
        return result.ExitCode switch
        {
            0 => true,
            1 => false,
            _ => throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "merge-base"),
        };
    }

    /// <summary>The branch of <c>origin/HEAD</c>, else <c>main</c>, else <c>master</c> (design decision 6); null when there is none.</summary>
    public async Task<DefaultBranch?> ReadDefaultBranchAsync(CancellationToken cancellationToken)
    {
        const string Origin = "refs/remotes/origin/";
        var head = await ReadAsync(cancellationToken, "symbolic-ref", "-q", Origin + "HEAD");
        var target = head.ExitCode == 0 ? head.StandardOutputText.Trim() : string.Empty;
        if (target.StartsWith(Origin, StringComparison.Ordinal) && await ResolveAsync(target, cancellationToken) is not null)
        {
            var local = target[Origin.Length..];
            return new DefaultBranch(target, "origin/" + local, local);
        }

        foreach (var name in new[] { "main", "master" })
        {
            if (await ResolveAsync("refs/heads/" + name, cancellationToken) is not null)
            {
                return new DefaultBranch("refs/heads/" + name, name, name);
            }
        }

        return null;
    }

    /// <summary>The folder under <c>worktrees/</c> in which git keeps what belongs to the worktree in this folder, or null.</summary>
    public string? FindWorktreeGitFolder(string worktree)
    {
        var all = System.IO.Path.Combine(Path, "worktrees");
        if (!Directory.Exists(all))
        {
            return null;
        }

        foreach (var folder in Directory.EnumerateDirectories(all))
        {
            var back = System.IO.Path.Combine(folder, "gitdir");
            if (File.Exists(back)
                && RepositoryPath.AreSame(System.IO.Path.GetDirectoryName(System.IO.Path.GetFullPath(File.ReadAllText(back).Trim(), folder)), worktree))
            {
                return folder;
            }
        }

        return null;
    }
}
