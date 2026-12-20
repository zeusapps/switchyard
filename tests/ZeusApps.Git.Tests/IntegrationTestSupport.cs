using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

internal static class IntegrationTestSupport
{
    /// <summary>The hash of a local branch, or of a remote-tracking branch such as <c>origin/feature</c>.</summary>
    public static string Hash(GitTestRepo repo, string name) =>
        repo.Run("for-each-ref", "--format=%(objectname)", "refs/heads/" + name, "refs/remotes/" + name).Split('\n')[0].Trim();

    public static IntegrationRequest Request(GitTestRepo repo, IntegrationKind kind, string source, string target) =>
        new(kind, source, Hash(repo, source), target, Hash(repo, target));

    /// <summary>
    /// <c>main</c> and <c>feature</c> both changed <c>f.txt</c> after a common commit, so merging or rebasing conflicts. <c>main</c> is checked out.
    /// <paramref name="featureCommits"/> commits are on <c>feature</c>, each changing <c>f.txt</c> (and its own file), so a rebase stops on each.
    /// </summary>
    public static GitTestRepo Conflicting(int featureCommits = 1)
    {
        var repo = new GitTestRepo();
        repo.Commit("base", "f.txt", content: "base\n");
        repo.Run("switch", "-q", "-c", "feature");
        for (var i = 1; i <= featureCommits; i++)
        {
            repo.WriteFile($"own{i}.txt", $"own {i}\n");
            repo.Run("add", "--", $"own{i}.txt");
            repo.Commit($"feature {i}", "f.txt", content: $"feature {i}\n");
        }

        repo.Run("switch", "-q", "main");
        repo.Commit("main change", "f.txt", content: "main\n");
        return repo;
    }

    /// <summary>The same as <see cref="Conflicting"/> but no commit touches the same file: <c>feature</c> adds <c>feature.txt</c> and <c>main</c> adds <c>main.txt</c>.</summary>
    public static GitTestRepo Diverged()
    {
        var repo = new GitTestRepo();
        repo.Commit("base", "f.txt", content: "base\n");
        repo.Run("switch", "-q", "-c", "feature");
        repo.Commit("feature work", "feature.txt", content: "feature\n");
        repo.Run("switch", "-q", "main");
        repo.Commit("main work", "main.txt", content: "main\n");
        return repo;
    }

    public static string Subject(GitTestRepo repo, string revision) => repo.Run("log", "-1", "--format=%s", revision);

    public static int Parents(GitTestRepo repo, string revision) => repo.Run("rev-list", "--parents", "-n", "1", revision).Split(' ').Length - 1;
}
