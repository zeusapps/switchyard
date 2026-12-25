using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Helpers for the tests of New worktree, on the disposable repository of the removal tests.</summary>
internal static class CreationTestSupport
{
    public static WorktreeCreation Creation(this RemovalRepo repo) => new(repo.Folder, "repo");

    /// <summary>The default folder of a new worktree with this last part of a name.</summary>
    public static string NewFolder(this RemovalRepo repo, string name) => Path.Combine(repo.Root, "repo-worktrees", name);

    /// <summary>Asks what the name would do and confirms it with the offered links of these paths, as the window does.</summary>
    public static async Task<CreationResult> CreateAsync(
        this RemovalRepo repo, string name, StartPoint? start = null, string? folder = null, WorktreeCreation? creation = null, params string[] links)
    {
        creation ??= repo.Creation();
        start ??= new(StartKind.Default);
        var check = await creation.CheckAsync(start, name, folder, CancellationToken.None);
        var offered = await creation.ReadLinksAsync(CancellationToken.None);
        var ids = links.Select(path => offered.First(link => link.Path == path).Id).ToList();
        repo.Inside(check.Folder!);
        return await creation.CreateAsync(new(start, name, folder, check.Action, check.Commit!, ids), CancellationToken.None);
    }

    public static string Commit(this RemovalRepo repo, string branch = "HEAD") => repo.Git.Run("rev-parse", branch);

    public static string Upstream(this RemovalRepo repo, string branch) => repo.Git.Run("for-each-ref", "--format=%(upstream)", "refs/heads/" + branch);
}
