using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The delete that never follows links, with real junctions and symbolic links whose targets are compared file by file.</summary>
public sealed class FolderTreeTests
{
    private static string Extended(string path) => OperatingSystem.IsWindows() ? @"\\?\" + path : path;

    [Fact]
    public void Deleting_a_folder_removes_its_links_and_leaves_everything_behind_them()
    {
        using var repo = new RemovalRepo();
        var folder = Path.Combine(repo.Root, "doomed");
        RemovalRepo.Write(folder, "a.txt", "a");
        repo.Junction(Path.Combine(folder, "docs"), repo.Shared);
        repo.Junction(Path.Combine(folder, "one", "two", "three", "four", "docs"), Path.Combine(repo.Shared, "deep"));
        // Back to the folder itself, and on to the folder that holds everything.
        repo.Junction(Path.Combine(folder, "one", "self"), folder);
        repo.Junction(Path.Combine(folder, "up"), repo.Root);
        try
        {
            Directory.CreateSymbolicLink(Path.Combine(folder, "one", "symbolic"), repo.Shared);
            File.CreateSymbolicLink(Path.Combine(folder, "one", "two", "plan.md"), Path.Combine(repo.Shared, "plan.md"));
            File.CreateSymbolicLink(Path.Combine(folder, "one", "read-only.md"), Path.Combine(repo.Shared, "deep", "locked.md"));
        }
        catch (Exception e) when (OperatingSystem.IsWindows() && e is IOException or UnauthorizedAccessException)
        {
            // Without the privilege for symbolic links the junctions are still tried.
        }

        // What Windows cannot name in the ordinary way, and a path beyond its old limit.
        File.WriteAllText(Extended(Path.Combine(folder, "nul")), "device name");
        File.WriteAllText(Extended(Path.Combine(folder, "dot.")), "trailing dot");
        var deep = Path.Combine([folder, .. Enumerable.Repeat(new string('d', 60), 6)]);
        Directory.CreateDirectory(Extended(deep));
        File.WriteAllText(Extended(Path.Combine(deep, "long.txt")), "long");
        File.SetAttributes(Extended(Path.Combine(deep, "long.txt")), FileAttributes.ReadOnly);
        var shared = RemovalRepo.Snapshot(repo.Shared);
        var beside = File.ReadAllText(Path.Combine(repo.Main, "src", "code.txt"));

        var left = FolderTree.Delete(repo.Inside(folder));

        Assert.Empty(left);
        Assert.False(Directory.Exists(folder));
        Assert.Equal(shared, RemovalRepo.Snapshot(repo.Shared));
        Assert.Equal(beside, File.ReadAllText(Path.Combine(repo.Main, "src", "code.txt")));
    }

    [Fact]
    public void A_link_that_cannot_be_removed_stops_the_delete_before_any_file()
    {
        if (!OperatingSystem.IsWindows())
        {
            return; // An open handle stops a delete on Windows only.
        }

        using var repo = new RemovalRepo();
        var folder = Path.Combine(repo.Root, "doomed");
        RemovalRepo.Write(folder, "a.txt", "a");
        RemovalRepo.Write(folder, "sub/b.txt", "b");
        var link = Path.Combine(folder, "sub", "docs");
        repo.Junction(link, repo.Shared);
        var before = RemovalRepo.Snapshot(folder);
        using var held = RemovalRepo.HoldLink(link);

        var left = FolderTree.Delete(repo.Inside(folder));

        Assert.Equal([link], left);
        Assert.Equal(before, RemovalRepo.Snapshot(folder));
    }

    [Fact]
    public void A_file_that_cannot_be_deleted_stays_and_the_rest_goes()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        using var repo = new RemovalRepo();
        var folder = Path.Combine(repo.Root, "doomed");
        RemovalRepo.Write(folder, "a.txt", "a");
        RemovalRepo.Write(folder, "sub/held.txt", "held");
        var held = Path.Combine(folder, "sub", "held.txt");
        using (new FileStream(held, FileMode.Open, FileAccess.Read, FileShare.Read))
        {
            Assert.Equal([held], FolderTree.Delete(repo.Inside(folder)));
            Assert.False(File.Exists(Path.Combine(folder, "a.txt")));
            Assert.True(File.Exists(held));
        }

        Assert.Empty(FolderTree.Delete(repo.Inside(folder)));
        Assert.False(Directory.Exists(folder));
    }
}
