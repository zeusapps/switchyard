using System.Diagnostics;
using System.IO.Pipes;
using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.Logging.Abstractions;
using ZeusApps.Git.Desktop;

namespace ZeusApps.Git.Tests;

public sealed class SingleInstanceTests
{
    [Fact]
    public void The_pipe_is_created_for_the_current_user_only()
    {
        // Another user cannot be simulated, so this checks the option that the pipe is created and connected with.
        Assert.True(SingleInstance.Options.HasFlag(PipeOptions.CurrentUserOnly));
        Assert.True(SingleInstance.ServerOptions.HasFlag(PipeOptions.CurrentUserOnly));

        // Only the server gets this flag. On Unix it stops a second server from taking over the running copy's socket.
        Assert.True(SingleInstance.ServerOptions.HasFlag(PipeOptions.FirstPipeInstance));
        Assert.False(SingleInstance.Options.HasFlag(PipeOptions.FirstPipeInstance));
    }

    [Fact]
    public void The_pipe_name_follows_the_resolved_data_folder()
    {
        using var folder = new TempFolder();
        var name = SingleInstance.PipeName(folder.Path);

        Assert.Equal(name, SingleInstance.PipeName(folder.Path + Path.DirectorySeparatorChar));
        Assert.Equal(name, SingleInstance.PipeName(Path.Combine(folder.Path, "a", "..")));
        Assert.NotEqual(name, SingleInstance.PipeName(Path.Combine(folder.Path, "other")));
    }

    [Fact]
    public async Task A_second_copy_hands_its_folder_to_the_owner_which_keeps_serving()
    {
        var name = SingleInstance.PipeName(Path.Combine(Path.GetTempPath(), "switchyard-tests", Guid.NewGuid().ToString("N")));
        var received = new List<string?>();
        var seen = new SemaphoreSlim(0);
        await using var owner = SingleInstance.TryOwn(name)!;
        owner.Listen(NullLogger.Instance, path =>
        {
            lock (received)
            {
                received.Add(path);
            }

            seen.Release();
            return Task.CompletedTask;
        });

        Assert.Null(SingleInstance.TryOwn(name));

        var greeted = 0;
        await Hand(name, "/some/folder", id => greeted = id);
        await seen.WaitAsync(TimeSpan.FromSeconds(30));
        await Hand(name, null);
        await seen.WaitAsync(TimeSpan.FromSeconds(30));

        Assert.Equal(Environment.ProcessId, greeted);
        Assert.Equal(["/some/folder", null], received);
    }

    [Fact]
    public async Task A_broken_or_partial_message_is_ignored_and_the_next_one_is_served()
    {
        var name = SingleInstance.PipeName(Path.Combine(Path.GetTempPath(), "switchyard-tests", Guid.NewGuid().ToString("N")));
        var received = new List<string?>();
        var seen = new SemaphoreSlim(0);
        await using var owner = SingleInstance.TryOwn(name)!;
        owner.Listen(NullLogger.Instance, path =>
        {
            lock (received)
            {
                received.Add(path);
            }

            seen.Release();
            return Task.CompletedTask;
        });

        await SendRaw(name, BitConverter.GetBytes(1_000_000)); // a length that is not accepted
        await SendRaw(name, BitConverter.GetBytes(10)[..2]); // ends in the middle of the length
        await SendRaw(name, [.. BitConverter.GetBytes(10), 1, 2]); // ends in the middle of the text
        await Hand(name, "/after");
        await seen.WaitAsync(TimeSpan.FromSeconds(30));

        Assert.Equal(["/after"], received);
    }

    [Fact]
    public async Task A_sender_that_leaves_before_the_greeting_does_not_stop_the_next_one_being_served()
    {
        var name = SingleInstance.PipeName(Path.Combine(Path.GetTempPath(), "switchyard-tests", Guid.NewGuid().ToString("N")));
        var received = new List<string?>();
        var seen = new SemaphoreSlim(0);
        await using var owner = SingleInstance.TryOwn(name)!;
        owner.Listen(NullLogger.Instance, path =>
        {
            lock (received)
            {
                received.Add(path);
            }

            seen.Release();
            return Task.CompletedTask;
        });

        for (var left = 0; left < 3; left++)
        {
            await using var client = new NamedPipeClientStream(".", name, PipeDirection.InOut, SingleInstance.Options);
            await client.ConnectAsync(30_000); // and is disposed at once, without reading the greeting
        }

        await Hand(name, "/after");
        await seen.WaitAsync(TimeSpan.FromSeconds(30));

        Assert.Equal(["/after"], received);
    }

    [Fact]
    public async Task A_second_copy_that_connects_while_the_owner_handles_a_message_is_served_next()
    {
        // On Unix the connection is accepted by the socket before the owner listens again; it must not be dropped.
        var name = SingleInstance.PipeName(Path.Combine(Path.GetTempPath(), "switchyard-tests", Guid.NewGuid().ToString("N")));
        var received = new List<string?>();
        var seen = new SemaphoreSlim(0);
        var entered = new TaskCompletionSource();
        var release = new TaskCompletionSource();
        await using var owner = SingleInstance.TryOwn(name)!;
        owner.Listen(NullLogger.Instance, async path =>
        {
            lock (received)
            {
                received.Add(path);
            }

            entered.TrySetResult();
            seen.Release();
            await release.Task;
        });

        await Hand(name, "/first");
        await entered.Task.WaitAsync(TimeSpan.FromSeconds(30));
        var later = Hand(name, "/second");
        await Task.Delay(500); // lets the second copy connect while the owner is still busy; it only orders the steps
        release.SetResult();
        await later.WaitAsync(TimeSpan.FromSeconds(30));
        await seen.WaitAsync(TimeSpan.FromSeconds(30));
        await seen.WaitAsync(TimeSpan.FromSeconds(30));

        Assert.Equal(["/first", "/second"], received);
    }

