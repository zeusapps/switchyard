using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryOpenerTests
{
    private static async Task<OpenRepositoryResult> OpenAsync(GitTestRepo repo, string folder) =>
        await RepositoryOpener.OpenAsync(repo.Client, folder);

    private static void AssertSame(string expected, string actual) =>
        Assert.True(RepositoryPath.AreSame(expected, actual), $"expected {expected} but was {actual}");

    /// <summary>A path as git itself spells it, so the tests hold where the temporary folder is reached through a link.</summary>
    private static string Git(GitTestRepo repo, string folder, string option) =>
        repo.RunIn(folder, "rev-parse", "--path-format=absolute", option);

    [Fact]
    public async Task The_top_folder_of_a_working_tree_opens_with_its_git_and_common_folders()
    {
        using var repo = new GitTestRepo();

        var result = await OpenAsync(repo, repo.Path);

        Assert.True(result.Opened);
        AssertSame(Git(repo, repo.Path, "--show-toplevel"), result.Location!.TopFolder);
        AssertSame(Git(repo, repo.Path, "--absolute-git-dir"), result.Location.GitFolder);
        AssertSame(Git(repo, repo.Path, "--git-common-dir"), result.Location.CommonFolder);
        Assert.True(Path.IsPathRooted(result.Location.TopFolder));
    }

    [Fact]
    public async Task A_subfolder_opens_the_top_folder_of_its_working_tree()
    {
        using var repo = new GitTestRepo();
        Directory.CreateDirectory(Path.Combine(repo.Path, "src", "deep"));

        var result = await OpenAsync(repo, Path.Combine(repo.Path, "src", "deep"));

        AssertSame(Git(repo, repo.Path, "--show-toplevel"), result.Location!.TopFolder);
        AssertSame(Git(repo, repo.Path, "--git-common-dir"), result.Location.CommonFolder);
    }

    [Fact]
    public async Task A_linked_worktree_has_its_own_top_and_git_folders_and_the_shared_common_folder()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "-b", "feature");

        var result = await OpenAsync(repo, linked);

        AssertSame(Git(repo, linked, "--show-toplevel"), result.Location!.TopFolder);
        AssertSame(Git(repo, linked, "--absolute-git-dir"), result.Location.GitFolder);
        AssertSame(Git(repo, repo.Path, "--git-common-dir"), result.Location.CommonFolder);
    }

    [Fact]
    public async Task A_main_worktree_opened_through_a_link_has_the_same_key_as_its_linked_worktree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var linked = repo.Sibling("linked");
        repo.Run("worktree", "add", "-q", linked, "-b", "feature");
        var link = repo.Sibling("via");
        if (OperatingSystem.IsWindows())
        {
            // A directory junction needs no special rights.
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, repo.Path);
        }
        else
        {
            Directory.CreateSymbolicLink(link, repo.Path);
        }

        OpenRepositoryResult viaLink;
        try
        {
            viaLink = await OpenAsync(repo, link);
        }
        finally
        {
            // Removes only the link, never what it points to, so the folder can be cleaned up afterwards.
            Directory.Delete(link, recursive: false);
        }

        var main = viaLink.Location!;
        var other = (await OpenAsync(repo, linked)).Location!;

        Assert.Equal(other.Key, main.Key, RepositoryPath.Comparer);
        AssertSame(Git(repo, repo.Path, "--show-toplevel"), main.TopFolder);
    }

    [Fact]
    public void Paths_that_differ_only_in_case_are_the_same_where_the_file_system_ignores_case()
    {
        var same = RepositoryPath.AreSame(Path.Combine(Path.GetTempPath(), "Abc"), Path.Combine(Path.GetTempPath(), "aBC") + Path.DirectorySeparatorChar);

        Assert.Equal(OperatingSystem.IsWindows() || OperatingSystem.IsMacOS(), same);
    }

    [Fact]
    public async Task A_bare_repository_is_refused()
    {
        using var repo = new GitTestRepo(init: false);
        var bare = repo.Sibling("bare.git");
        repo.RunIn(repo.Path, "init", "-q", "--bare", bare);

        var result = await OpenAsync(repo, bare);

        Assert.Equal(OpenRefusal.BareOrGitFolder, result.Refusal);
        Assert.Equal(RepositoryOpener.BareOrGitFolderMessage, result.Message);
    }

    [Fact]
    public async Task A_git_folder_is_refused()
    {
        using var repo = new GitTestRepo();

        var result = await OpenAsync(repo, Path.Combine(repo.Path, ".git"));

        Assert.Equal(OpenRefusal.BareOrGitFolder, result.Refusal);
    }

    [Fact]
    public async Task A_missing_folder_is_refused()
    {
        using var repo = new GitTestRepo();

        var result = await OpenAsync(repo, Path.Combine(repo.Path, "nowhere"));

        Assert.Equal(OpenRefusal.FolderMissing, result.Refusal);
    }

    [Fact]
    public async Task A_folder_outside_any_working_tree_is_refused()
    {
        using var repo = new GitTestRepo(init: false);
        var plain = repo.Sibling("plain");
        Directory.CreateDirectory(plain);

        var result = await OpenAsync(repo, plain);

        Assert.Equal(OpenRefusal.NotARepository, result.Refusal);
        Assert.Equal(RepositoryOpener.NotARepositoryMessage, result.Message);
    }

    [Fact]
    public async Task Another_git_failure_shows_git_s_own_message()
    {
        using var repo = new GitTestRepo(init: false);
        var broken = repo.Sibling("broken");
        Directory.CreateDirectory(broken);
        File.WriteAllText(Path.Combine(broken, ".git"), "gitdir: ../does-not-exist\n");

        var result = await OpenAsync(repo, broken);

        Assert.Equal(OpenRefusal.GitFailed, result.Refusal);
        Assert.StartsWith("fatal:", result.Message);
    }
}
