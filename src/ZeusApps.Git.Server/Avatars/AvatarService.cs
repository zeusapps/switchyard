using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Avatars;

namespace ZeusApps.Git.Server.Avatars;

/// <summary>The answer to a lookup: a cached picture (by key), a built-in agent, or nothing.</summary>
internal sealed record AvatarLookup(string Kind, string? Key = null, string? Agent = null)
{
    public static AvatarLookup None { get; } = new("none");
}

/// <summary>
/// Finds, fetches and caches author pictures. This is the only place that asks an outside service. It asks only Gravatar and GitHub, only
/// while pictures are on, sends no cookie and nothing but the picture's own address, and writes no email to a file, an address or the log.
/// </summary>
internal sealed class AvatarService : IDisposable
{
    internal static readonly TimeSpan PictureLife = TimeSpan.FromDays(7);
    internal static readonly TimeSpan NoPictureLife = TimeSpan.FromDays(1);
    internal static readonly TimeSpan FailureBackoff = TimeSpan.FromMinutes(10);
    internal static readonly TimeSpan RequestTimeout = TimeSpan.FromSeconds(8);
    private const int MaximumParallel = 4;
    private const int MaximumBytes = 1_000_000;

    private readonly LocalServerOptions options;
    private readonly TimeProvider time;
    private readonly ILogger log;
    private readonly AvatarCache? cache;
    private readonly HttpClient client;
    private readonly SemaphoreSlim parallel = new(MaximumParallel);
    private readonly CancellationTokenSource stop = new();
    private readonly ConcurrentDictionary<string, Lazy<Task<AvatarEntry?>>> inFlight = new();
    private readonly ConcurrentDictionary<string, DateTimeOffset> failedUntil = new();

    public AvatarService(LocalServerOptions options, ILogger<AvatarService> log)
    {
        this.options = options;
        this.log = log;
        time = options.TimeProvider;
        cache = options.DataFolder is null ? null : new AvatarCache(DataFolder.AvatarsFolder(options.DataFolder));
        var handler = options.Avatars.Handler ?? new SocketsHttpHandler { UseCookies = false, UseProxy = true, MaxAutomaticRedirections = 3 };
        client = new HttpClient(handler, options.Avatars.Handler is null) { Timeout = Timeout.InfiniteTimeSpan };
        client.DefaultRequestHeaders.UserAgent.Add(new ProductInfoHeaderValue("Switchyard", AppInfo.Number));
    }

    /// <summary>The cached picture bytes and type for a key, or null.</summary>
    public (byte[] Bytes, string ContentType)? Picture(string key)
    {
        if (cache is null || cache.Read(key) is not { HasPicture: true, ContentType: { } type } || cache.ReadPicture(key) is not { } bytes)
        {
            return null;
        }

        return (bytes, type);
    }

    public async Task<AvatarLookup> LookupAsync(string? email, CancellationToken cancellationToken)
    {
        if (!options.Preferences.Current.AuthorPictures || cache is null || AvatarSources.Resolve(email) is not { } source)
        {
            return AvatarLookup.None;
        }

        if (source is AvatarSource.Agent agent)
        {
            return new AvatarLookup("agent", Agent: agent.Name);
        }

        var remote = (AvatarSource.Remote)source;
        var entry = cache.Read(remote.Key);
        if (entry is null)
        {
            if (IsBackingOff(remote.Key))
            {
                return AvatarLookup.None;
            }

            entry = await Fetch(remote, recheck: true).WaitAsync(cancellationToken);
        }
        else if (time.GetUtcNow() - entry.FetchedAt >= (entry.HasPicture ? PictureLife : NoPictureLife) && !IsBackingOff(remote.Key))
        {
            _ = Fetch(remote);
        }

        return entry is { HasPicture: true } ? new AvatarLookup("picture", remote.Key) : AvatarLookup.None;
    }

    /// <summary>Completes when no fetch is running. For tests of the background fetch.</summary>
    public async Task WhenIdleAsync()
    {
        while (inFlight.Values.ToArray() is { Length: > 0 } running)
        {
            await Task.WhenAll(running.Select(fetch => fetch.Value));
        }
    }

    public void Dispose()
    {
        stop.Cancel();
        client.Dispose();
        stop.Dispose();
    }

    private bool IsBackingOff(string key) => failedUntil.TryGetValue(key, out var until) && time.GetUtcNow() < until;

    /// <summary>
    /// One fetch per key: everyone who asks while it runs gets the same task. The dictionary may call its factory twice in a race, so the
    /// factory only makes a Lazy; the fetch starts when the Lazy of the winning entry is read, and only once. A caller that saw no cache
    /// entry may reach this after an earlier fetch stored its answer and left the list, so with <paramref name="recheck"/> the fetch first
    /// looks at the cache (and the back-off) again. The answer is stored before the fetch leaves the list, so one of the two always shows it.
    /// </summary>
    private Task<AvatarEntry?> Fetch(AvatarSource.Remote remote, bool recheck = false) =>
        inFlight.GetOrAdd(remote.Key, _ => new Lazy<Task<AvatarEntry?>>(() => Task.Run(async () =>
        {
            try
            {
                if (recheck)
                {
                    if (cache!.Read(remote.Key) is { } stored)
                    {
                        return stored;
                    }

                    if (IsBackingOff(remote.Key))
                    {
                        return null;
                    }
                }

                return await FetchCoreAsync(remote);
            }
            finally
            {
                inFlight.TryRemove(remote.Key, out var _);
            }
        }))).Value;

    private async Task<AvatarEntry?> FetchCoreAsync(AvatarSource.Remote remote)
    {
        try
        {
            await parallel.WaitAsync(stop.Token);
            try
            {
                using var timeout = new CancellationTokenSource(RequestTimeout, time);
                using var linked = CancellationTokenSource.CreateLinkedTokenSource(stop.Token, timeout.Token);
                using var request = new HttpRequestMessage(HttpMethod.Get, remote.Url);
                using var response = await client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, linked.Token);
                var now = time.GetUtcNow();
                if (response.StatusCode == HttpStatusCode.NotFound)
                {
                    cache!.WriteNoPicture(remote.Key, now);
                    failedUntil.TryRemove(remote.Key, out _);
                    return new AvatarEntry(false, null, now);
                }

                var type = response.Content.Headers.ContentType?.MediaType;
                if (response.StatusCode == HttpStatusCode.OK && type is not null && type.StartsWith("image/", StringComparison.OrdinalIgnoreCase)
                    && response.Content.Headers.ContentLength is null or <= MaximumBytes)
                {
                    var bytes = await response.Content.ReadAsByteArrayAsync(linked.Token);
                    if (bytes.Length is > 0 and <= MaximumBytes)
                    {
                        cache!.WritePicture(remote.Key, bytes, type, now);
                        failedUntil.TryRemove(remote.Key, out _);
                        return new AvatarEntry(true, type, now);
                    }
                }

                log.LogInformation("Picture {Key} was not stored: status {Status}", remote.Key[..12], (int)response.StatusCode);
            }
            finally
            {
                parallel.Release();
            }
        }
        catch (Exception ex) when (ex is HttpRequestException or OperationCanceledException or IOException or UnauthorizedAccessException)
        {
            // The message of an HTTP error may hold the address, so only its type is logged.
            log.LogInformation("Picture {Key} was not fetched: {Reason}", remote.Key[..12], ex.GetType().Name);
        }

        failedUntil[remote.Key] = time.GetUtcNow() + FailureBackoff;
        return null;
    }
}