    [Fact]
    public void Options_may_include_one_folder_in_any_position()
    {
        var first = StartupOptions.Parse(["repo", "--data-dir", "x"]);
        var last = StartupOptions.Parse(["--no-window", "--data-dir", "x", "../repo"]);

        Assert.Null(first.Error);
        Assert.Equal("repo", first.Folder);
        Assert.Equal("x", first.DataDirectory);
        Assert.Null(last.Error);
        Assert.Equal("../repo", last.Folder);
        Assert.Null(StartupOptions.Parse([]).Folder);
    }

    [Fact]
    public void A_second_folder_is_an_error()
    {
        Assert.NotNull(StartupOptions.Parse(["one", "two"]).Error);
        Assert.NotNull(StartupOptions.Parse(["one", "--no-window", "two"]).Error);
    }

    [Fact]
    public async Task A_second_start_with_the_same_data_folder_hands_over_the_folder_and_exits_0_and_another_data_folder_runs_separately()
    {
        using var repo = new GitTestRepo();
        repo.Run("commit", "--allow-empty", "-q", "-m", "first");
        using var data = new TempFolder();
        using var otherData = new TempFolder();
        var environment = repo.BaseEnvironment();
        using var first = Start(data.Path, null, null, environment);
        Process? second = null;
        Process? separate = null;
        try
        {
            using var guard = new CancellationTokenSource(TimeSpan.FromSeconds(90));
            var address = (await first.StandardOutput.ReadLineAsync(guard.Token))!;
            using var client = new HttpClient(new SocketsHttpHandler { UseCookies = false, AllowAutoRedirect = false });
            var signIn = await client.GetAsync(address, guard.Token);
            var cookie = signIn.Headers.GetValues("Set-Cookie").Single().Split(';')[0];
            Assert.Empty(await Tabs(client, address, cookie, guard.Token));

            // A relative folder is resolved against the folder the second copy was started in.
            second = Start(data.Path, "repo", Path.GetDirectoryName(repo.Path), environment);
            await second.WaitForExitAsync(guard.Token);
            Assert.Equal(0, second.ExitCode);

            IReadOnlyList<string> names;
            do
            {
                await Task.Delay(100, guard.Token);
                names = await Tabs(client, address, cookie, guard.Token);
            }
            while (names.Count == 0);
            Assert.Equal(["repo"], names);

            separate = Start(otherData.Path, null, null, environment);
            var otherAddress = await separate.StandardOutput.ReadLineAsync(guard.Token);
            Assert.NotNull(otherAddress);
            Assert.NotEqual(new Uri(address).Port, new Uri(otherAddress).Port);
            Assert.False(separate.HasExited);
        }
        finally
        {
            foreach (var process in new[] { first, second, separate })
            {
                if (process is { HasExited: false })
                {
                    process.Kill(entireProcessTree: true);
                }
            }

            second?.Dispose();
            separate?.Dispose();
        }
    }

    private static Task Hand(string name, string? folder, Action<int>? allowForeground = null) =>
        SingleInstance.HandOverAsync(name, folder, allowForeground, TimeSpan.FromSeconds(30), TimeSpan.FromSeconds(30));

    private static async Task SendRaw(string name, byte[] bytes)
    {
        await using var client = new NamedPipeClientStream(".", name, PipeDirection.InOut, SingleInstance.Options);
        await client.ConnectAsync(30_000);
        await client.ReadExactlyAsync(new byte[sizeof(int)]);
        await client.WriteAsync(bytes);
        await client.FlushAsync();
    }

    private static async Task<IReadOnlyList<string>> Tabs(HttpClient client, string connectAddress, string cookie, CancellationToken cancellationToken)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, new Uri(new Uri(connectAddress), "/api/repositories"));
        request.Headers.Add("Cookie", cookie);
        using var response = await client.SendAsync(request, cancellationToken);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var list = await response.Content.ReadFromJsonAsync<TabList>(cancellationToken);
        return [.. list!.Tabs.Select(tab => tab.Name)];
    }

    private static Process Start(string dataFolder, string? folder, string? workingFolder, IReadOnlyDictionary<string, string> environment)
    {
        var executable = Path.Combine(AppContext.BaseDirectory, OperatingSystem.IsWindows() ? "switchyard.exe" : "switchyard");
        var start = new ProcessStartInfo(executable, ["--no-window", "--data-dir", dataFolder])
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        if (folder is not null)
        {
            start.ArgumentList.Add(folder);
        }

        if (workingFolder is not null)
        {
            start.WorkingDirectory = workingFolder;
        }

        foreach (var (name, value) in environment)
        {
            start.Environment[name] = value;
        }

        return Process.Start(start)!;
    }

    private sealed record TabList(List<TabItem> Tabs);

    private sealed record TabItem(string Name);
}
