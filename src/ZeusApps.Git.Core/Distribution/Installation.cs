using System.Security.Cryptography;

namespace ZeusApps.Git.Distribution;

/// <summary>
/// An installed release: <c>switchyard.exe</c> (the launcher), <c>installation.json</c>, <c>current.json</c>, <c>versions/&lt;version&gt;/</c>,
/// <c>leases/</c> and <c>updates/</c>. The selection is only ever replaced as a whole.
/// </summary>
public sealed class Installation
{
    public const int SupportedLayout = 1;
    public const string StartedMarkerName = ".started";

    public string Root { get; }

    public string Launcher => Path.Combine(Root, ReleaseContract.ExecutableName);

    public string SelectionPath => Path.Combine(Root, "current.json");

    public string OutcomePath => Path.Combine(Root, "updates", "outcome.json");

    public Installation(string root)
    {
        Root = Path.TrimEndingDirectorySeparator(Path.GetFullPath(root));
        var manifestPath = Path.Combine(Root, "installation.json");
        var manifest = DistributionJson.Read<InstallationManifest>(manifestPath, 4096);
        if (manifest.Layout != SupportedLayout || !File.Exists(Launcher))
        {
            throw new InvalidDataException("This installation has a layout that this version does not understand.");
        }
    }

    /// <summary>The selection. With <paramref name="validate"/> false the selected version's files are not checked, so that a caller can still read which version it is and undo it.</summary>
    public VersionSelection Selection(bool validate = true)
    {
        var selection = DistributionJson.Read<VersionSelection>(SelectionPath, 4096);
        if (validate)
        {
            _ = Payload(selection.Version);
        }

        if (selection.Previous is not null)
        {
            _ = ReleaseContract.Parse(selection.Previous);
        }

        return selection;
    }

    /// <summary>
    /// Replaces the selection. Callers hold <see cref="InstallationGate"/>. A selection with <c>Pending</c> also removes that version's
    /// start marker here, in the one write that makes the version pending, so that no start can erase the evidence of another start.
    /// </summary>
    public void Select(VersionSelection selection)
    {
        _ = Payload(selection.Version);
        if (selection.Pending is not null)
        {
            File.Delete(StartedMarker(selection.Pending));
        }

        DistributionJson.Write(SelectionPath, selection);
    }

    /// <summary>
    /// Moves a verified version folder from staging into <c>versions/</c> and selects it with <c>Pending</c>, in one hold of the gate, so
    /// that a cleanup never sees the folder before it is selected. The version that runs becomes the previous one. A selection that
    /// already names the version is left alone. Throws when the gate is busy, and leaves the old selection in place on any failure.
    /// </summary>
    public void InstallStaged(string stagedFolder, string version, string runningVersion)
    {
        using var gate = new InstallationGate(Root);
        var current = Selection();
        if (current.Version == version)
        {
            return;
        }

        var target = VersionFolder(version);
        if (Directory.Exists(target))
        {
            if (current.Previous == version)
            {
                throw new IOException("Version " + version + " is the previous version of this installation.");
            }

            Directory.Delete(target, true);
        }

        Directory.CreateDirectory(Path.GetDirectoryName(target)!);
        Directory.Move(stagedFolder, target);
        try
        {
            var previous = runningVersion != version && IsComplete(runningVersion) ? runningVersion : current.Version;
            Select(new VersionSelection(version, previous, version));
        }
        catch
        {
            Directory.Delete(target, true);
            throw;
        }
    }

    private bool IsComplete(string version)
    {
        try
        {
            _ = Payload(version);
            return true;
        }
        catch (Exception e) when (e is IOException or InvalidDataException or System.Text.Json.JsonException)
        {
            return false;
        }
    }

    /// <summary>True once, for the first start of this installation that asks: the Start menu shortcut is offered then and never again.</summary>
    public bool ClaimStartMenuShortcut()
    {
        try
        {
            using var marker = new FileStream(Path.Combine(Root, "start-menu-shortcut.offered"), FileMode.CreateNew, FileAccess.Write, FileShare.None);
            return true;
        }
        catch (IOException)
        {
            return false;
        }
    }

    public string VersionFolder(string version)
    {
        _ = ReleaseContract.Parse(version);
        return Path.Combine(Root, "versions", version);
    }

    /// <summary>The folder of a version that is complete enough to start: it has a valid <c>release.json</c> and the program.</summary>
    public string Payload(string version)
    {
        var path = VersionFolder(version);
        var contractPath = Path.Combine(path, "release.json");
        var contract = DistributionJson.Read<ReleaseContract>(contractPath);
        contract.Validate();
        if (contract.Version != version || !File.Exists(Path.Combine(path, ReleaseContract.ExecutableName)))
        {
            throw new InvalidDataException("The version " + version + " is incomplete.");
        }

        return path;
    }

    public string StartedMarker(string version) => Path.Combine(VersionFolder(version), StartedMarkerName);

    /// <summary>Called by a running version when its page has loaded.</summary>
    public void MarkStarted(string version) => File.WriteAllBytes(StartedMarker(version), []);

