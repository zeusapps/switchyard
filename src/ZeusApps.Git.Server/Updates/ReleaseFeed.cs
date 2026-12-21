using System.Net;
using System.Net.Http.Headers;
using System.Text.Json;
using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Server.Updates;

/// <summary>What a check found. <c>Offer</c> is set only for <see cref="CheckKind.Available"/>.</summary>
public sealed record ReleaseCheck(CheckKind Kind, string Message, SignedRelease? Offer = null, DateTimeOffset? RetryAfter = null);

public enum CheckKind
{
    Available,
    UpToDate,

    /// <summary>A release exists, but it is not a stable one that can be offered.</summary>
    NotOffered,

    /// <summary>A newer release exists, but its signature or its address is not the one this version trusts.</summary>
    NotTrusted,
    Unreachable,
}

/// <summary>A release description with the exact bytes and signature that were verified, so that the check can be repeated from the cache.</summary>
public sealed record SignedRelease(ReleaseDescription Description, byte[] Bytes, byte[] Signature);

/// <summary>
/// Asks the official release feed for the newest stable release and decides whether to offer it: the files must be at the official
/// address, the description must carry a valid signature from the key built into this version, and its version must be newer. Sends
/// only the name and version of the app. Never reads or sends anything from the user's repositories or settings.
/// </summary>
public sealed class ReleaseFeed(HttpClient client, ReleaseSignatureVerifier signatures, string repository, string? trialFeed = null)
{
    private static readonly TimeSpan CheckLimit = TimeSpan.FromSeconds(8);

    public const long MaximumPackageBytes = 350L * 1024 * 1024;

    private string Releases => (trialFeed ?? "https://github.com") + "/" + repository + "/releases";

    private string Latest => (trialFeed ?? "https://api.github.com") + "/repos/" + repository + "/releases/latest";

    public string PageOf(string version) => Releases + "/tag/v" + version;

    public string PackageUrl(ReleaseContract contract) => Releases + "/download/v" + contract.Version + "/" + contract.PackageName;

    public async Task<ReleaseCheck> CheckAsync(System.Version running, CancellationToken cancellationToken)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(CheckLimit);
        try
        {
            using var request = Request(Latest);
            request.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/vnd.github+json"));
            using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, limit.Token).ConfigureAwait(false);
            if (response.StatusCode == HttpStatusCode.NotFound)
            {
                return new(CheckKind.UpToDate, "Switchyard is up to date.");
            }

            if (!response.IsSuccessStatusCode)
            {
                return new(CheckKind.Unreachable, "The release feed answered with an error (HTTP " + (int)response.StatusCode + ").", RetryAfter: RetryTime(response));
            }

