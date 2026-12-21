using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Tests;

/// <summary>A throwaway P-256 key pair made inside the test run. It stands for the maintainer's release key; no real key is ever used.</summary>
internal sealed class TestKey : IDisposable
{
    private readonly ECDsa key = ECDsa.Create(ECCurve.NamedCurves.nistP256);

    public string PublicPem => key.ExportSubjectPublicKeyInfoPem();

    public byte[] Sign(byte[] bytes) => key.SignData(bytes, HashAlgorithmName.SHA256, DSASignatureFormat.Rfc3279DerSequence);

    public void Dispose() => key.Dispose();
}

/// <summary>A release package built in memory, with its signed description.</summary>
internal sealed class FakeRelease
{
    private FakeRelease()
    {
    }

    public required string Version { get; init; }

    public required byte[] Zip { get; init; }

    public required byte[] Description { get; init; }

    public required byte[] Signature { get; init; }

    public string PackageName => $"switchyard-{Version}-win-x64.zip";

    /// <summary>The version above the running one: the running version's patch number plus <paramref name="step"/>.</summary>
    public static string NewerThanRunning(int step = 1)
    {
        var running = System.Version.Parse(AppInfo.Number);
        return $"{running.Major}.{running.Minor}.{running.Build + step}";
    }

    /// <summary>
    /// <paramref name="damagedFile"/> makes the ZIP hold other bytes than the description lists for one file; <paramref name="escapingName"/> lists
    /// a file whose name leaves the version folder; <paramref name="wrongArchiveHash"/> signs a hash that is not the ZIP's.
    /// </summary>
    public static FakeRelease Make(string version, TestKey signer, bool damagedFile = false, bool escapingName = false, bool wrongArchiveHash = false)
    {
        var files = new Dictionary<string, byte[]>
        {
            ["switchyard.exe"] = Encoding.UTF8.GetBytes("the program of " + version),
            ["wwwroot/app.js"] = Encoding.UTF8.GetBytes("console.log('" + version + "')"),
        };
        if (escapingName)
        {
            files["../evil.txt"] = Encoding.UTF8.GetBytes("outside");
        }

        var listed = files.ToDictionary(file => file.Key, file => new ReleaseFile(file.Value.Length, Convert.ToHexStringLower(SHA256.HashData(file.Value))));
        var contract = new ReleaseContract(version, "abc1234", ReleaseContract.WindowsRuntime, true, 1, listed);
        if (damagedFile)
        {
            files["wwwroot/app.js"] = Encoding.UTF8.GetBytes("console.log('tampered')");
        }

        using var stream = new MemoryStream();
        using (var archive = new ZipArchive(stream, ZipArchiveMode.Create, true))
        {
            Add(archive, "switchyard.exe", "the launcher");
            Add(archive, "installation.json", "{\"layout\":1}");
            Add(archive, "current.json", "{\"version\":\"" + version + "\"}");
            Add(archive, "licenses/LICENSE.txt", "license");
            foreach (var file in files)
            {
                Add(archive, "versions/" + version + "/" + file.Key, file.Value);
            }

            Add(archive, "versions/" + version + "/release.json", JsonSerializer.SerializeToUtf8Bytes(contract, DistributionJson.Options));
        }

        var zip = stream.ToArray();
        var hash = wrongArchiveHash ? new string('0', 64) : Convert.ToHexStringLower(SHA256.HashData(zip));
        var description = JsonSerializer.SerializeToUtf8Bytes(new ReleaseDescription(contract, hash), DistributionJson.Options);
        return new FakeRelease { Version = version, Zip = zip, Description = description, Signature = signer.Sign(description) };
    }

    private static void Add(ZipArchive archive, string name, string text) => Add(archive, name, Encoding.UTF8.GetBytes(text));

    private static void Add(ZipArchive archive, string name, byte[] bytes)
    {
        using var entry = archive.CreateEntry(name).Open();
        entry.Write(bytes);
    }
}

/// <summary>Answers the release feed from memory, so that no test reaches GitHub or any network. Every request is recorded.</summary>
internal sealed class FakeFeed : HttpMessageHandler
{
    private const string Releases = "https://github.com/" + ZeusApps.Git.Server.Updates.UpdateOptions.OfficialRepository + "/releases";
    private readonly Lock gate = new();
    private readonly Dictionary<string, Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>>> routes = [];
    private readonly List<string> requests = [];

    public FakeFeed()
    {
        // Until something is published the feed has no release at all.
        routes["https://api.github.com/repos/" + ZeusApps.Git.Server.Updates.UpdateOptions.OfficialRepository + "/releases/latest"] = (_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.NotFound));
    }

    public string[] Requests
    {
        get
        {
            lock (gate)
            {
                return [.. requests];
            }
        }
    }

    public int ApiRequests => Requests.Count(url => url.StartsWith("https://api.github.com/", StringComparison.Ordinal));

    /// <summary>Makes <paramref name="release"/> the latest. Each option leaves out or changes one thing that a trusted release has.</summary>
    public void Publish(FakeRelease release, bool signed = true, bool prerelease = false, string? foreignHost = null, byte[]? signature = null, string? tag = null)
    {
        var name = release.PackageName;
        var tagName = tag ?? "v" + release.Version;
        var download = (foreignHost ?? Releases) + "/download/" + tagName + "/";
        var assets = new List<object>
        {
            new { name, browser_download_url = download + name },
            new { name = name + ".sha256", browser_download_url = download + name + ".sha256" },
            new { name = name[..^4] + ".release.json", browser_download_url = download + name[..^4] + ".release.json" },
        };
        if (signed)
        {
            assets.Add(new { name = name[..^4] + ".release.json.sig", browser_download_url = download + name[..^4] + ".release.json.sig" });
        }

        var latest = JsonSerializer.Serialize(new { draft = false, prerelease, tag_name = tagName, html_url = Releases + "/tag/" + tagName, assets });
        var official = Releases + "/download/" + tagName + "/";
        Route("https://api.github.com/repos/" + ZeusApps.Git.Server.Updates.UpdateOptions.OfficialRepository + "/releases/latest", Bytes(Encoding.UTF8.GetBytes(latest)));
        Route(official + name[..^4] + ".release.json", Bytes(release.Description));
        Route(official + name[..^4] + ".release.json.sig", Bytes(signature ?? release.Signature));
        Route(official + name, Bytes(release.Zip));
    }

    public void Route(string url, Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> answer)
    {
        lock (gate)
        {
            routes[url] = answer;
        }
    }

    public void Route(string url, Func<HttpResponseMessage> answer) => Route(url, (_, _) => Task.FromResult(answer()));

    /// <summary>Answers every request, whatever its address, as a connection that fails.</summary>
    public bool Offline { get; set; }

    public static Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>> Bytes(byte[] bytes) =>
        (_, _) => Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(bytes) });

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Func<HttpRequestMessage, CancellationToken, Task<HttpResponseMessage>>? route;
        lock (gate)
        {
            requests.Add(request.RequestUri!.ToString());
            routes.TryGetValue(request.RequestUri.ToString(), out route);
        }

        if (Offline)
        {
            throw new HttpRequestException("No connection (a test).");
        }

        return route is null ? new HttpResponseMessage(HttpStatusCode.NotFound) : await route(request, cancellationToken);
    }
}
