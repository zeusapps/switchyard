using System.Net;
using System.Text.Json;
using ZeusApps.Git.Distribution;
using ZeusApps.Git.Server.Updates;

namespace ZeusApps.Git.Tests;

/// <summary>The update check, the install and the restart, against a feed that answers from memory. Nothing here contacts a network.</summary>
public sealed class UpdateTests
{
    private sealed class Fixture : IAsyncDisposable
    {
        public required FakeInstallation Install { get; init; }

        public required TempFolder Data { get; init; }

        public required TestServer App { get; init; }

        public required RepositoryApi Api { get; init; }

        public required FakeFeed Feed { get; init; }

        public required TestKey Key { get; init; }

        public bool OwnsKey { get; init; }

        public bool OwnsData { get; init; }

        public List<(int Pid, string[] Arguments)> Launched { get; } = [];

        public int Closed { get; set; }

        public List<string> Opened { get; } = [];

        public Installation Installation => Install.Open();

        public static async Task<Fixture> StartAsync(
            bool installed = true,
            TestKey? key = null,
            FakeFeed? feed = null,
            TempFolder? data = null,
            Action<string>? seedPreferences = null,
            IReadOnlyDictionary<string, string>? gitEnvironment = null,
            string? undone = null)
        {
            var install = new FakeInstallation();
            install.AddVersion(AppInfo.Number, "exit");
            install.Select(new VersionSelection(AppInfo.Number));
            if (undone is not null)
            {
                install.Open().RecordOutcome(new UpdateOutcome(undone, "exited", 1, DateTimeOffset.UtcNow));
            }

            var release = installed ? Installation.Detect(Path.Combine(install.Root, "versions", AppInfo.Number, ReleaseContract.ExecutableName)) : null;
            var ownsKey = key is null;
            key ??= new TestKey();
            feed ??= new FakeFeed();
            var ownsData = data is null;
            data ??= new TempFolder();
            Fixture? fixture = null;
            var app = await TestServer.StartAsync(
                gitEnvironment: gitEnvironment,
                seedPreferences: seedPreferences,
                configure: options => options with
                {
                    Release = release,
                    DataFolder = data.Path,
                    Updates = new UpdateOptions
                    {
                        Handler = feed,
                        PublicKeyPem = key.PublicPem,
                        BackgroundChecks = false,
                        StartLauncher = (_, pid, arguments) => fixture!.Launched.Add((pid, [.. arguments])),
                        CloseApp = () => fixture!.Closed++,
                        OpenPage = address =>
                        {
                            fixture!.Opened.Add(address);
                            return Task.CompletedTask;
                        },
                        RestartArguments = ["--data-dir", data.Path],
                    },
                });
            fixture = new Fixture { Install = install, Data = data, App = app, Api = await RepositoryApi.SignInAsync(app), Feed = feed, Key = key, OwnsKey = ownsKey, OwnsData = ownsData };
            return fixture;
        }

        public async Task<JsonElement> StateAsync() => (await Api.GetAsync("/api/updates")).Body;

        public async Task<JsonElement> CheckAsync()
        {
            var (status, body) = await Api.PostAsync("/api/updates/check");
            Assert.Equal(HttpStatusCode.OK, status);
            return body;
        }

        /// <summary>Waits until the install ended in the given phase. The wait only stops a hung test.</summary>
        public async Task<JsonElement> WaitForPhaseAsync(string phase)
        {
            using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            while (true)
            {
                var state = await StateAsync();
                if (state.GetProperty("phase").GetString() == phase)
                {
                    return state;
                }

                await Task.Delay(20, limit.Token);
            }
        }

        public async ValueTask DisposeAsync()
        {
            await App.DisposeAsync();
            Install.Dispose();
            if (OwnsData)
            {
                Data.Dispose();
            }

            if (OwnsKey)
            {
                Key.Dispose();
            }
        }
    }

    private static FakeRelease Newer(Fixture fixture, int step = 1, bool damagedFile = false, bool escapingName = false, bool wrongArchiveHash = false) =>
        FakeRelease.Make(FakeRelease.NewerThanRunning(step), fixture.Key, damagedFile, escapingName, wrongArchiveHash);

