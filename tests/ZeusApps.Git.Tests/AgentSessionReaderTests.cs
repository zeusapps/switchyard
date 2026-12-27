using System.Diagnostics;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Agents;

namespace ZeusApps.Git.Tests;

internal sealed class WindowsFactAttribute : FactAttribute
{
    public WindowsFactAttribute() => Skip = OperatingSystem.IsWindows() ? null : "Bell Tower is searched for only where it runs, which is Windows.";
}

public sealed class AgentSessionReaderTests : IDisposable
{
    private readonly TempFolder temp = new();

    public void Dispose() => temp.Dispose();

    private FakeBellTower Fake(string folder = "fake") => new(temp.File(folder));

    private string Worktree(string name) => temp.File(name);

    private static async Task<IReadOnlyList<AgentSession>> ReadAsync(BellTowerEnvironment environment)
    {
        using var reader = new AgentSessionReader(environment);
        return await reader.ReadAsync();
    }

    private static async Task<T> WaitFor<T>(Func<T?> value) where T : class
    {
        using var stop = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        while (true)
        {
            if (value() is { } found)
            {
                return found;
            }

            await Task.Delay(20, stop.Token);
        }
    }

    [Fact]
    public async Task Both_clients_and_the_fields_that_the_app_shows_are_read()
    {
        var fake = Fake();
        fake.Print(
            FakeBellTower.Entry("codex:one", Worktree("a"), "working", null, manualName: "login fix", nativeTitle: "title"),
            // Bell Tower's own name wins: it can be the change or the work, which no other field holds.
            FakeBellTower.Entry("codex:four", Worktree("d"), "idle", name: "add-search", defaultName: "shop"),
            FakeBellTower.Entry("claude:two", Worktree("b"), "idle", "Permission", nativeTitle: "a title"),
            FakeBellTower.Entry("other:three", Worktree("c"), "background work", defaultName: "shop"));

        var sessions = await ReadAsync(fake.Named);

        Assert.Equal(
            [
                new AgentSession("codex", Worktree("a"), "login fix", "working", null),
                new AgentSession("codex", Worktree("d"), "add-search", "idle", null),
                new AgentSession("claude", Worktree("b"), "a title", "idle", "permission"),
                new AgentSession("other", Worktree("c"), "shop", "background work", null),
            ],
            sessions);
        Assert.EndsWith(" list", Assert.Single(fake.Runs));
    }

    [Fact]
    public async Task Unknown_fields_are_ignored_an_entry_without_a_folder_or_key_is_left_out_and_an_unknown_activity_is_kept()
    {
        var fake = Fake();
        fake.Print(
            new { key = "codex:no-folder", activity = "working" },
            new { activity = "working", checkout = Worktree("a") },
            new { key = "codex:relative", checkout = "somewhere" },
            new { key = "claude:new", checkout = Worktree("a"), activity = "pondering", somethingNew = new[] { 1 } });

        var session = Assert.Single(await ReadAsync(fake.Named));

        Assert.Equal(new AgentSession("claude", Worktree("a"), "Session", "pondering", null), session);
    }

    [Theory]
    [InlineData("not JSON at all")]
    [InlineData("{\"key\":\"codex:one\"}")]
    public async Task Output_that_is_not_a_list_is_an_empty_list(string output)
    {
        var fake = Fake();
        fake.PrintText(output);

        Assert.Empty(await ReadAsync(fake.Named));
    }

    [Fact]
    public async Task A_command_that_fails_and_a_program_that_is_not_there_give_an_empty_list()
    {
        var fake = Fake();
        fake.Print(FakeBellTower.Entry("codex:one", Worktree("a")));
        fake.Fail();

        Assert.Empty(await ReadAsync(fake.Named));
        Assert.Empty(await ReadAsync(FakeBellTower.Nothing() with { Program = () => temp.File("no-such-program") }));
        Assert.Empty(await ReadAsync(FakeBellTower.Nothing()));
    }

    [Fact]
    public async Task A_command_that_hangs_is_ended_at_the_limit()
    {
        var fake = Fake();
        fake.Hold();
        var time = new FakeTimeProvider();
        using var reader = new AgentSessionReader(fake.Named, time: time);

        var read = reader.ReadAsync();
        var run = await WaitFor(() => fake.Runs.FirstOrDefault());
        time.Advance(AgentSessionReader.Limit);

        Assert.Empty(await read.WaitAsync(TimeSpan.FromSeconds(30)));
        var id = int.Parse(run.Split(' ')[0]);
        Assert.Throws<ArgumentException>(() => Process.GetProcessById(id));
    }

