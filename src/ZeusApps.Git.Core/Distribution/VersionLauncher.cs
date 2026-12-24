using System.ComponentModel;
using System.Diagnostics;

namespace ZeusApps.Git.Distribution;

/// <summary>
/// What the launcher does: starts the selected version with the given arguments and waits for it. A version that was just selected
/// (<see cref="VersionSelection.Pending"/>) has <see cref="StartLimit"/> to write its <c>.started</c> marker; if it exits or runs out of time first,
/// the previous version is selected again and started, and the failure is recorded for it to show.
/// </summary>
public sealed class VersionLauncher(Installation installation, TimeProvider clock)
{
    public static readonly TimeSpan StartLimit = TimeSpan.FromSeconds(60);

    /// <summary>The longest the launcher waits for the process named by <c>--after</c> before it starts the selected version anyway.</summary>
    public static readonly TimeSpan AfterLimit = TimeSpan.FromSeconds(30);

    /// <summary>
    /// What a version exits with when it handed its folder to a window that already runs, and the launcher started it. The launcher
    /// turns it back into 0 and does not take it for a failed start, so a pending update stays pending.
    /// </summary>
    public const int HandedOverExitCode = 75;

    /// <summary>Set to "1" in the environment of every version that this launcher starts, so that the version knows to use <see cref="HandedOverExitCode"/>.</summary>
    public const string LaunchedVariable = "SWITCHYARD_LAUNCHED_BY";

    private static readonly TimeSpan PollInterval = TimeSpan.FromMilliseconds(50);

    public TimeSpan Limit { get; init; } = StartLimit;

    /// <summary>The current folder of every version that is started, or null for the launcher's own.</summary>
    public string? StartFolder { get; init; }

    /// <summary>Waits for a process to end; replaced in tests. The default returns when it ends or does not exist.</summary>
    public Func<int, CancellationToken, Task> WaitForProcess { get; init; } = WaitForProcessAsync;

    public async Task<int> RunAsync(IReadOnlyList<string> arguments, CancellationToken cancellationToken = default)
    {
        arguments = TakeAfter(arguments, out var after);
        if (after is { } pid)
        {
            using var timer = new CancellationTokenSource(AfterLimit, clock);
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken, timer.Token);
            try
            {
                await WaitForProcess(pid, limit.Token);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
            }
        }

        Running? running = null;
        StartFailure? failure = null;
        VersionSelection selection;
        using (new InstallationGate(installation.Root))
        {
            selection = installation.Selection(validate: false);
            try
            {
                running = Start(selection.Version, arguments);
            }
            catch (Exception e) when (IsPending(selection) && e is Win32Exception or IOException or InvalidOperationException or InvalidDataException or System.Text.Json.JsonException)
            {
                // A newly selected version cannot be run at all: its program is damaged, or it or its release.json is missing or invalid
                // (for example removed by a virus scanner). The same as an early exit. A version that is not pending fails with the message.
                failure = new StartFailure("could not start", null);
            }
        }

        if (failure is not null)
        {
            return await FallBackAsync(selection, failure, arguments, cancellationToken);
        }

