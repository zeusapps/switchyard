using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Text;
using Microsoft.Win32.SafeHandles;

namespace ZeusApps.Git.Repositories;

/// <summary>Makes one link in a new worktree. Nothing that exists is replaced, and nothing is written through a link.</summary>
public static class LinkMaker
{
    /// <returns>Null when the link was made, else why it was not.</returns>
    public static string? Make(string worktree, WorktreeLink link)
    {
        var parts = link.Path.Split('/');
        if (parts.Any(part => part is "" or "." or ".." || part.Equals(".git", StringComparison.OrdinalIgnoreCase)))
        {
            return "The path cannot take a link.";
        }

        if (link.Missing)
        {
            return $"The target {link.Target} does not exist.";
        }

        try
        {
            var current = RepositoryPath.Normalize(worktree);
            for (var i = 0; i < parts.Length; i++)
            {
                current = Path.Combine(current, parts[i]);
                if (Attributes(current) is not { } found)
                {
                    if (i < parts.Length - 1)
                    {
                        Directory.CreateDirectory(FolderTree.Extended(current));
                    }

                    continue;
                }

                if (i == parts.Length - 1)
                {
                    return "Something is at this path already.";
                }

                // The parent is looked at before anything is made below it.
                if ((found & FileAttributes.ReparsePoint) != 0 && FolderTree.IsLink(new DirectoryInfo(FolderTree.Extended(current))))
                {
                    return $"{string.Join('/', parts[..(i + 1)])} is a link, and nothing is written through it.";
                }

                if ((found & FileAttributes.Directory) == 0)
                {
                    return $"{string.Join('/', parts[..(i + 1)])} is a file.";
                }
            }

            switch (link.Kind)
            {
                case LinkKind.Junction when OperatingSystem.IsWindows():
                    MakeJunction(current, link.Target);
                    break;
                case LinkKind.File:
                    File.CreateSymbolicLink(current, link.Target);
                    break;
                default:
                    Directory.CreateSymbolicLink(current, link.Target);
                    break;
            }

            return null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            return e.Message;
        }
    }

    private static FileAttributes? Attributes(string path)
    {
        try
        {
            return File.GetAttributes(FolderTree.Extended(path));
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return null;
        }
    }

    /// <summary>A junction is an empty folder with a mount point written on it; .NET has no call for it, and <c>mklink</c> would read the names as a command line.</summary>
    private static void MakeJunction(string link, string target)
    {
        var extended = FolderTree.Extended(link);
        // Fails when the folder exists, so that no folder of another program is turned into a link.
        if (!CreateDirectoryW(extended, IntPtr.Zero))
        {
            throw new Win32Exception(Marshal.GetLastWin32Error());
        }

        var made = false;
        try
        {
            using var handle = CreateFileW(extended, GenericWrite, ShareAll, IntPtr.Zero, OpenExisting, BackupSemanticsAndReparsePoint, IntPtr.Zero);
            if (handle.IsInvalid)
            {
                throw new Win32Exception(Marshal.GetLastWin32Error());
            }

            var substitute = Encoding.Unicode.GetBytes(@"\??\" + target);
            var print = Encoding.Unicode.GetBytes(target);
            var data = new byte[16 + substitute.Length + 2 + print.Length + 2];
            BitConverter.TryWriteBytes(data.AsSpan(0), MountPointTag);
            BitConverter.TryWriteBytes(data.AsSpan(4), (ushort)(data.Length - 8));
            BitConverter.TryWriteBytes(data.AsSpan(10), (ushort)substitute.Length);
            BitConverter.TryWriteBytes(data.AsSpan(12), (ushort)(substitute.Length + 2));
            BitConverter.TryWriteBytes(data.AsSpan(14), (ushort)print.Length);
            substitute.CopyTo(data, 16);
            print.CopyTo(data, 16 + substitute.Length + 2);
            if (!DeviceIoControl(handle, SetReparsePoint, data, data.Length, IntPtr.Zero, 0, out _, IntPtr.Zero))
            {
                throw new Win32Exception(Marshal.GetLastWin32Error());
            }

            made = true;
        }
        finally
        {
            if (!made)
            {
                Directory.Delete(extended, recursive: false);
            }
        }
    }

    private const uint MountPointTag = 0xA0000003;
    private const uint GenericWrite = 0x40000000;
    private const uint ShareAll = 0x7;
    private const uint OpenExisting = 3;
    private const uint BackupSemanticsAndReparsePoint = 0x02200000;
    private const uint SetReparsePoint = 0x000900A4;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool CreateDirectoryW(string name, IntPtr security);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);

    [DllImport("kernel32.dll", SetLastError = true)]
    [return: MarshalAs(UnmanagedType.Bool)]
    private static extern bool DeviceIoControl(SafeFileHandle device, uint code, byte[] input, int inputSize, IntPtr output, int outputSize, out int returned, IntPtr overlapped);
}
