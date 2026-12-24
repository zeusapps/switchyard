namespace ZeusApps.Git.Tests;

/// <summary>Reads a log file that the app may still be writing.</summary>
internal static class AppLog
{
    public static async Task<string> ReadAsync(string path, CancellationToken cancellation = default)
    {
        // The writer of the log lets others read, not write. On Windows a reader must therefore share writing, or its open is refused;
        // a reader that does not would also make the app lose the lines it writes during the read.
        await using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        using var reader = new StreamReader(stream);
        return await reader.ReadToEndAsync(cancellation);
    }
}
