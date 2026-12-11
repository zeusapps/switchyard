namespace ZeusApps.Git.Repositories;

/// <summary>What the list needs to know about an untracked file, read from the file itself.</summary>
internal static class UntrackedFiles
{
    /// <summary>Git's own rule: a file is binary when a NUL byte is among its first 8,000 bytes.</summary>
    public const int BinaryProbeLength = 8000;

    public static (string Mode, int? Lines, bool IsBinary) Describe(string topFolder, string path)
    {
        var full = Path.Combine(topFolder, path);
        var info = new FileInfo(full);
        if (info.LinkTarget is not null)
        {
            return (DiffRecord.SymbolicLink, 1, false);
        }

        var mode = !OperatingSystem.IsWindows() && info.Exists && (File.GetUnixFileMode(full) & UnixFileMode.UserExecute) != 0 ? "100755" : "100644";
        if (!info.Exists)
        {
            return (mode, 0, false);
        }

        try
        {
            using var stream = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1, useAsync: false);
            var buffer = new byte[1 << 16];
            var lines = 0;
            var first = true;
            byte last = (byte)'\n';
            int read;
            while ((read = stream.Read(buffer, 0, buffer.Length)) > 0)
            {
                var chunk = buffer.AsSpan(0, read);
                if (first && chunk[..Math.Min(read, BinaryProbeLength)].Contains((byte)0))
                {
                    return (mode, null, true);
                }

                first = false;
                lines += chunk.Count((byte)'\n');
                last = chunk[^1];
            }

            return (mode, lines + (last == '\n' ? 0 : 1), false);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return (mode, 0, false);
        }
    }

    /// <summary>True when the first bytes of the file hold a NUL byte.</summary>
    public static bool LooksBinary(string topFolder, string path)
    {
        try
        {
            using var stream = new FileStream(Path.Combine(topFolder, path), FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            var buffer = new byte[BinaryProbeLength];
            var read = stream.Read(buffer, 0, buffer.Length);
            return buffer.AsSpan(0, read).Contains((byte)0);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return false;
        }
    }
}
