using System.Net;
using Microsoft.AspNetCore.Http;
using ZeusApps.Git.Server;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The repair of a broken remote HEAD, the broken refs in the sidebar, and the log of failed reads (step 8a1).</summary>
public sealed class BrokenReferenceEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo, bool logToFile = false)
    {
        var fakes = new FakeChangeSources();
        var app = await TestServer.StartAsync(logToFile: logToFile, gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = fakes.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);
        return (app, api, id);
    }

    private static string HeadFile(GitTestRepo repo) => System.IO.Path.Combine(repo.Path, ".git", "refs", "remotes", "origin", "HEAD");

    private static string Repair(string id) => $"/api/repositories/{id}/references/repair";

    /// <summary>
    /// Waits for the first read of the history, which starts with the open. The page offers Repair only after it showed the broken ref. A
    /// repair that runs beside that read can leave the read's older list in place until the tab's next check.
    /// </summary>
    private static async Task ShowSidebarAsync(RepositoryApi api, string id)
    {
        var (status, _) = await api.GetAsync($"/api/repositories/{id}/references");
        Assert.Equal(HttpStatusCode.OK, status);
    }

    [Fact]
    public async Task The_sidebar_lists_the_broken_refs_with_whether_repair_applies()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        repo.Break("refs/heads/old", RefDamage.TextGarbage);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");

        Assert.Equal(HttpStatusCode.OK, status);
        var broken = sidebar.GetProperty("brokenReferences").EnumerateArray().ToList();
        Assert.Equal(["refs/heads/old", "refs/remotes/origin/HEAD"], broken.Select(item => item.GetProperty("name").GetString()));
        Assert.Equal(["local", "remoteHead"], broken.Select(item => item.GetProperty("kind").GetString()));
        Assert.Equal([false, true], broken.Select(item => item.GetProperty("canRepair").GetBoolean()));
    }

    [Theory]
    [InlineData(RefDamage.NulBytes, false)]
    [InlineData(RefDamage.TextGarbage, false)]
    [InlineData(RefDamage.MissingObject, false)]
    [InlineData(RefDamage.MissingObject, true)]
    [InlineData(RefDamage.NulBytes, true)]
    public async Task Repair_points_the_ref_at_main_and_changes_nothing_else(RefDamage damage, bool packed)
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", damage, packed);
        var others = repo.Run("for-each-ref", "--format=%(refname) %(objectname)", "refs/heads", "refs/tags", "refs/remotes/origin/main", "refs/remotes/origin/feature");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        await ShowSidebarAsync(api, id);

        var (status, _) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.Equal("refs/remotes/origin/main", repo.Run("symbolic-ref", "refs/remotes/origin/HEAD"));
        Assert.Equal(others, repo.Run("for-each-ref", "--format=%(refname) %(objectname)", "refs/heads", "refs/tags", "refs/remotes/origin/main", "refs/remotes/origin/feature"));
        var (_, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");
        Assert.Empty(sidebar.GetProperty("brokenReferences").EnumerateArray());
    }

    [Fact]
    public async Task Repair_points_the_ref_at_master_when_there_is_no_main()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Run("update-ref", "-d", "refs/remotes/origin/main");
        repo.Run("update-ref", "refs/remotes/origin/master", repo.Run("rev-parse", "main"));
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, _) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.Equal("refs/remotes/origin/master", repo.Run("symbolic-ref", "refs/remotes/origin/HEAD"));
    }

    [Fact]
    public async Task Repair_removes_the_ref_when_the_remote_has_neither_main_nor_master()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Run("update-ref", "-d", "refs/remotes/origin/main");
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, _) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.False(File.Exists(HeadFile(repo)));
        Assert.Equal(["refs/remotes/origin/feature"], repo.Run("for-each-ref", "--format=%(refname)", "refs/remotes").Split('\n'));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task A_packed_entry_with_a_missing_object_behind_an_unreadable_file_is_removed_too(bool mainExists)
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        if (!mainExists)
        {
            repo.Run("update-ref", "-d", "refs/remotes/origin/main");
        }

        repo.Break("refs/remotes/origin/HEAD", RefDamage.MissingObject, packed: true);
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        await ShowSidebarAsync(api, id);

        var (status, _) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.NoContent, status);
        var (_, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");
        Assert.Empty(sidebar.GetProperty("brokenReferences").EnumerateArray());
        Assert.DoesNotContain("refs/remotes/origin/HEAD", File.ReadAllText(System.IO.Path.Combine(repo.Path, ".git", "packed-refs")), StringComparison.Ordinal);
        Assert.Equal(mainExists ? "refs/remotes/origin/main" : string.Empty, mainExists ? repo.Run("symbolic-ref", "refs/remotes/origin/HEAD") : string.Empty);
        Assert.False(string.IsNullOrEmpty(repo.Run("log", "--all", "--format=%H")));
    }

    [Fact]
    public async Task Any_other_ref_is_refused_with_400_and_nothing_changes()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/heads/old", RefDamage.NulBytes);
        repo.Break("refs/tags/bad", RefDamage.NulBytes);
        repo.Break("refs/remotes/origin/gone", RefDamage.NulBytes);
        repo.Break("refs/remotes/upstream/HEAD", RefDamage.NulBytes);
        var before = Snapshot(repo);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        foreach (var name in new[] { "refs/heads/old", "refs/tags/bad", "refs/remotes/origin/gone", "refs/remotes/upstream/HEAD", "refs/remotes/origin/HEAD", "refs/heads/main", "refs/remotes/origin/main", "HEAD", "refs/remotes/../../HEAD", "refs/remotes/.x/HEAD", "" })
        {
            var (status, body) = await api.PostAsync(Repair(id), new { name });
            Assert.True(status == HttpStatusCode.BadRequest, $"{name}: {status}");
            Assert.False(string.IsNullOrEmpty(body.GetProperty("error").GetString()));
        }

        Assert.Equal(before, Snapshot(repo));
    }

    [Fact]
    public async Task A_lock_file_of_the_ref_is_a_409_before_anything_is_written()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        File.WriteAllText(HeadFile(repo) + ".lock", string.Empty);
        var before = Snapshot(repo);
        var (app, api, id) = await OpenAsync(repo, logToFile: true);
        await using var _ = app;
        await ShowSidebarAsync(api, id);

        var (status, body) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("lock", body.GetProperty("error").GetString(), StringComparison.OrdinalIgnoreCase);
        Assert.Equal(before, Snapshot(repo));
        var (_, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");
        Assert.Single(sidebar.GetProperty("brokenReferences").EnumerateArray());
        // The refusal is the app's own: no git run is reported.
        await app.Server.StopAsync();
        Assert.DoesNotContain("git update-ref failed", await AppLog.ReadAsync(app.LogFile), StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_failure_after_the_file_was_removed_restores_it_and_answers_with_git_s_message()
    {
        using var repo = new GitTestRepo();
        repo.AddRefsOfEveryKind();
        repo.Break("refs/remotes/origin/HEAD", RefDamage.NulBytes);
        // A hook that refuses every ref change: git fails to remove the broken file, the app removes it, and the pointer to main is then refused.
        var hook = System.IO.Path.Combine(repo.Path, ".git", "hooks", "reference-transaction");
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(hook)!);
        File.WriteAllText(hook, "#!/bin/sh\necho 'ref change refused by the hook' >&2\nexit 1\n");
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(hook, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }

        var before = Snapshot(repo);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        await ShowSidebarAsync(api, id);

        var (status, body) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("ref change refused by the hook", body.GetProperty("error").GetString(), StringComparison.Ordinal);
        Assert.Equal(before, Snapshot(repo));
        var (_, sidebar) = await api.GetAsync($"/api/repositories/{id}/references");
        Assert.Single(sidebar.GetProperty("brokenReferences").EnumerateArray());
    }

    [Fact]
    public async Task A_ref_reached_through_a_link_is_refused_and_the_file_behind_it_stays()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("remote", "add", "origin", repo.Sibling("nowhere"));
        var outside = repo.Sibling("outside");
        Directory.CreateDirectory(outside);
        File.WriteAllBytes(System.IO.Path.Combine(outside, "HEAD"), new byte[30]);
        var link = System.IO.Path.Combine(repo.Path, ".git", "refs", "remotes", "origin");
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(link)!);
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, outside);
        }
        else
        {
            Directory.CreateSymbolicLink(link, outside);
        }

        var (app, api, id) = await OpenAsync(repo);
        try
        {
            await using var _ = app;

            var (status, body) = await api.PostAsync(Repair(id), new { name = "refs/remotes/origin/HEAD" });

            Assert.Equal(HttpStatusCode.Conflict, status);
            Assert.Contains("link", body.GetProperty("error").GetString(), StringComparison.Ordinal);
            Assert.Equal(new byte[30], File.ReadAllBytes(System.IO.Path.Combine(outside, "HEAD")));
        }
        finally
        {
            // Deleting the link itself leaves the folder behind it alone, and lets the repository's folder be removed.
            Directory.Delete(link);
        }
    }

    [Fact]
    public async Task A_repair_request_without_a_body_or_a_name_is_a_400_with_a_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (noBody, first) = await api.PostAsync(Repair(id));
        var (noName, second) = await api.PostAsync(Repair(id), new { });

        Assert.True(noBody == HttpStatusCode.BadRequest, first.ToString());
        Assert.False(string.IsNullOrEmpty(first.GetProperty("error").GetString()));
        Assert.Equal(HttpStatusCode.BadRequest, noName);
        Assert.False(string.IsNullOrEmpty(second.GetProperty("error").GetString()));
    }

    [Fact]
    public async Task A_failing_history_read_is_a_500_with_git_s_message_and_a_warning_in_the_log()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("first secret subject");
        repo.Commit("second secret subject");
        // The tip is there, its parent is not: the sidebar can list the refs, but the log cannot walk the history.
        var objectFile = System.IO.Path.Combine(repo.Path, ".git", "objects", first[..2], first[2..]);
        File.SetAttributes(objectFile, FileAttributes.Normal);
        File.Delete(objectFile);
        var (app, api, id) = await OpenAsync(repo, logToFile: true);
        string log;
        await using (app)
        {
            var (status, body) = await api.GetAsync($"/api/repositories/{id}/graph?start=0&count=200");

            Assert.Equal(HttpStatusCode.InternalServerError, status);
            Assert.Contains(first, body.GetProperty("error").GetString(), StringComparison.Ordinal);
            await app.Server.StopAsync();
            log = await AppLog.ReadAsync(app.LogFile);
        }

        var line = Assert.Single(log.Split('\n'), entry => entry.Contains("git log failed", StringComparison.Ordinal));
        Assert.Contains(id, line, StringComparison.Ordinal);
        Assert.Contains("exit code 128", line, StringComparison.Ordinal);
        Assert.Contains(first, line, StringComparison.Ordinal);
        Assert.DoesNotContain("secret subject", log, StringComparison.Ordinal);
        Assert.DoesNotContain(repo.Path, line, StringComparison.Ordinal);
    }

    [Fact]
    public async Task An_unexpected_error_is_logged_as_an_error_and_answered_as_json()
    {
        using var folder = new TempFolder();
        var path = folder.File("log.txt");
        string log;
        var context = new DefaultHttpContext();
        context.Response.Body = new MemoryStream();
        using (var provider = new FileLoggerProvider(path))
        {
            await LocalServer.AnswerUnexpectedAsync(context, _ => throw new InvalidOperationException("the cause"), provider.CreateLogger("test"));
        }

        log = await File.ReadAllTextAsync(path);
        context.Response.Body.Position = 0;
        var body = await new StreamReader(context.Response.Body).ReadToEndAsync();

        Assert.Equal(StatusCodes.Status500InternalServerError, context.Response.StatusCode);
        Assert.Equal("application/json; charset=utf-8", context.Response.ContentType);
        Assert.Equal("""{"error":"the cause"}""", body);
        Assert.Contains(" ERROR ", log, StringComparison.Ordinal);
        Assert.Contains("InvalidOperationException", log, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_failed_write_logs_the_command_and_exit_code_but_not_git_s_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var hook = System.IO.Path.Combine(repo.Path, ".git", "hooks", "pre-commit");
        Directory.CreateDirectory(System.IO.Path.GetDirectoryName(hook)!);
        File.WriteAllText(hook, "#!/bin/sh\necho 'hook printed the secret file content' >&2\nexit 1\n");
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(hook, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }

        repo.WriteFile("new.txt", "x\n");
        repo.Run("add", "new.txt");
        var (app, api, id) = await OpenAsync(repo, logToFile: true);
        string log;
        await using (app)
        {
            var (status, body) = await api.PostAsync($"/api/repositories/{id}/commit", new { message = "a message" });

            Assert.Equal(HttpStatusCode.Conflict, status);
            Assert.Contains("secret file content", body.GetProperty("error").GetString(), StringComparison.Ordinal);
            await app.Server.StopAsync();
            log = await AppLog.ReadAsync(app.LogFile);
        }

        var line = Assert.Single(log.Split('\n'), entry => entry.Contains("git commit failed", StringComparison.Ordinal));
        Assert.Contains(id, line, StringComparison.Ordinal);
        Assert.Contains("exit code 1", line, StringComparison.Ordinal);
        Assert.DoesNotContain("secret file content", log, StringComparison.Ordinal);
        Assert.DoesNotContain("(unknown)", log, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_failed_refresh_is_logged_with_the_id_and_the_command_and_without_the_repository_path()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var fakes = new FakeChangeSources();
        var app = await TestServer.StartAsync(logToFile: true, gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = fakes.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);
        await api.GetAsync($"/api/repositories/{id}/graph");
        var tab = app.Server.Repositories.Find(id)!;
        await tab.WhenIdleAsync();
        var broken = repo.Commit("two");
        var objectFile = System.IO.Path.Combine(repo.Path, ".git", "objects", broken[..2], broken[2..]);
        File.SetAttributes(objectFile, FileAttributes.Normal);
        File.Delete(objectFile);
        fakes.For(repo.Path).Raise(System.IO.Path.Combine(repo.Path, ".git", "refs", "heads", "main"));
        app.Time.Advance(TimeSpan.FromMilliseconds(300));
        await tab.WhenIdleAsync();
        await app.Server.StopAsync();
        var log = await AppLog.ReadAsync(app.LogFile);
        await app.DisposeAsync();

        var lines = log.Split('\n').Where(entry => entry.Contains("failed with exit code", StringComparison.Ordinal)).ToList();
        Assert.NotEmpty(lines);
        Assert.All(lines, line =>
        {
            Assert.Contains($"Repository {id}: git ", line, StringComparison.Ordinal);
            Assert.DoesNotContain("(unknown)", line, StringComparison.Ordinal);
        });
        Assert.DoesNotContain(repo.Path, log, StringComparison.Ordinal);
    }

    [Fact]
    public void A_failure_to_reach_git_or_its_files_is_logged_by_kind_without_its_message()
    {
        using var folder = new TempFolder();
        var path = folder.File("log.txt");
        using (var provider = new FileLoggerProvider(path))
        {
            GitFailureLog.Unreachable(provider.CreateLogger("test"), "tab1", new IOException("C:\\private\\place cannot be read"));
        }

        var log = File.ReadAllText(path);
        Assert.Contains("tab1", log, StringComparison.Ordinal);
        Assert.Contains("IOException", log, StringComparison.Ordinal);
        Assert.DoesNotContain("private", log, StringComparison.Ordinal);
    }

    private static string Snapshot(GitTestRepo repo)
    {
        var git = System.IO.Path.Combine(repo.Path, ".git");
        var files = Directory.EnumerateFiles(System.IO.Path.Combine(git, "refs"), "*", SearchOption.AllDirectories).Order(StringComparer.Ordinal)
            .Select(file => file + ":" + Convert.ToHexString(File.ReadAllBytes(file)));
        return string.Join('\n', files) + (File.Exists(System.IO.Path.Combine(git, "packed-refs")) ? File.ReadAllText(System.IO.Path.Combine(git, "packed-refs")) : string.Empty);
    }
}
