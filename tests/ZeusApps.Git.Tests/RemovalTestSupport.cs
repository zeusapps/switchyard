using System.Diagnostics;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>
/// A repository with worktrees to remove, and a folder of shared documents beside them that links point at. Everything lies in one
/// disposable folder, and <see cref="Inside"/> is called with a path before anything removes it.
/// </summary>
internal sealed class RemovalRepo : IDisposable
{
    private readonly List<Process> processes = [];

    public RemovalRepo()
    {
        Git = new GitTestRepo();
        Git.WriteFile(".gitignore", ".env\nbin/\nnode_modules/\n*.log\n");
        Git.WriteFile("src/code.txt", "code\n");
        Git.Run("add", "-A");
        Git.CommitStaged("one");
        Root = GitTestRepo.Real(Git.Root);
        Main = Path.Combine(Root, "repo");
        Shared = Path.Combine(Root, "shared");
        Write(Shared, "plan.md", "the plan");
        Write(Shared, "deep/er/notes.md", "notes");
        Write(Shared, "deep/locked.md", "read-only document");
        File.SetAttributes(Path.Combine(Shared, "deep", "locked.md"), FileAttributes.ReadOnly);
    }

    public GitTestRepo Git { get; }

    /// <summary>The disposable folder, as git spells it.</summary>
    public string Root { get; }

    public string Main { get; }

    /// <summary>The documents behind the links. Nothing may change here.</summary>
    public string Shared { get; }

    public string Inside(string path)
    {
        Assert.True(RepositoryPath.IsInside(path, Root) && !RepositoryPath.AreSame(path, Root), $"{path} is not inside the test's folder.");
        return path;
    }

    /// <summary>A linked worktree on a new branch of that name, at the tip of main.</summary>
    public string AddWorktree(string name, params string[] options)
    {
        var folder = Path.Combine(Root, "wt-" + name);
        Git.Run(["worktree", "add", "-q", .. options.Length > 0 ? options : ["-b", name], folder]);
        return folder;
    }

    public void Commit(string worktree, string file)
    {
        Write(worktree, file, file);
        Git.RunIn(worktree, "add", "-f", "--", file);
        Git.RunIn(worktree, "commit", "-q", "-m", "add " + file);
    }

    public bool Lists(string worktree) =>
        Git.Run("worktree", "list", "--porcelain").Split('\n')
            .Any(line => line.StartsWith("worktree ", StringComparison.Ordinal) && RepositoryPath.AreSame(line["worktree ".Length..].Trim(), worktree));

    public bool HasBranch(string name) => Git.Run("for-each-ref", "--format=%(refname:short)", "refs/heads/" + name).Length > 0;

    public RepositoryFolder Folder => new(Git.Client, Path.Combine(Main, ".git"));

    public WorktreeRemoval Removal => new(Folder);

    public Task<RemovalRead> ReadAsync(string worktree) => Removal.ReadAsync(worktree, CancellationToken.None);

    /// <summary>Asks and confirms, as the user does who agrees to what the question names.</summary>
    public async Task<RemovalResult> RemoveAsync(string worktree, bool deleteBranch = false, WorktreeRemoval? removal = null)
    {
        removal ??= Removal;
        var read = await removal.ReadAsync(Inside(worktree), CancellationToken.None);
        return await removal.RemoveAsync(worktree, read.Keys.ToHashSet(), deleteBranch, CancellationToken.None);
    }

    public static void Write(string folder, string name, string content)
    {
        var full = Path.GetFullPath(Path.Combine(folder, name));
        Directory.CreateDirectory(Path.GetDirectoryName(full)!);
        File.WriteAllText(full, content);
    }

