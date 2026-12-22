using Microsoft.Extensions.Logging.Abstractions;
using ZeusApps.Git.Desktop;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Tests;

public sealed class InstalledReleaseTests
{
    [Fact]
    public void An_executable_in_a_version_folder_of_an_installation_is_an_installed_release()
    {
        using var install = new FakeInstallation();
        var folder = install.AddVersion("0.1.0", "exit");

        var release = Installation.Detect(Path.Combine(folder, ReleaseContract.ExecutableName));

        Assert.NotNull(release);
        Assert.Equal("0.1.0", release.Version);
        Assert.Equal(install.Root, release.Installation.Root);
    }

    [Fact]
    public void A_build_folder_is_a_development_build()
    {
        using var folder = new TempFolder();
        File.WriteAllBytes(folder.File("switchyard.exe"), []);

        Assert.Null(Installation.Detect(folder.File("switchyard.exe")));
        Assert.Null(Installation.Detect(null));
    }

    [Fact]
    public void A_folder_named_like_a_version_without_an_installation_is_a_development_build()
    {
        using var folder = new TempFolder();
        var version = Path.Combine(folder.Path, "versions", "0.1.0");
        Directory.CreateDirectory(version);
        File.WriteAllBytes(Path.Combine(version, "switchyard.exe"), []);

        Assert.Null(Installation.Detect(Path.Combine(version, "switchyard.exe")));
    }

    [Fact]
    public void A_version_folder_whose_description_names_another_version_is_a_development_build()
    {
        using var install = new FakeInstallation();
        var folder = install.AddVersion("0.1.0", "exit");
        FakeInstallation.WriteContract(folder, "0.1.1");

        Assert.Null(Installation.Detect(Path.Combine(folder, ReleaseContract.ExecutableName)));
    }

    [Theory]
    [InlineData(true, false, true, false, true)] // marked and installed: a release
    [InlineData(true, false, false, true, false)] // marked, not installed
    [InlineData(false, false, true, true, false)] // installed, not marked: a package made with -AllowDirty
    [InlineData(false, true, true, true, true)] // a trial feed package
    public void The_kind_of_a_copy_follows_the_release_mark_and_the_installation(bool marked, bool trialFeed, bool installed, bool development, bool updates)
    {
        using var install = new FakeInstallation();
        var installation = installed ? new InstalledRelease(install.Open(), "0.1.0") : null;

        var copy = RunningCopy.Of(marked, trialFeed, installation);

        Assert.Equal(development, copy.IsDevelopment);
        Assert.Equal(updates ? installation : null, copy.Updatable);
        // The start marker depends on the installation alone.
        Assert.Same(installation, copy.Installation);
    }

    [Fact]
    public void This_build_is_not_marked_as_a_release() => Assert.False(AppInfo.IsMarkedRelease);

    [Fact]
    public async Task The_server_reports_an_installed_release_by_its_number_and_a_development_build_as_one()
    {
        using var install = new FakeInstallation();
        var folder = install.AddVersion("0.1.0", "exit");
        var release = Installation.Detect(Path.Combine(folder, ReleaseContract.ExecutableName))!;

        await using (var installed = await TestServer.StartAsync(configure: options => options with { Release = release, Development = false }))
        {
            var info = await installed.GetJsonAsync("/api/info");
            Assert.Equal(AppInfo.Number, info.GetProperty("version").GetString());
            Assert.Equal("Switchyard", info.GetProperty("title").GetString());
            Assert.False(info.GetProperty("development").GetBoolean());
        }

        await using var development = await TestServer.StartAsync();
        var developmentInfo = await development.GetJsonAsync("/api/info");
        Assert.Equal(AppInfo.Version, developmentInfo.GetProperty("version").GetString());
        Assert.Equal("Switchyard (development build)", developmentInfo.GetProperty("title").GetString());
        Assert.True(developmentInfo.GetProperty("development").GetBoolean());
    }

    [Fact]
    public async Task An_update_that_was_undone_is_reported_once_per_start()
    {
        using var install = new FakeInstallation();
        var folder = install.AddVersion("0.1.0", "exit");
        var release = Installation.Detect(Path.Combine(folder, ReleaseContract.ExecutableName))!;
        release.Installation.RecordOutcome(new UpdateOutcome("0.1.1", "timeout", null, DateTimeOffset.UnixEpoch));

        await using (var first = await TestServer.StartAsync(configure: options => options with { Release = release }))
        {
            Assert.Equal("0.1.1", (await first.GetJsonAsync("/api/info")).GetProperty("undoneUpdate").GetString());
        }

        await using var second = await TestServer.StartAsync(configure: options => options with { Release = release });
        Assert.Equal(System.Text.Json.JsonValueKind.Null, (await second.GetJsonAsync("/api/info")).GetProperty("undoneUpdate").ValueKind);
    }

