using System.Runtime.InteropServices;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// What a folder holds, without anything behind a link: the files, the links themselves, the folders in it that are repositories of
/// their own, and the folders that have a disk mounted on them. All paths are full paths below <see cref="Root"/>.
/// </summary>
public sealed record FolderContent(
    string Root,
    IReadOnlyList<string> Files,
    IReadOnlyList<string> Links,
    IReadOnlyList<string> Repositories,
    IReadOnlyList<string> Mounted)
{
    /// <summary>The path relative to the folder, with forward slashes, as git writes paths.</summary>
    public string Relative(string path) => path[(Root.Length + 1)..].Replace(Path.DirectorySeparatorChar, '/');
}

/// <summary>
/// Walks and deletes a folder without ever following a link (design decision 3): a junction, a symbolic link or a mount point is a
/// leaf. On Windows every path is given in its extended form, so that a long name, a name that ends in a dot or a space, and a name
/// such as <c>nul</c> mean that very entry and nothing else.
/// </summary>
public static class FolderTree
{
    /// <summary>What stands at a path (<see cref="At"/>).</summary>
    internal enum Standing
    {
        Nothing,
        File,
        Folder,
        SymbolicLink,

        /// <summary>A junction or a mounted disk: git takes it for a folder and goes into it.</summary>
        OtherLink,
    }

    private static readonly EnumerationOptions Everything = new() { AttributesToSkip = 0, IgnoreInaccessible = false };

    /// <summary>
    /// True for an entry that stands for something else: on Windows a reparse point whose tag is a name surrogate (junction, symbolic
    /// link, mount point; a cloud placeholder is not one), elsewhere a symbolic link. When the tag cannot be read the entry counts as
    /// a link, so that nothing behind it is touched.
    /// </summary>
    public static bool IsLink(FileSystemInfo entry)
    {
        if ((entry.Attributes & FileAttributes.ReparsePoint) == 0)
        {
            return false;
        }

        return OperatingSystem.IsWindows() ? IsNameSurrogate(entry.FullName) : entry.LinkTarget is not null;
    }

    /// <summary>
    /// What stands at this path, for a change that must neither go through a link nor clear what is there. A look that fails is an
    /// exception, never "nothing" or "no link".
    /// </summary>
    /// <exception cref="IOException">The path cannot be looked at.</exception>
    /// <exception cref="UnauthorizedAccessException">The path may not be looked at.</exception>
    internal static Standing At(string path)
    {
        const uint SymbolicLinkTag = 0xA000000C;
        FileAttributes attributes;
        try
        {
            attributes = File.GetAttributes(Extended(path));
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return Standing.Nothing;
        }

        if ((attributes & FileAttributes.ReparsePoint) != 0)
        {
            // Outside Windows a reparse point is a symbolic link.
            var tag = OperatingSystem.IsWindows() ? ReparseTag(path) ?? throw new IOException("The reparse point cannot be read.") : SymbolicLinkTag;
            if (tag == SymbolicLinkTag)
            {
                return Standing.SymbolicLink;
            }

            if ((tag & NameSurrogate) != 0)
            {
                return Standing.OtherLink;
            }
        }

        return (attributes & FileAttributes.Directory) != 0 ? Standing.Folder : Standing.File;
    }

    /// <summary>
    /// True for a real folder that holds nothing but empty real folders, so that clearing it loses nothing. No link is followed, and
    /// no junction, mounted disk or other reparse point counts as such a folder.
    /// </summary>
    /// <exception cref="IOException">A folder cannot be looked at.</exception>
    /// <exception cref="UnauthorizedAccessException">A folder may not be looked at.</exception>
    internal static bool HoldsOnlyFolders(string folder)
    {
        folder = RepositoryPath.Normalize(folder);
        if ((File.GetAttributes(Extended(folder)) & FileAttributes.ReparsePoint) != 0
            || !OperatingSystem.IsWindows() && DriveInfo.GetDrives().Any(drive => RepositoryPath.AreSame(drive.Name, folder)))
        {
            return false;
        }

        var content = Walk(folder);
        return content.Files.Count == 0 && content.Links.Count == 0 && content.Repositories.Count == 0 && content.Mounted.Count == 0;
    }

