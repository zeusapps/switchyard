using ZeusApps.Git.Drafts;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Tests;

/// <summary>A client whose program is the test helper. What it does depends on the arguments, so a test picks the behavior.</summary>
internal sealed class HelperDraftClient(string id, params string[] draftArguments) : IDraftClient
{
    public static readonly string HelperName = "ZeusApps.Git.Tests.Helper";

    public string Id => id;

    public string Name => "Fake " + id;

    public string ProgramName => HelperName;

    public string InstallHint => "Install the fake.";

    public string SignInHint => "Sign in to the fake.";

    public IReadOnlyList<string> VersionArguments { get; } = ["args", "9.8.7"];

    public IReadOnlyList<string> StatusArguments { get; init; } = ["exit", "0"];

    public IReadOnlyList<string> DraftArguments { get; } = draftArguments;

    public bool IsSignedIn(ProcessResult status) => status.ExitCode == 0;

    /// <summary>The working folder of the last run, as the process saw it.</summary>
    public string? LastFolder { get; private set; }

    /// <summary>Runs instead of reading the answer, for tests of what the server does when that fails or takes a while.</summary>
    public Func<DraftAnswer>? OnAnswer { get; init; }

    public DraftAnswer ReadAnswer(ProcessResult result, string folder)
    {
        LastFolder = folder;
        if (OnAnswer is { } hook)
        {
            return hook();
        }

        return result.ExitCode != 0
            ? throw new DraftException(DraftFailureKind.Failed, Name + " failed.")
            : DraftText.Answer(Name, result.StandardOutputText);
    }

    public static ProgramSearchEnvironment Search() => new() { PathVariable = () => AppContext.BaseDirectory };
}

public sealed class DraftRunnerTests
{
    private static readonly ResolvedProgram Helper = new(
        Path.Combine(AppContext.BaseDirectory, OperatingSystem.IsWindows() ? "ZeusApps.Git.Tests.Helper.exe" : "ZeusApps.Git.Tests.Helper"),
        false);

    // Only stops a hung test.
    private static CancellationToken Guard => new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token;

    /// <summary>The path with every link on the way resolved. Unchanged where there are no links, as on Windows.</summary>
    private static string Resolved(string path)
    {
        var current = System.IO.Path.GetPathRoot(path) ?? "";
        foreach (var part in path[current.Length..].Split(System.IO.Path.DirectorySeparatorChar, StringSplitOptions.RemoveEmptyEntries))
        {
            current = System.IO.Path.Combine(current, part);
            if (Directory.Exists(current))
            {
                current = new DirectoryInfo(current).ResolveLinkTarget(returnFinalTarget: true)?.FullName ?? current;
            }
        }

        return current;
    }

    [Fact]
    public async Task The_input_arrives_on_standard_input_in_an_empty_folder_that_is_removed_afterwards()
    {
        using var root = new TempFolder();
        var client = new HelperDraftClient("a", "cwd");
        var echo = new HelperDraftClient("b", "echo");
        var runner = new DraftRunner(temporaryRoot: () => root.Path);

        var folderAnswer = await runner.RunAsync(client, Helper, "ignored", TimeSpan.FromSeconds(30), Guard);
        var echoed = await runner.RunAsync(echo, Helper, "Summary line\n\nthe prompt and the diff \u00e9", TimeSpan.FromSeconds(30), Guard);

        // The client reports its working folder with links resolved (/private/var for /var on macOS), so both sides are resolved.
        Assert.StartsWith(Resolved(root.Path), Resolved(folderAnswer.Text), StringComparison.OrdinalIgnoreCase);
        Assert.Equal("Summary line\n\nthe prompt and the diff \u00e9", echoed.Text);
        Assert.Empty(Directory.EnumerateFileSystemEntries(root.Path));
    }

    [Fact]
    public async Task A_failing_client_is_a_failure_and_the_folder_is_still_removed()
    {
        using var root = new TempFolder();
        var client = new HelperDraftClient("a", "fail", "boom", "3");

        var failure = await Assert.ThrowsAsync<DraftException>(() =>
            new DraftRunner(temporaryRoot: () => root.Path).RunAsync(client, Helper, "x", TimeSpan.FromSeconds(30), Guard));

        Assert.Equal(DraftFailureKind.Failed, failure.Kind);
        Assert.DoesNotContain("boom", failure.Message);
        Assert.Empty(Directory.EnumerateFileSystemEntries(root.Path));
    }

    [Fact]
    public async Task A_program_that_cannot_start_is_a_failure_that_names_the_client()
    {
        var failure = await Assert.ThrowsAsync<DraftException>(() =>
            new DraftRunner().RunAsync(new HelperDraftClient("a", "echo"), new ResolvedProgram(Path.Combine(AppContext.BaseDirectory, "missing-program"), false), "x", TimeSpan.FromSeconds(30), Guard));

        Assert.Equal(DraftFailureKind.Failed, failure.Kind);
        Assert.Contains("Fake a", failure.Message);
    }

    [Fact]
    public async Task A_run_over_the_time_limit_is_ended_and_reported_as_a_timeout()
    {
        using var root = new TempFolder();
        var client = new HelperDraftClient("a", "sleep");

        var failure = await Assert.ThrowsAsync<DraftException>(() =>
            new DraftRunner(temporaryRoot: () => root.Path).RunAsync(client, Helper, "x", TimeSpan.FromMilliseconds(500), Guard));

        Assert.Equal(DraftFailureKind.TimedOut, failure.Kind);
        Assert.Contains("Fake a", failure.Message);
        Assert.Empty(Directory.EnumerateFileSystemEntries(root.Path));
    }

    /// <summary>Reads the number the child writes. The child may still be writing: an open file or a partial number is "not yet".</summary>
    private static bool TryReadId(string file, out int id)
    {
        id = 0;
        try
        {
            if (!File.Exists(file))
            {
                return false;
            }

            using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite);
            using var reader = new StreamReader(stream);
            return int.TryParse(reader.ReadToEnd(), out id);
        }
        catch (IOException)
        {
            return false;
        }
    }

    [Fact]
    public async Task Cancelling_ends_the_process_and_everything_it_started()
    {
        using var root = new TempFolder();
        var pidFile = root.File("child.pid");
        var client = new HelperDraftClient("a", "spawn", pidFile);
        using var cancel = new CancellationTokenSource();

        var run = new DraftRunner(temporaryRoot: () => root.Path).RunAsync(client, Helper, "x", TimeSpan.FromSeconds(60), cancel.Token);
        int childId;
        while (!TryReadId(pidFile, out childId))
        {
            await Task.Delay(20, Guard);
        }

        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => run);

        try
        {
            using var child = System.Diagnostics.Process.GetProcessById(childId);
            await child.WaitForExitAsync(Guard);
            Assert.True(child.HasExited);
        }
        catch (ArgumentException)
        {
            // The child is already gone.
        }
    }
}
