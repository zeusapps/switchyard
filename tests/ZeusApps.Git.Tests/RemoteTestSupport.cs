namespace ZeusApps.Git.Tests;

/// <summary>
/// Local bare repositories as remotes, and helpers for hooks. Every remote is a folder next to the test repository, so no test
/// can reach a network or the project's own remote; a remote that must be unreachable uses 127.0.0.1 and a closed port.
/// </summary>
internal static class RemoteTestSupport
{
    /// <summary>Makes a bare repository next to the repository and adds it as a remote. Returns its path.</summary>
    public static string AddRemote(GitTestRepo repo, string name = "origin")
    {
        var path = repo.Sibling(name + ".git");
        Directory.CreateDirectory(path);
        repo.RunIn(path, "init", "-q", "--bare", "-b", "main");
        repo.Run("remote", "add", name, path);
        return path;
    }

    /// <summary>Clones a remote into a folder next to the repository, for "somebody else" to commit and push.</summary>
    public static string Clone(GitTestRepo repo, string remotePath, string name)
    {
        var path = repo.Sibling(name);
        repo.RunIn(repo.Sibling(string.Empty), "clone", "-q", remotePath, path);
        return path;
    }

    public static string CommitIn(GitTestRepo repo, string folder, string message, string file = "other.txt")
    {
        File.WriteAllText(Path.Combine(folder, file), message + "\n");
        repo.RunIn(folder, "add", "--", file);
        repo.RunIn(folder, "commit", "-q", "-m", message);
        return repo.RunIn(folder, "rev-parse", "HEAD");
    }

    public static void WriteHook(string gitFolder, string name, string script)
    {
        var file = Path.Combine(gitFolder, "hooks", name);
        Directory.CreateDirectory(Path.GetDirectoryName(file)!);
        File.WriteAllText(file, "#!/bin/sh\n" + script + "\n");
        if (!OperatingSystem.IsWindows())
        {
            File.SetUnixFileMode(file, UnixFileMode.UserRead | UnixFileMode.UserWrite | UnixFileMode.UserExecute);
        }
    }

    /// <summary>A path in a form that a shell script and git accept on both systems (forward slashes).</summary>
    public static string ForShell(string path) => path.Replace('\\', '/');
}
