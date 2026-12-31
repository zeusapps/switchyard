using System.Net;
using System.Net.Http.Json;
using System.Net.WebSockets;
using System.Text;
using System.Text.Json;
using System.Threading.Channels;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>An IChangeSource that the test raises by hand, one per repository.</summary>
internal sealed class FakeChangeSource : IChangeSource
{
    public event Action<string?>? Changed;

    public bool Disposed { get; private set; }

    public void Raise(string? path) => Changed?.Invoke(path);

    public void Dispose() => Disposed = true;
}

/// <summary>The watches of single folders that a server asked for, the newest last.</summary>
internal sealed class FakeFolderSources
{
    private readonly List<(string Folder, FakeChangeSource Source)> made = [];

    public IReadOnlyList<(string Folder, FakeChangeSource Source)> Made => made;

    public Func<string, IChangeSource> Factory => folder =>
    {
        var source = new FakeChangeSource();
        made.Add((folder, source));
        return source;
    };
}

internal sealed class FakeChangeSources
{
    private readonly Dictionary<string, FakeChangeSource> sources = new(RepositoryPath.Comparer);

    public Func<RepositoryLocation, IChangeSource> Factory => location =>
    {
        var source = new FakeChangeSource();
        sources[RepositoryPath.Normalize(location.TopFolder)] = source;
        return source;
    };

    public FakeChangeSource For(string topFolder) => sources[RepositoryPath.Normalize(GitTestRepo.Real(topFolder))];
}

/// <summary>The tab-list and change messages of the live connection, read over a raw WebSocket in SignalR's JSON protocol.</summary>
internal sealed class LiveClient : IAsyncDisposable
{
    private readonly ClientWebSocket socket = new();
    private readonly Channel<(string Target, JsonElement Argument)> messages = Channel.CreateUnbounded<(string, JsonElement)>();
    private readonly CancellationTokenSource stop = new();
    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, TaskCompletionSource> completions = new();
    private int invocations;
    private Task? reader;

    // Only stops a hung test; nothing depends on how long a message takes.
    private static CancellationToken Guard => new CancellationTokenSource(TimeSpan.FromSeconds(30)).Token;

    public static async Task<LiveClient> ConnectAsync(TestServer app, string cookie)
    {
        var client = new LiveClient();
        client.socket.Options.SetRequestHeader("Cookie", cookie);
        client.socket.Options.SetRequestHeader("Origin", app.Server.Address);
        await client.socket.ConnectAsync(new Uri(app.Server.Address.Replace("http", "ws") + "/api/live"), Guard);
        await client.socket.SendAsync(Encoding.UTF8.GetBytes("""{"protocol":"json","version":1}""" + "\u001e"), WebSocketMessageType.Text, true, Guard);
        client.reader = Task.Run(client.ReadAsync);
        return client;
    }

    /// <summary>Calls a hub method and waits until the server has finished it.</summary>
    public async Task InvokeAsync(string target, params object[] arguments)
    {
        var id = Interlocked.Increment(ref invocations).ToString();
        var done = completions[id] = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var frame = JsonSerializer.Serialize(new { type = 1, invocationId = id, target, arguments }) + "\u001e";
        await socket.SendAsync(Encoding.UTF8.GetBytes(frame), WebSocketMessageType.Text, true, Guard);
        await done.Task.WaitAsync(Guard);
    }

    public async Task<JsonElement> NextAsync(string target)
    {
        while (true)
        {
            var (name, argument) = await messages.Reader.ReadAsync(Guard);
            if (name == target)
            {
                return argument;
            }
        }
    }

    /// <summary>Reads messages up to and including the next one with this target. Messages arrive in the order they were sent.</summary>
    public async Task<List<(string Target, JsonElement Argument)>> ReadThroughAsync(string target)
    {
        var seen = new List<(string, JsonElement)>();
        while (true)
        {
            var message = await messages.Reader.ReadAsync(Guard);
            seen.Add(message);
            if (message.Target == target)
            {
                return seen;
            }
        }
    }

    /// <summary>Everything that the server sent before now. The hub answers a call after the messages it had already sent.</summary>
    public async Task<List<(string Target, JsonElement Argument)>> DrainAsync()
    {
        await InvokeAsync("ConfirmOpenFailed", "none");
        var seen = new List<(string, JsonElement)>();
        while (messages.Reader.TryRead(out var message))
        {
            seen.Add(message);
        }

        return seen;
    }

    private async Task ReadAsync()
    {
        var buffer = new byte[16 * 1024];
        var text = new StringBuilder();
        try
        {
            while (!stop.IsCancellationRequested)
            {
                var result = await socket.ReceiveAsync(buffer, stop.Token);
                if (result.MessageType == WebSocketMessageType.Close)
                {
                    return;
                }

                text.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
                string all;
                while ((all = text.ToString()).Contains('\u001e'))
                {
                    var end = all.IndexOf('\u001e');
                    text.Remove(0, end + 1);
                    using var document = JsonDocument.Parse(all[..end]);
                    var root = document.RootElement;
                    if (root.TryGetProperty("type", out var kind) && kind.GetInt32() == 3 && completions.TryRemove(root.GetProperty("invocationId").GetString()!, out var completion))
                    {
                        completion.TrySetResult();
                    }

                    if (root.TryGetProperty("type", out var type) && type.GetInt32() == 1)
                    {
                        messages.Writer.TryWrite((root.GetProperty("target").GetString()!, root.GetProperty("arguments")[0].Clone()));
                    }
                }
            }
        }
        catch (Exception e) when (e is OperationCanceledException or WebSocketException)
        {
            // The test ended.
        }
    }

    public async ValueTask DisposeAsync()
    {
        await stop.CancelAsync();
        socket.Dispose();
        if (reader is not null)
        {
            await reader;
        }
    }
}

/// <summary>Calls the repository endpoints with the session cookie.</summary>
internal sealed class RepositoryApi(TestServer app, string cookie)
{
    public static async Task<RepositoryApi> SignInAsync(TestServer app) => new(app, await app.SignInAsync());

    public string Cookie => cookie;

    public Task<(HttpStatusCode Status, JsonElement Body)> GetAsync(string path) => SendAsync(HttpMethod.Get, path, null);

    public Task<(HttpStatusCode Status, JsonElement Body)> PostAsync(string path, object? body = null) => SendAsync(HttpMethod.Post, path, body);

    public Task<(HttpStatusCode Status, JsonElement Body)> PutAsync(string path, object body) => SendAsync(HttpMethod.Put, path, body);

    public Task<(HttpStatusCode Status, JsonElement Body)> DeleteAsync(string path) => SendAsync(HttpMethod.Delete, path, null);

    private async Task<(HttpStatusCode, JsonElement)> SendAsync(HttpMethod method, string path, object? body)
    {
        using var request = new HttpRequestMessage(method, path);
        if (body is not null)
        {
            request.Content = JsonContent.Create(body);
        }

        using var response = await app.SendAsync(request, cookie);
        var text = await response.Content.ReadAsStringAsync();
        return (response.StatusCode, text.Length == 0 ? default : JsonDocument.Parse(text).RootElement.Clone());
    }

    /// <summary>Opens a folder by path and returns the tab's ID.</summary>
    public async Task<string> OpenAsync(string path)
    {
        var (status, body) = await PostAsync("/api/repositories", new { path });
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.True(body.GetProperty("outcome").GetString() is "opened" or "alreadyOpen", body.ToString());
        return body.GetProperty("id").GetString()!;
    }
}