    [Theory]
    [InlineData("0.1.0 (58dc2e5)", "0.1.0", "58dc2e5")]
    [InlineData("0.1.0 (58dc2e5, modified)", "0.1.0", "58dc2e5")]
    [InlineData("0.1.0", "0.1.0", null)]
    [InlineData("0.1.0+58dc2e5ab", "0.1.0", "58dc2e5ab")]
    public void The_number_and_commit_are_read_from_the_built_version(string version, string number, string? commit)
    {
        Assert.Equal(number, AppInfo.NumberOf(version));
        Assert.Equal(commit, AppInfo.CommitOf(version));
    }
}

public sealed class StartMenuShortcutTests
{
    [Fact]
    public void A_missing_shortcut_is_created_pointing_at_the_launcher()
    {
        using var menu = new TempFolder();
        var made = new List<(string Path, string Target)>();

        var created = StartMenuShortcut.Ensure(Path.Combine(menu.Path, "Programs"), "launcher.exe", (path, target) => made.Add((path, target)));

        Assert.True(created);
        Assert.Equal([(Path.Combine(menu.Path, "Programs", "Switchyard.lnk"), "launcher.exe")], made);
    }

    [Fact]
    public void A_shortcut_of_that_name_that_exists_is_left_unchanged()
    {
        using var menu = new TempFolder();
        File.WriteAllText(menu.File("Switchyard.lnk"), "another program's shortcut");

        var created = StartMenuShortcut.Ensure(menu.Path, "launcher.exe", (_, _) => throw new InvalidOperationException("must not write"));

        Assert.False(created);
        Assert.Equal("another program's shortcut", File.ReadAllText(menu.File("Switchyard.lnk")));
    }

    [Fact]
    public void The_shortcut_is_offered_at_the_first_start_of_an_installation_only_so_a_deleted_one_stays_deleted()
    {
        using var install = new FakeInstallation();
        var installation = install.Open();

        Assert.True(installation.ClaimStartMenuShortcut());
        Assert.False(installation.ClaimStartMenuShortcut());
        Assert.False(install.Open().ClaimStartMenuShortcut());
    }

    [Fact]
    public void A_development_package_adds_a_shortcut_only_into_a_folder_it_was_given()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var install = new FakeInstallation();
        using var menu = new TempFolder();
        var installed = new InstalledRelease(install.Open(), "0.1.0");
        var users = menu.File("users");

        StartMenuShortcut.EnsureForInstallation(installed, development: true, folderOverride: null, NullLogger.Instance, users);
        Assert.False(Directory.Exists(users));

        StartMenuShortcut.EnsureForInstallation(installed, development: true, menu.File("given"), NullLogger.Instance, users);
        Assert.True(File.Exists(menu.File("given/Switchyard.lnk")));
    }

    [Fact]
    public void A_release_adds_its_shortcut_to_the_users_start_menu()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var install = new FakeInstallation();
        using var menu = new TempFolder();

        StartMenuShortcut.EnsureForInstallation(new InstalledRelease(install.Open(), "0.1.0"), development: false, folderOverride: null, NullLogger.Instance, menu.Path);

        Assert.True(File.Exists(menu.File("Switchyard.lnk")));
    }

    [Fact]
    public void The_shell_writes_a_shortcut_file_on_windows()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var menu = new TempFolder();
        var launcher = menu.File("switchyard.exe");
        File.WriteAllBytes(launcher, []);

        var created = StartMenuShortcut.Ensure(menu.File("Programs"), launcher, (path, target) =>
        {
            if (OperatingSystem.IsWindows())
            {
                WindowsShellLink.Create(path, target, target, "Switchyard");
            }
        });

        Assert.True(created);
        Assert.True(new FileInfo(menu.File("Programs/Switchyard.lnk")).Length > 0);
    }

    [Fact]
    public void The_start_menu_folder_can_be_given_on_the_command_line()
    {
        Assert.Equal("menu", StartupOptions.Parse(["--start-menu", "menu"]).StartMenuDirectory);
    }
}

public sealed class WindowIdentityTests
{
    [Theory]
    [InlineData(true, false)]
    [InlineData(false, true)]
    public void Only_a_release_lets_the_window_library_register_it_for_notifications(bool development, bool registers)
    {
        // The setting acts on Windows only, and no native window is made here.
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        Assert.Equal(registers, PhotinoWindowHost.NewWindow(development).NotificationsEnabled);
    }
}

public sealed class PageLauncherTests
{
    [Fact]
    public void Only_a_secure_web_address_is_opened()
    {
        Assert.Equal("https://github.com/zeusapps/switchyard/releases/tag/v0.1.1", PageLauncher.Describe("https://github.com/zeusapps/switchyard/releases/tag/v0.1.1", true, false).FileName);
        Assert.Throws<InvalidOperationException>(() => PageLauncher.Describe("file:///C:/Windows/notepad.exe", true, false));
        Assert.Throws<InvalidOperationException>(() => PageLauncher.Describe("http://example.test/", true, false));
        Assert.Throws<InvalidOperationException>(() => PageLauncher.Describe("C:\\Windows\\notepad.exe", true, false));
    }
}
