using System.ComponentModel;
using System.Runtime.InteropServices;
using Microsoft.Win32.SafeHandles;

namespace ZeusApps.Git.Repositories;

/// <summary>A program that uses a file, as the system names it.</summary>
public sealed record ProgramUse(string Name, int ProcessId);

/// <summary>The files that a program uses, and the programs where the system tells them.</summary>
public sealed record FilesInUse(IReadOnlyList<string> Files, IReadOnlyList<ProgramUse> Programs)
{
    public static readonly FilesInUse None = new([], []);

    public bool Any => Files.Count > 0 || Programs.Count > 0;
}

/// <summary>
/// The platform adapter for design decision 5: whether a program uses one of these files, asked without changing anything. On Windows
/// an open file or a running program would stop a removal half way. Elsewhere it would not, so the check finds nothing, and the rename
/// of the folder is all the check there is.
/// </summary>
public static class FilesInUseCheck
{
    /// <summary>Programs and libraries: a running one can be opened for delete, and only the Restart Manager knows that it runs.</summary>
    private static readonly HashSet<string> ProgramExtensions = new([".exe", ".dll", ".node", ".pyd", ".com", ".scr", ".ocx"], StringComparer.OrdinalIgnoreCase);

    private const int NamedFiles = 20;

    private const int LongestPath = 260;

    /// <param name="files">Full paths of files.</param>
    /// <param name="links">Full paths of links. They are asked only whether they can be deleted themselves.</param>
    /// <exception cref="Win32Exception">The system could not be asked.</exception>
    public static FilesInUse Find(IReadOnlyList<string> files, IReadOnlyList<string> links, CancellationToken cancellationToken = default)
    {
        if (!OperatingSystem.IsWindows())
        {
            return FilesInUse.None;
        }

        var busy = new List<string>();
        foreach (var path in files.Concat(links))
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (!CanDelete(path))
            {
                busy.Add(path);
            }
        }

        // The Restart Manager fails for a path at or beyond the old limit, so those are left to the question above.
        var candidates = busy.Where(path => !links.Contains(path))
            .Concat(files.Where(path => ProgramExtensions.Contains(Path.GetExtension(path))))
            .Where(path => path.Length < LongestPath)
            .Distinct(RepositoryPath.Comparer)
            .ToList();
        var programs = candidates.Count == 0 ? [] : Programs(candidates);
        var named = new List<string>(busy);
        if (programs.Count > 0)
        {
            Name(candidates, named, cancellationToken);
        }

        return busy.Count == 0 && programs.Count == 0 ? FilesInUse.None : new FilesInUse(named, programs);
    }

    /// <summary>Which of these files a program uses: the list is halved until one file is left. The first few are enough to say.</summary>
    private static void Name(List<string> files, List<string> named, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        if (named.Count >= NamedFiles)
        {
            return;
        }

        if (files.Count == 1)
        {
            if (!named.Contains(files[0], RepositoryPath.Comparer))
            {
                named.Add(files[0]);
            }

            return;
        }

        foreach (var half in new[] { files[..(files.Count / 2)], files[(files.Count / 2)..] })
        {
            if (Programs(half).Count > 0)
            {
                Name(half, named, cancellationToken);
            }
        }
    }

    /// <summary>Asks for the right to delete and gives it back at once. It fails while a handle is open that does not share it.</summary>
    private static bool CanDelete(string path)
    {
        const uint Delete = 0x00010000;
        const uint ShareAll = 0x7;
        const uint OpenExisting = 3;
        const uint BackupSemantics = 0x02000000;
        const uint OpenReparsePoint = 0x00200000;
        const int FileNotFound = 2;
        const int PathNotFound = 3;
        using var handle = CreateFileW(FolderTree.Extended(path), Delete, ShareAll, IntPtr.Zero, OpenExisting, BackupSemantics | OpenReparsePoint, IntPtr.Zero);
        return !handle.IsInvalid || Marshal.GetLastPInvokeError() is FileNotFound or PathNotFound;
    }

    private static List<ProgramUse> Programs(List<string> files)
    {
        const int MoreData = 234;
        var key = new char[33]; // CCH_RM_SESSION_KEY + 1
        Require(RmStartSession(out var session, 0, key));
        try
        {
            var names = files.ToArray();
            Require(RmRegisterResources(session, (uint)names.Length, names, 0, IntPtr.Zero, 0, IntPtr.Zero));
            var infos = new ProcessInfo[8];
            while (true)
            {
                var count = (uint)infos.Length;
                var result = RmGetList(session, out var needed, ref count, infos, out _);
                if (result == MoreData)
                {
                    infos = new ProcessInfo[needed + 4];
                    continue;
                }

                Require(result);
                return [.. infos.Take((int)count).Select(info => new ProgramUse(info.AppName, info.Process.ProcessId))];
            }
        }
        finally
        {
            _ = RmEndSession(session);
        }
    }

    private static void Require(int result)
    {
        if (result != 0)
        {
            throw new Win32Exception(result, $"Windows could not say which programs use the files (error {result}).");
        }
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct UniqueProcess
    {
        public int ProcessId;
        public System.Runtime.InteropServices.ComTypes.FILETIME Started;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct ProcessInfo
    {
        public UniqueProcess Process;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)]
        public string AppName;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)]
        public string ServiceName;
        public int ApplicationType;
        public uint AppStatus;
        public uint SessionId;
        public int Restartable;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint disposition, uint flags, IntPtr template);

    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
    private static extern int RmStartSession(out uint session, int flags, [Out] char[] sessionKey);

    [DllImport("rstrtmgr.dll")]
    private static extern int RmEndSession(uint session);

    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
    private static extern int RmRegisterResources(uint session, uint files, string[] fileNames, uint applications, IntPtr uniqueProcesses, uint services, IntPtr serviceNames);

    [DllImport("rstrtmgr.dll", CharSet = CharSet.Unicode)]
    private static extern int RmGetList(uint session, out uint needed, ref uint count, [In, Out] ProcessInfo[] processes, out uint rebootReasons);
}