            using var body = new MemoryStream();
            await CopyAsync(response.Content, body, 262144, limit.Token).ConfigureAwait(false);
            using var document = JsonDocument.Parse(body.ToArray());
            return await ReadReleaseAsync(document.RootElement, running, limit.Token).ConfigureAwait(false);
        }
        catch (Exception e) when (e is HttpRequestException or IOException or JsonException or InvalidDataException or KeyNotFoundException or InvalidOperationException
            || (e is OperationCanceledException && !cancellationToken.IsCancellationRequested))
        {
            return new(CheckKind.Unreachable, "The release feed could not be reached.");
        }
    }

    private async Task<ReleaseCheck> ReadReleaseAsync(JsonElement release, System.Version running, CancellationToken cancellationToken)
    {
        var upToDate = new ReleaseCheck(CheckKind.UpToDate, "Switchyard is up to date.");
        if (release.GetProperty("draft").GetBoolean() || release.GetProperty("prerelease").GetBoolean())
        {
            return new(CheckKind.NotOffered, "The newest release is not a stable release, so it is not offered.");
        }

        var tag = release.GetProperty("tag_name").GetString() ?? "";
        System.Version version;
        try
        {
            version = tag.StartsWith('v') ? ReleaseContract.Parse(tag[1..]) : throw new InvalidDataException();
        }
        catch (InvalidDataException)
        {
            return new(CheckKind.NotOffered, "The newest release is not a stable release, so it is not offered.");
        }

        if (version <= running)
        {
            return upToDate;
        }

        var package = new ReleaseContract(tag[1..], "", ReleaseContract.WindowsRuntime, true, 1, []).PackageName;
        var url = Releases + "/download/" + tag + "/";
        var description = package[..^4] + ".release.json";
        var signature = description + ".sig";
        var assets = release.GetProperty("assets").EnumerateArray().ToArray();
        bool Published(string name) => assets.Count(a => a.GetProperty("name").GetString() == name && a.GetProperty("browser_download_url").GetString() == url + name) == 1;
        if (release.GetProperty("html_url").GetString() != PageOf(tag[1..]) || new[] { package, package + ".sha256", description }.Any(name => !Published(name)))
        {
            return new(CheckKind.NotTrusted, "The release is not trusted: its files are not at the official release address.");
        }

        if (!Published(signature))
        {
            return new(CheckKind.NotTrusted, "The release is not trusted: it is not signed.");
        }

        var descriptionBytes = await GetAsync(url + description, 262144, cancellationToken).ConfigureAwait(false);
        var signatureBytes = await GetAsync(url + signature, 1024, cancellationToken).ConfigureAwait(false);
        return Verify(descriptionBytes, signatureBytes, running) ?? upToDate;
    }

    /// <summary>
    /// Checks the signature and the content of a description. Null when it is valid but not newer than <paramref name="running"/>,
    /// otherwise the offer or the reason it is not trusted. Also used to read the cache again.
    /// </summary>
    public ReleaseCheck? Verify(byte[] description, byte[] signature, System.Version running)
    {
        if (!signatures.IsValid(description, signature))
        {
            return new(CheckKind.NotTrusted, "The release is not trusted: its signature is missing or invalid.");
        }

        try
        {
            var read = JsonSerializer.Deserialize<ReleaseDescription>(description, DistributionJson.Options) ?? throw new InvalidDataException();
            read.Contract.Validate();
            if (read.TrialFeed != FeedSettings.Current.TrialFeed)
            {
                throw new InvalidDataException("A trial description is not a release.");
            }
            if (read.ArchiveHash is not { Length: 64 } hash || !hash.All(Uri.IsHexDigit))
            {
                throw new InvalidDataException();
            }

            if (ReleaseContract.Parse(read.Contract.Version) <= running)
            {
                return null;
            }

            return new(CheckKind.Available, "Switchyard " + read.Contract.Version + " is available.", new SignedRelease(read, description, signature));
        }
        catch (Exception e) when (e is JsonException or InvalidDataException)
        {
            return new(CheckKind.NotTrusted, "The release is not trusted: its description is not valid.");
        }
    }

    private static DateTimeOffset? RetryTime(HttpResponseMessage response)
    {
        var retry = response.Headers.RetryAfter?.Date;
        if (response.Headers.RetryAfter?.Delta is { } delta)
        {
            retry = DateTimeOffset.UtcNow + delta;
        }

        if (response.Headers.TryGetValues("X-RateLimit-Reset", out var values) && long.TryParse(values.FirstOrDefault(), out var seconds)
            && response.Headers.TryGetValues("X-RateLimit-Remaining", out var remaining) && remaining.FirstOrDefault() == "0")
        {
            retry = DateTimeOffset.FromUnixTimeSeconds(seconds);
        }

        return retry;
    }

    private async Task<byte[]> GetAsync(string url, long limit, CancellationToken cancellationToken)
    {
        using var output = new MemoryStream();
        using var request = Request(url);
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
        response.EnsureSuccessStatusCode();
        await CopyAsync(response.Content, output, limit, cancellationToken).ConfigureAwait(false);
        return output.ToArray();
    }

    /// <summary>Downloads a file of the official release to <paramref name="destination"/>, reporting the bytes so far.</summary>
    public async Task DownloadAsync(string url, string destination, long limit, Action<long, long?> progress, CancellationToken cancellationToken)
    {
        using var request = Request(url);
        using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cancellationToken).ConfigureAwait(false);
        response.EnsureSuccessStatusCode();
        var total = response.Content.Headers.ContentLength;
        await using var output = new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None);
        await CopyAsync(response.Content, output, limit, cancellationToken, written => progress(written, total)).ConfigureAwait(false);
    }

    private static HttpRequestMessage Request(string url)
    {
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.UserAgent.ParseAdd(AppInfo.DataFolderName + "/" + AppInfo.Number);
        return request;
    }

    private static async Task CopyAsync(HttpContent content, Stream output, long maximum, CancellationToken cancellationToken, Action<long>? progress = null)
    {
        if (content.Headers.ContentLength > maximum)
        {
            throw new InvalidDataException("Release content exceeds its size limit.");
        }

        await using var input = await content.ReadAsStreamAsync(cancellationToken).ConfigureAwait(false);
        var buffer = new byte[65536];
        long total = 0;
        int count;
        while ((count = await input.ReadAsync(buffer, cancellationToken).ConfigureAwait(false)) != 0)
        {
            total += count;
            if (total > maximum)
            {
                throw new InvalidDataException("Release content exceeds its size limit.");
            }

            await output.WriteAsync(buffer.AsMemory(0, count), cancellationToken).ConfigureAwait(false);
            progress?.Invoke(total);
        }
    }
}
