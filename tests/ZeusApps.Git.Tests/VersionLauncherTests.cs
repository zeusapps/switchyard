using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Tests;

public sealed class VersionLauncherTests
{
    private static readonly DateTimeOffset Start = new(2026, 12, 20, 9, 0, 0, TimeSpan.Zero);

    private static VersionLauncher Launcher(FakeInstallation install, FakeTimeProvider? time = null) =>
        new(install.Open(), time ?? new FakeTimeProvider(Start));

    /// <summary>Moves the clock forward in small steps until the task is done, as the real clock would run out while the test waits.</summary>
    private static async Task<T> WithTimePassing<T>(Task<T> task, FakeTimeProvider time)
    {
        while (!task.IsCompleted)
        {
            time.Advance(TimeSpan.FromSeconds(10));
            await Task.WhenAny(task, Task.Delay(20));
        }

        return await task;
    }

    [Fact]
    public async Task The_selected_version_gets_the_arguments_and_its_exit_code_is_returned()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "7");
        install.Select(new VersionSelection("0.1.0"));

        var code = await Launcher(install).RunAsync(["some folder", "--data-dir", "x"]);

        Assert.Equal(7, code);
        Assert.Equal(["0.1.0|some folder --data-dir x"], install.Started());
    }

    [Fact]
    public async Task Every_version_that_is_started_gets_the_start_folder()
    {
        using var install = new FakeInstallation();
        using var start = new TempFolder();
        var seen = start.File("seen.txt");
        install.AddVersion("0.1.0", "where", seen);
        install.AddVersion("0.1.1", "where", seen);
        // The new version ends without its marker, so the launcher starts a second one.
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));

        var launcher = new VersionLauncher(install.Open(), new FakeTimeProvider(Start)) { StartFolder = start.Path };
        Assert.Equal(0, await launcher.RunAsync([]));

        var folders = File.ReadAllLines(seen);
        Assert.Equal(2, folders.Length);
        // macOS names a temporary folder by a link and by its target; the folder's own name is the same.
        Assert.All(folders, folder => Assert.Equal(Path.GetFileName(start.Path), Path.GetFileName(folder)));
    }

    [Fact]
    public async Task A_version_that_is_not_pending_starts_without_waiting_for_a_marker()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));

        Assert.Equal(0, await Launcher(install).RunAsync([]));

        Assert.False(File.Exists(install.Open().OutcomePath));
    }

    [Fact]
    public async Task A_pending_version_that_writes_its_marker_is_kept_and_pending_is_cleared()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.AddVersion("0.1.1", "mark-hold", install.Hold);
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();

        var run = Launcher(install).RunAsync([]);
        while (installation.Selection().Pending is not null)
        {
            await Task.Delay(20);
        }

        Assert.Equal(new VersionSelection("0.1.1", "0.1.0"), installation.Selection());
        File.WriteAllBytes(install.Hold, []);
        Assert.Equal(0, await run);
        Assert.Equal(["0.1.1|"], install.Started());
        Assert.False(File.Exists(installation.OutcomePath));
    }

    [Fact]
    public async Task A_pending_version_that_exits_early_is_undone_and_the_previous_one_starts()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        install.AddVersion("0.1.1", "exit", "3");
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();

        var code = await Launcher(install).RunAsync(["folder"]);

        Assert.Equal(5, code);
        Assert.Equal(["0.1.1|folder", "0.1.0|folder"], install.Started());
        Assert.Equal(new VersionSelection("0.1.0"), installation.Selection());
        var outcome = installation.TakeOutcome()!;
        Assert.Equal(("0.1.1", "exited", 3), (outcome.Version, outcome.Reason, outcome.ExitCode));
    }

    [Fact]
    public async Task A_pending_version_that_does_not_start_in_the_limit_is_stopped_and_undone()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        install.AddVersion("0.1.1", "hang");
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();
        var time = new FakeTimeProvider(Start);

        var run = Launcher(install, time).RunAsync([]);
        // The limit starts to run out only after the fake version has really started, so the test does not depend on how fast a process starts.
        while (install.Started().Length == 0)
        {
            await Task.Delay(20);
        }

        var code = await WithTimePassing(run, time);

        Assert.Equal(5, code);
        Assert.Equal(["0.1.1|", "0.1.0|"], install.Started());
        Assert.Equal(new VersionSelection("0.1.0"), installation.Selection());
        var outcome = installation.TakeOutcome()!;
        Assert.Equal(("0.1.1", "timeout"), (outcome.Version, outcome.Reason));
        Assert.True(outcome.At >= Start + VersionLauncher.StartLimit);
    }

    [Fact]
    public async Task The_clock_has_not_run_out_before_the_limit_so_a_slow_start_is_still_waited_for()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        install.AddVersion("0.1.1", "hold", install.Hold);
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var time = new FakeTimeProvider(Start);

        var run = Launcher(install, time).RunAsync([]);
        while (install.Started().Length == 0)
        {
            await Task.Delay(20);
        }

        time.Advance(VersionLauncher.StartLimit - TimeSpan.FromSeconds(1));
        await Task.Delay(200);

        Assert.False(run.IsCompleted);
        Assert.Equal(["0.1.1|"], install.Started());
        File.WriteAllBytes(install.Hold, []);
        File.WriteAllBytes(install.Open().StartedMarker("0.1.1"), []);
        Assert.Equal(0, await run);
        Assert.Equal("0.1.1", install.Open().Selection().Version);
    }

    [Fact]
    public async Task Without_a_previous_version_a_failed_start_is_reported_and_recorded()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.1", "exit", "3");
        install.Select(new VersionSelection("0.1.1", null, "0.1.1"));

        var error = await Assert.ThrowsAsync<InvalidOperationException>(() => Launcher(install).RunAsync([]));

        Assert.Contains("0.1.1", error.Message);
        Assert.Equal("0.1.1", install.Open().TakeOutcome()!.Version);
    }

    [Fact]
    public async Task A_pending_version_whose_program_cannot_be_started_is_undone_like_one_that_exits_early()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        install.AddBrokenVersion("0.1.1");
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();

        var code = await Launcher(install).RunAsync(["folder"]);

        Assert.Equal(5, code);
        Assert.Equal(["0.1.0|folder"], install.Started());
        Assert.Equal(new VersionSelection("0.1.0"), installation.Selection());
        Assert.Equal("could not start", installation.TakeOutcome()!.Reason);
    }

    [Theory]
    [InlineData("switchyard.exe")]
    [InlineData("release.json")]
    public async Task A_pending_version_whose_program_or_description_is_gone_is_undone_like_one_that_cannot_start(string missing)
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        var broken = install.AddVersion("0.1.1", "exit", "7");
        File.Delete(Path.Combine(broken, missing == "switchyard.exe" ? ReleaseContract.ExecutableName : "release.json"));
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();

        var code = await Launcher(install).RunAsync(["folder"]);

        Assert.Equal(5, code);
        Assert.Equal(["0.1.0|folder"], install.Started());
        Assert.Equal(new VersionSelection("0.1.0"), installation.Selection());
        Assert.Equal("could not start", installation.TakeOutcome()!.Reason);
    }

    [Fact]
    public async Task A_pending_version_that_hands_over_to_a_running_window_stays_pending_and_is_not_undone()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", "5");
        install.AddVersion("0.1.1", "exit", VersionLauncher.HandedOverExitCode.ToString());
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();

        var code = await Launcher(install).RunAsync(["folder"]);

        Assert.Equal(0, code);
        Assert.Equal(["0.1.1|folder"], install.Started());
        Assert.Equal(new VersionSelection("0.1.1", "0.1.0", "0.1.1"), installation.Selection());
        Assert.False(File.Exists(installation.OutcomePath));
        Assert.True(Directory.Exists(Path.Combine(install.Root, "versions", "0.1.1")));
    }

    [Fact]
    public async Task A_version_that_is_not_pending_hands_over_with_exit_code_0()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit", VersionLauncher.HandedOverExitCode.ToString());
        install.Select(new VersionSelection("0.1.0"));

        Assert.Equal(0, await Launcher(install).RunAsync([]));
    }

    [Fact]
    public async Task A_second_start_does_not_erase_the_marker_that_the_first_start_waits_for()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.AddVersion("0.1.1", "hold", install.Hold);
        install.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        var installation = install.Open();
        // The first start's version already wrote its marker when the second launcher begins.
        File.WriteAllBytes(installation.StartedMarker("0.1.1"), []);

        var second = Launcher(install).RunAsync([]);
        while (installation.Selection().Pending is not null)
        {
            await Task.Delay(20);
        }

        Assert.True(File.Exists(installation.StartedMarker("0.1.1")));
        File.WriteAllBytes(install.Hold, []);
        await second;
    }

    [Fact]
    public void Selecting_a_version_as_pending_removes_its_old_marker_and_nothing_else_does()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.AddVersion("0.1.1", "exit");
        var installation = install.Open();
        installation.Select(new VersionSelection("0.1.0"));
        File.WriteAllBytes(installation.StartedMarker("0.1.1"), []);

        installation.Select(new VersionSelection("0.1.0", null, null));
        Assert.True(File.Exists(installation.StartedMarker("0.1.1")));

        installation.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        Assert.False(File.Exists(installation.StartedMarker("0.1.1")));
    }

    [Fact]
    public async Task After_a_process_is_waited_for_before_the_version_starts_and_the_argument_is_not_passed_on()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var waited = new List<int>();
        var launcher = new VersionLauncher(install.Open(), new FakeTimeProvider(Start))
        {
            WaitForProcess = (pid, _) =>
            {
                waited.Add(pid);
                Assert.Empty(install.Started());
                return Task.CompletedTask;
            },
        };

        await launcher.RunAsync(["--after", "4242", "--data-dir", "x"]);

        Assert.Equal([4242], waited);
        Assert.Equal(["0.1.0|--data-dir x"], install.Started());
    }

    [Fact]
    public async Task A_process_that_does_not_end_is_waited_for_at_most_thirty_seconds()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var time = new FakeTimeProvider(Start);
        var waiting = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var launcher = new VersionLauncher(install.Open(), time)
        {
            WaitForProcess = (_, token) =>
            {
                waiting.SetResult();
                return Task.Delay(Timeout.Infinite, token);
            },
        };

        var run = launcher.RunAsync(["--after", "4242"]);
        await waiting.Task;
        Assert.Empty(install.Started());
        time.Advance(VersionLauncher.AfterLimit);

        Assert.Equal(0, await run);
        Assert.Equal(["0.1.0|"], install.Started());
    }

    [Fact]
    public void A_staged_version_is_moved_in_and_selected_as_pending_with_the_running_version_as_previous()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var staged = Path.Combine(install.Root, "updates", "0.1.1", "staging");
        Directory.CreateDirectory(staged);
        File.Copy(Path.Combine(install.Root, "versions", "0.1.0", "switchyard.exe"), Path.Combine(staged, "switchyard.exe"));
        FakeInstallation.WriteContract(staged, "0.1.1");
        var installation = install.Open();

        installation.InstallStaged(staged, "0.1.1", "0.1.0");

        Assert.Equal(new VersionSelection("0.1.1", "0.1.0", "0.1.1"), installation.Selection());
        Assert.False(Directory.Exists(staged));
        Assert.True(File.Exists(Path.Combine(installation.VersionFolder("0.1.1"), "release.json")));
    }

    [Fact]
    public void A_staged_version_that_cannot_be_selected_is_not_left_in_versions()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var staged = Path.Combine(install.Root, "updates", "0.1.1", "staging");
        Directory.CreateDirectory(staged);
        File.WriteAllText(Path.Combine(staged, "release.json"), "{}");
        var installation = install.Open();

        Assert.ThrowsAny<Exception>(() => installation.InstallStaged(staged, "0.1.1", "0.1.0"));

        Assert.Equal(new VersionSelection("0.1.0"), installation.Selection());
        Assert.False(Directory.Exists(installation.VersionFolder("0.1.1")));
    }

    [Fact]
    public async Task Cleanup_keeps_the_selected_and_previous_versions_and_removes_older_ones()
    {
        using var install = new FakeInstallation();
        foreach (var version in new[] { "0.1.0", "0.1.1", "0.1.2" })
        {
            install.AddVersion(version, "exit");
        }

        install.Select(new VersionSelection("0.1.2", "0.1.1"));

        await Launcher(install).RunAsync([]);

        Assert.Equal(["0.1.1", "0.1.2"], Directory.GetDirectories(Path.Combine(install.Root, "versions")).Select(Path.GetFileName).Order());
    }

    [Fact]
    public async Task An_old_version_that_still_runs_is_kept_and_removed_at_a_later_start()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "hold", install.Hold);
        install.Select(new VersionSelection("0.1.0"));
        var running = Launcher(install).RunAsync([]);
        try
        {
            while (install.Started().Length == 0)
            {
                await Task.Delay(20);
            }

            install.AddVersion("0.1.1", "exit");
            install.AddVersion("0.1.2", "exit");
            install.Select(new VersionSelection("0.1.2", "0.1.1"));
            await Launcher(install).RunAsync([]);

            Assert.True(Directory.Exists(Path.Combine(install.Root, "versions", "0.1.0")));
        }
        finally
        {
            File.WriteAllBytes(install.Hold, []);
        }

        await running;
        await Launcher(install).RunAsync([]);

        Assert.False(Directory.Exists(Path.Combine(install.Root, "versions", "0.1.0")));
    }
}
