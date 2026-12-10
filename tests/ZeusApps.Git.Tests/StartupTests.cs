using System.Diagnostics;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Desktop;

namespace ZeusApps.Git.Tests;

public sealed class StartupTests
{
    [Fact]
    public void Options_are_read_from_the_command_line()
    {
        var options = StartupOptions.Parse(["--data-dir", "x", "--smoke-test"]);

        Assert.Null(options.Error);
        Assert.Equal("x", options.DataDirectory);
        Assert.True(options.SmokeTest);
    }

    [Theory]
    [InlineData("D:\\Some Folder\"", "D:\\Some Folder")] // "D:\Some Folder\" as the command line rule delivers it
    [InlineData("D:\\Some Folder\\\"", "D:\\Some Folder")]
    [InlineData("D:\\Some Folder", "D:\\Some Folder")]
    [InlineData("D:\\Code\\repo", "D:\\Code\\repo")]
    [InlineData("D:\\", "D:\\")]
    [InlineData("D:\"", "D:\\")] // "D:\" as the command line rule delivers it
    [InlineData("D:", "D:")] // typed on purpose: the current folder of drive D
    [InlineData("\\\\?\\D:\"", "\\\\?\\D:\\")]
    public void A_folder_argument_on_Windows_loses_a_stray_closing_quote_and_a_trailing_separator(string given, string expected)
    {
        Assert.Equal(expected, StartupOptions.CleanFolder(given, windows: true));
        Assert.Equal(given, StartupOptions.CleanFolder(given, windows: false));
    }

    [Fact]
    public void The_folder_that_Program_hands_to_a_running_instance_comes_from_the_cleaned_argument()
    {
        var options = StartupOptions.Parse(["--data-dir", "x", "D:\\Some Folder\""]);

        Assert.Null(options.Error);
        Assert.Equal(OperatingSystem.IsWindows() ? "D:\\Some Folder" : "D:\\Some Folder\"", options.Folder);
    }

    [Theory]
    [InlineData("--unknown")]
    [InlineData("--data-dir")]
    [InlineData("--smoke-timeout", "5")]
    [InlineData("--smoke-test-bad-token")]
    public void Unknown_or_incomplete_options_are_an_error(params string[] args)
    {
        Assert.NotNull(StartupOptions.Parse(args).Error);
    }

    [Fact]
    public async Task The_smoke_test_passes_when_the_interface_reports_before_the_timeout()
    {
        var time = new FakeTimeProvider();
        var ready = Task.CompletedTask;

        Assert.Equal(SmokeTest.Passed, await SmokeTest.WaitAsync(ready, TimeSpan.FromSeconds(30), time));
    }

    [Fact]
    public async Task The_smoke_test_fails_when_the_interface_never_reports()
    {
        var time = new FakeTimeProvider();
        var wait = SmokeTest.WaitAsync(new TaskCompletionSource().Task, TimeSpan.FromSeconds(30), time);

        time.Advance(TimeSpan.FromSeconds(31));

        Assert.Equal(SmokeTest.Failed, await wait);
    }

    [Fact]
    public async Task Without_a_window_the_server_prints_its_address_and_the_process_ends_when_input_closes()
    {
        using var folder = new TempFolder();
        using var process = StartWithoutWindow(folder.Path, workingFolder: null);
        try
        {
            using var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60));
            var address = await process.StandardOutput.ReadLineAsync(guard.Token);

