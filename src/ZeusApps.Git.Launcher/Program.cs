using System.Runtime.InteropServices;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Launcher;

/// <summary>
/// <c>switchyard.exe</c> at the top of an installation. It starts the selected version with the same arguments and waits for it. All
/// the work is in <see cref="VersionLauncher"/>. The launcher has no window, so a failure is shown in a message box and written to a file.
/// </summary>
internal static class Program
{
    private static async Task<int> Main(string[] args)
    {
        var root = Path.GetDirectoryName(Environment.ProcessPath!)!;
        try
        {
            // The launcher holds no folder of the user: the version gets the start folder, resolves its arguments and leaves it too.
            var startFolder = Environment.CurrentDirectory;
            Environment.CurrentDirectory = root;
            return await new VersionLauncher(new Installation(root), TimeProvider.System) { StartFolder = startFolder }.RunAsync(args);
        }
        catch (Exception e) when (e is not OutOfMemoryException)
        {
            Report(root, e.Message);
            return 1;
        }
    }

    private static void Report(string root, string message)
    {
        try
        {
            File.WriteAllText(Path.Combine(root, "launcher-error.txt"), $"{DateTimeOffset.Now:O}{Environment.NewLine}{message}{Environment.NewLine}");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
        }

        Console.Error.WriteLine($"{AppInfo.DisplayName} could not start: {message}");
        if (OperatingSystem.IsWindows())
        {
            _ = MessageBoxW(IntPtr.Zero, message, AppInfo.DisplayName + " could not start", 0x10);
        }
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int MessageBoxW(IntPtr window, string text, string caption, uint type);
}