    /// <summary>True when the folder itself is a link. False when there is no folder.</summary>
    public static bool IsLinkFolder(string folder)
    {
        var info = new DirectoryInfo(Extended(folder));
        return info.Exists && IsLink(info);
    }

    /// <exception cref="IOException">A folder cannot be read. The message is for the user and names it.</exception>
    public static FolderContent Walk(string root, CancellationToken cancellationToken = default)
    {
        root = RepositoryPath.Normalize(root);
        var files = new List<string>();
        var links = new List<string>();
        var repositories = new List<string>();
        var mounted = new List<string>();
        // Outside Windows a mounted disk is not a link, so it is looked up among the drives.
        var drives = OperatingSystem.IsWindows()
            ? null
            : DriveInfo.GetDrives().Select(drive => RepositoryPath.Normalize(drive.Name)).ToHashSet(RepositoryPath.Comparer);
        var folders = new Stack<string>();
        folders.Push(root);
        while (folders.TryPop(out var folder))
        {
            cancellationToken.ThrowIfCancellationRequested();
            var nested = folder.Length > root.Length;
            bool head = false, objects = false, refs = false, git = false;
            try
            {
                foreach (var entry in new DirectoryInfo(Extended(folder)).EnumerateFileSystemInfos("*", Everything))
                {
                    var path = Path.Combine(folder, entry.Name);
                    git |= entry.Name.Equals(".git", StringComparison.OrdinalIgnoreCase);
                    if (IsLink(entry))
                    {
                        links.Add(path);
                    }
                    else if (entry is DirectoryInfo)
                    {
                        objects |= entry.Name.Equals("objects", StringComparison.OrdinalIgnoreCase);
                        refs |= entry.Name.Equals("refs", StringComparison.OrdinalIgnoreCase);
                        if (drives?.Contains(path) == true)
                        {
                            mounted.Add(path);
                        }
                        else
                        {
                            folders.Push(path);
                        }
                    }
                    else
                    {
                        head |= entry.Name.Equals("HEAD", StringComparison.OrdinalIgnoreCase);
                        files.Add(path);
                    }
                }
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // .NET's own text holds the extended form of the path.
                var name = nested ? folder[(root.Length + 1)..].Replace(Path.DirectorySeparatorChar, '/') : root;
                throw new IOException($"The folder '{name}' cannot be read, so what would be lost cannot all be named. Allow access to it, then try again.", e);
            }

            // A clone or a submodule has a .git; a bare repository is a folder with HEAD, objects and refs.
            if (nested && (git || (head && objects && refs)))
            {
                repositories.Add(folder);
            }
        }

        return new FolderContent(root, files, links, repositories, mounted);
    }

