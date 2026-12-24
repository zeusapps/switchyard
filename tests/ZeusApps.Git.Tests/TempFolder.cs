namespace ZeusApps.Git.Tests;

/// <summary>A disposable folder under the system temporary folder.</summary>
internal sealed class TempFolder : IDisposable
{
    // The waits between the tries to delete the folder: together half a second, and none when the first try works.
    private static readonly int[] Waits = [20, 40, 80, 160, 200];

    private readonly Action<int> wait;

    /// <param name="wait">The wait between two tries to delete, in milliseconds. A test gives its own, so that it needs no clock.</param>
    public TempFolder(Action<int>? wait = null)
    {
        this.wait = wait ?? Thread.Sleep;
        Path = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "switchyard-tests", Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(Path);
    }

    public string Path { get; }

    public string File(string name) => System.IO.Path.Combine(Path, name);

    public void Dispose()
    {
        for (var attempt = 0; ; attempt++)
        {
            try
            {
                Directory.Delete(Path, recursive: true);
                return;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // Windows holds a program that has just ended for a moment. A leftover temporary folder does no harm.
                if (attempt == Waits.Length || !Directory.Exists(Path))
                {
                    return;
                }

                // A read-only file, such as a git object, is refused in the same way and would never go.
                ClearReadOnly();
                wait(Waits[attempt]);
            }
        }
    }

    private void ClearReadOnly()
    {
        // Links are skipped: what they lead to is not part of this folder.
        var everything = new EnumerationOptions { RecurseSubdirectories = true, AttributesToSkip = FileAttributes.ReparsePoint, IgnoreInaccessible = true };
        try
        {
            foreach (var file in Directory.EnumerateFiles(Path, "*", everything))
            {
                System.IO.File.SetAttributes(file, FileAttributes.Normal);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // What is left is tried again.
        }
    }
}
