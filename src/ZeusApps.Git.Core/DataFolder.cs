namespace ZeusApps.Git;

public static class DataFolder
{
    /// <summary>The default data folder: ZeusApps.Git under local application data, or Application Support on macOS.</summary>
    public static string DefaultPath(HostPlatform platform, string localApplicationData, string home) => platform switch
    {
        HostPlatform.MacOS => Path.Combine(home, "Library", "Application Support", AppInfo.DataFolderName),
        _ => Path.Combine(localApplicationData, AppInfo.DataFolderName),
    };

    /// <summary>The folder given with --data-dir, or the default one. The folder is created.</summary>
    public static string Resolve(string? requested)
    {
        var path = string.IsNullOrWhiteSpace(requested)
            ? DefaultPath(
                GitSearchEnvironment.CurrentPlatform(),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile))
            : Path.GetFullPath(requested);
        Directory.CreateDirectory(path);
        return path;
    }

    public static string PreferencesFile(string dataFolder) => Path.Combine(dataFolder, "preferences.json");

    public static string LogFile(string dataFolder) => Path.Combine(dataFolder, "logs", "switchyard.log");

    /// <summary>Where the window component keeps its own files, so a test run never touches the user's profile.</summary>
    public static string WebViewFolder(string dataFolder) => Path.Combine(dataFolder, "webview");

    /// <summary>Where fetched author pictures are kept, as <c>&lt;key&gt;.img</c> and <c>&lt;key&gt;.json</c>.</summary>
    public static string AvatarsFolder(string dataFolder) => Path.Combine(dataFolder, "avatars");
}
