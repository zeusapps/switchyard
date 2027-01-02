using System.Net;
using System.Text;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class IgnoreWriteTests
{
    private static async Task<OpenRepository> OpenAsync(GitTestRepo repo) =>
        (await OpenRepository.OpenAsync(repo.Client, repo.Path)).Repository!;

    private static IgnoreEntry File_(string path) => new(path, IgnoreKind.File);

    private static string IgnorePath(GitTestRepo repo) => Path.Combine(repo.Path, ".gitignore");

    /// <summary>What git lists as untracked and not ignored.</summary>
    private static string[] Untracked(GitTestRepo repo) =>
        repo.Run("ls-files", "-z", "--others", "--exclude-standard").Split('\0', StringSplitOptions.RemoveEmptyEntries);

    /// <summary>Git's own answer for names, which need not exist on disk. They go on standard input, so none is read as a pattern.</summary>
    private static async Task<string[]> IgnoredAsync(GitTestRepo repo, params string[] names)
    {
        var result = await new ProcessRunner().RunAsync(new ProcessRequest(repo.Client.GitPath, ["check-ignore", "--no-index", "-z", "--stdin"])
        {
            WorkingDirectory = repo.Path,
            Environment = repo.BaseEnvironment(),
            Input = Encoding.UTF8.GetBytes(string.Concat(names.Select(name => name + "\0"))),
        });
        Assert.True(result.ExitCode is 0 or 1, result.StandardErrorText);
        return result.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries);
    }

    [Fact]
    public async Task A_file_its_folder_and_its_ending_are_added_to_a_new_ignore_file_that_is_not_staged()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        foreach (var name in new[] { "logs/run.txt", "logs/other.txt", "out/x/y.bin", "a.log", "deep/b.log", "kept.txt" })
        {
            repo.WriteFile(name, "x\n");
        }

        var repository = await OpenAsync(repo);
        await repository.IgnoreAsync([File_("logs/run.txt"), new("out/x/y.bin", IgnoreKind.Folder), new("a.log", IgnoreKind.Ending)]);

        Assert.Equal("/logs/run.txt\n/out/x/\n*.log\n", File.ReadAllText(IgnorePath(repo)));
        Assert.Equal([".gitignore", "kept.txt", "logs/other.txt"], Untracked(repo));
        Assert.True(File.Exists(Path.Combine(repo.Path, "logs", "run.txt")));
        Assert.Empty(repo.Run("diff", "--cached", "--name-only"));
    }

    [Theory]
    // A byte order mark and no final line end; the line that is there and the one asked for twice are added once.
    [InlineData("\uFEFF/a\n# é", "\uFEFF/a\n# é\n/new\n")]
    // Both line ends: the one that the file uses most.
    [InlineData("x\r\ny\r\n/a\nz", "x\r\ny\r\n/a\nz\r\n/new\r\n")]
    [InlineData("x\ny\n/a\r\n", "x\ny\n/a\r\n/new\n")]
    [InlineData("", "/a\n/new\n")]
    [InlineData("\uFEFF", "\uFEFF/a\n/new\n")]
    public async Task Every_other_byte_stays_and_a_line_is_not_added_twice(string before, string after)
    {
        using var repo = new GitTestRepo();
        File.WriteAllBytes(IgnorePath(repo), Encoding.UTF8.GetBytes(before));

        var repository = await OpenAsync(repo);
        await repository.IgnoreAsync([File_("a"), File_("new"), File_("new")]);

        Assert.Equal(Encoding.UTF8.GetBytes(after), File.ReadAllBytes(IgnorePath(repo)));
    }

    [Fact]
    public async Task A_name_with_special_characters_means_that_name_only()
    {
        using var repo = new GitTestRepo();
        // Each name with a name that an unescaped line would also, or instead, match.
        var cases = new List<(string Name, string Other)>
        {
            ("notes[1].txt", "notes1.txt"),
            ("open[.txt", "open.txt"),
            ("close].txt", "close.txt"),
            ("star*.txt", "starry.txt"),
            ("what?.txt", "whats.txt"),
            ("#hash", "hash"),
            ("!bang", "bang"),
            ("end  ", "end"),
            ("d [1] /#in", "d 1 /#in"),
            ("café-ї.txt", "cafe-i.txt"),
        };
        if (!OperatingSystem.IsWindows())
        {
            cases.Add(("back\\slash", "backslash"));
        }

        var repository = await OpenAsync(repo);
        await repository.IgnoreAsync([.. cases.Select(item => File_(item.Name))]);

        var names = cases.SelectMany(item => new[] { item.Name, item.Other }).ToArray();
        Assert.Equal(cases.Select(item => item.Name), await IgnoredAsync(repo, names));
    }

    [Fact]
    public async Task A_special_folder_and_ending_mean_themselves_and_a_nested_repository_is_ignored_as_a_folder()
    {
        using var repo = new GitTestRepo();
        repo.WriteFile("vendor/sub/file.txt", "x\n");
        repo.RunIn(Path.Combine(repo.Path, "vendor", "sub"), "init", "-q");
        Assert.Equal(["vendor/sub/"], Untracked(repo));

        var repository = await OpenAsync(repo);
        await repository.IgnoreAsync([new("d[1]/f", IgnoreKind.Folder), new("a.[x]", IgnoreKind.Ending), File_("vendor/sub/")]);

        Assert.Equal(["d[1]/g", "deep/b.[x]"], await IgnoredAsync(repo, "d[1]/g", "d1/g", "deep/b.[x]", "deep/b.x"));
        Assert.Equal([".gitignore"], Untracked(repo));
    }

    [Theory]
    [InlineData("top.txt", "folder")]
    [InlineData("name", "ending")]
    [InlineData("dir/.env", "ending")]
    [InlineData("vendor/sub.git/", "ending")]
    [InlineData("../out.txt", "file")]
    [InlineData("/etc/hosts", "file")]
    [InlineData("a//b", "file")]
    [InlineData("two\nlines", "file")]
    [InlineData("a.txt", "everything")]
    public async Task An_entry_that_cannot_be_is_a_400_and_changes_nothing(string path, string kind)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);

        var answer = await api.PostAsync($"/api/repositories/{id}/ignore", new { entries = new[] { new { path = "good.txt", kind = "file" }, new { path, kind } } });

        Assert.Equal(HttpStatusCode.BadRequest, answer.Status);
        Assert.NotEmpty(answer.Body.GetProperty("error").GetString()!);
        Assert.False(File.Exists(IgnorePath(repo)));
    }

    [Fact]
    public async Task The_endpoint_writes_the_ignore_file_at_the_top_of_its_own_worktree()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var other = repo.Sibling("other");
        repo.Run("worktree", "add", "-q", "-b", "other", other);
        File.WriteAllText(Path.Combine(other, "a.tmp"), "x\n");
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(other);

        var answer = await api.PostAsync($"/api/repositories/{id}/ignore", new { entries = new[] { new { path = "a.tmp", kind = "file" } } });

        Assert.Equal(HttpStatusCode.NoContent, answer.Status);
        Assert.Equal("/a.tmp\n", File.ReadAllText(Path.Combine(other, ".gitignore")));
        Assert.False(File.Exists(IgnorePath(repo)));
    }

    [Theory]
    [InlineData("folder")]
    [InlineData("link")]
    [InlineData("read-only")]
    public async Task An_ignore_file_that_must_not_be_written_is_left_and_the_answer_says_why(string what)
    {
        using var repo = new GitTestRepo();
        var target = repo.Sibling("target");
        switch (what)
        {
            case "folder":
                Directory.CreateDirectory(IgnorePath(repo));
                break;
            // A junction on Windows, which needs no privilege.
            case "link" when OperatingSystem.IsWindows():
                Directory.CreateDirectory(target);
                repo.RunProgram("cmd", "/c", "mklink", "/J", IgnorePath(repo), target);
                break;
            case "link":
                File.WriteAllText(target, "kept\n");
                File.CreateSymbolicLink(IgnorePath(repo), target);
                break;
            default:
                File.WriteAllText(IgnorePath(repo), "kept\n");
                File.SetAttributes(IgnorePath(repo), FileAttributes.ReadOnly);
                break;
        }

        var repository = await OpenAsync(repo);
        var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => repository.IgnoreAsync([File_("a")]));

        Assert.Contains(what, refused.Message);
        Assert.Equal([".gitignore"], Directory.GetFileSystemEntries(repo.Path, ".gitignore*").Select(Path.GetFileName));
        switch (what)
        {
            case "link" when OperatingSystem.IsWindows():
                Assert.Empty(Directory.GetFileSystemEntries(target));
                Assert.NotNull(new DirectoryInfo(IgnorePath(repo)).LinkTarget);
                // Removes the link only, before the repository is deleted.
                Directory.Delete(IgnorePath(repo));
                break;
            case "link":
                Assert.Equal("kept\n", File.ReadAllText(target));
                Assert.NotNull(new FileInfo(IgnorePath(repo)).LinkTarget);
                break;
            case "read-only":
                Assert.Equal("kept\n", File.ReadAllText(IgnorePath(repo)));
                break;
        }
    }

    [Fact]
    public async Task A_file_that_another_program_holds_open_is_refused_and_left()
    {
        // Only Windows keeps a second writer out of an open file.
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var repo = new GitTestRepo();
        File.WriteAllText(IgnorePath(repo), "theirs\n");
        var repository = await OpenAsync(repo);

        using (new FileStream(IgnorePath(repo), FileMode.Open, FileAccess.Write, FileShare.Read))
        {
            var refused = await Assert.ThrowsAsync<WriteRefusedException>(() => repository.IgnoreAsync([File_("a")]));
            Assert.Contains("Nothing was changed", refused.Message);
        }

        Assert.Equal("theirs\n", File.ReadAllText(IgnorePath(repo)));
    }
}
