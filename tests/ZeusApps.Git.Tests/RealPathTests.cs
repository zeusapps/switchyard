using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The helper that tests use to spell a path as git does: every link in it replaced by its target, however deeply the target is itself under links.</summary>
public sealed class RealPathTests
{
    [Fact]
    public void A_link_whose_target_lies_under_another_link_is_resolved_all_the_way()
    {
        using var repo = new GitTestRepo();
        var real = repo.Sibling("real-folder");
        Directory.CreateDirectory(Path.Combine(real, "inner"));
        var first = repo.Sibling("first");
        var second = repo.Sibling("second");
        MakeLink(repo, first, real);
        try
        {
            // The second link points through the first one, as the macOS temporary folder (/var -> /private/var) is passed through by any link made inside it.
            MakeLink(repo, second, Path.Combine(first, "inner"));
            try
            {
                Assert.Equal(GitTestRepo.Real(Path.Combine(real, "inner")), GitTestRepo.Real(second), RepositoryPath.Comparer);
                Assert.Equal(GitTestRepo.Real(Path.Combine(real, "inner", "x")), GitTestRepo.Real(Path.Combine(second, "x")), RepositoryPath.Comparer);
            }
            finally
            {
                Directory.Delete(second, recursive: false);
            }
        }
        finally
        {
            Directory.Delete(first, recursive: false);
        }
    }

    private static void MakeLink(GitTestRepo repo, string link, string target)
    {
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, target);
        }
        else
        {
            Directory.CreateSymbolicLink(link, target);
        }
    }
}
