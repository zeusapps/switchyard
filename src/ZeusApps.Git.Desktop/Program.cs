using Microsoft.Extensions.Logging;
using ZeusApps.Git.Distribution;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Server;
using ZeusApps.Git.Server.Updates;

namespace ZeusApps.Git.Desktop;

internal static class Program
{
    private const int ExitStartupFailure = 2;
    private const string FolderDialogTitle = "Open repository";
    private static readonly TimeSpan ConnectTimeout = TimeSpan.FromSeconds(3);
    private static readonly TimeSpan ExchangeTimeout = TimeSpan.FromSeconds(30);

    // The window library needs the main thread of the process, so nothing here is async.
    [STAThread]
    private static int Main(string[] args)
    {
        var options = StartupOptions.Parse(args);
        if (options.Error is not null)
        {
            Console.Error.WriteLine(options.Error);
            return ExitStartupFailure;
        }

        try
        {
            var copy = RunningCopy.Of(AppInfo.IsMarkedRelease, FeedSettings.Current.IsTrial, Installation.Detect(Environment.ProcessPath));

            // A data folder that cannot be created ends here, with the same message and exit code as any other startup failure.
            var dataFolder = DataFolder.Resolve(options.DataDirectory, copy.IsDevelopment);
            var folder = options.Folder is null ? null : Path.GetFullPath(options.Folder);
            if (options.StartMenuDirectory is { } startMenu)
            {
                options = options with { StartMenuDirectory = Path.GetFullPath(startMenu) };
            }

            // A process holds its current folder, and that may be a worktree that is to be removed. Every path of the command line is
            // absolute by now. The installation's own folder holds nothing that an update deletes.
            Environment.CurrentDirectory = copy.Installation?.Installation.Root ?? AppContext.BaseDirectory;

            // Before the log is opened and the server starts: a second copy only hands its folder over and leaves no trace in the first copy's files.
            if (ConnectToOwner(SingleInstance.PipeName(dataFolder), folder, out var instance) is { } handedOver)
            {
                return handedOver;
            }

            try
            {
                using var logs = new FileLoggerProvider(DataFolder.LogFile(dataFolder));
                using var loggers = LoggerFactory.Create(builder => builder.AddProvider(logs));
                var log = loggers.CreateLogger("Startup");
                try
                {
                    return Run(options, copy, dataFolder, folder, instance!, logs, log);
                }
                catch (Exception e)
                {
                    log.LogCritical(e, "{App} could not start", AppInfo.DisplayName);
                    throw;
                }
            }
            finally
            {
                instance!.DisposeAsync().AsTask().GetAwaiter().GetResult();
            }
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"{AppInfo.DisplayName} could not start: {e.Message}");
            return ExitStartupFailure;
        }
    }

    /// <summary>Becomes the owner of the single-instance pipe (returns null), or hands the folder to the running copy and returns the exit code.</summary>
    private static int? ConnectToOwner(string pipeName, string? folder, out SingleInstance? instance)
    {
        instance = SingleInstance.TryOwn(pipeName);
        if (instance is not null)
        {
            return null;
        }

        try
        {
            SingleInstance.HandOverAsync(pipeName, folder, WindowActivation.AllowForeground, ConnectTimeout, ExchangeTimeout).GetAwaiter().GetResult();
            // Under the launcher, the hand-over has its own code, so that a newly selected version that only handed over is not taken for one that failed to start.
            return Environment.GetEnvironmentVariable(VersionLauncher.LaunchedVariable) == "1" ? VersionLauncher.HandedOverExitCode : 0;
        }
        catch (TimeoutException) when (!OperatingSystem.IsWindows())
        {
            // Nobody answers: the owner was killed and left its socket file. Take over.
            SingleInstance.RemoveStaleEndpoint(pipeName);
            instance = SingleInstance.TryOwn(pipeName);
            if (instance is not null)
            {
                return null;
            }

            Console.Error.WriteLine($"{AppInfo.DisplayName} is running, but does not answer.");
            return ExitStartupFailure;
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"{AppInfo.DisplayName} is already running, but the folder could not be handed over: {e.Message}");
            return ExitStartupFailure;
        }
    }

    private static int Run(StartupOptions options, RunningCopy copy, string dataFolder, string? folder, SingleInstance instance, ILoggerProvider logs, ILogger log)
    {
        // The package smoke test reads the kind from this line.
        log.LogInformation("{App} {Version} starting{Kind}", AppInfo.DisplayName, AppInfo.Version, copy.IsDevelopment ? " (development build)" : "");
        var preferences = new PreferencesStore(DataFolder.PreferencesFile(dataFolder));
        if (preferences.UnreadableCopy is not null)
        {
            log.LogWarning("The preferences file could not be read; a copy was kept and defaults are used");
        }

        // The host exists before the server, so that the server's folder dialog callback can reach it. Without a window there is no callback.
        IWindowHost? host = options.NoWindow ? null : new PhotinoWindowHost(preferences, DataFolder.WebViewFolder(dataFolder), copy.IsDevelopment, log);
        var git = new GitVersionCheck(new GitLocator(), new ProcessRunner());
        using var stop = new CancellationTokenSource();
        var server = LocalServer.StartAsync(
            new LocalServerOptions(preferences, git)
            {
                LogProvider = logs,
                PickFolder = host is null ? null : cancellationToken => host.PickFolderAsync(FolderDialogTitle, cancellationToken),
                OpenInEditor = EditorLauncher.OpenAsync,
                Release = copy.Updatable,
                Development = copy.IsDevelopment,
                DataFolder = dataFolder,
                Updates = new UpdateOptions
                {
                    CloseApp = host is null ? null : host.Close,
                    OpenPage = PageLauncher.OpenAsync,
                    // The new start gets the same state: the tabs come from the data folder, so no folder is passed.
                    RestartArguments = options.StartMenuDirectory is null ? ["--data-dir", dataFolder] : ["--data-dir", dataFolder, "--start-menu", options.StartMenuDirectory],
                },
            },
            stop.Token).GetAwaiter().GetResult();
        try
        {
            // Every version that runs from an installation marks its start, whatever its kind: the launcher needs the marker.
            if (copy.Installation is { } installed)
            {
                MarkStartedWhenReady(installed, server, log);
                StartMenuShortcut.EnsureForInstallation(installed, copy.IsDevelopment, options.StartMenuDirectory, log);
            }

            // The remembered tabs are restored by now, so this tab is added after them and becomes the active one.
            if (folder is not null)
            {
                var outcome = server.OpenFolderAsync(folder).GetAwaiter().GetResult();
                log.LogInformation("The folder from the command line: {Outcome}", outcome.Kind);
            }

            instance.Listen(log, path => OnOtherLaunchAsync(server, host, path, log));
            return host is null ? RunWithoutWindow(server) : RunWithWindow(options, host, server, log);
        }
        finally
        {
            server.StopAsync().GetAwaiter().GetResult();
            server.DisposeAsync().AsTask().GetAwaiter().GetResult();
            log.LogInformation("{App} stopped", AppInfo.DisplayName);
        }
    }

    /// <summary>Tells the launcher that this version has shown its page, so that a newly selected version is kept.</summary>
    private static void MarkStartedWhenReady(InstalledRelease release, LocalServer server, ILogger log) =>
        _ = server.Readiness.WhenReady.ContinueWith(
            _ =>
            {
                try
                {
                    release.Installation.MarkStarted(release.Version);
                }
                catch (Exception e)
                {
                    log.LogWarning(e, "The start marker could not be written");
                }
            },
            TaskScheduler.Default);

    /// <summary>Another launch of the app, for this user and data folder: front the window and open the folder it brought.</summary>
    private static async Task OnOtherLaunchAsync(LocalServer server, IWindowHost? host, string? path, ILogger log)
    {
        log.LogInformation("Another launch of the app was handed over to this one");
        host?.BringToFront();
        if (path is null)
        {
            return;
        }

        if (!Path.IsPathFullyQualified(path))
        {
            log.LogWarning("The folder from another launch is not an absolute path and was ignored");
            return;
        }

        var outcome = await server.OpenFolderAsync(path);
        log.LogInformation("The folder from another launch: {Outcome}", outcome.Kind);
    }

    private static int RunWithWindow(StartupOptions options, IWindowHost host, LocalServer server, ILogger log)
    {
        var url = server.CreateConnectUrl();
        if (!options.SmokeTest)
        {
            host.Run(url);
            return 0;
        }

        var result = Task.Run(async () =>
        {
            var code = await SmokeTest.WaitAsync(server.Readiness.WhenReady, SmokeTest.Timeout, TimeProvider.System);
            host.Close();
            return code;
        });
        host.Run(url);
        var exitCode = result.GetAwaiter().GetResult();
        log.LogInformation("Smoke test finished with exit code {Code}", exitCode);
        return exitCode;
    }

    /// <summary>Runs the server alone, for browser tests. Ends on Ctrl+C or when standard input is closed.</summary>
    private static int RunWithoutWindow(LocalServer server)
    {
        using var finished = new ManualResetEventSlim();
        Console.CancelKeyPress += (_, e) =>
        {
            e.Cancel = true;
            finished.Set();
        };
        Console.Out.WriteLine(server.CreateConnectUrl());
        Console.Out.Flush();
        if (Console.IsInputRedirected)
        {
            _ = Task.Run(() =>
            {
                while (Console.In.Read() >= 0)
                {
                }

                finished.Set();
            });
        }

        finished.Wait();
        return 0;
    }
}