    /// <summary>A junction on Windows, which needs no privilege; a symbolic link elsewhere.</summary>
    public void Junction(string link, string target)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(link)!);
        if (OperatingSystem.IsWindows())
        {
            Git.RunProgram("cmd", "/c", "mklink", "/J", link, target);
        }
        else
        {
            Directory.CreateSymbolicLink(link, target);
        }
    }

    /// <summary>Every folder, file and file content below a folder, without going into links.</summary>
    public static List<string> Snapshot(string folder)
    {
        var options = new EnumerationOptions { AttributesToSkip = 0 };
        var lines = new List<string>();
        void Read(DirectoryInfo directory)
        {
            foreach (var entry in directory.EnumerateFileSystemInfos("*", options))
            {
                var name = Path.GetRelativePath(folder, entry.FullName);
                if (entry.LinkTarget is not null)
                {
                    lines.Add(name + " -> link");
                }
                else if (entry is DirectoryInfo child)
                {
                    lines.Add(name + "/");
                    Read(child);
                }
                else
                {
                    lines.Add($"{name} [{entry.Attributes & FileAttributes.ReadOnly}] {File.ReadAllText(entry.FullName)}");
                }
            }
        }

        Read(new DirectoryInfo(folder));
        lines.Sort(StringComparer.Ordinal);
        return lines;
    }

    private static string Helper => Path.Combine(
        AppContext.BaseDirectory,
        OperatingSystem.IsWindows() ? "ZeusApps.Git.Tests.Helper.exe" : "ZeusApps.Git.Tests.Helper");

    /// <summary>Copies the helper program into a folder, so that a program can run from inside a worktree.</summary>
    public static string CopyHelper(string folder)
    {
        Directory.CreateDirectory(folder);
        foreach (var file in Directory.GetFiles(AppContext.BaseDirectory, "ZeusApps.Git.Tests.Helper*"))
        {
            File.Copy(file, Path.Combine(folder, Path.GetFileName(file)));
        }

        return Path.Combine(folder, Path.GetFileName(Helper));
    }

    /// <summary>Starts the helper, which this object ends again.</summary>
    public Process Start(string? program, string workingDirectory, params string[] arguments)
    {
        var start = new ProcessStartInfo(program ?? Helper) { WorkingDirectory = workingDirectory, UseShellExecute = false, CreateNoWindow = true };
        foreach (var argument in arguments)
        {
            start.ArgumentList.Add(argument);
        }

        var process = Process.Start(start)!;
        processes.Add(process);
        return process;
    }

    /// <summary>Another program opens the file so that it cannot be deleted; returns once it has.</summary>
    public async Task<Process> HoldAsync(string file)
    {
        var ready = Path.Combine(Root, "ready-" + Guid.NewGuid().ToString("N"));
        var process = Start(null, Root, "lock", file, ready);
        await UntilExistsAsync(ready, process);
        return process;
    }

    public static async Task UntilExistsAsync(string file, Process process)
    {
        while (!File.Exists(file))
        {
            Assert.False(process.HasExited, "The helper ended before it was ready.");
            await Task.Delay(20);
        }
    }

    public static void End(Process process)
    {
        process.Kill(entireProcessTree: true);
        process.WaitForExit();
    }

    /// <summary>Holds a link itself open, without the file or folder behind it.</summary>
    public static SafeFileHandle HoldLink(string link)
    {
        const uint ReadAccess = 0x80000000;
        const uint ShareReadWrite = 0x3;
        const uint OpenExisting = 3;
        const uint BackupSemanticsAndReparsePoint = 0x02200000;
        var handle = CreateFileW(link, ReadAccess, ShareReadWrite, IntPtr.Zero, OpenExisting, BackupSemanticsAndReparsePoint, IntPtr.Zero);
        Assert.False(handle.IsInvalid);
        return handle;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);

    public void Dispose()
    {
        foreach (var process in processes)
        {
            if (!process.HasExited)
            {
                End(process);
            }

            process.Dispose();
        }

        // The links go first, without what they point at, so that the clean-up of the folder meets none.
        var options = new EnumerationOptions { AttributesToSkip = 0, IgnoreInaccessible = true };
        void RemoveLinks(DirectoryInfo directory)
        {
            foreach (var entry in directory.EnumerateFileSystemInfos("*", options))
            {
                if (entry.LinkTarget is not null)
                {
                    entry.Delete();
                }
                else if (entry is DirectoryInfo child)
                {
                    RemoveLinks(child);
                }
            }
        }

        try
        {
            RemoveLinks(new DirectoryInfo(Git.Root));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // A leftover temporary folder does no harm.
        }

        Git.Dispose();
    }
}
