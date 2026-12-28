namespace ZeusApps.Git;

public static class DataFolder
{
    /// <summary>
    /// The default data folder: ZeusApps.Git for a release and ZeusApps.Git.Development for a development build, under local application
    /// data, or Application Support on macOS.
    /// </summary>
    public static string DefaultPath(HostPlatform platform, string localApplicationData, string home, bool development)
    {
        var name = development ? AppInfo.DataFolderName + ".Development" : AppInfo.DataFolderName;
        return platform switch
        {
            HostPlatform.MacOS => Path.Combine(home, "Library", "Application Support", name),
            _ => Path.Combine(localApplicationData, name),
        };
    }

    /// <summary>The folder given with --data-dir, or the default one of this kind of build. The folder is created.</summary>
    public static string Resolve(string? requested, bool development)
    {
        var path = string.IsNullOrWhiteSpace(requested)
            ? DefaultPath(
                GitSearchEnvironment.CurrentPlatform(),
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                Environment.GetFolderPath(Environment.SpecialFolder.UserProfile),
                development)
            : Path.GetFullPath(requested);
        Directory.CreateDirectory(path);
        return path;
    }

    public static string PreferencesFile(string dataFolder) => Path.Combine(dataFolder, "preferences.json");

    /// <summary>The user's own keys, which the app makes on request and then only reads.</summary>
    public static string KeyMapFile(string dataFolder) => Path.Combine(dataFolder, "keymap.json");

    public static string LogFile(string dataFolder) => Path.Combine(dataFolder, "logs", "switchyard.log");

    /// <summary>Where the window component keeps its own files, so a test run never touches the user's profile.</summary>
    public static string WebViewFolder(string dataFolder) => Path.Combine(dataFolder, "webview");

    /// <summary>Where fetched author pictures are kept, as <c>&lt;key&gt;.img</c> and <c>&lt;key&gt;.json</c>.</summary>
    public static string AvatarsFolder(string dataFolder) => Path.Combine(dataFolder, "avatars");
}
