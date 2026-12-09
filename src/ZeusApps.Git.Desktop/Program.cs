using Microsoft.Extensions.Logging;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Server;

namespace ZeusApps.Git.Desktop;

internal static class Program
{
    private const int ExitStartupFailure = 2;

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
            // A data folder that cannot be created ends here, with the same message and exit code as any other startup failure.
            var dataFolder = DataFolder.Resolve(options.DataDirectory);
            using var logs = new FileLoggerProvider(DataFolder.LogFile(dataFolder));
            using var loggers = LoggerFactory.Create(builder => builder.AddProvider(logs));
            var log = loggers.CreateLogger("Startup");
            try
            {
                return Run(options, dataFolder, logs, log);
            }
            catch (Exception e)
            {
                log.LogCritical(e, "{App} could not start", AppInfo.DisplayName);
                throw;
            }
        }
        catch (Exception e)
        {
            Console.Error.WriteLine($"{AppInfo.DisplayName} could not start: {e.Message}");
            return ExitStartupFailure;
        }
    }

    private static int Run(StartupOptions options, string dataFolder, ILoggerProvider logs, ILogger log)
    {
        log.LogInformation("{App} {Version} starting", AppInfo.DisplayName, AppInfo.Version);
        var preferences = new PreferencesStore(DataFolder.PreferencesFile(dataFolder));
        if (preferences.UnreadableCopy is not null)
        {
            log.LogWarning("The preferences file could not be read; a copy was kept and defaults are used");
        }

        var git = new GitVersionCheck(new GitLocator(), new ProcessRunner());
        using var stop = new CancellationTokenSource();
        var server = LocalServer.StartAsync(new LocalServerOptions(preferences, git) { LogProvider = logs }, stop.Token).GetAwaiter().GetResult();
        try
        {
            return options.NoWindow ? RunWithoutWindow(server) : RunWithWindow(options, dataFolder, server, preferences, log);
        }
        finally
        {
            server.StopAsync().GetAwaiter().GetResult();
            server.DisposeAsync().AsTask().GetAwaiter().GetResult();
            log.LogInformation("{App} stopped", AppInfo.DisplayName);
        }
    }

    private static int RunWithWindow(StartupOptions options, string dataFolder, LocalServer server, PreferencesStore preferences, ILogger log)
    {
        var host = new PhotinoWindowHost(preferences, DataFolder.WebViewFolder(dataFolder), log)
        {
#if DEBUG
            TrialHostFeatures = options.TrialHostFeatures,
#endif
        };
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
