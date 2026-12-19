using System.Net;
using System.Net.Http.Json;
using System.Net.Sockets;
using System.Net.WebSockets;
using System.Runtime.CompilerServices;
using System.Text;

namespace ZeusApps.Git.Tests;

public sealed class LocalServerAccessTests
{
    [Fact]
    public async Task The_window_signs_in_with_a_token_and_gets_a_strict_cookie_and_a_redirect_to_the_interface()
    {
        await using var app = await TestServer.StartAsync();

        // The window's first request is a top-level navigation.
        var response = await app.GetAsync(app.Server.CreateConnectUrl(), configure: request => request.Headers.Add("Sec-Fetch-Site", "none"));

        Assert.Equal(HttpStatusCode.Redirect, response.StatusCode);
        Assert.Equal("/", response.Headers.Location?.OriginalString);
        var cookie = response.Headers.GetValues("Set-Cookie").Single();
        Assert.StartsWith("switchyard-", cookie, StringComparison.Ordinal);
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());

        // The redirected request is a navigation as well and must pass the same checks.
        var interfaceResponse = await app.GetAsync("/", app.CookieOf(response), request => request.Headers.Add("Sec-Fetch-Site", "none"));
        Assert.Equal(HttpStatusCode.OK, interfaceResponse.StatusCode);
        Assert.Contains("<app-root>", await interfaceResponse.Content.ReadAsStringAsync(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Icon_files_may_be_cached_and_every_other_response_is_not()
    {
        await using var app = await TestServer.StartAsync();
        var signedIn = await app.GetAsync(app.Server.CreateConnectUrl(), configure: request => request.Headers.Add("Sec-Fetch-Site", "none"));
        var cookie = app.CookieOf(signedIn);
        void SameOrigin(HttpRequestMessage request) => request.Headers.Add("Sec-Fetch-Site", "same-origin");

        var icon = await app.GetAsync("/file-icons/file.svg", cookie, SameOrigin);
        var rules = await app.GetAsync("/file-icons/rules.json", cookie, SameOrigin);
        var page = await app.GetAsync("/", cookie, SameOrigin);
        // Another .svg outside the icon folder, and a name in the icon folder that does not exist.
        var otherSvg = await app.GetAsync("/favicon.svg", cookie, SameOrigin);
        var unknown = await app.GetAsync("/file-icons/no-such-icon.svg", cookie, SameOrigin);

        Assert.Equal(HttpStatusCode.OK, otherSvg.StatusCode);
        Assert.Equal("no-store", otherSvg.Headers.CacheControl?.ToString());
        Assert.Equal(HttpStatusCode.NotFound, unknown.StatusCode);
        Assert.Equal("no-store", unknown.Headers.CacheControl?.ToString());
        Assert.Equal(HttpStatusCode.OK, icon.StatusCode);
        Assert.Equal(TimeSpan.FromDays(1), icon.Headers.CacheControl?.MaxAge);
        Assert.True(icon.Headers.CacheControl?.Private);
        Assert.False(icon.Headers.CacheControl?.NoStore);
        Assert.Equal("no-store", rules.Headers.CacheControl?.ToString());
        Assert.Equal("no-store", page.Headers.CacheControl?.ToString());
    }

    [Fact]
    public async Task A_token_that_was_already_exchanged_is_refused_and_gives_no_cookie()
    {
        await using var app = await TestServer.StartAsync();
        var url = app.Server.CreateConnectUrl();
        Assert.Equal(HttpStatusCode.Redirect, (await app.GetAsync(url)).StatusCode);

        var second = await app.GetAsync(url);

        Assert.Equal(HttpStatusCode.Unauthorized, second.StatusCode);
        Assert.False(second.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task A_token_expires_after_sixty_seconds()
    {
        await using var app = await TestServer.StartAsync();
        var fresh = app.Server.CreateConnectUrl();
        var stale = app.Server.CreateConnectUrl();

        app.Time.Advance(TimeSpan.FromSeconds(59));
        Assert.Equal(HttpStatusCode.Redirect, (await app.GetAsync(fresh)).StatusCode);
        app.Time.Advance(TimeSpan.FromSeconds(2));

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync(stale)).StatusCode);
    }

    [Fact]
    public async Task A_made_up_token_is_refused()
    {
        await using var app = await TestServer.StartAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync("/connect?token=" + new string('a', 64))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync("/connect")).StatusCode);
    }

