using System.Runtime.InteropServices;

namespace ZeusApps.Git.Tests;

public sealed class TempFolderTests
{
    [Fact]
    public void A_folder_with_read_only_files_is_gone_afterwards()
    {
        var folder = new TempFolder();
        Directory.CreateDirectory(folder.File("objects"));
        var file = Path.Combine(folder.File("objects"), "one");
        File.WriteAllText(file, "x");
        File.SetAttributes(file, FileAttributes.ReadOnly);

        folder.Dispose();

        Assert.False(Directory.Exists(folder.Path));
    }

    [Fact]
    public void A_file_that_stays_held_does_not_fail_the_clean_up()
    {
        // Only Windows refuses to delete a file in use.
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        var folder = new TempFolder();
        var library = LoadCopy(folder);
        try
        {
            // The refusal that a program which has just ended gives.
            Assert.Throws<UnauthorizedAccessException>(() => Directory.Delete(folder.Path, recursive: true));

            folder.Dispose();

            Assert.True(File.Exists(folder.File("held.dll")));
        }
        finally
        {
            NativeLibrary.Free(library);
            folder.Dispose();
        }

        Assert.False(Directory.Exists(folder.Path));
    }

    [Fact]
    public void A_file_held_for_a_moment_is_deleted_with_the_folder()
    {
        if (!OperatingSystem.IsWindows())
        {
            return;
        }

        nint library = 0;
        var waits = 0;
        // The file is let go in the first wait, so no clock is involved.
        var folder = new TempFolder(_ =>
        {
            if (waits++ == 0)
            {
                NativeLibrary.Free(library);
            }
        });
        library = LoadCopy(folder);

        folder.Dispose();

        Assert.Equal(1, waits);
        Assert.False(Directory.Exists(folder.Path));
    }

    /// <summary>A loaded library is held as a running program is.</summary>
    private static nint LoadCopy(TempFolder folder)
    {
        File.Copy(Path.Combine(Environment.SystemDirectory, "version.dll"), folder.File("held.dll"));
        return NativeLibrary.Load(folder.File("held.dll"));
    }
}
