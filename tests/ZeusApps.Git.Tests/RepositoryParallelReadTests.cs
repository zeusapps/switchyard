using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryParallelReadTests
{
    [Fact]
    public async Task A_failing_command_fails_the_whole_check_with_gits_message()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        File.WriteAllText(Path.Combine(repo.Path, ".git", "refs", "stash"), new string('1', 40) + "\n"); // only "git stash list" fails on this

        var exception = await Assert.ThrowsAsync<GitException>(() => open.CheckAsync());

        Assert.Contains("bad object refs/stash", exception.Message);
        await Assert.ThrowsAsync<GitException>(() => open.RefreshAsync());
    }

    [Fact]
    public async Task A_cancelled_check_ends_with_a_cancellation()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);
        using var cancelled = new CancellationTokenSource();
        await cancelled.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => open.CheckAsync(cancelled.Token));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => open.RefreshAsync(cancelled.Token));
    }

    [Fact]
    public async Task A_refresh_with_a_check_reads_the_same_snapshot_as_one_without()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("tag", "v1");
        repo.WriteFile("file.txt", "stashed\n");
        repo.Stash("wip", GitTestRepo.At(5));
        var (open, alone) = await HistoryReaderTests.ReadAsync(repo);

        var check = await open.CheckAsync();
        var withCheck = await open.RefreshAsync(check);

        Assert.Equal(alone.Rows.Select(row => row.Hash), withCheck.Rows.Select(row => row.Hash));
        Assert.Equal(alone.References.Head, withCheck.References.Head);
        Assert.Equal(alone.References.References.Select(r => r.Name), withCheck.References.References.Select(r => r.Name));
        Assert.Equal(alone.Stashes.Select(s => s.Name), withCheck.Stashes.Select(s => s.Name));
        Assert.Contains(first, withCheck.Rows.Select(row => row.Hash));
        Assert.Equal(alone.Version + 1, withCheck.Version);
    }

    [Fact]
    public async Task The_read_returns_the_check_it_stands_on_and_equal_checks_compare_equal()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("untracked.txt", "x\n");
        var (open, _) = await HistoryReaderTests.ReadAsync(repo);

        var (_, fromRead) = await open.ReadAsync(null);
        var checkedAfter = await open.CheckAsync();

        Assert.Equal(checkedAfter, fromRead);
        Assert.Equal(1, fromRead.Status.Added);
        Assert.NotEqual(checkedAfter, checkedAfter with { Stashes = "other" });
    }

    [Fact]
    public async Task References_and_stashes_are_read_before_the_log_starts()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.WriteFile("file.txt", "stashed\n");
        repo.Stash("wip", GitTestRepo.At(5));
        var trace = repo.Sibling("trace2.json");
        var environment = repo.BaseEnvironment();
        environment["GIT_TRACE2_EVENT"] = trace;
        var client = new GitClient(repo.Client.GitPath, environment: environment);
        var (open, result) = await OpenRepository.OpenAsync(client, repo.Path);
        Assert.True(result.Opened);
        File.Delete(trace);

        await open!.ReadAsync(null);

        // Git writes one event for the start and one for the exit of each command, in the order it happens. A command's exit
        // comes before the next command that the read starts after waiting for it.
        var events = File.ReadLines(trace)
            .Select(line => System.Text.Json.JsonDocument.Parse(line).RootElement)
            .Where(e => e.GetProperty("event").GetString() is "start" or "exit")
            .Select(e => (Event: e.GetProperty("event").GetString()!, Sid: e.GetProperty("sid").GetString()!, Argv: e.TryGetProperty("argv", out var argv) ? string.Join(' ', argv.EnumerateArray().Select(a => a.GetString())) : string.Empty))
            .ToList();
        var commands = events.Where(e => e.Event == "start").ToDictionary(e => e.Sid, e => e.Argv);
        var logStart = events.FindIndex(e => e.Event == "start" && e.Argv.Contains("--date-order", StringComparison.Ordinal));
        Assert.True(logStart >= 0);
        foreach (var name in new[] { "for-each-ref", "stash list", "symbolic-ref", "rev-parse", "worktree list" })
        {
            var exit = events.FindIndex(e => e.Event == "exit" && commands.GetValueOrDefault(e.Sid, string.Empty).Contains(name, StringComparison.Ordinal));
            Assert.True(exit >= 0, name);
            Assert.True(exit < logStart, $"{name} ended before the log started");
        }
    }
}
