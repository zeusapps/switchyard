namespace ZeusApps.Git.Repositories;

/// <summary>
/// The one repair the app makes (decision 4): a broken <c>refs/remotes/&lt;remote&gt;/HEAD</c> of a configured remote. The caller holds the
/// repository's write queue. The reference read says whether the ref is broken and its remote is configured
/// (<see cref="BrokenReference.CanRepair"/>). Git refuses to change a ref file that it cannot read, so the loose file of that one ref is
/// deleted when git failed to remove it. Nothing else is touched, and the network is not used.
/// </summary>
internal static class ReferenceRepair
{
    public static async Task RepairRemoteHeadAsync(GitClient git, RepositoryLocation location, string name)
    {
        var remote = BrokenReference.RemoteOfHead(name) ?? throw new ArgumentException("Only the default-branch pointer of a remote (refs/remotes/<remote>/HEAD) is repaired.", nameof(name));
        if (remote.Split('/').Any(part => part.Length == 0 || part.StartsWith('.')) || name.Contains('\\'))
        {
            throw new ArgumentException("That is not a ref name.", nameof(name));
        }

        var broken = (await ReferenceReader.ReadAsync(git, location)).BrokenReferences.FirstOrDefault(candidate => candidate.Name == name)
            ?? throw new ArgumentException($"{name} is not broken.", nameof(name));
        if (!broken.CanRepair)
        {
            throw new ArgumentException($"There is no remote named '{remote}'.", nameof(name));
        }

        var loose = Path.GetFullPath(Path.Combine(location.CommonFolder, name.Replace('/', Path.DirectorySeparatorChar)));
        RefuseLink(location.CommonFolder, loose, name);
        if (File.Exists(loose + ".lock"))
        {
            throw new WriteRefusedException($"Unable to create '{name}.lock': File exists. Another git process seems to be running in this repository.");
        }

        var saved = File.Exists(loose) ? await File.ReadAllBytesAsync(loose) : null;
        try
        {
            var removed = await git.RunWriteAsync(location.TopFolder, ["update-ref", "-d", "--no-deref", name]);
            if (removed.ExitCode != 0)
            {
                // Git does not touch a ref file that it cannot read.
                if (saved is null)
                {
                    throw new GitException(RepositoryWriter.Message(removed), removed.ExitCode, "update-ref");
                }

                File.Delete(loose);

                // With the unreadable file gone, git can remove a packed entry that it hid. It exits 0 when nothing is left.
                await git.RunWriteCheckedAsync(location.TopFolder, ["update-ref", "-d", "--no-deref", name]);
            }

            var target = await ExistsAsync(git, location, $"refs/remotes/{remote}/main") ? $"refs/remotes/{remote}/main"
                : await ExistsAsync(git, location, $"refs/remotes/{remote}/master") ? $"refs/remotes/{remote}/master"
                : null;
            if (target is not null)
            {
                await git.RunWriteCheckedAsync(location.TopFolder, ["symbolic-ref", name, target]);
            }
        }
        catch
        {
            // A repair that fails leaves the ref as it was, so the notice stays.
            if (saved is not null && !File.Exists(loose))
            {
                await File.WriteAllBytesAsync(loose, saved);
            }

            throw;
        }
    }

    /// <summary>The file, or a folder between it and the git directory, that is a link or a junction would lead the deletion out of the repository: refused before anything is written.</summary>
    private static void RefuseLink(string commonFolder, string loose, string name)
    {
        var root = Path.GetFullPath(commonFolder).TrimEnd(Path.DirectorySeparatorChar);
        for (var path = loose; path.Length > root.Length && path.StartsWith(root, StringComparison.Ordinal); path = Path.GetDirectoryName(path)!)
        {
            FileSystemInfo info = File.Exists(path) ? new FileInfo(path) : new DirectoryInfo(path);
            // Not the reparse flag: a cloud placeholder carries it too and is no link.
            if (info.Exists && info.LinkTarget is not null)
            {
                throw new WriteRefusedException($"Refusing to change '{name}': it is reached through a link.");
            }
        }
    }

    private static async Task<bool> ExistsAsync(GitClient git, RepositoryLocation location, string name) =>
        (await git.RunAsync(location.TopFolder, ["rev-parse", "--verify", "--quiet", name + "^{commit}"])).ExitCode == 0;
}
