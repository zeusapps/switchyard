using System.Net;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

public sealed class ChangeEndpointTests
{
    private static async Task<(TestServer App, RepositoryApi Api, string Id)> OpenAsync(GitTestRepo repo)
    {
        var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment());
        var api = await RepositoryApi.SignInAsync(app);
        return (app, api, await api.OpenAsync(repo.Path));
    }

    private static string Changes(string id, string query) => $"/api/repositories/{id}/changes?{query}";

    private static string Diff(string id, string query, string path, string? oldPath = null, bool ignoreWhitespace = false, bool force = false) =>
        $"/api/repositories/{id}/changes/diff?{query}&path={Uri.EscapeDataString(path)}"
        + (oldPath is null ? string.Empty : "&oldPath=" + Uri.EscapeDataString(oldPath))
        + (ignoreWhitespace ? "&ignoreWhitespace=true" : string.Empty)
        + (force ? "&force=true" : string.Empty);

    private static string[] Paths(JsonElement list) => [.. list.GetProperty("files").EnumerateArray().Select(f => f.GetProperty("path").GetString()!)];

    [Fact]
    public async Task A_commit_has_a_file_list_and_a_diff_with_kinds_and_texts_as_two_parallel_values()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "keep\nold\nend\n");
        var commit = repo.Commit("two", "a.txt", content: "keep\nnew\nend\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (listStatus, list) = await api.GetAsync(Changes(id, $"kind=commit&hash={commit}"));
        var (diffStatus, diff) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "a.txt"));

        Assert.Equal(HttpStatusCode.OK, listStatus);
        var file = Assert.Single(list.GetProperty("files").EnumerateArray());
        Assert.Equal(("modified", "a.txt", 1, 1), (file.GetProperty("status").GetString(), file.GetProperty("path").GetString(), file.GetProperty("added").GetInt32(), file.GetProperty("removed").GetInt32()));
        Assert.Equal(1, list.GetProperty("added").GetInt32());
        Assert.Equal(JsonValueKind.Null, file.GetProperty("oldPath").ValueKind);
        Assert.Equal(HttpStatusCode.OK, diffStatus);
        Assert.Equal("text", diff.GetProperty("kind").GetString());
        Assert.Equal(" -+ ", diff.GetProperty("kinds").GetString());
        Assert.Equal(["keep", "old", "new", "end"], diff.GetProperty("lines").EnumerateArray().Select(l => l.GetString()));
    }

    [Fact]
    public async Task A_raster_diff_response_includes_both_signature_verified_image_sides()
    {
        using var repo = new GitTestRepo();
        var oldBytes = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/r9sAAAAASUVORK5CYII=");
        var newBytes = oldBytes.Concat(new byte[] { 1 }).ToArray();
        File.WriteAllBytes(Path.Combine(repo.Path, "image.png"), oldBytes);
        repo.Run("add", "--", "image.png");
        repo.CommitStaged("one");
        File.WriteAllBytes(Path.Combine(repo.Path, "image.png"), newBytes);
        repo.Run("add", "--", "image.png");
        var commit = repo.CommitStaged("two");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, diff) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "image.png"));

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("binary", diff.GetProperty("kind").GetString());
        Assert.Equal(oldBytes.LongLength, diff.GetProperty("oldSize").GetInt64());
        Assert.Equal(newBytes.LongLength, diff.GetProperty("newSize").GetInt64());
        Assert.Equal("image/png", diff.GetProperty("oldImage").GetProperty("mediaType").GetString());
        Assert.Equal(Convert.ToBase64String(oldBytes), diff.GetProperty("oldImage").GetProperty("data").GetString());
        Assert.Equal("image/png", diff.GetProperty("newImage").GetProperty("mediaType").GetString());
        Assert.Equal(Convert.ToBase64String(newBytes), diff.GetProperty("newImage").GetProperty("data").GetString());
    }

    [Fact]
    public async Task A_stash_lists_its_tracked_and_untracked_files()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "one\n");
        repo.WriteFile("a.txt", "changed\n");
        repo.WriteFile("fresh.txt", "fresh\n");
        var stash = repo.Stash("work", GitTestRepo.At(30), untracked: true);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, list) = await api.GetAsync(Changes(id, $"kind=stash&hash={stash}"));
        var (_, diff) = await api.GetAsync(Diff(id, $"kind=stash&hash={stash}", "fresh.txt"));

        Assert.Equal(["a.txt", "fresh.txt"], Paths(list).Order());
        Assert.True(list.GetProperty("files").EnumerateArray().Single(f => f.GetProperty("path").GetString() == "fresh.txt").GetProperty("untracked").GetBoolean());
        Assert.Equal("+", diff.GetProperty("kinds").GetString());
    }

    [Fact]
    public async Task The_working_tree_targets_list_unstaged_with_untracked_files_and_staged_changes_apart()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "a.txt", content: "one\n");
        repo.Commit("two", "b.txt", content: "two\n");
        repo.WriteFile("a.txt", "edited\n");
        repo.WriteFile("loose.txt", "loose\n");
        repo.WriteFile("b.txt", "staged\n");
        repo.Run("add", "--", "b.txt");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, unstaged) = await api.GetAsync(Changes(id, "kind=unstaged"));
        var (_, staged) = await api.GetAsync(Changes(id, "kind=staged"));
        var (_, unstagedDiff) = await api.GetAsync(Diff(id, "kind=unstaged", "a.txt"));
        var (_, stagedDiff) = await api.GetAsync(Diff(id, "kind=staged", "b.txt"));

        Assert.Equal(["a.txt", "loose.txt"], Paths(unstaged).Order());
        Assert.Equal(["b.txt"], Paths(staged));
        Assert.Equal(["one", "edited"], unstagedDiff.GetProperty("lines").EnumerateArray().Select(l => l.GetString()));
        Assert.Equal(["two", "staged"], stagedDiff.GetProperty("lines").EnumerateArray().Select(l => l.GetString()));
    }

    [Fact]
    public async Task A_comparison_lists_the_two_commits_and_since_split_uses_the_common_ancestor()
    {
        using var repo = new GitTestRepo();
        var root = repo.Commit("root", "base.txt");
        repo.Run("checkout", "-q", "-b", "feature");
        var feature = repo.Commit("feature", "feature.txt");
        repo.Run("checkout", "-q", "main");
        var main = repo.Commit("main", "main.txt");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, plain) = await api.GetAsync(Changes(id, $"kind=compare&base={main}&other={feature}"));
        var (_, split) = await api.GetAsync(Changes(id, $"kind=compare&base={main}&other={feature}&sinceSplit=true"));
        var (_, diff) = await api.GetAsync(Diff(id, $"kind=compare&base={main}&other={feature}&sinceSplit=true", "feature.txt"));

        Assert.Equal(["feature.txt", "main.txt"], Paths(plain).Order());
        Assert.False(plain.GetProperty("sinceSplitApplied").GetBoolean());
        Assert.Equal(root, plain.GetProperty("commonAncestor").GetString());
        Assert.Equal(["feature.txt"], Paths(split));
        Assert.True(split.GetProperty("sinceSplitApplied").GetBoolean());
        Assert.Equal("added", diff.GetProperty("status").GetString());
    }

    [Fact]
    public async Task A_comparison_with_the_working_tree_is_listed_and_shown_without_a_hash_for_line_writes()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one", "file.txt", content: "old\n");
        repo.WriteFile("file.txt", "new\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var query = $"kind=compareWorking&base={commit}&sinceSplit=true";

        var (_, list) = await api.GetAsync(Changes(id, query));
        var (_, diff) = await api.GetAsync(Diff(id, query, "file.txt"));
        var (_, content) = await api.GetAsync($"/api/repositories/{id}/files/content?{query}&path=file.txt");

        Assert.Equal(["file.txt"], Paths(list));
        Assert.True(list.GetProperty("sinceSplitApplied").GetBoolean());
        Assert.Equal(commit, list.GetProperty("commonAncestor").GetString());
        Assert.Equal("-+", diff.GetProperty("kinds").GetString());
        Assert.Equal(JsonValueKind.Null, diff.GetProperty("hash").ValueKind);
        Assert.Equal("new", content.GetProperty("lines")[0].GetString());
    }

    [Fact]
    public async Task A_short_hash_a_revision_expression_and_a_missing_target_are_refused_with_400()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        foreach (var query in new[]
        {
            $"kind=commit&hash={commit[..12]}",
            "kind=commit&hash=HEAD",
            "kind=commit&hash=HEAD~1",
            "kind=commit&hash=--output=x",
            "kind=commit",
            $"kind=compare&base={commit}&other=main",
            "kind=compareWorking",
            "kind=compareWorking&base=main",
            "kind=whatever",
            string.Empty,
        })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await api.GetAsync(Changes(id, query))).Status);
            Assert.Equal(HttpStatusCode.BadRequest, (await api.GetAsync(Diff(id, query, "file.txt"))).Status);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await api.GetAsync(Changes("missing", "kind=staged"))).Status);
    }

    [Fact]
    public async Task A_path_is_passed_after_the_separator_so_a_dash_is_a_name_and_a_rooted_or_parent_path_is_refused()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "-dash.txt", content: "a\n");
        var commit = repo.Commit("two", "-dash.txt", content: "b\n");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (status, diff) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "-dash.txt"));
        var (optionStatus, _) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "--output=x"));
        var (parentStatus, _) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "../outside.txt"));
        var (missingStatus, _) = await api.GetAsync($"/api/repositories/{id}/changes/diff?kind=staged");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Equal("-+", diff.GetProperty("kinds").GetString());
        Assert.Equal(HttpStatusCode.OK, optionStatus); // a file name that does not exist, not an option: nothing changed
        Assert.Equal(HttpStatusCode.BadRequest, parentStatus);
        Assert.Equal(HttpStatusCode.BadRequest, missingStatus);
        Assert.False(File.Exists(Path.Combine(repo.Path, "x")));
    }

    [Fact]
    public async Task Git_failure_is_passed_through_as_its_message()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;
        var absent = new string('a', 40);

        var (listStatus, list) = await api.GetAsync(Changes(id, $"kind=commit&hash={absent}"));
        var (diffStatus, diff) = await api.GetAsync(Diff(id, $"kind=compare&base={commit}&other={absent}", "file.txt"));

        Assert.Equal(HttpStatusCode.InternalServerError, listStatus);
        Assert.Contains(absent[..10], list.GetProperty("error").GetString());
        Assert.Equal(HttpStatusCode.InternalServerError, diffStatus);
        Assert.False(string.IsNullOrWhiteSpace(diff.GetProperty("error").GetString()));
    }

    [Fact]
    public async Task A_text_file_over_the_limit_says_too_large_with_sizes_unless_forced()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "big.txt", content: "x\n");
        var big = string.Concat(Enumerable.Repeat(new string('y', 99) + "\n", 55_000));
        var commit = repo.Commit("two", "big.txt", content: big);
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        var (_, refused) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "big.txt"));
        var (_, forced) = await api.GetAsync(Diff(id, $"kind=commit&hash={commit}", "big.txt", force: true));

        Assert.Equal("tooLarge", refused.GetProperty("kind").GetString());
        Assert.Equal(2, refused.GetProperty("oldSize").GetInt64());
        Assert.Equal(big.Length, refused.GetProperty("newSize").GetInt64());
        Assert.Equal(0, refused.GetProperty("lines").GetArrayLength());
        Assert.Equal("text", forced.GetProperty("kind").GetString());
        Assert.Equal(55_001, forced.GetProperty("lines").GetArrayLength());
    }

    [Fact]
    public async Task A_cancelled_request_ends_its_git_process()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one", "slow.txt", content: "one\n");
        var beat = Path.GetFullPath(Path.Combine(repo.Path, "..", "beat"));
        // No watcher, and the filter comes after the tab's own reads: only the request below may run it.
        var sources = new FakeChangeSources();
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.BaseEnvironment(), configure: options => options with { ChangeSources = sources.Factory });
        var api = await RepositoryApi.SignInAsync(app);
        var id = await api.OpenAsync(repo.Path);
        await api.GetAsync($"/api/repositories/{id}/graph");
        await app.Server.Repositories.Find(id)!.WhenIdleAsync();
        repo.WriteFile(".gitattributes", "slow.txt filter=slow\n");
        repo.Run("config", "filter.slow.clean", $"while :; do echo x >> \"{beat.Replace('\\', '/')}\"; sleep 0.2; done");
        repo.WriteFile("slow.txt", "two\n");
        using var cancel = new CancellationTokenSource();
        using var request = new HttpRequestMessage(HttpMethod.Get, Changes(id, "kind=unstaged"));
        request.Headers.Add("Cookie", api.Cookie);
        var call = app.Http.SendAsync(request, cancel.Token);

        using (var guard = new CancellationTokenSource(TimeSpan.FromSeconds(60)))
        {
            while (!File.Exists(beat))
            {
                await Task.Delay(50, guard.Token);
            }
        }

        await cancel.CancelAsync();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => call);
        await Task.Delay(1500); // lets the server notice the ended request and stop git
        var size = new FileInfo(beat).Length;
        await Task.Delay(1000);

        Assert.Equal(size, new FileInfo(beat).Length);
    }

    [Fact]
    public async Task The_change_endpoints_refuse_a_request_without_the_credential()
    {
        using var repo = new GitTestRepo();
        var commit = repo.Commit("one");
        var (app, api, id) = await OpenAsync(repo);
        await using var _ = app;

        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync(Changes(id, $"kind=commit&hash={commit}"))).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await app.GetAsync(Diff(id, $"kind=commit&hash={commit}", "file.txt"))).StatusCode);
    }
}