    /// <summary>
    /// Deletes the folder. The links go first: when one cannot be removed, no file is deleted. Then the files and folders, each folder
    /// looked at again right before its content goes. What cannot be deleted stays, and the rest is deleted all the same.
    /// </summary>
    /// <returns>The paths that are left, empty when the folder is gone.</returns>
    public static IReadOnlyList<string> Delete(string root)
    {
        root = RepositoryPath.Normalize(root);
        var left = new List<string>();
        if (!Directory.Exists(Extended(root)))
        {
            return left;
        }

        try
        {
            var content = Walk(root);
            if (content.Mounted.Count > 0)
            {
                return content.Mounted;
            }

            foreach (var link in content.Links)
            {
                if (!TryRemoveLink(link))
                {
                    return [link];
                }
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return [root];
        }

        DeleteFolder(root, left);
        return left;
    }

    /// <summary>True for a Windows junction (or a mounted disk), as against a symbolic link.</summary>
    internal static bool IsJunction(string path)
    {
        const uint MountPointTag = 0xA0000003;
        return ReparseTag(path) == MountPointTag;
    }

    /// <summary>The reparse tag of a reparse point on Windows; null when the entry cannot be read.</summary>
    private static uint? ReparseTag(string path)
    {
        var handle = FindFirstFileExW(Extended(path), FindExInfoBasic, out var data, FindExSearchNameMatch, IntPtr.Zero, 0);
        if (handle == -1)
        {
            return null;
        }

        FindClose(handle);
        return data.Reserved0;
    }

    /// <summary>The path in the form that Windows takes as it is, without its length limit; unchanged elsewhere.</summary>
    internal static string Extended(string path)
    {
        if (!OperatingSystem.IsWindows())
        {
            return path;
        }

        // Windows takes an extended path as it is: with a "/", as git writes paths, it names nothing.
        path = path.Replace('/', '\\');
        if (path.StartsWith(@"\\?\", StringComparison.Ordinal))
        {
            return path;
        }

        return path.StartsWith(@"\\", StringComparison.Ordinal) ? @"\\?\UNC\" + path[2..] : @"\\?\" + path;
    }

    private static void DeleteFolder(string folder, List<string> left)
    {
        var before = left.Count;
        try
        {
            var info = new DirectoryInfo(Extended(folder));
            if (!info.Exists)
            {
                return;
            }

            if (IsLink(info))
            {
                if (!TryRemoveLink(folder))
                {
                    left.Add(folder);
                }

                return;
            }

            foreach (var entry in info.EnumerateFileSystemInfos("*", Everything).ToList())
            {
                var path = Path.Combine(folder, entry.Name);
                if (IsLink(entry))
                {
                    if (!TryRemoveLink(path))
                    {
                        left.Add(path);
                    }
                }
                else if (entry is DirectoryInfo)
                {
                    DeleteFolder(path, left);
                }
                else
                {
                    try
                    {
                        // Git's object files and many build outputs are read-only; git deletes them too.
                        // Only Windows needs this. Elsewhere a file with a second hard link shares its permissions.
                        if (OperatingSystem.IsWindows() && (entry.Attributes & FileAttributes.ReadOnly) != 0)
                        {
                            entry.Attributes = FileAttributes.Normal;
                        }

                        entry.Delete();
                    }
                    catch (Exception e) when (e is IOException or UnauthorizedAccessException)
                    {
                        left.Add(path);
                    }
                }
            }

            // With something left inside, the folder stays; naming it too would say nothing more.
            if (left.Count == before)
            {
                if ((info.Attributes & FileAttributes.ReadOnly) != 0)
                {
                    info.Attributes = FileAttributes.Directory;
                }

                info.Delete(recursive: false);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            left.Add(folder);
        }
    }

    /// <summary>Removes the link itself. What it points at is not opened.</summary>
    private static bool TryRemoveLink(string path)
    {
        try
        {
            var extended = Extended(path);
            var attributes = File.GetAttributes(extended);
            // Only on Windows: elsewhere the permissions of a symbolic link are those of its target, and setting them follows it.
            if (OperatingSystem.IsWindows() && (attributes & FileAttributes.ReadOnly) != 0)
            {
                File.SetAttributes(extended, attributes & ~FileAttributes.ReadOnly);
            }

            if ((attributes & FileAttributes.Directory) != 0)
            {
                Directory.Delete(extended, recursive: false);
            }
            else
            {
                File.Delete(extended);
            }

            return true;
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            return true;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }

    /// <summary>The bit of a reparse tag that says it stands for something else.</summary>
    private const uint NameSurrogate = 0x20000000;

    private static bool IsNameSurrogate(string path)
    {
        var handle = FindFirstFileExW(Extended(path), FindExInfoBasic, out var data, FindExSearchNameMatch, IntPtr.Zero, 0);
        if (handle == -1)
        {
            return true;
        }

        FindClose(handle);
        return (data.Reserved0 & NameSurrogate) != 0;
    }

    private const int FindExInfoBasic = 1;
    private const int FindExSearchNameMatch = 0;

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct FindData
    {
        public uint Attributes;
        public System.Runtime.InteropServices.ComTypes.FILETIME Created;
        public System.Runtime.InteropServices.ComTypes.FILETIME Accessed;
        public System.Runtime.InteropServices.ComTypes.FILETIME Written;
        public uint SizeHigh;
        public uint SizeLow;
        /// <summary>The reparse tag when the entry is a reparse point.</summary>
        public uint Reserved0;
        public uint Reserved1;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string Name;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 14)]
        public string ShortName;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern nint FindFirstFileExW(string name, int infoLevel, out FindData data, int searchOp, IntPtr filter, int flags);

    [DllImport("kernel32.dll")]
    private static extern bool FindClose(nint handle);
}
