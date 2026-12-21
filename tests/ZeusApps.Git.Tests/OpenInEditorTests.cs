using System.Net;
using ZeusApps.Git.Desktop;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The open-in-editor refusals of the server and the two platform adapters (decision 6 of step 10). No test opens a real editor window.</summary>
public sealed class OpenInEditorTests
{
    // One sample of each group, not every entry: the lists are data.
    private static readonly string[] WindowsList =
    [
        ".exe", ".com", ".bat", ".cmd", ".msc", ".ps1", ".lnk", ".url", ".scr", ".hta", ".msi", ".reg", ".jar", ".vbs", ".js", ".wsf", ".cpl", ".appref-ms",
        ".py", ".sh", ".psm1", ".pif", ".scf", ".chm", ".application", ".msix", ".appinstaller", ".settingcontent-ms", ".inf", ".vsto", ".xll", ".iqy", ".msh", ".ws", ".library-ms", ".theme",
    ];

    private static readonly string[] MacList =
    [
        ".app", ".command", ".tool", ".terminal", ".workflow", ".sh", ".pkg", ".dmg",
        ".jar", ".webloc", ".fileloc", ".py", ".zsh", ".scpt", ".applescript", ".action", ".kext", ".saver", ".widget",
    ];

    public static TheoryData<string> Windows() => [.. WindowsList];

    public static TheoryData<string> Mac() => [.. MacList];

    [Theory]
    [MemberData(nameof(Windows))]
    public void Each_type_on_the_Windows_list_is_refused_in_any_letter_case_and_with_trailing_dots(string extension)
    {
        Assert.True(EditorOpenPolicy.WouldRunFile("conflict" + extension, EditorPlatform.Windows));
        Assert.True(EditorOpenPolicy.WouldRunFile("conflict" + extension.ToUpperInvariant(), EditorPlatform.Windows));
        Assert.True(EditorOpenPolicy.WouldRunFile("conflict" + extension + ". ", EditorPlatform.Windows));
    }

    [Theory]
    [MemberData(nameof(Mac))]
    public void Each_type_on_the_macOS_list_is_refused_in_any_letter_case(string extension)
    {
        Assert.True(EditorOpenPolicy.WouldRunFile("conflict" + extension, EditorPlatform.MacOS));
        Assert.True(EditorOpenPolicy.WouldRunFile("conflict" + extension.ToUpperInvariant(), EditorPlatform.MacOS));
    }

    [Fact]
    public void The_lists_belong_to_their_system_and_ordinary_files_pass()
    {
        Assert.False(EditorOpenPolicy.WouldRunFile("setup.exe", EditorPlatform.MacOS));
        Assert.False(EditorOpenPolicy.WouldRunFile("holiday.crt", EditorPlatform.Windows));
        foreach (var name in new[] { "notes.txt", "Program.cs", "README.md", "data.json", "Makefile", "noextension" })
        {
            Assert.False(EditorOpenPolicy.WouldRunFile(name, EditorPlatform.Windows), name);
            Assert.False(EditorOpenPolicy.WouldRunFile(name, EditorPlatform.MacOS), name);
        }
    }

    [Fact]
    public void An_extension_that_only_the_environment_s_PATHEXT_names_is_refused_too()
    {
        Assert.False(EditorOpenPolicy.WouldRunFile("tool.xyz", EditorPlatform.Windows, pathExt: ".EXE"));
        Assert.True(EditorOpenPolicy.WouldRunFile("tool.xyz", EditorPlatform.Windows, pathExt: ".EXE;.XYZ"));
    }

    /// <summary>A link to a folder: a junction on Windows, which needs no privilege, and a symbolic link elsewhere.</summary>
    private static void LinkFolder(GitTestRepo repo, string link, string target)
    {
        if (OperatingSystem.IsWindows())
        {
            repo.RunProgram("cmd", "/c", "mklink", "/J", link, target);
        }
        else
        {
            Directory.CreateSymbolicLink(link, target);
        }
    }

    private static readonly string[] Nothing = [];

    private static readonly string[] All = ["notes.txt", "sub/inner.txt", "missing.txt", "folder", "linked/target.txt"];

    private static string Message(Action action) => Assert.Throws<ZeusApps.Git.Repositories.WriteRefusedException>(action).Message;

    [Fact]
    public void A_path_outside_the_working_tree_a_link_a_missing_file_and_a_folder_are_refused_and_a_text_file_passes()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        var outside = repo.Sibling("outside.txt");
        File.WriteAllText(outside, "x");
        repo.WriteFile("notes.txt", "text\n");
        repo.WriteFile("sub/inner.txt", "inner\n");
        Directory.CreateDirectory(Path.Combine(repo.Path, "folder"));
        var elsewhere = repo.Sibling("elsewhere");
        Directory.CreateDirectory(elsewhere);
        File.WriteAllText(Path.Combine(elsewhere, "target.txt"), "x");
        var link = Path.Combine(repo.Path, "linked");
        LinkFolder(repo, link, elsewhere);

