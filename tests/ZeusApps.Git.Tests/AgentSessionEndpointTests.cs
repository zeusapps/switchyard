using System.Net;

namespace ZeusApps.Git.Tests;

public sealed class AgentSessionEndpointTests
{
    [Fact]
    public async Task The_sessions_are_given_by_worktree_of_the_open_projects()
    {
        using var repo = new RemovalRepo();
        var work = repo.AddWorktree("work");
        using var temp = new TempFolder();
        var fake = new FakeBellTower(temp.File("fake"));
        fake.Print(
            FakeBellTower.Entry("claude:one", Path.Combine(work, "src"), "idle", "Question", manualName: "login fix"),
            FakeBellTower.Entry("codex:outside", temp.Path));
        await using var app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment(), configure: options => options with { BellTower = fake.Named });
        var api = await RepositoryApi.SignInAsync(app);
        await api.OpenAsync(repo.Main);

        var (status, body) = await api.GetAsync("/api/agents/sessions");

        Assert.Equal(HttpStatusCode.OK, status);
        var worktree = Assert.Single(body.GetProperty("worktrees").EnumerateArray().ToArray());
        Assert.Equal(work, worktree.GetProperty("path").GetString(), ignoreCase: true);
        var session = Assert.Single(worktree.GetProperty("sessions").EnumerateArray().ToArray());
        Assert.Equal("login fix", session.GetProperty("name").GetString());
        Assert.Equal("claude", session.GetProperty("client").GetString());
        Assert.Equal("idle", session.GetProperty("activity").GetString());
        Assert.Equal("question", session.GetProperty("reason").GetString());
    }

    [Fact]
    public async Task Without_Bell_Tower_the_list_is_empty()
    {
        await using var app = await TestServer.StartAsync();
        var api = await RepositoryApi.SignInAsync(app);

        var (status, body) = await api.GetAsync("/api/agents/sessions");

        Assert.Equal(HttpStatusCode.OK, status);
        Assert.Empty(body.GetProperty("worktrees").EnumerateArray().ToArray());
    }
}
