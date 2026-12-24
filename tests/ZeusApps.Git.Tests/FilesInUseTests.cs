using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class FilesInUseTests
{
    [Fact]
    public void Free_files_are_free_also_read_only_ones_and_libraries_beyond_the_old_path_limit()
    {
        using var folder = new TempFolder();
        var readOnly = folder.File("read-only.txt");
        File.WriteAllText(readOnly, "x");
        var deep = Path.Combine([folder.Path, .. Enumerable.Repeat(new string('d', 60), 6)]);
        Directory.CreateDirectory(deep);
        var library = Path.Combine(deep, "library.dll");
        File.WriteAllText(library, "x");
        File.SetAttributes(readOnly, FileAttributes.ReadOnly);
        try
        {
            Assert.False(FilesInUseCheck.Find([readOnly, library], []).Any);
        }
        finally
        {
            File.SetAttributes(readOnly, FileAttributes.Normal);
        }
    }
}
