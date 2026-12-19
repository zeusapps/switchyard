using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Tests;

public sealed class DraftProgramTests
{
    private static ProgramLocator Windows(string path, params string[] existing) => new(new ProgramSearchEnvironment
    {
        Platform = HostPlatform.Windows,
        PathVariable = () => path,
        FileExists = existing.ToHashSet(StringComparer.OrdinalIgnoreCase).Contains,
        HomeFolder = () => @"C:\Users\someone",
        RoamingFolder = () => @"C:\Users\someone\AppData\Roaming",
    });

    private static (ProgramLocator Locator, List<string> Asked) Mac(string path, string[] existing, string? shellAnswer)
    {
        var asked = new List<string>();
        var locator = new ProgramLocator(new ProgramSearchEnvironment
        {
            Platform = HostPlatform.MacOS,
            PathVariable = () => path,
            FileExists = existing.Contains,
            HomeFolder = () => "/Users/someone",
            LoginShellLookup = (name, _) =>
            {
                asked.Add(name);
                return Task.FromResult(shellAnswer);
            },
        });
        return (locator, asked);
    }

    [Fact]
    public async Task Windows_finds_an_exe_before_a_cmd_and_runs_a_cmd_as_a_script()
    {
        var locator = Windows(@"C:\tools;C:\npm", @"C:\tools\claude.exe", @"C:\npm\claude.cmd", @"C:\npm\codex.cmd");

        var claude = await locator.FindAsync("claude");
        var codex = await locator.FindAsync("codex");

        Assert.Equal(new ResolvedProgram(@"C:\tools\claude.exe", false), claude);
        Assert.Equal(new ResolvedProgram(@"C:\npm\codex.cmd", true), codex);
    }

    [Fact]
    public async Task Windows_also_looks_in_the_usual_folders_and_ignores_relative_path_entries()
    {
        var locator = Windows(@"relative;C:\x", @"relative\codex.cmd", @"C:\Users\someone\AppData\Roaming\npm\codex.cmd", @"C:\Users\someone\.local\bin\claude.exe");

        Assert.Equal(@"C:\Users\someone\AppData\Roaming\npm\codex.cmd", (await locator.FindAsync("codex"))!.Path);
        Assert.Equal(@"C:\Users\someone\.local\bin\claude.exe", (await locator.FindAsync("claude"))!.Path);
        Assert.Null(await Windows(@"C:\x").FindAsync("claude"));
    }

    [Fact]
    public async Task Mac_uses_the_path_then_the_usual_folders_and_asks_the_login_shell_last_and_once()
    {
        var (onPath, askedOnPath) = Mac("/usr/bin:/bin", ["/bin/claude"], "/never");
        var (inFolder, askedInFolder) = Mac("/usr/bin", ["/opt/homebrew/bin/claude"], "/never");
        var (viaShell, askedShell) = Mac("/usr/bin", ["/Users/someone/.nvm/versions/node/v22/bin/codex"], "/Users/someone/.nvm/versions/node/v22/bin/codex");

        Assert.Equal("/bin/claude", (await onPath.FindAsync("claude"))!.Path);
        Assert.Equal("/opt/homebrew/bin/claude", (await inFolder.FindAsync("claude"))!.Path);
        Assert.Equal("/Users/someone/.nvm/versions/node/v22/bin/codex", (await viaShell.FindAsync("codex"))!.Path);
        await viaShell.FindAsync("codex");

        Assert.Empty(askedOnPath);
        Assert.Empty(askedInFolder);
        Assert.Equal(["codex"], askedShell);
    }

    [Fact]
    public async Task Mac_ignores_a_login_shell_answer_that_is_not_a_file_and_looks_again_after_Forget()
    {
        var (locator, asked) = Mac("/usr/bin", [], "/gone/claude");

        Assert.Null(await locator.FindAsync("claude"));
        Assert.Null(await locator.FindAsync("claude"));
        locator.Forget();
        Assert.Null(await locator.FindAsync("claude"));

        Assert.Equal(["claude", "claude"], asked);
    }

    [Fact]
    public void A_command_script_runs_through_cmd_with_the_whole_line_quoted_and_no_prompt_text()
    {
        var request = ProgramCommand.Create(new ResolvedProgram(@"C:\Program Files (x86)\npm\codex.cmd", true), new CodexDraftClient().DraftArguments, @"C:\Temp\run", [1, 2, 3]);

        Assert.EndsWith("cmd.exe", request.FileName, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(
            "/d /s /c \"\"C:\\Program Files (x86)\\npm\\codex.cmd\" exec - --ephemeral --ignore-user-config --ignore-rules --disable hooks -s read-only --skip-git-repo-check --json -C . -o last-message.txt\"",
            request.RawArguments);
        Assert.Empty(request.Arguments);
        Assert.Equal(@"C:\Temp\run", request.WorkingDirectory);
        Assert.Equal([1, 2, 3], request.Input);
    }

    [Fact]
    public void A_command_script_refuses_an_argument_that_cmd_would_interpret_and_passes_an_empty_one()
    {
        var script = new ResolvedProgram(@"C:\npm\claude.cmd", true);

        Assert.Throws<ArgumentException>(() => ProgramCommand.Create(script, ["-p", "a&b"]));
        Assert.Throws<ArgumentException>(() => ProgramCommand.Create(script, ["%PATH%"]));
        Assert.EndsWith("--tools \"\" --x\"", ProgramCommand.Create(script, ["--tools", "", "--x"]).RawArguments);
    }

    [Fact]
    public void A_program_that_is_not_a_script_gets_its_arguments_as_a_list()
    {
        var request = ProgramCommand.Create(new ResolvedProgram("/bin/claude", false), ["-p", "--tools", ""]);

        Assert.Equal("/bin/claude", request.FileName);
        Assert.Equal(["-p", "--tools", ""], request.Arguments);
        Assert.Null(request.RawArguments);
    }
}
