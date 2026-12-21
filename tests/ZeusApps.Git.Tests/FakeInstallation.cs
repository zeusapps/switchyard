using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Tests;

/// <summary>An installation in a temporary folder whose versions are the test helper program, behaving as each version's behavior.txt says.</summary>
internal sealed class FakeInstallation : IDisposable
{
    private readonly TempFolder folder = new();

    public FakeInstallation()
    {
        File.WriteAllBytes(Path.Combine(Root, ReleaseContract.ExecutableName), []);
        DistributionJson.Write(Path.Combine(Root, "installation.json"), new InstallationManifest());
    }

    public string Root => folder.Path;

    public string Record => folder.File("record.txt");

    public string Hold => folder.File("hold");

    public Installation Open() => new(Root);

    public void Select(VersionSelection selection) => DistributionJson.Write(Path.Combine(Root, "current.json"), selection);

    /// <summary>The finished lines of the record. The helper program appends while this reads, so the file is opened for sharing and a last line without its line end is not counted yet.</summary>
    public string[] Started()
    {
        if (!File.Exists(Record))
        {
            return [];
        }

        string text;
        using (var stream = new FileStream(Record, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
        using (var reader = new StreamReader(stream))
        {
            text = reader.ReadToEnd();
        }

        var end = text.LastIndexOf('\n');
        return end < 0 ? [] : text[..end].Split('\n').Select(line => line.TrimEnd('\r')).ToArray();
    }

    /// <summary>Adds a complete version. <paramref name="behavior"/> is "exit", "mark", "mark-hold", "hold" or "hang"; see the helper program.</summary>
    public string AddVersion(string version, string behavior, string argument = "0")
    {
        var path = Path.Combine(Root, "versions", version);
        Directory.CreateDirectory(path);
        foreach (var file in Directory.GetFiles(AppContext.BaseDirectory, "ZeusApps.Git.Tests.Helper.*").Where(f => !f.EndsWith(".pdb", StringComparison.Ordinal)))
        {
            var name = Path.GetFileName(file);
            var target = name is "ZeusApps.Git.Tests.Helper.exe" or "ZeusApps.Git.Tests.Helper" ? ReleaseContract.ExecutableName : name;
            File.Copy(file, Path.Combine(path, target), true);
        }

        File.WriteAllLines(Path.Combine(path, "behavior.txt"), [Record, behavior, argument]);
        WriteContract(path, version);
        return path;
    }

    /// <summary>Adds a version whose description is valid but whose program is not a program, so that starting it fails.</summary>
    public string AddBrokenVersion(string version)
    {
        var path = Path.Combine(Root, "versions", version);
        Directory.CreateDirectory(path);
        File.WriteAllText(Path.Combine(path, ReleaseContract.ExecutableName), "this is not a program");
        WriteContract(path, version);
        return path;
    }

    public static void WriteContract(string path, string version)
    {
        var executable = Path.Combine(path, ReleaseContract.ExecutableName);
        var files = new Dictionary<string, ReleaseFile> { [ReleaseContract.ExecutableName] = new(new FileInfo(executable).Length, Installation.Hash(executable)) };
        DistributionJson.Write(Path.Combine(path, "release.json"), new ReleaseContract(version, "abc1234", ReleaseContract.WindowsRuntime, true, 1, files));
    }

    public void Dispose() => folder.Dispose();
}