        using (running)
        {
            if (IsPending(selection))
            {
                failure = await WaitUntilStartedAsync(running!, cancellationToken);
                if (failure is null)
                {
                    using (new InstallationGate(installation.Root))
                    {
                        ClearPending(selection.Version);
                    }
                }
                else
                {
                    running!.Stop();
                    if (failure is { Reason: "exited", ExitCode: HandedOverExitCode })
                    {
                        // The window that already runs took the folder: nothing was wrong with this version, so it stays selected and pending.
                        Cleanup();
                        return 0;
                    }

                    running.Dispose();
                    return await FallBackAsync(selection, failure, arguments, cancellationToken);
                }
            }

            Cleanup();
            return await running!.WaitAsync(cancellationToken);
        }
    }

    private static bool IsPending(VersionSelection selection) => selection.Pending == selection.Version;

    /// <summary>Takes <c>--after &lt;pid&gt;</c> off the front of the arguments: the process that the new start waits for.</summary>
    internal static IReadOnlyList<string> TakeAfter(IReadOnlyList<string> arguments, out int? pid)
    {
        if (arguments.Count >= 2 && arguments[0] == "--after" && int.TryParse(arguments[1], out var value) && value > 0)
        {
            pid = value;
            return [.. arguments.Skip(2)];
        }

        pid = null;
        return arguments;
    }

    private static async Task WaitForProcessAsync(int pid, CancellationToken cancellationToken)
    {
        Process process;
        try
        {
            process = Process.GetProcessById(pid);
        }
        catch (ArgumentException)
        {
            return;
        }

        using (process)
        {
            await process.WaitForExitAsync(cancellationToken);
        }
    }

    /// <summary>Removes old versions under the gate, so that it never runs between an install's move into <c>versions/</c> and its selection. A busy gate means a later start does it.</summary>
    private void Cleanup()
    {
        try
        {
            using (new InstallationGate(installation.Root))
            {
                installation.RemoveOldVersions();
            }
        }
        catch (IOException)
        {
        }
    }

    private async Task<int> FallBackAsync(VersionSelection failed, StartFailure failure, IReadOnlyList<string> arguments, CancellationToken cancellationToken)
    {
        Running previous;
        using (new InstallationGate(installation.Root))
        {
            var now = installation.Selection(validate: false);
            if (now.Version == failed.Version && now.Pending == failed.Version)
            {
                if (failed.Previous is null)
                {
                    installation.RecordOutcome(new UpdateOutcome(failed.Version, failure.Reason, failure.ExitCode, clock.GetUtcNow()));
                    throw new InvalidOperationException($"Version {failed.Version} did not start, and there is no earlier version to start instead.");
                }

                installation.Select(new VersionSelection(failed.Previous));
                installation.RecordOutcome(new UpdateOutcome(failed.Version, failure.Reason, failure.ExitCode, clock.GetUtcNow()));
            }

            previous = Start(installation.Selection().Version, arguments);
        }

        using (previous)
        {
            Cleanup();
            return await previous.WaitAsync(cancellationToken);
        }
    }

    private void ClearPending(string version)
    {
        var now = installation.Selection();
        if (now.Version == version && now.Pending == version)
        {
            installation.Select(now with { Pending = null });
        }
    }

    private Running Start(string version, IReadOnlyList<string> arguments)
    {
        var lease = installation.Lease(version);
        try
        {
            var payload = installation.Payload(version);
            var start = new ProcessStartInfo(Path.Combine(payload, ReleaseContract.ExecutableName)) { UseShellExecute = false };
            start.Environment[LaunchedVariable] = "1";
            if (Directory.Exists(StartFolder))
            {
                start.WorkingDirectory = StartFolder;
            }

            foreach (var argument in arguments)
            {
                start.ArgumentList.Add(argument);
            }

            var process = Process.Start(start) ?? throw new IOException("Switchyard " + version + " could not be started.");
            return new Running(version, process, lease);
        }
        catch
        {
            lease.Dispose();
            throw;
        }
    }

    /// <summary>Null when the marker appeared; otherwise how the start failed.</summary>
    private async Task<StartFailure?> WaitUntilStartedAsync(Running running, CancellationToken cancellationToken)
    {
        var marker = installation.StartedMarker(running.Version);
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        var exited = running.Process.WaitForExitAsync(stop.Token);
        var timedOut = Task.Delay(Limit, clock, stop.Token);
        var seen = PollAsync(marker, stop.Token);
        await Task.WhenAny(exited, timedOut, seen);
        var started = File.Exists(marker);
        var exitedFirst = running.Process.HasExited;
        await stop.CancelAsync();
        foreach (var task in new[] { exited, timedOut, seen })
        {
            try
            {
                await task;
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
            }
        }

        if (started)
        {
            return null;
        }

        return exitedFirst ? new StartFailure("exited", running.Process.ExitCode) : new StartFailure("timeout", null);
    }

    private static async Task PollAsync(string marker, CancellationToken cancellationToken)
    {
        while (!File.Exists(marker))
        {
            await Task.Delay(PollInterval, cancellationToken);
        }
    }

    private sealed record StartFailure(string Reason, int? ExitCode);

    private sealed class Running(string version, Process process, FileStream lease) : IDisposable
    {
        public string Version { get; } = version;

        public Process Process { get; } = process;

        public async Task<int> WaitAsync(CancellationToken cancellationToken)
        {
            await Process.WaitForExitAsync(cancellationToken);
            return Process.ExitCode == HandedOverExitCode ? 0 : Process.ExitCode;
        }

        /// <summary>Ends the process that this launcher started, and what it started.</summary>
        public void Stop()
        {
            try
            {
                if (!Process.HasExited)
                {
                    Process.Kill(entireProcessTree: true);
                    Process.WaitForExit();
                }
            }
            catch (InvalidOperationException)
            {
            }
        }

        public void Dispose()
        {
            Process.Dispose();
            lease.Dispose();
        }
    }
}
