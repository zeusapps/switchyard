using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ZeusApps.Git.Avatars;
using ZeusApps.Git.Server.Avatars;

namespace ZeusApps.Git.Tests;

public sealed class AvatarEndpointTests : IDisposable
{
    private static readonly byte[] Face = [137, 80, 78, 71, 1, 2, 3];
    private static readonly byte[] NewFace = [137, 80, 78, 71, 9, 9, 9];
    private const string Ann = "ann@example.com";

    private readonly TempFolder data = new();
    private readonly FakeAvatars handler = new();

    public void Dispose() => data.Dispose();

    private Task<TestServer> StartAsync(bool logToFile = false) => TestServer.StartAsync(
        logToFile: logToFile,
        configure: options => options with { DataFolder = data.Path, Avatars = new AvatarOptions { Handler = handler } });

    private static async Task<JsonElement> LookupAsync(TestServer app, string cookie, string? email) =>
        await app.GetJsonAsync("/api/avatars/lookup" + (email is null ? string.Empty : "?email=" + Uri.EscapeDataString(email)), cookie);

    private string[] CacheFiles() => Directory.Exists(DataFolder.AvatarsFolder(data.Path))
        ? [.. Directory.GetFiles(DataFolder.AvatarsFolder(data.Path)).Select(Path.GetFileName).OfType<string>()]
        : [];

