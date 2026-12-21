using System.Diagnostics;
using System.Security.Cryptography;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Tests;

public sealed class ProcessRunnerTests
{
    private static readonly string Helper = Path.Combine(
        AppContext.BaseDirectory,
        OperatingSystem.IsWindows() ? "ZeusApps.Git.Tests.Helper.exe" : "ZeusApps.Git.Tests.Helper");

    // Only stops a hung test; nothing depends on how long a run takes.
    private static CancellationToken Guard => new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;

    private static Task<ProcessResult> RunAsync(ProcessRequest request) => new ProcessRunner().RunAsync(request, Guard);

    private static ProcessRequest Helped(params string[] arguments) => new(Helper, arguments);

    [Fact]
    public async Task Large_output_on_both_streams_at_once_is_read_completely()
    {
        const int bytes = 4_000_000;

        var result = await RunAsync(Helped("flood", bytes.ToString()));

        Assert.Equal(0, result.ExitCode);
        Assert.Equal(bytes, result.StandardOutput.Length);
        Assert.Equal(bytes, result.StandardError.Length);
    }

    [Fact]
    public async Task Input_is_delivered_as_bytes_and_returned_unchanged()
    {
        var input = RandomNumberGenerator.GetBytes(3_000_000);

        var result = await RunAsync(Helped("echo") with { Input = input });

        Assert.Equal(input, result.StandardOutput);
    }

    [Fact]
    public async Task A_failing_program_gives_its_exit_code_and_error_text()
    {
        var result = await RunAsync(Helped("fail", "boom", "7"));

        Assert.Equal(7, result.ExitCode);
        Assert.Equal("boom", result.StandardErrorText);
        Assert.Empty(result.StandardOutput);
    }

    [Fact]
    public async Task Arguments_reach_the_program_unchanged_and_without_a_shell()
    {
        var result = await RunAsync(Helped("args", "a b", "\"quoted\"", "$HOME", "x & y", string.Empty));

        Assert.Equal("a b|\"quoted\"|$HOME|x & y|", result.StandardOutputText);
    }

    [Fact]
    public async Task The_working_folder_is_used()
    {
        using var folder = new TempFolder();

        var result = await RunAsync(Helped("cwd") with { WorkingDirectory = folder.Path });

        // The temporary folder can be reached through a link (macOS: /var is /private/var), so compare the unique last segment, not the whole path.
        Assert.Equal(Path.GetFileName(Path.TrimEndingDirectorySeparator(folder.Path)), Path.GetFileName(Path.TrimEndingDirectorySeparator(result.StandardOutputText)));
    }

    [Fact]
    public async Task Prompts_are_off_and_optional_locks_are_off_only_when_asked()
    {
        var plain = await RunAsync(Helped("env", "GIT_OPTIONAL_LOCKS"));
        var quiet = await RunAsync(Helped("env", "GIT_OPTIONAL_LOCKS") with { DisableOptionalLocks = true });
        var prompt = await RunAsync(Helped("env", "GIT_TERMINAL_PROMPT"));

        Assert.NotEqual("0", plain.StandardOutputText);
        Assert.Equal("0", quiet.StandardOutputText);
        Assert.Equal("0", prompt.StandardOutputText);
    }

    [Fact]
    public async Task Cancelling_ends_the_program_and_the_program_it_started()
    {
        using var folder = new TempFolder();
        var pidFile = folder.File("child.pid");
        using var cancel = new CancellationTokenSource();
        var run = new ProcessRunner().RunAsync(Helped("spawn", pidFile), cancel.Token);
        var childId = await WaitForChildAsync(pidFile);
        using var child = Process.GetProcessById(childId);

        await cancel.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => run);
        await child.WaitForExitAsync(Guard);
        Assert.True(child.HasExited);
    }

    private static async Task<int> WaitForChildAsync(string pidFile)
    {
        var guard = Guard;
        while (true)
        {
            guard.ThrowIfCancellationRequested();
            // The child may still be writing the file: reading it while it is open for writing fails, and a partial number does not parse.
            try
            {
                if (File.Exists(pidFile))
                {
                    using var stream = new FileStream(pidFile, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
                    using var reader = new StreamReader(stream);
                    if (int.TryParse(await reader.ReadToEndAsync(guard), out var id))
                    {
                        return id;
                    }
                }
            }
            catch (IOException)
            {
                // Still being written; try again.
            }

            await Task.Delay(20, guard);
        }
    }
}
