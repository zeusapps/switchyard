using System.Reflection;

namespace ZeusApps.Git;

/// <summary>The one place that defines what the app is called. The interface receives these values from the server.</summary>
public static class AppInfo
{
    public const string DisplayName = "Switchyard";

    /// <summary>Folder name under the user's application data, and the namespace root.</summary>
    public const string DataFolderName = "ZeusApps.Git";

    public static string Version { get; } = ReadVersion();

    private static string ReadVersion()
    {
        var assembly = typeof(AppInfo).Assembly;
        return assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? assembly.GetName().Version?.ToString(3)
            ?? "0.0.0";
    }
}