    [Fact]
    public async Task A_newer_signed_stable_release_at_the_official_address_is_offered_with_its_notes_link()
    {
        await using var fixture = await Fixture.StartAsync();
        var release = Newer(fixture);
        fixture.Feed.Publish(release);

        var state = await fixture.CheckAsync();

        Assert.Equal("available", state.GetProperty("checkKind").GetString());
        Assert.Equal(release.Version, state.GetProperty("offer").GetProperty("version").GetString());
        Assert.Equal($"https://github.com/zeusapps/switchyard/releases/tag/v{release.Version}", state.GetProperty("offer").GetProperty("notesUrl").GetString());
        Assert.Equal("idle", state.GetProperty("phase").GetString());
    }

    [Fact]
    public async Task A_check_sends_requests_only_to_the_official_feed_with_no_query_and_no_repository_data()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture));

        await fixture.CheckAsync();

        Assert.NotEmpty(fixture.Feed.Requests);
        Assert.All(fixture.Feed.Requests, url =>
        {
            var address = new Uri(url);
            Assert.Empty(address.Query);
            Assert.True(url.StartsWith("https://api.github.com/repos/zeusapps/switchyard/", StringComparison.Ordinal) || url.StartsWith("https://github.com/zeusapps/switchyard/releases/", StringComparison.Ordinal), url);
        });
    }

    [Fact]
    public async Task The_running_version_or_an_older_one_is_not_offered_and_the_user_is_told_it_is_up_to_date()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(FakeRelease.Make(AppInfo.Number, fixture.Key));

        var state = await fixture.CheckAsync();

        Assert.Equal("upToDate", state.GetProperty("checkKind").GetString());
        Assert.Contains("up to date", state.GetProperty("checkMessage").GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("offer").ValueKind);
    }

    [Fact]
    public async Task A_newer_release_signed_with_another_key_is_not_offered_and_the_user_is_told_it_is_not_trusted()
    {
        await using var fixture = await Fixture.StartAsync();
        using var other = new TestKey();
        fixture.Feed.Publish(FakeRelease.Make(FakeRelease.NewerThanRunning(), other));

        var state = await fixture.CheckAsync();

        Assert.Equal("notTrusted", state.GetProperty("checkKind").GetString());
        Assert.Contains("not trusted", state.GetProperty("checkMessage").GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("offer").ValueKind);
    }

    [Fact]
    public async Task A_newer_release_without_a_signature_is_not_offered()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture), signed: false);

        var state = await fixture.CheckAsync();

        Assert.Equal("notTrusted", state.GetProperty("checkKind").GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("offer").ValueKind);
    }

    [Fact]
    public async Task A_prerelease_is_not_offered()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture), prerelease: true);

        var state = await fixture.CheckAsync();

        Assert.Equal("notOffered", state.GetProperty("checkKind").GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("offer").ValueKind);
    }

    [Fact]
    public async Task A_release_whose_files_are_not_at_the_official_address_is_not_offered()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture), foreignHost: "https://example.test/zeusapps/switchyard/releases");

        var state = await fixture.CheckAsync();

        Assert.Equal("notTrusted", state.GetProperty("checkKind").GetString());
        Assert.Equal(JsonValueKind.Null, state.GetProperty("offer").ValueKind);
        Assert.DoesNotContain(fixture.Feed.Requests, url => url.Contains("example.test", StringComparison.Ordinal));
    }

    [Fact]
    public async Task Without_a_connection_an_asked_check_says_so_and_an_automatic_one_stays_quiet_and_tries_again_a_day_later()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Offline = true;

        await fixture.App.Server.Updates.CheckIfDueAsync();
        var automatic = await fixture.StateAsync();
        Assert.Equal(JsonValueKind.Null, automatic.GetProperty("checkKind").ValueKind);
        Assert.Equal(1, fixture.Feed.ApiRequests);

        fixture.App.Time.Advance(TimeSpan.FromHours(23));
        await fixture.App.Server.Updates.CheckIfDueAsync();
        Assert.Equal(1, fixture.Feed.ApiRequests);

        fixture.App.Time.Advance(TimeSpan.FromHours(2));
        await fixture.App.Server.Updates.CheckIfDueAsync();
        Assert.Equal(2, fixture.Feed.ApiRequests);

        var asked = await fixture.CheckAsync();
        Assert.Equal("unreachable", asked.GetProperty("checkKind").GetString());
        Assert.Contains("could not be reached", asked.GetProperty("checkMessage").GetString());
    }

    [Fact]
    public async Task The_automatic_check_runs_once_a_day_and_again_after_a_day()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture));

        await fixture.App.Server.Updates.CheckIfDueAsync();
        await fixture.App.Server.Updates.CheckIfDueAsync();
        Assert.Equal(1, fixture.Feed.ApiRequests);
        Assert.Equal("available", (await fixture.StateAsync()).GetProperty("checkKind").GetString());

        fixture.App.Time.Advance(TimeSpan.FromDays(1));
        await fixture.App.Server.Updates.CheckIfDueAsync();

        Assert.Equal(2, fixture.Feed.ApiRequests);
    }

    [Fact]
    public async Task With_automatic_checks_off_the_feed_is_contacted_only_when_the_user_asks()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture));
        var (status, preferences) = await fixture.Api.PutAsync("/api/preferences", new { automaticUpdateChecks = false });
        Assert.Equal(HttpStatusCode.OK, status);
        Assert.False(preferences.GetProperty("automaticUpdateChecks").GetBoolean());

        await fixture.App.Server.Updates.CheckIfDueAsync();
        Assert.Empty(fixture.Feed.Requests);

        await fixture.CheckAsync();
        Assert.NotEmpty(fixture.Feed.Requests);
    }

    [Fact]
    public async Task Automatic_checks_are_on_by_default()
    {
        await using var fixture = await Fixture.StartAsync();

        Assert.True((await fixture.Api.GetAsync("/api/preferences")).Body.GetProperty("automaticUpdateChecks").GetBoolean());
        Assert.True((await fixture.StateAsync()).GetProperty("automatic").GetBoolean());
    }

    [Fact]
    public async Task A_rate_limited_feed_is_not_asked_again_until_the_time_it_named()
    {
        await using var fixture = await Fixture.StartAsync();
        var until = fixture.App.Time.GetUtcNow().AddHours(3).ToUnixTimeSeconds().ToString();
        fixture.Feed.Route(
            "https://api.github.com/repos/zeusapps/switchyard/releases/latest",
            () =>
            {
                var response = new HttpResponseMessage(HttpStatusCode.Forbidden);
                response.Headers.Add("X-RateLimit-Remaining", "0");
                response.Headers.Add("X-RateLimit-Reset", until);
                return response;
            });

        await fixture.App.Server.Updates.CheckIfDueAsync();
        fixture.App.Time.Advance(TimeSpan.FromHours(25));
        await fixture.App.Server.Updates.CheckIfDueAsync();

        Assert.Equal(2, fixture.Feed.ApiRequests);
    }

    [Fact]
    public async Task A_check_that_the_feed_asked_to_wait_for_is_not_made_before_that_time_even_when_the_user_asks()
    {
        await using var fixture = await Fixture.StartAsync();
        var until = DateTimeOffset.UtcNow.AddDays(30).ToUnixTimeSeconds().ToString();
        fixture.Feed.Route(
            "https://api.github.com/repos/zeusapps/switchyard/releases/latest",
            () =>
            {
                var response = new HttpResponseMessage(HttpStatusCode.Forbidden);
                response.Headers.Add("X-RateLimit-Remaining", "0");
                response.Headers.Add("X-RateLimit-Reset", until);
                return response;
            });
        await fixture.CheckAsync();

        var asked = await fixture.CheckAsync();

        Assert.Equal(1, fixture.Feed.ApiRequests);
        Assert.Contains("wait", asked.GetProperty("checkMessage").GetString());
    }

    [Fact]
    public async Task A_version_that_failed_to_start_and_was_undone_is_not_offered_again_but_a_newer_one_is()
    {
        using var data = new TempFolder();
        using var key = new TestKey();
        string failed;
        await using (var first = await Fixture.StartAsync(key: key, data: data))
        {
            var release = Newer(first);
            failed = release.Version;
            first.Feed.Publish(release);
            await first.CheckAsync();
        }

        var feed = new FakeFeed();
        feed.Publish(FakeRelease.Make(failed, key));
        await using var second = await Fixture.StartAsync(key: key, feed: feed, data: data, undone: failed);

        Assert.Equal(JsonValueKind.Null, (await second.StateAsync()).GetProperty("offer").ValueKind);
        var asked = await second.CheckAsync();
        Assert.Equal("notOffered", asked.GetProperty("checkKind").GetString());
        Assert.Contains($"Version {failed} failed to start and was undone", asked.GetProperty("checkMessage").GetString());
        Assert.Equal(JsonValueKind.Null, asked.GetProperty("offer").ValueKind);

        var newer = Newer(second, 2);
        second.Feed.Publish(newer);
        Assert.Equal(newer.Version, (await second.CheckAsync()).GetProperty("offer").GetProperty("version").GetString());
    }

    [Fact]
    public async Task An_offer_that_was_found_is_still_there_after_a_restart_without_asking_the_feed_again()
    {
        using var data = new TempFolder();
        using var key = new TestKey();
        string version;
        await using (var first = await Fixture.StartAsync(key: key, data: data))
        {
            var release = Newer(first);
            version = release.Version;
            first.Feed.Publish(release);
            await first.CheckAsync();
        }

        var feed = new FakeFeed();
        await using var second = await Fixture.StartAsync(key: key, feed: feed, data: data);

        Assert.Equal(version, (await second.StateAsync()).GetProperty("offer").GetProperty("version").GetString());
        Assert.Empty(feed.Requests);
    }

    [Fact]
    public async Task A_development_build_neither_checks_nor_installs_and_says_so()
    {
        await using var fixture = await Fixture.StartAsync(installed: false);
        fixture.Feed.Publish(Newer(fixture));

        await fixture.App.Server.Updates.CheckIfDueAsync();
        var state = await fixture.CheckAsync();
        var (status, _) = await fixture.Api.PostAsync("/api/updates/install");

        Assert.False(state.GetProperty("installed").GetBoolean());
        Assert.Equal("development", state.GetProperty("checkKind").GetString());
        Assert.Equal("Development builds do not update.", state.GetProperty("checkMessage").GetString());
        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Empty(fixture.Feed.Requests);
    }

    [Fact]
    public async Task A_verified_install_unpacks_the_new_version_selects_it_as_pending_and_removes_the_download()
    {
        await using var fixture = await Fixture.StartAsync();
        var release = Newer(fixture);
        fixture.Feed.Publish(release);
        await fixture.CheckAsync();

        var (status, _) = await fixture.Api.PostAsync("/api/updates/install");
        var state = await fixture.WaitForPhaseAsync("ready");

        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal(JsonValueKind.Null, state.GetProperty("message").ValueKind);
        var installation = fixture.Installation;
        Assert.Equal(new VersionSelection(release.Version, AppInfo.Number, release.Version), installation.Selection());
        var folder = installation.VersionFolder(release.Version);
        Assert.Equal("console.log('" + release.Version + "')", File.ReadAllText(Path.Combine(folder, "wwwroot", "app.js")));
        Assert.False(File.Exists(Path.Combine(fixture.Install.Root, "licenses", "LICENSE.txt")));
        Assert.False(Directory.Exists(Path.Combine(fixture.Install.Root, "updates", release.Version)));
        Assert.Contains(fixture.Feed.Requests, url => url.EndsWith("/" + release.PackageName, StringComparison.Ordinal));
    }

    [Fact]
    public async Task A_download_that_does_not_match_the_signed_hash_is_removed_and_nothing_changes()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture, wrongArchiveHash: true));
        await fixture.CheckAsync();

        await fixture.Api.PostAsync("/api/updates/install");
        var state = await fixture.WaitForPhaseAsync("failed");

        Assert.Contains("damaged", state.GetProperty("message").GetString());
        AssertUnchanged(fixture);
    }

    [Fact]
    public async Task A_file_that_does_not_match_the_description_stops_the_install_even_when_the_package_hash_is_right()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture, damagedFile: true));
        await fixture.CheckAsync();

        await fixture.Api.PostAsync("/api/updates/install");
        var state = await fixture.WaitForPhaseAsync("failed");

        Assert.Contains("damaged", state.GetProperty("message").GetString());
        AssertUnchanged(fixture);
    }

    [Fact]
    public async Task A_package_with_a_path_that_leaves_the_version_folder_is_refused_and_writes_nothing_outside()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture, escapingName: true));
        await fixture.CheckAsync();

        await fixture.Api.PostAsync("/api/updates/install");
        await fixture.WaitForPhaseAsync("failed");

        AssertUnchanged(fixture);
        Assert.False(File.Exists(Path.Combine(fixture.Install.Root, "versions", "evil.txt")));
        Assert.False(File.Exists(Path.Combine(fixture.Install.Root, "evil.txt")));
    }

    [Fact]
    public async Task A_download_that_fails_says_so_and_changes_nothing()
    {
        await using var fixture = await Fixture.StartAsync();
        var release = Newer(fixture);
        fixture.Feed.Publish(release);
        await fixture.CheckAsync();
        fixture.Feed.Route($"https://github.com/zeusapps/switchyard/releases/download/v{release.Version}/{release.PackageName}", () => new HttpResponseMessage(HttpStatusCode.InternalServerError));

        await fixture.Api.PostAsync("/api/updates/install");
        var state = await fixture.WaitForPhaseAsync("failed");

        Assert.Contains("could not be downloaded", state.GetProperty("message").GetString());
        AssertUnchanged(fixture);
    }

    [Fact]
    public async Task A_cancelled_download_leaves_the_installation_unchanged_and_the_offer_in_place()
    {
        await using var fixture = await Fixture.StartAsync();
        var release = Newer(fixture);
        fixture.Feed.Publish(release);
        await fixture.CheckAsync();
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        fixture.Feed.Route(
            $"https://github.com/zeusapps/switchyard/releases/download/v{release.Version}/{release.PackageName}",
            async (_, token) =>
            {
                started.SetResult();
                await Task.Delay(Timeout.Infinite, token);
                return new HttpResponseMessage(HttpStatusCode.OK);
            });

        await fixture.Api.PostAsync("/api/updates/install");
        await started.Task;
        Assert.Equal("downloading", (await fixture.StateAsync()).GetProperty("phase").GetString());
        var (status, _) = await fixture.Api.DeleteAsync("/api/updates/install");
        var state = await fixture.WaitForPhaseAsync("idle");

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.Equal(release.Version, state.GetProperty("offer").GetProperty("version").GetString());
        AssertUnchanged(fixture);
    }

    [Fact]
    public async Task The_release_notes_open_the_page_of_the_offered_version_only()
    {
        await using var fixture = await Fixture.StartAsync();
        Assert.Equal(HttpStatusCode.NotFound, (await fixture.Api.PostAsync("/api/updates/notes")).Status);
        var release = Newer(fixture);
        fixture.Feed.Publish(release);
        await fixture.CheckAsync();

        var (status, _) = await fixture.Api.PostAsync("/api/updates/notes");

        Assert.Equal(HttpStatusCode.NoContent, status);
        Assert.Equal([$"https://github.com/zeusapps/switchyard/releases/tag/v{release.Version}"], fixture.Opened);
    }

    [Fact]
    public async Task Install_update_without_an_offer_is_refused()
    {
        await using var fixture = await Fixture.StartAsync();

        var (status, body) = await fixture.Api.PostAsync("/api/updates/install");

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("Check for updates", body.GetProperty("error").GetString());
    }

    private static void AssertUnchanged(Fixture fixture)
    {
        Assert.Equal(new VersionSelection(AppInfo.Number), fixture.Installation.Selection());
        Assert.Equal([AppInfo.Number], Directory.GetDirectories(Path.Combine(fixture.Install.Root, "versions")).Select(Path.GetFileName));
        Assert.False(Directory.Exists(Path.Combine(fixture.Install.Root, "updates", FakeRelease.NewerThanRunning())));
    }

    [Fact]
    public async Task Restart_now_starts_the_launcher_after_this_process_with_the_data_folder_and_closes_the_window()
    {
        await using var fixture = await Fixture.StartAsync();
        fixture.Feed.Publish(Newer(fixture));
        await fixture.CheckAsync();
        await fixture.Api.PostAsync("/api/updates/install");
        await fixture.WaitForPhaseAsync("ready");

        var (status, _) = await fixture.Api.PostAsync("/api/updates/restart");

        Assert.Equal(HttpStatusCode.OK, status);
        var launched = Assert.Single(fixture.Launched);
        Assert.Equal(Environment.ProcessId, launched.Pid);
        Assert.Equal(["--data-dir", fixture.Data.Path], launched.Arguments);
        Assert.Equal(1, fixture.Closed);
    }

    [Fact]
    public async Task Restart_now_without_an_installed_update_is_refused()
    {
        await using var fixture = await Fixture.StartAsync();

        var (status, _) = await fixture.Api.PostAsync("/api/updates/restart");

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Empty(fixture.Launched);
        Assert.Equal(0, fixture.Closed);
    }

    [Fact]
    public async Task Restart_now_is_refused_while_a_write_runs_and_works_when_it_has_ended()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        await using var fixture = await Fixture.StartAsync(gitEnvironment: repo.BaseEnvironment());
        fixture.Feed.Publish(Newer(fixture));
        await fixture.CheckAsync();
        await fixture.Api.PostAsync("/api/updates/install");
        await fixture.WaitForPhaseAsync("ready");
        var id = await fixture.Api.OpenAsync(repo.Path);
        var tab = fixture.App.Server.Repositories.Find(id)!;
        var started = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var gate = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var write = tab.Repository!.WriteAsync(async () =>
        {
            started.SetResult();
            await gate.Task;
            return 0;
        });
        await started.Task;

        var (refused, body) = await fixture.Api.PostAsync("/api/updates/restart");

        Assert.Equal(HttpStatusCode.Conflict, refused);
        Assert.StartsWith("Wait for the operation in ", body.GetProperty("error").GetString());
        Assert.Empty(fixture.Launched);
        gate.SetResult();
        await write;
        Assert.Equal(HttpStatusCode.OK, (await fixture.Api.PostAsync("/api/updates/restart")).Status);
    }

    [Theory]
    [InlineData("push", "Wait for the push to finish, then restart.")]
    [InlineData("forcePush", "Wait for the push to finish, then restart.")]
    [InlineData("fetch", "Wait for the fetch to finish, then restart.")]
    [InlineData("pullRebase", "Wait for the pull to finish, then restart.")]
    public void The_refusal_names_the_network_operation_that_runs(string kind, string sentence)
    {
        Assert.Equal(sentence, UpdateManager.WaitSentence(kind));
    }

    [Fact]
    public async Task The_update_endpoints_need_the_session_like_every_other_endpoint()
    {
        await using var fixture = await Fixture.StartAsync();

        foreach (var (method, path) in new[] { (HttpMethod.Get, "/api/updates"), (HttpMethod.Post, "/api/updates/check"), (HttpMethod.Post, "/api/updates/install"), (HttpMethod.Delete, "/api/updates/install"), (HttpMethod.Post, "/api/updates/notes"), (HttpMethod.Post, "/api/updates/restart") })
        {
            using var request = new HttpRequestMessage(method, path);
            using var response = await fixture.App.SendAsync(request);
            Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        }

        Assert.Empty(fixture.Launched);
        Assert.Empty(fixture.Opened);
    }

    [Fact]
    public async Task A_description_signed_with_the_embedded_test_key_is_not_trusted_by_a_feed_that_uses_another_key()
    {
        // The official key is the committed public key; a test never has its private half, so only the injected key can sign here.
        using var signer = new TestKey();
        var release = FakeRelease.Make(FakeRelease.NewerThanRunning(), signer);
        var official = new ReleaseSignatureVerifier(ReleaseSignatureVerifier.OfficialKeyPem);
        var injected = new ReleaseSignatureVerifier(signer.PublicPem);

        Assert.True(injected.IsValid(release.Description, release.Signature));
        Assert.False(official.IsValid(release.Description, release.Signature));
        Assert.False(injected.IsValid([.. release.Description, 0], release.Signature));
    }
}
