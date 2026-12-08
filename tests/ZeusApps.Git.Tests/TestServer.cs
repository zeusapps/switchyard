using System.Net;
using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Server;

namespace ZeusApps.Git.Tests;

/// <summary>A real local server on a free loopback port, with its own data folder and a clock the test controls.</summary>
internal sealed class TestServer : IAsyncDisposable
{
    private readonly TempFolder folder;

    private TestServer(TempFolder folder, LocalServer server, PreferencesStore preferences, FakeTimeProvider time)
    {
        this.folder = folder;
        Server = server;
        Preferences = preferences;
        Time = time;
        Http = new HttpClient(new SocketsHttpHandler { UseCookies = false, AllowAutoRedirect = false }) { BaseAddress = new Uri(server.Address) };
    }

    public LocalServer Server { get; }

    public PreferencesStore Preferences { get; }

    public FakeTimeProvider Time { get; }

    public HttpClient Http { get; }

    public string LogFile => DataFolder.LogFile(folder.Path);

    public int Port => new Uri(Server.Address).Port;

    public static async Task<TestServer> StartAsync(bool logToFile = false)
    {
        var folder = new TempFolder();
        var time = new FakeTimeProvider(new DateTimeOffset(2026, 12, 8, 12, 0, 0, TimeSpan.Zero));
        var preferences = new PreferencesStore(folder.File("preferences.json"), time);
        var git = new GitVersionCheck(
            new GitLocator(new GitSearchEnvironment { PathVariable = () => null, FileExists = _ => false }),
            new ZeusApps.Git.Processes.ProcessRunner());
        var options = new LocalServerOptions(preferences, git) { TimeProvider = time };
        if (logToFile)
        {
            options = options with { LogProvider = new FileLoggerProvider(DataFolder.LogFile(folder.Path)) };
        }

        var server = await LocalServer.StartAsync(options);
        return new TestServer(folder, server, preferences, time);
    }

    /// <summary>Signs in the way the window does and returns the Cookie header value.</summary>
    public async Task<string> SignInAsync()
    {
        var response = await Http.GetAsync(Server.CreateConnectUrl());
        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        return CookieOf(response);
    }

    public string CookieOf(HttpResponseMessage response)
    {
        var setCookie = response.Headers.GetValues("Set-Cookie").Single();
        return setCookie[..setCookie.IndexOf(';')];
    }

    public async Task<HttpResponseMessage> GetAsync(string path, string? cookie = null, Action<HttpRequestMessage>? configure = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        return await SendAsync(request, cookie, configure);
    }

    public async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, string? cookie = null, Action<HttpRequestMessage>? configure = null)
    {
        if (cookie is not null)
        {
            request.Headers.Add("Cookie", cookie);
        }

        configure?.Invoke(request);
        return await Http.SendAsync(request);
    }

    public async ValueTask DisposeAsync()
    {
        Http.Dispose();
        await Server.StopAsync();
        await Server.DisposeAsync();
        folder.Dispose();
    }
}