    /// <summary>Held while a version runs; an exclusive lease succeeds only when nothing holds one.</summary>
    public FileStream Lease(string version, bool exclusive = false)
    {
        _ = ReleaseContract.Parse(version);
        var folder = Path.Combine(Root, "leases");
        Directory.CreateDirectory(folder);
        var path = Path.Combine(folder, version + ".lock");
        return new FileStream(path, FileMode.OpenOrCreate, FileAccess.ReadWrite, exclusive ? FileShare.None : FileShare.ReadWrite);
    }

    public void RecordOutcome(UpdateOutcome outcome) => DistributionJson.Write(OutcomePath, outcome);

    /// <summary>Reads the outcome of a failed update and removes it, so that it is shown once. Null when there is none.</summary>
    public UpdateOutcome? TakeOutcome()
    {
        try
        {
            var outcome = DistributionJson.Read<UpdateOutcome>(OutcomePath, 4096);
            File.Delete(OutcomePath);
            return outcome;
        }
        catch (Exception e) when (e is IOException or InvalidDataException or System.Text.Json.JsonException)
        {
            return null;
        }
    }

    /// <summary>
    /// Keeps the selected and the previous version and removes every other version that nothing runs. A version that runs, or a
    /// folder that cannot be removed, stays and is tried again at a later start. Returns the versions removed.
    /// </summary>
    public IReadOnlyList<string> RemoveOldVersions()
    {
        var removed = new List<string>();
        var versions = Path.Combine(Root, "versions");
        if (!Directory.Exists(versions))
        {
            return removed;
        }

        var selection = DistributionJson.Read<VersionSelection>(SelectionPath, 4096);
        foreach (var folder in Directory.GetDirectories(versions))
        {
            var version = Path.GetFileName(folder);
            if (!IsVersion(version) || version == selection.Version || version == selection.Previous)
            {
                continue;
            }

            try
            {
                using var lease = Lease(version, exclusive: true);
                Directory.Delete(folder, true);
                removed.Add(version);
            }
            catch (IOException)
            {
            }
            catch (UnauthorizedAccessException)
            {
            }
        }

        return removed;
    }

    /// <summary>
    /// The installation a version's own executable belongs to, or null for a development build: the executable sits in
    /// <c>versions/&lt;version&gt;/</c> beside a <c>release.json</c> of that version, and two folders up is <c>installation.json</c>.
    /// </summary>
    public static InstalledRelease? Detect(string? executable)
    {
        if (string.IsNullOrEmpty(executable))
        {
            return null;
        }

        var directory = Path.GetDirectoryName(Path.GetFullPath(executable));
        if (directory is null || !IsVersion(Path.GetFileName(directory)) || Directory.GetParent(directory) is not { Name: "versions", Parent: { } root })
        {
            return null;
        }

        try
        {
            var installation = new Installation(root.FullName);
            var version = Path.GetFileName(directory);
            return installation.Payload(version).Equals(directory, StringComparison.OrdinalIgnoreCase) ? new InstalledRelease(installation, version) : null;
        }
        catch (Exception e) when (e is IOException or InvalidDataException or System.Text.Json.JsonException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    public static bool IsVersion(string text)
    {
        try
        {
            _ = ReleaseContract.Parse(text);
            return true;
        }
        catch (InvalidDataException)
        {
            return false;
        }
    }

    public static string Hash(string path)
    {
        using var stream = File.OpenRead(path);
        return Convert.ToHexStringLower(SHA256.HashData(stream));
    }

    /// <summary>Checks every listed file of a version folder against the contract: it exists, and its size and hash match.</summary>
    public static void VerifyFiles(string directory, ReleaseContract contract)
    {
        contract.Validate();
        foreach (var (name, file) in contract.Files)
        {
            var path = OwnedPath(directory, name);
            if (!File.Exists(path))
            {
                throw new InvalidDataException("A file of the version is missing: " + name);
            }

            if (new FileInfo(path).Length != file.Size || file.Sha256 is not { Length: 64 } || !Hash(path).Equals(file.Sha256, StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidDataException("A file of the version does not match its description: " + name);
            }
        }
    }

    /// <summary>A path inside <paramref name="root"/> for a relative name that uses <c>/</c> and no <c>.</c> or <c>..</c> parts.</summary>
    public static string OwnedPath(string root, string relative)
    {
        if (string.IsNullOrWhiteSpace(relative) || relative.Contains('\\') || relative.Contains(':') || relative.Split('/').Any(part => part is "" or "." or ".."))
        {
            throw new InvalidDataException("Unsafe path in a package: " + relative);
        }

        var path = Path.GetFullPath(Path.Combine(root, relative));
        if (!path.StartsWith(Path.TrimEndingDirectorySeparator(Path.GetFullPath(root)) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidDataException("A path in a package leaves its folder: " + relative);
        }

        return path;
    }
}

/// <summary>The running copy's place in an installation.</summary>
public sealed record InstalledRelease(Installation Installation, string Version);
