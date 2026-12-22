using System.Reflection;
using System.Text.RegularExpressions;

namespace ZeusApps.Git;

/// <summary>The one place that defines what the app is called. The interface receives these values from the server.</summary>
public static class AppInfo
{
    public const string DisplayName = "Switchyard";

    /// <summary>Folder name under the user's application data, and the namespace root.</summary>
    public const string DataFolderName = "ZeusApps.Git";

    /// <summary>The assembly metadata that the packaging command adds to a release (<c>SwitchyardRelease</c>, see Directory.Build.props).</summary>
    private const string ReleaseMark = "SwitchyardRelease";

    /// <summary>True only when the packaging command built this as a release. A build that nobody marked is a development build.</summary>
    public static bool IsMarkedRelease { get; } = typeof(AppInfo).Assembly
        .GetCustomAttributes<AssemblyMetadataAttribute>()
        .Any(attribute => attribute is { Key: ReleaseMark, Value: "true" });

    /// <summary>The title of the window and of the page, so that a development build is told apart from the installed release.</summary>
    public static string Title(bool development) => development ? DisplayName + " (development build)" : DisplayName;

    /// <summary>The version as built: "0.1.0 (58dc2e5)", with ", modified" for a tree with uncommitted changes.</summary>
    public static string Version { get; } = ReadVersion();

    /// <summary>The version number alone, "0.1.0".</summary>
    public static string Number { get; } = NumberOf(Version);

    /// <summary>The commit the build was made from, or null when the build did not know it.</summary>
    public static string? Commit { get; } = CommitOf(Version);

    internal static string NumberOf(string version) => Regex.Match(version, @"^[^\s+(]+").Value;

    internal static string? CommitOf(string version)
    {
        var match = Regex.Match(version, @"\((?<commit>[0-9a-f]{7,40})(?:,[^)]*)?\)|\+(?<commit>[0-9a-f]{7,40})");
        return match.Success ? match.Groups["commit"].Value : null;
    }

    private static string ReadVersion()
    {
        var assembly = typeof(AppInfo).Assembly;
        return assembly.GetCustomAttribute<AssemblyInformationalVersionAttribute>()?.InformationalVersion
            ?? assembly.GetName().Version?.ToString(3)
            ?? "0.0.0";
    }
}
