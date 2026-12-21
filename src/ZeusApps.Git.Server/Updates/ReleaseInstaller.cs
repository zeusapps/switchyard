using System.IO.Compression;
using System.Text.Json;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Server.Updates;

/// <summary>
/// Installs an offered version beside the running one: downloads the package into <c>updates/&lt;version&gt;/</c>, checks its hash
/// against the signed description, unpacks only <c>versions/&lt;version&gt;/</c>, checks every file against the description, moves the
/// folder into <c>versions/</c> and selects it as pending. A failure or a cancel removes the download and changes nothing else.
/// </summary>
public sealed class ReleaseInstaller(ReleaseFeed feed, Installation installation)
{
    private const long MaximumExpandedBytes = 900L * 1024 * 1024;
    private const int MaximumEntries = 4200;

    public async Task InstallAsync(ReleaseDescription offer, string runningVersion, Action<int> percent, CancellationToken cancellationToken)
    {
        var version = offer.Contract.Version;
        var folder = Path.Combine(installation.Root, "updates", version);
        try
        {
            offer.Contract.Validate();
            if (Directory.Exists(folder))
            {
                Directory.Delete(folder, true);
            }

            Directory.CreateDirectory(folder);
            var archive = Path.Combine(folder, "package.zip");
            await feed.DownloadAsync(
                feed.PackageUrl(offer.Contract),
                archive,
                ReleaseFeed.MaximumPackageBytes,
                (written, total) => percent(total is > 0 ? (int)Math.Min(99, written * 100 / total.Value) : 0),
                cancellationToken).ConfigureAwait(false);
            cancellationToken.ThrowIfCancellationRequested();
            percent(100);
            var staged = await Task.Run(() => Unpack(archive, Path.Combine(folder, "staging"), offer, cancellationToken), cancellationToken).ConfigureAwait(false);
            cancellationToken.ThrowIfCancellationRequested();
            installation.InstallStaged(staged, version, runningVersion);
        }
        finally
        {
            DeleteQuietly(folder);
        }
    }

    /// <summary>Checks the package against the description and extracts its version folder. Returns the extracted folder.</summary>
    internal static string Unpack(string archivePath, string staging, ReleaseDescription offer, CancellationToken cancellationToken = default)
    {
        var contract = offer.Contract;
        contract.Validate();
        if (!Installation.Hash(archivePath).Equals(offer.ArchiveHash, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidDataException("The downloaded package does not match its signed description.");
        }

        var prefix = "versions/" + contract.Version + "/";
        var target = Path.Combine(staging, "versions", contract.Version);
        Directory.CreateDirectory(target);
        using var archive = ZipFile.OpenRead(archivePath);
        if (archive.Entries.Count > MaximumEntries)
        {
            throw new InvalidDataException("The package has too many entries.");
        }

        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        long size = 0;
        foreach (var entry in archive.Entries)
        {
            cancellationToken.ThrowIfCancellationRequested();
            var name = entry.FullName.Replace('\\', '/');
            if (!name.StartsWith(prefix, StringComparison.Ordinal))
            {
                // The launcher, the layout files and the license texts are not part of an update: it adds a version folder only.
                continue;
            }

            if (name.EndsWith('/'))
            {
                continue;
            }

            var relative = name[prefix.Length..];
            if (!seen.Add(relative) || ((entry.ExternalAttributes >> 16) & 0xF000) == 0xA000 || (entry.ExternalAttributes & (int)FileAttributes.ReparsePoint) != 0)
            {
                throw new InvalidDataException("Unsafe entry in the package: " + relative);
            }

            if (relative != "release.json" && !contract.Files.ContainsKey(relative))
            {
                throw new InvalidDataException("An entry in the package is not in its description: " + relative);
            }

            size = checked(size + entry.Length);
            if (size > MaximumExpandedBytes)
            {
                throw new InvalidDataException("The unpacked package would be too large.");
            }

            var path = Installation.OwnedPath(target, relative);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            entry.ExtractToFile(path);
        }

        if (!File.Exists(Path.Combine(target, "release.json")))
        {
            throw new InvalidDataException("The package has no release.json for its version.");
        }

        var written = DistributionJson.Read<ReleaseContract>(Path.Combine(target, "release.json"));
        if (JsonSerializer.Serialize(written, DistributionJson.Options) != JsonSerializer.Serialize(contract, DistributionJson.Options))
        {
            throw new InvalidDataException("The package's own description differs from the signed one.");
        }

        Installation.VerifyFiles(target, contract);
        return target;
    }

    private static void DeleteQuietly(string folder)
    {
        try
        {
            if (Directory.Exists(folder))
            {
                Directory.Delete(folder, true);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // A leftover download is removed the next time an install of that version starts.
        }
    }
}
