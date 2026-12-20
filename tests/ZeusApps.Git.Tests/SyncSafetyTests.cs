using System.Net;
using System.Net.Sockets;
using System.Text;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>Credentials, failures, URL redaction and cancel (decisions 4 and 5). Only local bare repositories and 127.0.0.1 are ever used.</summary>
public sealed class SyncSafetyTests
{
    private static CancellationToken Guard => new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;

    private static Task<SyncOutcome> RunAsync(OpenRepository open, SyncKind kind, CancellationToken cancellationToken = default) =>
        open.SyncAsync(new SyncRequest(kind), null, cancellationToken);

    private static int ClosedPort()
    {
        var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        return port;
    }

    /// <summary>A server on 127.0.0.1 that answers every request with 401 and a Basic challenge, as a remote that needs a sign-in does.</summary>
    private sealed class SignInRequiredServer : IDisposable
    {
        private readonly TcpListener listener = new(IPAddress.Loopback, 0);
        private readonly CancellationTokenSource stop = new();

        public SignInRequiredServer()
        {
            listener.Start();
            Port = ((IPEndPoint)listener.LocalEndpoint).Port;
            _ = Task.Run(AcceptAsync);
        }

        public int Port { get; }

        private async Task AcceptAsync()
        {
            try
            {
                while (!stop.IsCancellationRequested)
                {
                    var client = await listener.AcceptTcpClientAsync(stop.Token);
                    _ = Task.Run(async () =>
                    {
                        using var _ = client;
                        var stream = client.GetStream();
                        var buffer = new byte[8192];
                        var seen = new StringBuilder();
                        while (!seen.ToString().Contains("\r\n\r\n", StringComparison.Ordinal))
                        {
                            var read = await stream.ReadAsync(buffer, stop.Token);
                            if (read == 0)
                            {
                                return;
                            }

                            seen.Append(Encoding.ASCII.GetString(buffer, 0, read));
                        }

                        await stream.WriteAsync(Encoding.ASCII.GetBytes("HTTP/1.1 401 Unauthorized\r\nWWW-Authenticate: Basic realm=\"test\"\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"), stop.Token);
                    });
                }
            }
            catch (Exception e) when (e is OperationCanceledException or ObjectDisposedException or SocketException or IOException)
            {
                // The test ended.
            }
        }

        public void Dispose()
        {
            stop.Cancel();
            listener.Stop();
        }
    }

    private static async Task<(GitTestRepo Repo, OpenRepository Open)> WithRemoteUrlAsync(string url)
    {
        var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("remote", "add", "origin", url);
        return (repo, await ChangeTestSupport.OpenAsync(repo));
    }

    [Fact]
    public async Task An_unreachable_remote_fails_with_git_s_message_and_does_not_hang()
    {
        var (repo, open) = await WithRemoteUrlAsync($"http://127.0.0.1:{ClosedPort()}/repo.git");
        using var _ = repo;
        repo.Run("config", "branch.main.remote", "origin");
        repo.Run("config", "branch.main.merge", "refs/heads/main");

        var fetch = await RunAsync(open, SyncKind.Fetch, Guard);
        var pull = await RunAsync(open, SyncKind.Pull, Guard);
        var push = await RunAsync(open, SyncKind.Push, Guard);

        foreach (var outcome in new[] { fetch, pull, push })
        {
            Assert.Equal(SyncOutcomeKind.Failed, outcome.Kind);
            Assert.Contains("127.0.0.1", outcome.Message);
        }
    }

    [Fact]
    public async Task A_remote_that_needs_a_sign_in_ends_with_git_s_message_without_waiting_for_a_terminal_and_the_message_hides_the_URL_s_user_info()
    {
        using var server = new SignInRequiredServer();
        var (repo, open) = await WithRemoteUrlAsync($"http://user:token@127.0.0.1:{server.Port}/repo.git");
        using var _ = repo;

        var anonymous = await RunAsync(open, SyncKind.Fetch, Guard);
        repo.Run("remote", "set-url", "origin", $"http://127.0.0.1:{server.Port}/repo.git");
        var asking = await RunAsync(open, SyncKind.Fetch, Guard);

        Assert.Equal(SyncOutcomeKind.Failed, anonymous.Kind);
        Assert.DoesNotContain("token", anonymous.Message);
        Assert.DoesNotContain("user:", anonymous.Message);
        Assert.Equal(SyncOutcomeKind.Failed, asking.Kind);
        Assert.Contains("terminal prompts disabled", asking.Message);
    }

