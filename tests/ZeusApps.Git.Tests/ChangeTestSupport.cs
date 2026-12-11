using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

internal static class ChangeTestSupport
{
    public static async Task<OpenRepository> OpenAsync(GitTestRepo repo)
    {
        var (open, result) = await OpenRepository.OpenAsync(repo.Client, repo.Path);
        Assert.True(result.Opened, result.Message);
        return open!;
    }

    public static async Task<ChangeList> ListAsync(GitTestRepo repo, ChangeTarget target) =>
        await (await OpenAsync(repo)).ReadChangesAsync(target);

    public static async Task<FileDiff> DiffAsync(GitTestRepo repo, ChangeTarget target, string path, string? oldPath = null, bool ignoreWhitespace = false, bool force = false) =>
        await (await OpenAsync(repo)).ReadFileDiffAsync(target, path, oldPath, ignoreWhitespace, force);

    public static ChangedFile Single(ChangeList list, string path) => Assert.Single(list.Files, file => file.Path == path);

    /// <summary>The old or the new version of the file, rebuilt from the kinds and the lines.</summary>
    public static string Rebuild(FileDiff diff, bool oldSide)
    {
        var eol = (oldSide ? diff.OldEndings : diff.NewEndings) == "CRLF" ? "\r\n" : "\n";
        var lines = new List<string>();
        for (var i = 0; i < diff.Kinds.Length; i++)
        {
            if (diff.Kinds[i] != (oldSide ? '+' : '-'))
            {
                lines.Add(diff.Lines[i]);
            }
        }

        if (lines.Count == 0)
        {
            return string.Empty;
        }

        return string.Join(eol, lines) + ((oldSide ? diff.OldNoFinalNewline : diff.NewNoFinalNewline) ? string.Empty : eol);
    }

    /// <summary>Stages a symbolic link without needing the privilege to make one on disk.</summary>
    public static void StageSymbolicLink(GitTestRepo repo, string name, string target)
    {
        var scratch = "link-target-" + Guid.NewGuid().ToString("N");
        File.WriteAllBytes(Path.Combine(repo.Path, scratch), System.Text.Encoding.UTF8.GetBytes(target));
        var id = repo.Run("hash-object", "-w", "--", scratch);
        File.Delete(Path.Combine(repo.Path, scratch));
        repo.Run("update-index", "--add", "--cacheinfo", $"120000,{id},{name}");
    }

    public static string Hash(GitTestRepo repo, string revision) => repo.Run("rev-parse", revision);
}