            Assert.NotNull(address);
            Assert.Matches(@"^http://127\.0\.0\.1:\d+/connect\?token=[0-9a-f]{64}$", address);
            using var client = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false });
            Assert.Equal(System.Net.HttpStatusCode.Redirect, (await client.GetAsync(address, guard.Token)).StatusCode);

            process.StandardInput.Close();
            await process.WaitForExitAsync(guard.Token);
            Assert.Equal(0, process.ExitCode);
        }
        finally
        {
            StopIfRunning(process);
        }
    }

    [Fact]
    public async Task Settings_files_in_the_current_folder_and_ASP_NET_variables_do_not_change_the_server()
    {
        using var data = new TempFolder();
        using var elsewhere = new TempFolder();
        await File.WriteAllTextAsync(
            elsewhere.File("appsettings.json"),
            """{"Kestrel":{"Endpoints":{"Other":{"Url":"http://0.0.0.0:0"}}},"Logging":{"LogLevel":{"Default":"Trace","Microsoft.AspNetCore":"Information"}},"AllowedHosts":"example.com"}""");
        using var process = StartWithoutWindow(data.Path, elsewhere.Path, new Dictionary<string, string>
        {
            ["ASPNETCORE_URLS"] = "http://0.0.0.0:0",
            ["DOTNET_URLS"] = "http://0.0.0.0:0",
            ["ASPNETCORE_ENVIRONMENT"] = "Development",
            ["DOTNET_ENVIRONMENT"] = "Development",
            ["Logging__LogLevel__Default"] = "Trace",
            ["Kestrel__Endpoints__FromEnvironment__Url"] = "http://0.0.0.0:0",
        });
        try
        {
            using var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60));
            var address = await process.StandardOutput.ReadLineAsync(guard.Token);

            Assert.NotNull(address);
            Assert.Matches(@"^http://127\.0\.0\.1:\d+/connect\?token=[0-9a-f]{64}$", address);
            using var client = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false });
            Assert.Equal(System.Net.HttpStatusCode.Redirect, (await client.GetAsync(address, guard.Token)).StatusCode);
            process.StandardInput.Close();
            await process.WaitForExitAsync(guard.Token);

            // The app's log shows what the server did: one loopback address, and no request log lines that the settings file asked for.
            var log = await File.ReadAllTextAsync(DataFolder.LogFile(data.Path), guard.Token);
            Assert.Equal(0, process.ExitCode);
            Assert.DoesNotContain("0.0.0.0", log, StringComparison.Ordinal);
            Assert.DoesNotContain("Overriding address", log, StringComparison.Ordinal);
            Assert.DoesNotContain("Request starting", log, StringComparison.Ordinal);
            Assert.DoesNotContain("Microsoft.AspNetCore", log, StringComparison.Ordinal);
        }
        finally
        {
            StopIfRunning(process);
        }
    }

    [Fact]
    public async Task A_data_folder_that_cannot_be_created_ends_the_start_with_a_message_and_exit_code_2()
    {
        using var folder = new TempFolder();
        var file = folder.File("a-file");
        await File.WriteAllTextAsync(file, "x");
        using var process = StartWithoutWindow(file, workingFolder: null);
        try
        {
            using var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60));
            var message = await process.StandardError.ReadToEndAsync(guard.Token);
            await process.WaitForExitAsync(guard.Token);

            Assert.Equal(2, process.ExitCode);
            Assert.Contains("could not start", message, StringComparison.Ordinal);
        }
        finally
        {
            StopIfRunning(process);
        }
    }

    private static Process StartWithoutWindow(string dataFolder, string? workingFolder, IReadOnlyDictionary<string, string>? environment = null)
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
        if (workingFolder is not null)
        {
            start.WorkingDirectory = workingFolder;
        }

        foreach (var (name, value) in environment ?? new Dictionary<string, string>())
        {
            start.Environment[name] = value;
        }

        return Process.Start(start)!;
    }

    private static void StopIfRunning(Process process)
    {
        if (!process.HasExited)
        {
            process.Kill(entireProcessTree: true);
        }
    }
}

public sealed class WebViewRuntimeTests
{
    [Fact]
    public void A_missing_runtime_stops_the_window_with_a_message_that_says_where_to_get_it()
    {
        var failure = Assert.Throws<InvalidOperationException>(() => WebViewRuntime.Require(isWindows: true, () => new WebViewRuntimeStatus(false, null)));

        Assert.Contains("WebView2", failure.Message, StringComparison.Ordinal);
        Assert.Contains(WebViewRuntimeStatus.DownloadPage, failure.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void An_available_runtime_and_other_systems_pass()
    {
        WebViewRuntime.Require(isWindows: true, () => new WebViewRuntimeStatus(true, "1.0"));
        WebViewRuntime.Require(isWindows: false, () => throw new InvalidOperationException("not asked"));
    }

    [Fact]
    public void The_loaders_own_answer_follows_the_runtime_folder_override()
    {
        if (!OperatingSystem.IsWindows())
        {
            return; // WebView2 exists only on Windows.
        }

        const string variable = "WEBVIEW2_BROWSER_EXECUTABLE_FOLDER";
        var before = Environment.GetEnvironmentVariable(variable);
        try
        {
            Environment.SetEnvironmentVariable(variable, Path.Combine(Path.GetTempPath(), "switchyard-no-such-runtime"));
            Assert.False(WebViewRuntime.Find().Available);
        }
        finally
        {
            Environment.SetEnvironmentVariable(variable, before);
        }

        Assert.True(WebViewRuntime.Find().Available, "this machine has the runtime");
    }
}
