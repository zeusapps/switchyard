using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RepositoryTabFirstReadTests
{
    /// <summary>Holds the history read (the git log) until the test lets it go.</summary>
    private sealed class HoldingRunner : ProcessRunner
    {
        private readonly TaskCompletionSource started = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly TaskCompletionSource release = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Task WhenHeld => started.Task;

        public void Release() => release.TrySetResult();

        public override async Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            if (request.Arguments.Contains("log"))
            {
                started.TrySetResult();
                await release.Task;
            }

            return await base.RunStreamingAsync(request, consumeOutput, cancellationToken);
        }
    }

    /// <summary>Pauses the first status read until the first history read has finished, so the two can observe opposite sides of a commit.</summary>
    private sealed class HoldingStatusRunner : ProcessRunner
    {
        private readonly TaskCompletionSource statusStarted = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly TaskCompletionSource releaseStatus = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private readonly TaskCompletionSource historyFinished = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private int holdFirstStatus = 1;

        public Task StatusHeld => statusStarted.Task;

        public Task HistoryFinished => historyFinished.Task;

        public void ReleaseStatus() => releaseStatus.TrySetResult();

        public override async Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            if (request.Arguments.Contains("status") && Interlocked.Exchange(ref holdFirstStatus, 0) == 1)
            {
                statusStarted.TrySetResult();
                await releaseStatus.Task;
            }

            var result = await base.RunStreamingAsync(request, consumeOutput, cancellationToken);
            if (request.Arguments.Contains("log"))
            {
                historyFinished.TrySetResult();
            }

            return result;
        }
    }

    private sealed class Fixture : IDisposable
    {
        private readonly List<IReadOnlyList<string>> notices = [];

        public Fixture(GitTestRepo repo, ProcessRunner runner)
        {
            Time = new FakeTimeProvider();
            Source = new FakeChangeSource();
            var client = new GitClient(repo.Client.GitPath, runner, repo.BaseEnvironment());
            var (repository, _) = OpenRepository.OpenAsync(client, repo.Path).GetAwaiter().GetResult();
            Tab = new RepositoryTab(
                repo.Path,
                (_, parts, _) =>
                {
                    lock (notices)
                    {
                        notices.Add(parts);
                    }

                    return Task.CompletedTask;
                },
                () => Task.CompletedTask,
                NullLogger.Instance)
            {
                ChangeSources = _ => Source,
                Time = Time,
            };
            Tab.MarkReady(repository!);
        }

        public FakeTimeProvider Time { get; }

        public FakeChangeSource Source { get; }

        public RepositoryTab Tab { get; }

        public List<IReadOnlyList<string>> Notices
        {
            get
            {
                lock (notices)
                {
                    return [.. notices];
                }
            }
        }

        public void Dispose() => Tab.Dispose();
    }

    [Fact]
    public async Task A_change_made_while_the_first_read_runs_is_reported_after_it()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var runner = new HoldingRunner();
        using var fixture = new Fixture(repo, runner);

        var read = fixture.Tab.GetSnapshotAsync(CancellationToken.None);
        await runner.WhenHeld;
        repo.Commit("two");
        fixture.Source.Raise(null);
        fixture.Time.Advance(TimeSpan.FromMilliseconds(300));
        await fixture.Tab.WhenIdleAsync();
        Assert.Empty(fixture.Notices);

        runner.Release();
        await read;
        await fixture.Tab.WhenIdleAsync();

        var notice = Assert.Single(fixture.Notices);
        Assert.Contains(ChangeParts.Graph, notice);
        Assert.Equal(2, fixture.Tab.Repository!.Snapshot!.Rows.Count);
    }

    [Fact]
    public async Task Nothing_is_reported_after_a_first_read_during_which_nothing_changed()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var runner = new HoldingRunner();
        using var fixture = new Fixture(repo, runner);

        var read = fixture.Tab.GetSnapshotAsync(CancellationToken.None);
        await runner.WhenHeld;
        runner.Release();
        await read;
        await fixture.Tab.WhenIdleAsync();

        Assert.Equal(1, fixture.Tab.ChecksRun);
        Assert.Empty(fixture.Notices);
    }

    [Fact]
    public async Task A_head_change_reports_status_when_the_first_read_captured_the_post_commit_status()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "file.txt", content: "before\n");
        repo.WriteFile("file.txt", "after\n");
        var runner = new HoldingStatusRunner();
        using var fixture = new Fixture(repo, runner);

        var read = fixture.Tab.GetSnapshotAsync(CancellationToken.None);
        try
        {
            await runner.StatusHeld.WaitAsync(TimeSpan.FromSeconds(10));
            await runner.HistoryFinished.WaitAsync(TimeSpan.FromSeconds(10));

            repo.Run("add", "--all");
            repo.CommitStaged("two");
            fixture.Source.Raise(null);
            fixture.Time.Advance(TimeSpan.FromMilliseconds(300));
            await fixture.Tab.WhenIdleAsync().WaitAsync(TimeSpan.FromSeconds(10));
            Assert.Empty(fixture.Notices);

            runner.ReleaseStatus();
            await read.WaitAsync(TimeSpan.FromSeconds(10));
            await fixture.Tab.WhenIdleAsync().WaitAsync(TimeSpan.FromSeconds(10));

            var notice = Assert.Single(fixture.Notices);
            Assert.Contains(ChangeParts.Graph, notice);
            Assert.Contains(ChangeParts.Status, notice);
            Assert.Equal(2, fixture.Tab.Repository!.Snapshot!.Rows.Count);
        }
        finally
        {
            runner.ReleaseStatus();
            if (!read.IsCompleted)
            {
                await read.WaitAsync(TimeSpan.FromSeconds(10));
            }
        }
    }
}
