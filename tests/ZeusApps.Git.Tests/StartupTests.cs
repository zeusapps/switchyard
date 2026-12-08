using System.Diagnostics;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Desktop;

namespace ZeusApps.Git.Tests;

public sealed class StartupTests
{
    [Fact]
    public void Options_are_read_from_the_command_line()
    {
        var options = StartupOptions.Parse(["--data-dir", "x", "--smoke-test", "--smoke-timeout", "5"]);

        Assert.Null(options.Error);
        Assert.Equal("x", options.DataDirectory);
        Assert.True(options.SmokeTest);
        Assert.Equal(5, options.SmokeTimeoutSeconds);
    }

    [Theory]
    [InlineData("--unknown")]
    [InlineData("--data-dir")]
    [InlineData("--smoke-timeout", "0")]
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
        var executable = Path.Combine(AppContext.BaseDirectory, OperatingSystem.IsWindows() ? "switchyard.exe" : "switchyard");
        var start = new ProcessStartInfo(executable, ["--no-window", "--data-dir", folder.Path])
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
        };
        using var process = Process.Start(start)!;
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
            Assert.DoesNotContain(address![(address.IndexOf("token=", StringComparison.Ordinal) + 6)..], await File.ReadAllTextAsync(DataFolder.LogFile(folder.Path), guard.Token), StringComparison.Ordinal);
        }
        finally
        {
            if (!process.HasExited)
            {
                process.Kill(entireProcessTree: true);
            }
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