        try
        {
            Assert.Contains("outside", Message(() => EditorOpenPolicy.Check(repo.Path, "../outside.txt", EditorPlatform.Windows, Nothing)));
            Assert.Contains("outside", Message(() => EditorOpenPolicy.Check(repo.Path, outside, EditorPlatform.Windows, Nothing)));
            Assert.Contains("outside", Message(() => EditorOpenPolicy.Check(repo.Path, ".", EditorPlatform.Windows, Nothing)));
            Assert.Contains("link", Message(() => EditorOpenPolicy.Check(repo.Path, "linked/target.txt", EditorPlatform.Windows, All)));
            Assert.Contains("does not exist", Message(() => EditorOpenPolicy.Check(repo.Path, "missing.txt", EditorPlatform.Windows, All)));
            Assert.Contains("does not exist", Message(() => EditorOpenPolicy.Check(repo.Path, "folder", EditorPlatform.Windows, All)));
            Assert.Equal(Path.Combine(repo.Path, "notes.txt"), EditorOpenPolicy.Check(repo.Path, "notes.txt", EditorPlatform.Windows, All));
            Assert.Equal(Path.Combine(repo.Path, "sub", "inner.txt"), EditorOpenPolicy.Check(repo.Path, "sub/inner.txt", EditorPlatform.MacOS, All));
            Assert.Throws<ArgumentException>(() => EditorOpenPolicy.Check(repo.Path, "", EditorPlatform.Windows, All));
        }
        finally
        {
            // Removes only the link, never what it points to.
            Directory.Delete(link, recursive: false);
        }
    }

    [Fact]
    public void Only_a_file_that_is_conflicted_now_is_opened_and_never_one_in_the_git_folder_or_a_data_stream()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.WriteFile("a.txt", "x\n");
        repo.WriteFile("clean.txt", "x\n");
        string[] conflicted = ["a.txt", ".git/config", "a.txt:hidden", "Sub/A.txt"];

        Assert.Equal("That file is not conflicted; look again.", Message(() => EditorOpenPolicy.Check(repo.Path, "clean.txt", EditorPlatform.Windows, ["a.txt"])));
        Assert.Equal("That file is not conflicted; look again.", Message(() => EditorOpenPolicy.Check(repo.Path, "clean.txt", EditorPlatform.MacOS, Nothing)));
        Assert.Equal(Path.Combine(repo.Path, "a.txt"), EditorOpenPolicy.Check(repo.Path, "a.txt", EditorPlatform.Windows, conflicted));
        // Even when the list names them, which only a bug elsewhere could do.
        Assert.Contains("git folder", Message(() => EditorOpenPolicy.Check(repo.Path, ".git/config", EditorPlatform.Windows, conflicted)));
        Assert.Contains("git folder", Message(() => EditorOpenPolicy.Check(repo.Path, ".GIT/config", EditorPlatform.MacOS, conflicted)));
        // A backslash separates folders only on Windows; the platform's own rule is what the policy follows.
        if (OperatingSystem.IsWindows())
        {
            Assert.Contains("git folder", Message(() => EditorOpenPolicy.Check(repo.Path, ".GIT\\config", EditorPlatform.Windows, conflicted)));
        }
        Assert.Equal("This file name is not opened.", Message(() => EditorOpenPolicy.Check(repo.Path, "a.txt:hidden", EditorPlatform.Windows, conflicted)));
        Assert.Equal("This file name is not opened.", Message(() => EditorOpenPolicy.Check(repo.Path, "run.ps1::$DATA", EditorPlatform.Windows, ["run.ps1::$DATA"])));
    }

    [Fact]
    public void A_symbolic_link_to_a_file_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        var target = repo.Sibling("real.txt");
        File.WriteAllText(target, "x");
        try
        {
            File.CreateSymbolicLink(Path.Combine(repo.Path, "alias.txt"), target);
        }
        catch (Exception e) when (e is UnauthorizedAccessException or IOException)
        {
            // Windows without the privilege for file links: the folder link of the test above covers the rule there.
            return;
        }

        Assert.Contains("link", Message(() => EditorOpenPolicy.Check(repo.Path, "alias.txt", EditorPlatform.Windows, ["alias.txt"])));
    }

    [Fact]
    public void A_file_that_is_a_runnable_type_is_refused_with_the_message_for_the_user_before_anything_is_opened()
    {
        using var repo = new GitTestRepo();
        repo.Commit("base");
        repo.WriteFile("build.cmd", "echo hi\n");
        repo.WriteFile("deploy.sh", "echo hi\n");
        repo.WriteFile("notes.md", "text\n");

        Assert.Equal("This file type would run, not open. Open it from your editor.", Message(() => EditorOpenPolicy.Check(repo.Path, "build.cmd", EditorPlatform.Windows, ["build.cmd"])));
        Assert.Equal("This file type would run, not open. Open it from your editor.", Message(() => EditorOpenPolicy.Check(repo.Path, "deploy.sh", EditorPlatform.MacOS, ["deploy.sh"])));
        Assert.Equal(Path.Combine(repo.Path, "notes.md"), EditorOpenPolicy.Check(repo.Path, "notes.md", EditorPlatform.Windows, ["notes.md"]));
    }

    // ---- The endpoint with a recording fake -------------------------------------------------------------------------------

    /// <summary>A merge that stops with every listed file conflicted, and <c>base.txt</c> clean.</summary>
    private static void MakeConflicted(GitTestRepo repo, params string[] files)
    {
        repo.Commit("base", "base.txt", content: "base\n");
        foreach (var file in files)
        {
            repo.Commit("add " + file, file, content: "base\n");
        }

        repo.Run("switch", "-q", "-c", "feature");
        foreach (var file in files)
        {
            repo.Commit("feature " + file, file, content: "feature\n");
        }

        repo.Run("switch", "-q", "main");
        foreach (var file in files)
        {
            repo.Commit("main " + file, file, content: "main\n");
        }

        Assert.Throws<InvalidOperationException>(() => repo.Run("merge", "feature"));
    }

    private sealed class Recorder
    {
        public List<string> Opened { get; } = [];

        public Task Open(string path, CancellationToken cancellationToken)
        {
            Opened.Add(path);
            return Task.CompletedTask;
        }
    }

    [Fact]
    public async Task The_endpoint_records_one_call_for_an_allowed_file_and_none_for_a_refused_one()
    {
        using var repo = new GitTestRepo();
        // A type that the system would run: .bat is only a text file on macOS.
        var runs = OperatingSystem.IsMacOS() ? "run.command" : "run.bat";
        MakeConflicted(repo, "notes.txt", runs);
        var recorder = new Recorder();
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { OpenInEditor = recorder.Open });
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);
        var path = $"/api/repositories/{id}/open-in-editor";

        // Both files are conflicted, so the type rule is what refuses the second.
        var (allowed, _) = await api.PostAsync(path, new { path = "notes.txt" });
        var (denied, deniedBody) = await api.PostAsync(path, new { path = runs });
        var (clean, cleanBody) = await api.PostAsync(path, new { path = "base.txt" });
        var (outside, _) = await api.PostAsync(path, new { path = "../elsewhere.txt" });
        var (missing, _) = await api.PostAsync(path, new { });

        Assert.Equal(HttpStatusCode.NoContent, allowed);
        Assert.Equal([Path.Combine(GitTestRepo.Real(repo.Path), "notes.txt")], recorder.Opened.Select(opened => Path.GetFullPath(opened)));
        Assert.Equal(HttpStatusCode.Conflict, denied);
        Assert.Equal(EditorOpenPolicy.WouldRun, deniedBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.Conflict, clean);
        Assert.Equal("That file is not conflicted; look again.", cleanBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.Conflict, outside);
        Assert.Equal(HttpStatusCode.BadRequest, missing);
        Assert.Single(recorder.Opened);
    }

    [Fact]
    public async Task Without_a_way_to_open_files_the_endpoint_refuses_with_a_sentence()
    {
        using var repo = new GitTestRepo();
        MakeConflicted(repo, "notes.txt");
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);

        var (status, body) = await api.PostAsync($"/api/repositories/{id}/open-in-editor", new { path = "notes.txt" });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("Opening a file is not available here.", body.GetProperty("error").GetString());
    }

    // ---- The platform adapters, described without starting anything ----------------------------------------------------------

    [Fact]
    public void Windows_starts_the_file_with_the_shell_s_default_action()
    {
        var path = Path.GetFullPath("conflict.txt");

        var info = EditorLauncher.Describe(path, windows: true, macOS: false);

        Assert.True(info.UseShellExecute);
        Assert.Equal(path, info.FileName);
        Assert.Empty(info.ArgumentList);
    }

    [Fact]
    public void MacOS_runs_open_with_the_path_as_its_only_argument_and_no_shell()
    {
        var path = Path.GetFullPath("conflict file.txt");

        var info = EditorLauncher.Describe(path, windows: false, macOS: true);

        Assert.False(info.UseShellExecute);
        Assert.Equal("open", info.FileName);
        Assert.Equal([path], info.ArgumentList);
    }

    [Fact]
    public void A_relative_path_and_an_unsupported_system_are_refused_by_the_adapter()
    {
        Assert.Throws<InvalidOperationException>(() => EditorLauncher.Describe("relative.txt", windows: true, macOS: false));
        Assert.Throws<InvalidOperationException>(() => EditorLauncher.Describe(Path.GetFullPath("a.txt"), windows: false, macOS: false));
    }
}