    [Fact]
    public async Task A_gravatar_picture_is_fetched_stored_by_key_and_served_with_a_cache_header()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var lookup = await LookupAsync(app, cookie, " Ann@Example.COM ");
        var key = AvatarSources.KeyOf(Ann);
        var picture = await app.GetAsync("/api/avatars/" + key, cookie);

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Equal(key, lookup.GetProperty("key").GetString());
        Assert.Equal(HttpStatusCode.OK, picture.StatusCode);
        Assert.Equal(Face, await picture.Content.ReadAsByteArrayAsync());
        Assert.Equal("image/png", picture.Content.Headers.ContentType?.MediaType);
        Assert.True(picture.Headers.CacheControl?.Private);
        Assert.Equal(TimeSpan.FromHours(1), picture.Headers.CacheControl?.MaxAge);
        Assert.Equal([key + ".img", key + ".json"], CacheFiles().Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task A_picture_request_has_the_user_agent_and_no_cookie_or_authorization_and_no_email()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        await LookupAsync(app, cookie, Ann);

        var request = Assert.Single(handler.Requests);
        Assert.StartsWith("Switchyard/", request.UserAgent, StringComparison.Ordinal);
        Assert.False(request.HasCookieOrAuthorization);
        Assert.DoesNotContain("example.com", request.Url, StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_github_noreply_email_asks_github_by_the_account_id()
    {
        handler.Picture("https://avatars.githubusercontent.com/u/12345?s=60&v=4", Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var lookup = await LookupAsync(app, cookie, "12345+octo@users.noreply.github.com");

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Equal("https://avatars.githubusercontent.com/u/12345?s=60&v=4", Assert.Single(handler.Requests).Url);
    }

    [Theory]
    [InlineData("noreply@anthropic.com", "claude")]
    [InlineData("noreply@openai.com", "codex")]
    public async Task A_known_agent_gets_its_built_in_picture_and_no_request_is_made(string email, string agent)
    {
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var lookup = await LookupAsync(app, cookie, email);

        Assert.Equal("agent", lookup.GetProperty("kind").GetString());
        Assert.Equal(agent, lookup.GetProperty("agent").GetString());
        Assert.Empty(handler.Requests);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Some Name")]
    public async Task A_person_without_an_email_has_no_picture_and_no_request_is_made(string? email)
    {
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var lookup = await LookupAsync(app, cookie, email);

        Assert.Equal("none", lookup.GetProperty("kind").GetString());
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task A_404_is_stored_as_no_picture_and_not_asked_again_within_a_day()
    {
        handler.Status(FakeAvatars.Gravatar(Ann), HttpStatusCode.NotFound);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var first = await LookupAsync(app, cookie, Ann);
        app.Time.Advance(TimeSpan.FromHours(23));
        var second = await LookupAsync(app, cookie, Ann);

        Assert.Equal("none", first.GetProperty("kind").GetString());
        Assert.Equal("none", second.GetProperty("kind").GetString());
        Assert.Single(handler.Requests);
        Assert.Equal(HttpStatusCode.NotFound, (await app.GetAsync("/api/avatars/" + AvatarSources.KeyOf(Ann), cookie)).StatusCode);
    }

    [Fact]
    public async Task A_failed_request_is_not_stored_and_is_not_repeated_for_ten_minutes()
    {
        handler.Status(FakeAvatars.Gravatar(Ann), HttpStatusCode.InternalServerError);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var first = await LookupAsync(app, cookie, Ann);
        app.Time.Advance(TimeSpan.FromMinutes(9));
        await LookupAsync(app, cookie, Ann);
        Assert.Single(handler.Requests);
        Assert.Empty(CacheFiles());

        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        app.Time.Advance(TimeSpan.FromMinutes(2));
        var later = await LookupAsync(app, cookie, Ann);

        Assert.Equal("none", first.GetProperty("kind").GetString());
        Assert.Equal("picture", later.GetProperty("kind").GetString());
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task A_request_that_takes_eight_seconds_fails_and_stores_nothing()
    {
        handler.Hold = new TaskCompletionSource();
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var pending = LookupAsync(app, cookie, Ann);
        await handler.Arrived.Task;
        app.Time.Advance(TimeSpan.FromSeconds(8));
        var lookup = await pending;

        Assert.Equal("none", lookup.GetProperty("kind").GetString());
        Assert.Empty(CacheFiles());
    }

    [Fact]
    public async Task A_picture_fetched_less_than_seven_days_ago_is_used_after_a_restart_with_no_request()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using (var first = await StartAsync())
        {
            await LookupAsync(first, await first.SignInAsync(), Ann);
        }

        await using var restarted = await StartAsync();
        restarted.Time.Advance(TimeSpan.FromDays(6));
        var cookie = await restarted.SignInAsync();
        var lookup = await LookupAsync(restarted, cookie, Ann);

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task An_old_picture_is_served_while_one_background_fetch_replaces_it()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        await LookupAsync(app, cookie, Ann);
        handler.Picture(FakeAvatars.Gravatar(Ann), NewFace);
        app.Time.Advance(TimeSpan.FromDays(8));

        var lookup = await LookupAsync(app, cookie, Ann);
        await app.Server.Avatars.WhenIdleAsync();
        var picture = await app.GetAsync("/api/avatars/" + AvatarSources.KeyOf(Ann), cookie);

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Equal(2, handler.Requests.Count);
        Assert.Equal(NewFace, await picture.Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task An_old_picture_stays_in_use_when_the_new_fetch_fails_and_offline_shows_cached_pictures()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        await LookupAsync(app, cookie, Ann);
        handler.Offline = true;
        app.Time.Advance(TimeSpan.FromDays(8));

        var lookup = await LookupAsync(app, cookie, Ann);
        await app.Server.Avatars.WhenIdleAsync();
        var again = await LookupAsync(app, cookie, Ann);

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Equal("picture", again.GetProperty("kind").GetString());
        Assert.Equal(Face, await (await app.GetAsync("/api/avatars/" + AvatarSources.KeyOf(Ann), cookie)).Content.ReadAsByteArrayAsync());
    }

    [Fact]
    public async Task An_old_no_picture_answer_is_asked_again_after_a_day_and_a_new_picture_shows_next_time()
    {
        handler.Status(FakeAvatars.Gravatar(Ann), HttpStatusCode.NotFound);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        await LookupAsync(app, cookie, Ann);
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        app.Time.Advance(TimeSpan.FromDays(2));

        var during = await LookupAsync(app, cookie, Ann);
        await app.Server.Avatars.WhenIdleAsync();
        var after = await LookupAsync(app, cookie, Ann);

        Assert.Equal("none", during.GetProperty("kind").GetString());
        Assert.Equal("picture", after.GetProperty("kind").GetString());
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task A_damaged_json_counts_as_no_answer_and_the_picture_is_fetched_again()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        await LookupAsync(app, cookie, Ann);
        File.WriteAllText(Path.Combine(DataFolder.AvatarsFolder(data.Path), AvatarSources.KeyOf(Ann) + ".json"), "{ damaged");

        var lookup = await LookupAsync(app, cookie, Ann);

        Assert.Equal("picture", lookup.GetProperty("kind").GetString());
        Assert.Equal(2, handler.Requests.Count);
    }

    [Fact]
    public async Task Many_asks_for_one_person_make_one_request()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        handler.Hold = new TaskCompletionSource();
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var asks = Enumerable.Range(0, 6).Select(_ => LookupAsync(app, cookie, Ann)).ToArray();
        await handler.Arrived.Task;
        handler.Hold.SetResult();
        var answers = await Task.WhenAll(asks);

        Assert.All(answers, answer => Assert.Equal("picture", answer.GetProperty("kind").GetString()));
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task Simultaneous_asks_that_start_together_make_one_request_and_the_fetch_leaves_the_list()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        handler.Hold = new TaskCompletionSource();
        var time = new Microsoft.Extensions.Time.Testing.FakeTimeProvider();
        var preferences = new PreferencesStore(Path.Combine(data.Path, "preferences.json"), time);
        var git = new GitVersionCheck(new GitLocator(), new ZeusApps.Git.Processes.ProcessRunner());
        var options = new ZeusApps.Git.Server.LocalServerOptions(preferences, git) { TimeProvider = time, DataFolder = data.Path, Avatars = new AvatarOptions { Handler = handler } };
        using var service = new AvatarService(options, Microsoft.Extensions.Logging.Abstractions.NullLogger<AvatarService>.Instance);
        using var start = new ManualResetEventSlim();

        var asks = Enumerable.Range(0, 64).Select(_ => Task.Run(() =>
        {
            start.Wait();
            return service.LookupAsync(Ann, CancellationToken.None);
        })).ToArray();
        start.Set();
        await handler.Arrived.Task;
        handler.Hold.SetResult();
        var answers = await Task.WhenAll(asks);
        await service.WhenIdleAsync();

        Assert.All(answers, answer => Assert.Equal("picture", answer.Kind));
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task At_most_four_requests_are_open_at_once()
    {
        handler.Hold = new TaskCompletionSource();
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();

        var asks = Enumerable.Range(0, 10).Select(index => LookupAsync(app, cookie, $"person{index}@example.com")).ToArray();
        await handler.Arrived.Task;
        while (handler.Requests.Count < 4)
        {
            await Task.Yield();
        }

        handler.Hold.SetResult();
        await Task.WhenAll(asks);

        Assert.Equal(10, handler.Requests.Count);
        Assert.Equal(4, handler.MostAtOnce);
    }

    [Fact]
    public async Task While_pictures_are_off_lookup_says_none_and_nothing_reaches_the_handler()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        app.Preferences.Update(p => p with { AuthorPictures = false });

        var off = await LookupAsync(app, cookie, Ann);
        var agentOff = await LookupAsync(app, cookie, "noreply@anthropic.com");
        Assert.Empty(handler.Requests);
        app.Preferences.Update(p => p with { AuthorPictures = true });
        var on = await LookupAsync(app, cookie, Ann);

        Assert.Equal("none", off.GetProperty("kind").GetString());
        Assert.Equal("none", agentOff.GetProperty("kind").GetString());
        Assert.Equal("picture", on.GetProperty("kind").GetString());
    }

    [Fact]
    public async Task The_preference_is_read_and_changed_over_the_preferences_endpoint()
    {
        await using var app = await StartAsync();
        var cookie = await app.SignInAsync();
        Assert.True((await app.GetJsonAsync("/api/preferences", cookie)).GetProperty("authorPictures").GetBoolean());

        using var change = new HttpRequestMessage(HttpMethod.Put, "/api/preferences") { Content = JsonContent.Create(new { authorPictures = false }) };
        Assert.Equal(HttpStatusCode.OK, (await app.SendAsync(change, cookie)).StatusCode);

        Assert.False((await app.GetJsonAsync("/api/preferences", cookie)).GetProperty("authorPictures").GetBoolean());
        Assert.False(app.Preferences.Current.AuthorPictures);
    }

    [Theory]
    [InlineData("/api/avatars/not-a-key")]
    [InlineData("/api/avatars/0000000000000000000000000000000000000000000000000000000000000000")]
    public async Task An_unknown_key_is_404(string path)
    {
        await using var app = await StartAsync();

        Assert.Equal(HttpStatusCode.NotFound, (await app.GetAsync(path, await app.SignInAsync())).StatusCode);
    }

    [Theory]
    [InlineData("/api/avatars/lookup?email=ann%40example.com")]
    [InlineData("/api/avatars/0000000000000000000000000000000000000000000000000000000000000000")]
    public async Task Without_the_session_cookie_the_endpoints_answer_401_and_nothing_is_fetched(string path)
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        await using var app = await StartAsync();

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync(path)).StatusCode);
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task No_email_is_in_a_cache_file_name_or_the_log()
    {
        handler.Picture(FakeAvatars.Gravatar(Ann), Face);
        handler.Status(FakeAvatars.Gravatar("bob@example.com"), HttpStatusCode.InternalServerError);
        await using var app = await StartAsync(logToFile: true);
        var cookie = await app.SignInAsync();

        await LookupAsync(app, cookie, Ann);
        await LookupAsync(app, cookie, "bob@example.com");
        await app.Server.StopAsync();

        Assert.All(CacheFiles(), name => Assert.DoesNotContain("example", name, StringComparison.Ordinal));
        var log = await AppLog.ReadAsync(app.LogFile);
        Assert.Contains("was not stored", log, StringComparison.Ordinal);
        Assert.DoesNotContain("example.com", log, StringComparison.Ordinal);
    }
}