    // Routing ignores case and decodes the path, so the credential check must see the path as routing does.
    [Theory]
    [InlineData("GET", "/api/info")]
    [InlineData("GET", "/API/info")]
    [InlineData("GET", "/Api/Info")]
    [InlineData("GET", "/%41pi/info")]
    [InlineData("GET", "/api/%69nfo")]
    [InlineData("GET", "/API/git")]
    [InlineData("GET", "/API/preferences")]
    [InlineData("PUT", "/api/preferences")]
    [InlineData("PUT", "/API/preferences")]
    [InlineData("GET", "/API/nothing")]
    [InlineData("GET", "/api")]
    public async Task A_data_request_without_a_credential_gets_401_and_no_data(string method, string path)
    {
        await using var app = await TestServer.StartAsync();
        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (method == "PUT")
        {
            request.Content = JsonContent.Create(new { theme = "dark" });
        }

        var response = await app.SendAsync(request);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsStringAsync());
        Assert.Equal(Themes.System, app.Preferences.Current.Theme);
    }

    [Fact]
    public async Task Only_the_connect_exchange_and_the_interface_files_work_without_a_credential_and_every_other_route_refuses_every_method()
    {
        await using var app = await TestServer.StartAsync();

        var routes = app.Server.Routes;

        Assert.Equal(["/connect", "/{**path}"], routes.Where(route => route.Public).Select(route => route.Pattern).Order(StringComparer.Ordinal));
        foreach (var route in routes.Where(route => !route.Public))
        {
            var path = route.Pattern.Replace("{**rest}", "anything", StringComparison.Ordinal);
            foreach (var method in new[] { "GET", "POST", "PUT", "DELETE" })
            {
                // The page's own Origin, because the live connection asks for one before it asks for the credential.
                using var request = new HttpRequestMessage(new HttpMethod(method), path);
                Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(request, configure: r => r.Headers.Add("Origin", app.Server.Address))).StatusCode);
            }
        }
    }

    [Fact]
    public async Task A_credential_from_an_earlier_run_is_refused()
    {
        string oldCookie;
        await using (var earlier = await TestServer.StartAsync())
        {
            oldCookie = await earlier.SignInAsync();
        }

        await using var app = await TestServer.StartAsync();
        var name = oldCookie[..oldCookie.IndexOf('=')];
        var value = oldCookie[(oldCookie.IndexOf('=') + 1)..];
        var current = await app.SignInAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync("/api/info", oldCookie)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync("/api/info", $"{current[..current.IndexOf('=')]}={value}")).StatusCode);
        Assert.NotEqual(name, current[..current.IndexOf('=')]);
        Assert.Equal(HttpStatusCode.OK, (await app.GetAsync("/api/info", current)).StatusCode);
    }

    [Fact]
    public async Task Two_copies_running_together_do_not_accept_each_others_credentials()
    {
        await using var first = await TestServer.StartAsync();
        await using var second = await TestServer.StartAsync();
        var firstCookie = await first.SignInAsync();
        var secondCookie = await second.SignInAsync();

        Assert.Equal(HttpStatusCode.OK, (await first.GetAsync("/api/info", firstCookie)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await second.GetAsync("/api/info", secondCookie)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await second.GetAsync("/api/info", firstCookie)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await first.GetAsync("/api/info", secondCookie)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await second.GetAsync(first.Server.CreateConnectUrl().Replace(first.Server.Address, second.Server.Address))).StatusCode);
    }

    [Fact]
    public async Task A_page_from_another_origin_is_refused_with_403_even_with_the_credential_and_changes_nothing()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();
        using var request = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { theme = "dark" }) };

        var response = await app.SendAsync(request, cookie, r => r.Headers.Add("Origin", "https://example.com"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(Themes.System, app.Preferences.Current.Theme);
    }

    [Theory]
    [InlineData("cross-site")]
    [InlineData("same-site")]
    public async Task A_request_that_fetch_metadata_marks_as_sent_by_another_site_is_refused(string site)
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();

        var response = await app.GetAsync("/api/info", cookie, request => request.Headers.Add("Sec-Fetch-Site", site));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task A_request_to_another_name_for_this_machine_is_refused_with_403()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();

        var otherName = await app.GetAsync("/api/info", cookie, request => request.Headers.Host = $"localhost:{app.Port}");
        var otherPort = await app.GetAsync("/api/info", cookie, request => request.Headers.Host = $"127.0.0.1:{app.Port + 1}");

        Assert.Equal(HttpStatusCode.Forbidden, otherName.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, otherPort.StatusCode);
    }

    [Fact]
    public async Task Pages_load_content_only_from_the_app_and_cannot_be_framed()
    {
        await using var app = await TestServer.StartAsync();

        var policy = (await app.GetAsync("/")).Headers.GetValues("Content-Security-Policy").Single();

        Assert.Contains("default-src 'self'", policy, StringComparison.Ordinal);
        Assert.Contains("script-src 'self'", policy, StringComparison.Ordinal);
        Assert.Contains("img-src 'self' data:", policy, StringComparison.Ordinal);
        Assert.Contains($"connect-src 'self' ws://127.0.0.1:{app.Port}", policy, StringComparison.Ordinal);
        Assert.Contains("frame-ancestors 'none'", policy, StringComparison.Ordinal);
        Assert.DoesNotContain("http:", policy, StringComparison.Ordinal);
        Assert.DoesNotContain("*", policy, StringComparison.Ordinal);
    }

    [Fact]
    public async Task The_server_listens_only_on_127_0_0_1_and_refuses_the_machines_other_addresses()
    {
        await using var app = await TestServer.StartAsync();

        var address = Assert.Single(app.Server.BoundAddresses);
        var uri = new Uri(address);
        Assert.Equal("127.0.0.1", uri.Host);
        Assert.NotEqual(0, uri.Port);

        var others = System.Net.NetworkInformation.NetworkInterface.GetAllNetworkInterfaces()
            .Where(nic => nic.OperationalStatus == System.Net.NetworkInformation.OperationalStatus.Up)
            .SelectMany(nic => nic.GetIPProperties().UnicastAddresses)
            .Select(unicast => unicast.Address)
            .Where(ip => ip.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(ip))
            .Concat([IPAddress.IPv6Loopback]);
        foreach (var other in others)
        {
            using var client = new TcpClient(other.AddressFamily);
            using var cancel = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            await Assert.ThrowsAnyAsync<Exception>(async () => await client.ConnectAsync(other, uri.Port, cancel.Token));
            Assert.False(client.Connected);
        }
    }

    [Fact]
    public async Task The_live_connection_needs_the_cookie_and_the_apps_own_origin()
    {
        await using var app = await TestServer.StartAsync();
        var cookie = await app.SignInAsync();
        var origin = app.Server.Address;

        // The last character is changed to a different one, so that the wrong cookie never equals the right one.
        var wrongCookie = cookie[..^1] + (cookie[^1] == '0' ? '1' : '0');

        foreach (var path in new[] { "/api/live", "/API/live", "/%41pi/live" })
        {
            using var negotiate = new HttpRequestMessage(HttpMethod.Post, path + "/negotiate?negotiateVersion=1");
            Assert.Equal(HttpStatusCode.Unauthorized, (await app.SendAsync(negotiate, configure: r => r.Headers.Add("Origin", origin))).StatusCode);

            Assert.Equal(HttpStatusCode.Unauthorized, await ConnectStatusAsync(app, path, cookie: null, origin));
            Assert.Equal(HttpStatusCode.Forbidden, await ConnectStatusAsync(app, path, cookie, "https://example.com"));
            Assert.Equal(HttpStatusCode.Forbidden, await ConnectStatusAsync(app, path, cookie, origin: null));
            Assert.Equal(HttpStatusCode.Unauthorized, await ConnectStatusAsync(app, path, wrongCookie, origin));
        }

        using var socket = new ClientWebSocket();
        socket.Options.SetRequestHeader("Cookie", cookie);
        socket.Options.SetRequestHeader("Origin", origin);
        using var cancel = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        await socket.ConnectAsync(new Uri(origin.Replace("http", "ws") + "/api/live"), cancel.Token);
        await SendAsync(socket, """{"protocol":"json","version":1}""", cancel.Token);
        Assert.Equal("{}", await ReceiveAsync(socket, cancel.Token));
        Assert.False(app.Server.Readiness.WhenReady.IsCompleted);

        await SendAsync(socket, """{"type":1,"invocationId":"1","target":"Ready","arguments":[]}""", cancel.Token);
        await app.Server.Readiness.WhenReady.WaitAsync(cancel.Token);
    }

    private static async Task<HttpStatusCode> ConnectStatusAsync(TestServer app, string path, string? cookie, string? origin)
    {
        using var socket = new ClientWebSocket();
        socket.Options.CollectHttpResponseDetails = true;
        if (cookie is not null)
        {
            socket.Options.SetRequestHeader("Cookie", cookie);
        }

        if (origin is not null)
        {
            socket.Options.SetRequestHeader("Origin", origin);
        }

        using var cancel = new CancellationTokenSource(TimeSpan.FromSeconds(30));
        await Assert.ThrowsAsync<WebSocketException>(() => socket.ConnectAsync(new Uri($"ws://127.0.0.1:{app.Port}{path}"), cancel.Token));
        return socket.HttpStatusCode;
    }

    private static Task SendAsync(ClientWebSocket socket, string json, CancellationToken cancellationToken) =>
        socket.SendAsync(Encoding.UTF8.GetBytes(json + "\u001e"), WebSocketMessageType.Text, true, cancellationToken);

    // One frame can carry several records (the handshake answer and an immediate push), so only the first record is returned.
    private static readonly ConditionalWeakTable<ClientWebSocket, StringBuilder> Pending = new();

    private static async Task<string> ReceiveAsync(ClientWebSocket socket, CancellationToken cancellationToken)
    {
        var text = Pending.GetOrCreateValue(socket);
        var buffer = new byte[1024];
        while (true)
        {
            var end = text.ToString().IndexOf('\u001e');
            if (end >= 0)
            {
                var record = text.ToString(0, end);
                text.Remove(0, end + 1);
                return record;
            }

            var result = await socket.ReceiveAsync(buffer, cancellationToken);
            text.Append(Encoding.UTF8.GetString(buffer, 0, result.Count));
        }
    }
}
