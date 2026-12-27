using System.Text.Json;
using ZeusApps.Git.Agents;
using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Tests;

/// <summary>
/// The test helper copied into a folder under the name <c>bell-tower</c>. It prints the list that the test gives it, so that no
/// test starts the user's Bell Tower.
/// </summary>
internal sealed class FakeBellTower
{
    public static readonly string FileName = OperatingSystem.IsWindows() ? "bell-tower.exe" : "bell-tower";

    public FakeBellTower(string folder)
    {
        Folder = folder;
        Directory.CreateDirectory(folder);
        var helper = OperatingSystem.IsWindows() ? "ZeusApps.Git.Tests.Helper.exe" : "ZeusApps.Git.Tests.Helper";
        foreach (var file in Directory.GetFiles(AppContext.BaseDirectory, "ZeusApps.Git.Tests.Helper*").Where(file => !file.EndsWith(".pdb", StringComparison.Ordinal)))
        {
            var name = System.IO.Path.GetFileName(file);
            File.Copy(file, System.IO.Path.Combine(folder, name == helper ? FileName : name), true);
        }
    }

    public string Folder { get; }

    public string Program => Path.Combine(Folder, FileName);

    /// <summary>An environment in which this program is the named one and nothing else is looked at.</summary>
    public BellTowerEnvironment Named => Nothing() with { Program = () => Program };

    /// <summary>An environment in which no search place holds anything.</summary>
    public static BellTowerEnvironment Nothing(HostPlatform? platform = null) => new()
    {
        Program = () => null,
        Path = new ProgramSearchEnvironment
        {
            Platform = platform ?? new ProgramSearchEnvironment().Platform,
            PathVariable = () => null,
            HomeFolder = () => string.Empty,
            RoamingFolder = () => string.Empty,
            LoginShellLookup = (_, _) => Task.FromResult<string?>(null),
            LoginShellPath = _ => Task.FromResult<string?>(null),
        },
        LocalApplicationFolder = () => string.Empty,
        RunningPrograms = () => [],
    };

    /// <summary>The arguments of every run so far, each with the process ID before them.</summary>
    public IReadOnlyList<string> Runs
    {
        get
        {
            var path = Path.Combine(Folder, "runs.txt");
            if (!File.Exists(path))
            {
                return [];
            }

            using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            return new StreamReader(stream).ReadToEnd().Split('\n', StringSplitOptions.RemoveEmptyEntries);
        }
    }

    public void Print(params object[] entries) => PrintText(JsonSerializer.Serialize(entries));

    public void PrintText(string text) => File.WriteAllText(Path.Combine(Folder, "list.json"), text);

    public void Fail() => File.WriteAllText(Path.Combine(Folder, "fail"), "");

    public void Hold() => File.WriteAllText(Path.Combine(Folder, "hold"), "");

    public void Release() => File.Delete(Path.Combine(Folder, "hold"));

    /// <summary>An entry as Bell Tower writes it, with some of the fields that the app does not read.</summary>
    public static object Entry(string key, string folder, string activity = "working", string? reason = null, string? manualName = null, string? nativeTitle = null, string defaultName = "Session", string? name = null) => new
    {
        key,
        identity = new { key, name, manualName, nativeTitle, defaultName, change = "some-change", nativeSyncEnabled = true },
        activity,
        reason,
        since = (string?)null,
        navigation = "window",
        attachmentHealth = "unverified",
        checkout = folder,
        checkoutSource = "launch",
    };
}
