using System.Net;
using System.Net.Http.Json;
using ZeusApps.Git.Drafts;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class DraftEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id, LiveClient Live)> OpenAsync(
        GitTestRepo repo,
        IReadOnlyList<IDraftClient> clients,
        TimeSpan? timeout = null,
        bool findPrograms = true)
    {
        var app = await TestServer.StartAsync(
            gitEnvironment: repo.BaseEnvironment(),
            configure: options => options with
            {
                Drafts = new DraftOptions
                {
                    Clients = clients,
                    Search = findPrograms ? HelperDraftClient.Search() : new ProgramSearchEnvironment { PathVariable = () => null, FileExists = _ => false },
                    Timeout = timeout ?? TimeSpan.FromSeconds(30),
                },
            });
        var api = await RepositoryApi.SignInAsync(app);
        var live = await LiveClient.ConnectAsync(app, api.Cookie);
        return (app, api, await api.OpenAsync(repo.Path), live);
    }

    private static GitTestRepo RepoWithStagedChange()
    {
        var repo = new GitTestRepo();
        repo.Commit("Add greeting", "greet.txt", content: "hello\n");
        repo.WriteFile("greet.txt", "hello\nworld\n");
        repo.Run("add", "-A");
        return repo;
    }

    [Fact]
    public async Task Start_answers_at_once_and_the_draft_arrives_as_an_event_without_changing_the_repository()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;
        var before = repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s") + repo.Run("rev-parse", "HEAD");

        var (status, body) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var ready = await live.NextAsync(DraftManager.ReadyMessage);

        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal(body.GetProperty("draftId").GetString(), ready.GetProperty("draftId").GetString());
        Assert.Equal(id, ready.GetProperty("id").GetString());
        Assert.StartsWith("You write the git commit message", ready.GetProperty("summary").GetString());
        var description = ready.GetProperty("description").GetString()!;
        Assert.Contains("- Add greeting", description);
        Assert.Contains("+world", description);
        Assert.Equal(before, repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s") + repo.Run("rev-parse", "HEAD"));
    }

    [Fact]
    public async Task One_draft_runs_per_tab_and_cancel_ends_it_and_allows_the_next()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "sleep")]);
        await using var _ = app;
        await using var __ = live;

        var (_, first) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var (second, secondBody) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var draftId = first.GetProperty("draftId").GetString();
        var wrong = await api.DeleteAsync($"/api/repositories/{id}/drafts/not-a-draft");
        var cancelled = await api.DeleteAsync($"/api/repositories/{id}/drafts/{draftId}");
        var @event = await live.NextAsync(DraftManager.CancelledMessage);
        var (third, thirdBody) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        await api.DeleteAsync($"/api/repositories/{id}/drafts/{thirdBody.GetProperty("draftId").GetString()}");

        Assert.Equal(HttpStatusCode.Conflict, second);
        Assert.Contains("already running", secondBody.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.NotFound, wrong.Status);
        Assert.Equal(HttpStatusCode.NoContent, cancelled.Status);
        Assert.Equal(draftId, @event.GetProperty("draftId").GetString());
        Assert.Equal(HttpStatusCode.Accepted, third);
    }

    [Fact]
    public async Task A_failing_client_and_a_timeout_arrive_as_short_messages_that_name_the_client()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "fail", "secret account details", "2")]);
        await using var _ = app;
        await using var __ = live;

        await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var failed = await live.NextAsync(DraftManager.FailedMessage);

        Assert.Equal("Fake claude failed.", failed.GetProperty("message").GetString());
        Assert.DoesNotContain("secret", failed.ToString());

        var (slowApp, slowApi, slowId, slowLive) = await OpenAsync(repo, [new HelperDraftClient("claude", "sleep")], TimeSpan.FromMilliseconds(500));
        await using var ___ = slowApp;
        await using var ____ = slowLive;
        await slowApi.PostAsync($"/api/repositories/{slowId}/drafts", new { amend = false });
        var timedOut = await slowLive.NextAsync(DraftManager.FailedMessage);

        Assert.Contains("took longer than", timedOut.GetProperty("message").GetString());
        Assert.Contains("Fake claude", timedOut.GetProperty("message").GetString());
    }

    [Fact]
    public async Task Nothing_staged_is_reported_as_a_failed_draft()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;

        await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var failed = await live.NextAsync(DraftManager.FailedMessage);

        Assert.Equal("Nothing is staged.", failed.GetProperty("message").GetString());
    }

    [Fact]
    public async Task The_client_list_says_what_is_installed_and_signed_in_and_the_default_is_the_first_installed()
    {
        using var repo = new GitTestRepo();
        var signedOut = new HelperDraftClient("codex", "echo") { StatusArguments = ["exit", "1"] };
        var (app, api, _, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo"), signedOut]);
        await using var _ = app;
        await using var __ = live;

        var (status, body) = await api.GetAsync("/api/draft/clients");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal(JsonNull, body.GetProperty("chosen").ValueKind);
        Assert.Equal("claude", body.GetProperty("selected").GetString());
        var clients = body.GetProperty("clients").EnumerateArray().ToList();
        Assert.True(clients[0].GetProperty("signedIn").GetBoolean());
        Assert.Equal("9.8.7", clients[0].GetProperty("version").GetString());
        Assert.False(clients[1].GetProperty("signedIn").GetBoolean());
        Assert.Equal("Sign in to the fake.", clients[1].GetProperty("message").GetString());
    }

    private const System.Text.Json.JsonValueKind JsonNull = System.Text.Json.JsonValueKind.Null;

    [Fact]
    public async Task The_chosen_client_is_kept_and_a_signed_out_or_missing_client_refuses_to_start_with_the_words_to_show()
    {
        using var repo = RepoWithStagedChange();
        var signedOut = new HelperDraftClient("codex", "echo") { StatusArguments = ["exit", "1"] };
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo"), signedOut]);
        await using var _ = app;
        await using var __ = live;

        Assert.Equal(HttpStatusCode.BadRequest, (await api.PutAsync("/api/draft/client", new { client = "gemini" })).Status);
        Assert.Equal(HttpStatusCode.OK, (await api.PutAsync("/api/draft/client", new { client = "codex" })).Status);
        var (clientsStatus, clients) = await api.GetAsync("/api/draft/clients");
        var (status, body) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });

        Assert.Equal("codex", clients.GetProperty("chosen").GetString());
        Assert.Equal("codex", app.Preferences.Current.DraftClient);
        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Equal("Sign in to the fake.", body.GetProperty("error").GetString());

        Assert.Equal(HttpStatusCode.OK, (await api.PutAsync("/api/draft/client", new { client = (string?)null })).Status);
        Assert.Null(app.Preferences.Current.DraftClient);
        Assert.Equal(HttpStatusCode.OK, clientsStatus);
    }

    [Fact]
    public async Task With_no_client_installed_a_draft_is_refused_and_names_both_install_hints()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo"), new HelperDraftClient("codex", "echo")], findPrograms: false);
        await using var _ = app;
        await using var __ = live;

        var (status, body) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });

        Assert.Equal(HttpStatusCode.Conflict, status);
        Assert.Contains("No AI client was found", body.GetProperty("error").GetString());
        Assert.Contains("Install the fake.", body.GetProperty("error").GetString());
    }

    [Fact]
    public async Task Instructions_are_kept_for_all_repositories_and_for_one_and_are_sent_with_the_draft()
    {
        using var repo = RepoWithStagedChange();
        using var other = new GitTestRepo();
        other.Commit("x");
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;
        var otherId = await api.OpenAsync(other.Path);

        Assert.Equal(HttpStatusCode.OK, (await api.PutAsync("/api/draft/instructions", new { text = "Be brief." })).Status);
        Assert.Equal(HttpStatusCode.OK, (await api.PutAsync($"/api/repositories/{id}/draft-instructions", new { text = "Start with the ticket number." })).Status);
        await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var ready = await live.NextAsync(DraftManager.ReadyMessage);

        var description = ready.GetProperty("description").GetString()!;
        Assert.True(description.IndexOf("Be brief.", StringComparison.Ordinal) < description.IndexOf("Start with the ticket number.", StringComparison.Ordinal));
        Assert.Equal("Be brief.", (await api.GetAsync("/api/draft/instructions")).Body.GetProperty("text").GetString());
        Assert.Equal("Start with the ticket number.", (await api.GetAsync($"/api/repositories/{id}/draft-instructions")).Body.GetProperty("text").GetString());
        Assert.Equal(string.Empty, (await api.GetAsync($"/api/repositories/{otherId}/draft-instructions")).Body.GetProperty("text").GetString());

        Assert.Equal(HttpStatusCode.OK, (await api.PutAsync($"/api/repositories/{id}/draft-instructions", new { text = "  " })).Status);
        Assert.Null(app.Preferences.Current.DraftInstructionsByRepository!.Keys.FirstOrDefault());
    }

    [Fact]
    public async Task Worktrees_of_one_repository_share_its_instructions()
    {
        using var repo = RepoWithStagedChange();
        var worktree = repo.Sibling("wt");
        repo.Run("worktree", "add", "-q", "-b", "other", worktree);
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;
        var worktreeId = await api.OpenAsync(worktree);

        await api.PutAsync($"/api/repositories/{id}/draft-instructions", new { text = "Shared." });

        Assert.NotEqual(id, worktreeId);
        Assert.Equal("Shared.", (await api.GetAsync($"/api/repositories/{worktreeId}/draft-instructions")).Body.GetProperty("text").GetString());
    }

    [Fact]
    public async Task Instructions_that_are_missing_or_too_long_are_a_400()
    {
        using var repo = new GitTestRepo();
        repo.Commit("x");
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;

        Assert.Equal(HttpStatusCode.BadRequest, (await api.PutAsync("/api/draft/instructions", new { })).Status);
        Assert.Equal(HttpStatusCode.BadRequest, (await api.PutAsync($"/api/repositories/{id}/draft-instructions", new { text = new string('x', 4001) })).Status);
    }

    [Fact]
    public async Task The_draft_endpoints_need_the_credential_and_refuse_foreign_requests()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;

        using var anonymous = new HttpRequestMessage(HttpMethod.Post, $"/api/repositories/{id}/drafts") { Content = JsonContent.Create(new { amend = false }) };
        using var foreign = new HttpRequestMessage(HttpMethod.Post, $"/api/repositories/{id}/drafts") { Content = JsonContent.Create(new { amend = false }) };
        using var anonymousClients = new HttpRequestMessage(HttpMethod.Get, "/api/draft/clients");
        using var anonymousResponse = await app.SendAsync(anonymous);
        using var foreignResponse = await app.SendAsync(foreign, api.Cookie, request => request.Headers.Add("Sec-Fetch-Site", "cross-site"));
        using var clientsResponse = await app.SendAsync(anonymousClients);

        Assert.Equal(HttpStatusCode.Unauthorized, anonymousResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, foreignResponse.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, clientsResponse.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await api.PostAsync("/api/repositories/nope/drafts", new { amend = false })).Status);
    }

    [Fact]
    public async Task Any_exception_gives_one_DraftFailed_with_a_short_message_that_holds_no_exception_text_and_frees_the_tab()
    {
        using var repo = RepoWithStagedChange();
        var client = new HelperDraftClient("claude", "echo") { OnAnswer = () => throw new InvalidOperationException("secret location of the project") };
        var (app, api, id, live) = await OpenAsync(repo, [client]);
        await using var _ = app;
        await using var __ = live;

        await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var failed = await live.NextAsync(DraftManager.FailedMessage);
        var (next, _) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });

        Assert.Equal("The draft could not be made. Try again.", failed.GetProperty("message").GetString());
        Assert.DoesNotContain("secret", failed.ToString());
        Assert.Equal(HttpStatusCode.Accepted, next);
    }

    [Fact]
    public async Task A_cancel_that_arrives_after_the_answer_was_read_gives_DraftCancelled_and_no_DraftReady()
    {
        using var repo = RepoWithStagedChange();
        var draftId = new TaskCompletionSource<string>(TaskCreationOptions.RunContinuationsAsynchronously);
        RepositoryApi? api = null;
        string? tabId = null;
        var cancelling = Task.CompletedTask;
        var client = new HelperDraftClient("claude", "echo")
        {
            OnAnswer = () =>
            {
                // The answer is in hand; the cancel arrives now, and the manager must still honor it.
                var draft = draftId.Task.GetAwaiter().GetResult();
                cancelling = Task.Run(() => api!.DeleteAsync($"/api/repositories/{tabId}/drafts/{draft}"));
                Thread.Sleep(1500);
                return new DraftAnswer("Summary\n\nBody");
            },
        };
        var (app, openApi, id, live) = await OpenAsync(repo, [client]);
        await using var _ = app;
        await using var __ = live;
        api = openApi;
        tabId = id;

        var (_, started) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        draftId.SetResult(started.GetProperty("draftId").GetString()!);
        var seen = await live.ReadThroughAsync(DraftManager.CancelledMessage);
        await cancelling;

        Assert.DoesNotContain(seen, message => message.Target == DraftManager.ReadyMessage);
    }

    [Fact]
    public async Task Closing_the_tab_cancels_its_running_draft()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "sleep")]);
        await using var _ = app;
        await using var __ = live;

        var (_, started) = await api.PostAsync($"/api/repositories/{id}/drafts", new { amend = false });
        var closed = await api.DeleteAsync($"/api/repositories/{id}");
        var cancelled = await live.NextAsync(DraftManager.CancelledMessage);

        Assert.Equal(HttpStatusCode.OK, closed.Status);
        Assert.Equal(started.GetProperty("draftId").GetString(), cancelled.GetProperty("draftId").GetString());
    }

    [Theory]
    [InlineData("claude")]
    [InlineData("codex")]
    public async Task A_stash_draft_uses_the_stash_prompt_reads_the_working_tree_and_gives_one_short_line_with_either_client(string clientId)
    {
        using var repo = new GitTestRepo();
        repo.Commit("Add greeting", "greet.txt", content: "hello\n");
        repo.WriteFile("greet.txt", "hello\nworld\n");
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient(clientId, "echo")]);
        await using var _ = app;
        await using var __ = live;
        var before = repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s") + repo.Run("stash", "list");

        var (status, body) = await api.PostAsync($"/api/repositories/{id}/drafts", new { kind = "stash" });
        var ready = await live.NextAsync(DraftManager.ReadyMessage);

        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal(body.GetProperty("draftId").GetString(), ready.GetProperty("draftId").GetString());
        var summary = ready.GetProperty("summary").GetString()!;
        Assert.StartsWith("You write the message of a git stash", summary);
        Assert.InRange(summary.Length, 1, 72);
        Assert.Equal(string.Empty, ready.GetProperty("description").GetString());
        Assert.Equal(before, repo.Run("status", "--porcelain=v2") + repo.Run("ls-files", "-s") + repo.Run("stash", "list"));
    }

    [Fact]
    public async Task A_commit_draft_without_a_kind_or_with_commit_is_unchanged_and_an_unknown_kind_is_refused()
    {
        using var repo = RepoWithStagedChange();
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;

        var (explicitStatus, _) = await api.PostAsync($"/api/repositories/{id}/drafts", new { kind = "commit" });
        var ready = await live.NextAsync(DraftManager.ReadyMessage);
        var (unknown, body) = await api.PostAsync($"/api/repositories/{id}/drafts", new { kind = "tag" });

        Assert.Equal(HttpStatusCode.Accepted, explicitStatus);
        Assert.StartsWith("You write the git commit message", ready.GetProperty("summary").GetString());
        Assert.Contains("+world", ready.GetProperty("description").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, unknown);
        Assert.Equal("Unknown kind of draft.", body.GetProperty("error").GetString());
    }

    [Fact]
    public async Task A_stash_draft_with_nothing_staged_works_and_with_nothing_to_stash_says_so()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "a\n");
        var (app, api, id, live) = await OpenAsync(repo, [new HelperDraftClient("claude", "echo")]);
        await using var _ = app;
        await using var __ = live;

        await api.PostAsync($"/api/repositories/{id}/drafts", new { kind = "stash" });
        var failed = await live.NextAsync(DraftManager.FailedMessage);
        repo.WriteFile("new.txt", "n\n");
        await api.PostAsync($"/api/repositories/{id}/drafts", new { kind = "stash" });
        var ready = await live.NextAsync(DraftManager.ReadyMessage);

        Assert.Equal("There is nothing to stash.", failed.GetProperty("message").GetString());
        Assert.False(string.IsNullOrEmpty(ready.GetProperty("summary").GetString()));
    }
}
