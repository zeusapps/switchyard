using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Tests;

public sealed class GitLocatorTests
{
    private const string MacStub = "/usr/bin/git";

    private sealed class Machine(HostPlatform platform)
    {
        public HashSet<string> Files { get; } = [];

        public string? Path { get; set; }

        public bool DeveloperTools { get; set; }

        public GitLocator Locator => new(new GitSearchEnvironment
        {
            Platform = platform,
            PathVariable = () => Path,
            FileExists = Files.Contains,
            Folder = folder => folder switch
            {
                Environment.SpecialFolder.ProgramFiles => @"C:\Program Files",
                Environment.SpecialFolder.ProgramFilesX86 => @"C:\Program Files (x86)",
                Environment.SpecialFolder.LocalApplicationData => @"C:\Users\someone\AppData\Local",
                _ => string.Empty,
            },
            DeveloperToolsInstalled = _ => Task.FromResult(DeveloperTools),
        });
    }

    [Fact]
    public async Task Git_on_PATH_is_found_first()
    {
        var machine = new Machine(HostPlatform.Windows) { Path = @"C:\tools;C:\other" };
        machine.Files.Add(Path.Combine(@"C:\other", "git.exe"));
        machine.Files.Add(Path.Combine(@"C:\Program Files", "Git", "cmd", "git.exe"));

        Assert.Equal(Path.Combine(@"C:\other", "git.exe"), await machine.Locator.FindAsync());
    }

    [Theory]
    [InlineData(@"C:\Program Files", @"Git")]
    [InlineData(@"C:\Users\someone\AppData\Local", @"Programs\Git")]
    public async Task Git_in_a_standard_Windows_location_is_found_without_PATH(string root, string subfolder)
    {
        var machine = new Machine(HostPlatform.Windows) { Path = @"C:\tools" };
        var expected = Path.Combine(root, subfolder, "cmd", "git.exe");
        machine.Files.Add(expected);

        Assert.Equal(expected, await machine.Locator.FindAsync());
    }

    [Fact]
    public async Task Missing_git_gives_null()
    {
        var machine = new Machine(HostPlatform.Windows) { Path = @"C:\tools" };

        Assert.Null(await machine.Locator.FindAsync());
    }

    [Fact]
    public async Task Git_installed_after_the_first_search_is_found_by_the_same_locator()
    {
        var machine = new Machine(HostPlatform.Windows) { Path = @"C:\tools" };
        var locator = machine.Locator;
        Assert.Null(await locator.FindAsync());

        var installed = Path.Combine(@"C:\Program Files", "Git", "cmd", "git.exe");
        machine.Files.Add(installed);

        Assert.Equal(installed, await locator.FindAsync());
    }

    [Fact]
    public async Task Homebrew_git_on_macOS_is_found_although_PATH_is_empty()
    {
        var machine = new Machine(HostPlatform.MacOS) { Path = null };
        machine.Files.Add("/opt/homebrew/bin/git");
        machine.Files.Add(MacStub);

        Assert.Equal("/opt/homebrew/bin/git", await machine.Locator.FindAsync());
    }

    [Fact]
    public async Task The_macOS_stub_is_ignored_without_developer_tools_even_when_it_is_on_PATH()
    {
        var machine = new Machine(HostPlatform.MacOS) { Path = "/usr/bin:/bin", DeveloperTools = false };
        machine.Files.Add(MacStub);

        Assert.Null(await machine.Locator.FindAsync());
    }

    [Fact]
    public async Task The_macOS_stub_is_used_when_developer_tools_are_installed()
    {
        var machine = new Machine(HostPlatform.MacOS) { Path = "/usr/bin", DeveloperTools = true };
        machine.Files.Add(MacStub);

        Assert.Equal(MacStub, await machine.Locator.FindAsync());
    }

    [Fact]
    public async Task The_installed_git_reports_its_version()
    {
        var status = await new GitVersionCheck(new GitLocator(), new ProcessRunner()).CheckAsync();

        Assert.True(status.Found, status.Problem);
        Assert.Matches(@"^\d+\.\d+", status.Version);
    }

    [Fact]
    public async Task Missing_git_is_reported_as_not_found()
    {
        var empty = new GitLocator(new GitSearchEnvironment { PathVariable = () => null, FileExists = _ => false });

        var status = await new GitVersionCheck(empty, new ProcessRunner()).CheckAsync();

        Assert.False(status.Found);
        Assert.Null(status.Version);
        Assert.NotNull(status.Problem);
    }
}