    [Theory]
    [InlineData("fatal: unable to access 'https://user:secret@example.com/a/b.git/': failed", "fatal: unable to access 'https://example.com/a/b.git/': failed")]
    [InlineData("To ssh://git@host:2222/repo.git", "To ssh://host:2222/repo.git")]
    [InlineData("https://u:p@ss@host/x and http://t@h/y", "https://host/x and http://h/y")]
    [InlineData("a plain https://example.com/x.git and git@github.com:o/r.git", "a plain https://example.com/x.git and git@github.com:o/r.git")]
    [InlineData("", "")]
    public void The_user_info_of_a_URL_is_removed_from_any_text(string text, string expected)
    {
        Assert.Equal(expected, UrlRedactor.Redact(text));
    }

    private sealed class RecordingRunner : ProcessRunner
    {
        public List<ProcessRequest> Requests { get; } = [];

        public override Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
        {
            lock (Requests)
            {
                Requests.Add(request);
            }

            return base.RunStreamingAsync(request, consumeOutput, cancellationToken);
        }
    }

    [Fact]
    public async Task Network_commands_run_in_the_user_s_environment_without_an_askpass_or_SSH_override()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        var runner = new RecordingRunner();
        var (open, result) = await OpenRepository.OpenAsync(new GitClient(repo.Client.GitPath, runner, repo.BaseEnvironment()), repo.Path);
        Assert.True(result.Opened);
        repo.Commit("two");

        await RunAsync(open!, SyncKind.Fetch, Guard);
        await RunAsync(open!, SyncKind.Pull, Guard);
        await RunAsync(open!, SyncKind.Push, Guard);

        var network = runner.Requests.Where(request => request.Arguments.Any(argument => argument is "fetch" or "push")).ToList();
        Assert.NotEmpty(network);
        foreach (var request in network)
        {
            Assert.Null(request.Input);
            var names = (request.Environment ?? new Dictionary<string, string>()).Keys;
            Assert.DoesNotContain(names, name => name.Contains("ASKPASS", StringComparison.OrdinalIgnoreCase) || name is "GIT_SSH" or "GIT_SSH_COMMAND" or "GCM_INTERACTIVE");
        }
    }

    private static async Task WaitForFileAsync(string path)
    {
        var guard = Guard;
        while (!File.Exists(path))
        {
            await Task.Delay(20, guard);
        }
    }

    [Fact]
    public async Task Cancelling_a_slow_fetch_ends_git_and_a_later_fetch_works()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        var marker = repo.Sibling("upload-pack-started");
        repo.Run("config", "remote.origin.uploadpack", $"touch '{RemoteTestSupport.ForShell(marker)}'; sleep 60; git-upload-pack");
        var open = await ChangeTestSupport.OpenAsync(repo);
        using var cancel = new CancellationTokenSource();

        var running = RunAsync(open, SyncKind.Fetch, cancel.Token);
        await WaitForFileAsync(marker);
        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => running);

        repo.Run("config", "--unset", "remote.origin.uploadpack");
        var later = await RunAsync(open, SyncKind.Fetch, Guard);
        Assert.True(later.Kind is SyncOutcomeKind.Done or SyncOutcomeKind.UpToDate, later.Message);
    }

    [Fact]
    public async Task Cancelling_a_push_that_waits_in_a_pre_push_hook_ends_the_hook_and_pushes_nothing()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var remote = RemoteTestSupport.AddRemote(repo);
        repo.Run("push", "-q", "-u", "origin", "main");
        repo.Commit("two");
        var marker = repo.Sibling("hook-started");
        var hook = Path.Combine(repo.Path, ".git", "hooks", "pre-push");
        RemoteTestSupport.WriteHook(Path.Combine(repo.Path, ".git"), "pre-push", $"touch '{RemoteTestSupport.ForShell(marker)}'\nsleep 60");
        var open = await ChangeTestSupport.OpenAsync(repo);
        using var cancel = new CancellationTokenSource();

        var running = RunAsync(open, SyncKind.Push, cancel.Token);
        await WaitForFileAsync(marker);
        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => running);

        Assert.Equal(first, repo.RunIn(remote, "rev-parse", "refs/heads/main"));
        File.Delete(hook);
        Assert.Equal(SyncOutcomeKind.Done, (await RunAsync(open, SyncKind.Push, Guard)).Kind);
    }
}