    [Fact]
    public async Task Reads_asked_at_once_run_one_program_and_the_answer_is_kept_for_a_few_seconds()
    {
        var fake = Fake();
        fake.Print(FakeBellTower.Entry("codex:one", Worktree("a")));
        fake.Hold();
        var time = new FakeTimeProvider();
        using var reader = new AgentSessionReader(fake.Named, time: time);

        var first = reader.ReadAsync();
        var second = reader.ReadAsync();
        await WaitFor(() => fake.Runs.FirstOrDefault());
        fake.Release();
        Assert.Single(await first);
        Assert.Single(await second);
        Assert.Single(await reader.ReadAsync());
        Assert.Single(fake.Runs);

        // The session ends: after the keep the program runs again.
        fake.Print();
        time.Advance(AgentSessionReader.Keep);
        Assert.Empty(await reader.ReadAsync());
        Assert.Equal(2, fake.Runs.Count);
    }

    [Fact]
    public void A_session_belongs_to_the_nearest_worktree_at_or_above_its_folder()
    {
        var main = Worktree("main");
        var nested = Path.Combine(main, "nested");
        AgentSession At(string folder) => new("codex", folder, "s", "idle", null);

        var found = AgentSessionReader.ByWorktree(
            [At(Path.Combine(main, "src")), At(Path.Combine(nested, "src") + Path.DirectorySeparatorChar), At(Worktree("main-other")), At(temp.Path)],
            [main, nested]);

        Assert.Equal(2, found.Count);
        Assert.Equal(Path.Combine(main, "src"), Assert.Single(found[main]).Folder);
        Assert.Single(found[nested]);
        if (OperatingSystem.IsWindows())
        {
            Assert.Single(AgentSessionReader.ByWorktree([At(main.ToUpperInvariant().Replace('\\', '/'))], [main]));
        }
    }

    [WindowsFact]
    public async Task The_program_is_found_on_the_path_then_in_its_usual_folder_then_beside_a_running_process()
    {
        var onPath = Fake("on-path");
        var usual = new FakeBellTower(Path.Combine(temp.File("local"), "Programs", "ZeusApps.BellTower"));
        var root = Fake("elsewhere");
        var version = new FakeBellTower(Path.Combine(root.Folder, "versions", "1.0.0"));

        // Only processes of this test's own folder are looked at, so the user's running Bell Tower is not one of them.
        var environment = FakeBellTower.Nothing() with
        {
            LocalApplicationFolder = () => temp.File("local"),
            RunningPrograms = () => new BellTowerEnvironment().RunningPrograms().Where(path => path.StartsWith(temp.Path, StringComparison.OrdinalIgnoreCase)),
        };

        var start = new ProcessStartInfo(version.Program, "tray") { UseShellExecute = false, CreateNoWindow = true };
        using var tray = Process.Start(start)!;
        try
        {
            await WaitFor(() => version.Runs.FirstOrDefault());

            var all = environment with { Path = environment.Path with { PathVariable = () => onPath.Folder } };
            Assert.Equal(onPath.Program, (await BellTowerLocator.FindAsync(all))?.Path, ignoreCase: true);
            Assert.Equal(usual.Program, (await BellTowerLocator.FindAsync(environment))?.Path, ignoreCase: true);

            // The running program is a version's file: the launcher at the top is the answer.
            var running = environment with { LocalApplicationFolder = () => string.Empty };
            Assert.Equal(root.Program, (await BellTowerLocator.FindAsync(running))?.Path, ignoreCase: true);

            // Without a launcher at the top, a version's file is never run.
            File.Delete(root.Program);
            Assert.Null(await BellTowerLocator.FindAsync(running));
        }
        finally
        {
            tray.Kill();
            await tray.WaitForExitAsync();
        }
    }

    [Fact]
    public async Task Nothing_is_searched_for_where_Bell_Tower_does_not_run()
    {
        var fake = Fake();
        var environment = FakeBellTower.Nothing(HostPlatform.MacOS) with { Supported = false };
        environment = environment with { Path = environment.Path with { PathVariable = () => fake.Folder } };

        Assert.Null(await BellTowerLocator.FindAsync(environment));
    }
}
