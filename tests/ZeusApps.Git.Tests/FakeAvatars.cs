using System.Net;
using System.Net.Http.Headers;

namespace ZeusApps.Git.Tests;

/// <summary>Answers picture requests from memory, so that no test reaches Gravatar or GitHub. Every request is recorded.</summary>
internal sealed class FakeAvatars : HttpMessageHandler
{
    private readonly Lock gate = new();
    private readonly Dictionary<string, Func<CancellationToken, Task<HttpResponseMessage>>> routes = [];
    private readonly List<Recorded> requests = [];
    private int active;

    public sealed record Recorded(string Url, string UserAgent, bool HasCookieOrAuthorization);

    public IReadOnlyList<Recorded> Requests
    {
        get
        {
            lock (gate)
            {
                return [.. requests];
            }
        }
    }

    /// <summary>The most requests that were open at once.</summary>
    public int MostAtOnce { get; private set; }

    /// <summary>When set, every request waits for it before it answers.</summary>
    public TaskCompletionSource? Hold { get; set; }

    /// <summary>Answers every request as a connection that fails.</summary>
    public bool Offline { get; set; }

    /// <summary>Completes when a request has arrived.</summary>
    public TaskCompletionSource Arrived { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public static string Gravatar(string normalEmail) => $"https://gravatar.com/avatar/{ZeusApps.Git.Avatars.AvatarSources.KeyOf(normalEmail)}?s=60&d=404";

    public void Picture(string url, byte[] bytes, string type = "image/png") => Route(url, _ =>
    {
        var response = new HttpResponseMessage(HttpStatusCode.OK) { Content = new ByteArrayContent(bytes) };
        response.Content.Headers.ContentType = new MediaTypeHeaderValue(type);
        return Task.FromResult(response);
    });

    public void Status(string url, HttpStatusCode status) => Route(url, _ => Task.FromResult(new HttpResponseMessage(status)));

    public void Route(string url, Func<CancellationToken, Task<HttpResponseMessage>> answer)
    {
        lock (gate)
        {
            routes[url] = answer;
        }
    }

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Func<CancellationToken, Task<HttpResponseMessage>>? route;
        lock (gate)
        {
            var url = request.RequestUri!.ToString();
            requests.Add(new Recorded(url, request.Headers.UserAgent.ToString(), request.Headers.Contains("Cookie") || request.Headers.Authorization is not null));
            routes.TryGetValue(url, out route);
            MostAtOnce = Math.Max(MostAtOnce, ++active);
        }

        Arrived.TrySetResult();
        try
        {
            if (Hold is { } hold)
            {
                await hold.Task.WaitAsync(cancellationToken);
            }

            if (Offline)
            {
                throw new HttpRequestException("No connection (a test).");
            }

            return route is null ? new HttpResponseMessage(HttpStatusCode.NotFound) : await route(cancellationToken);
        }
        finally
        {
            lock (gate)
            {
                active--;
            }
        }
    }
}
