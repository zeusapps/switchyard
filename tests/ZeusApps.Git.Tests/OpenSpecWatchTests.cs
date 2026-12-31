using System.Text.Json;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Tests;

/// <summary>The part <c>openspec</c> of a change notice and the watch of a linked OpenSpec folder, with events that the test raises.</summary>
public sealed class OpenSpecWatchTests
{
    /// <summary>A repository that ignores its OpenSpec folder, open in a server with injected event sources and a live connection.</summary>
    private sealed class Fixture : IAsyncDisposable
    {
        private readonly FakeChangeSources sources = new();
        private TestServer app = null!;
        private LiveClient live = null!;

        public RemovalRepo Repo { get; } = new();

        public FakeFolderSources Folders { get; } = new();

        public RepositoryApi Api { get; private set; } = null!;

        public string Id { get; private set; } = null!;

        public FakeChangeSource Checkout => sources.For(Repo.Main);

        /// <param name="link">The folder that <c>openspec</c> links to, or null for a real folder.</param>
        public static async Task<Fixture> StartAsync(string? link = null)
        {
            var fixture = new Fixture();
            var repo = fixture.Repo;
            repo.Git.WriteFile(".gitignore", "openspec\n");
            repo.Git.Run("commit", "--quiet", "--all", "--message", "Ignore the folder");
            var openSpec = Path.Combine(repo.Main, "openspec");
            if (link is null)
            {
                RemovalRepo.Write(openSpec, "changes/dep-123/tasks.md", "- [ ] a\n");
            }
            else
            {
                RemovalRepo.Write(Path.Combine(repo.Root, link), "changes/dep-123/tasks.md", "- [ ] a\n");
                repo.Junction(openSpec, Path.Combine(repo.Root, link));
            }

            fixture.app = await TestServer.StartAsync(gitEnvironment: repo.Git.BaseEnvironment(), configure: options => options with { ChangeSources = fixture.sources.Factory, FolderSources = fixture.Folders.Factory });
            fixture.Api = await RepositoryApi.SignInAsync(fixture.app);
            fixture.live = await LiveClient.ConnectAsync(fixture.app, fixture.Api.Cookie);
            await fixture.live.NextAsync("RepositoriesChanged");
            fixture.Id = await fixture.Api.OpenAsync(repo.Main);
            await fixture.Api.GetAsync($"/api/repositories/{fixture.Id}/graph");
            await fixture.SettleAsync();
            await fixture.live.DrainAsync();
            return fixture;
        }

        public async Task SettleAsync()
        {
            var tab = app.Server.Repositories.Find(Id)!;
            await tab.WhenIdleAsync();
            app.Time.Advance(TimeSpan.FromMilliseconds(300));
            await tab.WhenIdleAsync();
        }

        /// <summary>The parts of each notice that an event of a source leads to.</summary>
        public async Task<string[]> PartsAfterAsync(FakeChangeSource source, string? path)
        {
            source.Raise(path);
            await SettleAsync();
            var seen = await live.DrainAsync();
            return [.. seen.Where(message => message.Target == "RepositoryChanged")
                .Select(message => string.Join(',', message.Argument.GetProperty("parts").EnumerateArray().Select(part => part.GetString())))];
        }

        public async Task<JsonElement> ReadOverviewAsync() => (await Api.GetAsync($"/api/repositories/{Id}/openspec")).Body;

        public async ValueTask DisposeAsync()
        {
            await live.DisposeAsync();
            await app.DisposeAsync();
            Repo.Dispose();
        }
    }

    [Fact]
    public async Task An_event_below_the_folder_gives_the_part_also_where_git_ignores_it()
    {
        await using var fixture = await Fixture.StartAsync();
        var tasks = Path.Combine(fixture.Repo.Main, "openspec", "changes", "dep-123", "tasks.md");
        File.AppendAllText(tasks, "- [x] b\n");

        Assert.Equal([ChangeParts.OpenSpec], await fixture.PartsAfterAsync(fixture.Checkout, tasks));
    }

    [Fact]
    public async Task An_event_elsewhere_gives_no_part()
    {
        await using var fixture = await Fixture.StartAsync();
        var file = Path.Combine(fixture.Repo.Main, "src", "code.txt");
        File.AppendAllText(file, "more\n");

        Assert.Equal([ChangeParts.Status], await fixture.PartsAfterAsync(fixture.Checkout, file));
    }

    [Fact]
    public async Task The_target_of_a_link_is_watched_and_its_events_give_the_part()
    {
        await using var fixture = await Fixture.StartAsync(link: "shared");

        var (folder, source) = Assert.Single(fixture.Folders.Made);
        Assert.Equal(RepositoryPath.Normalize(Path.Combine(fixture.Repo.Root, "shared")), RepositoryPath.Normalize(folder), RepositoryPath.Comparer);
        Assert.Equal([ChangeParts.OpenSpec], await fixture.PartsAfterAsync(source, Path.Combine(folder, "changes", "dep-123", "tasks.md")));
    }

    [Fact]
    public async Task The_watch_of_a_target_ends_with_the_tab()
    {
        await using var fixture = await Fixture.StartAsync(link: "shared");

        await fixture.Api.DeleteAsync($"/api/repositories/{fixture.Id}");

        Assert.True(Assert.Single(fixture.Folders.Made).Source.Disposed);
    }

    [Fact]
    public async Task The_watch_moves_with_the_place_of_the_setting()
    {
        await using var fixture = await Fixture.StartAsync(link: "shared");
        var other = Path.Combine(fixture.Repo.Root, "other");
        RemovalRepo.Write(other, "specs/x/spec.md", "text\n");
        fixture.Repo.Junction(Path.Combine(fixture.Repo.Main, "plans"), other);

        await fixture.Api.PutAsync($"/api/repositories/{fixture.Id}/openspec/place", new { place = "plans" });
        await fixture.ReadOverviewAsync();

        Assert.Equal([true, false], fixture.Folders.Made.Select(made => made.Source.Disposed));
        Assert.Equal("other", Path.GetFileName(fixture.Folders.Made[1].Folder));
    }

    [Fact]
    public async Task The_watch_moves_with_a_link_that_points_elsewhere_and_ends_with_one_that_goes()
    {
        await using var fixture = await Fixture.StartAsync(link: "shared");
        var link = Path.Combine(fixture.Repo.Main, "openspec");
        var other = Path.Combine(fixture.Repo.Root, "other");
        RemovalRepo.Write(other, "specs/x/spec.md", "text\n");

        Directory.Delete(link);
        fixture.Repo.Junction(link, other);
        Assert.Equal([ChangeParts.OpenSpec], await fixture.PartsAfterAsync(fixture.Checkout, link));
        await fixture.ReadOverviewAsync();

        Assert.Equal([true, false], fixture.Folders.Made.Select(made => made.Source.Disposed));
        Directory.Delete(link);
        await fixture.ReadOverviewAsync();
        Assert.Equal([true, true], fixture.Folders.Made.Select(made => made.Source.Disposed));
    }

    [Fact]
    public async Task A_watch_that_lost_events_gives_the_part_and_is_set_up_again_at_the_next_read()
    {
        await using var fixture = await Fixture.StartAsync(link: "shared");

        Assert.Equal([ChangeParts.OpenSpec], await fixture.PartsAfterAsync(fixture.Folders.Made[0].Source, null));
        await fixture.ReadOverviewAsync();

        Assert.Equal([true, false], fixture.Folders.Made.Select(made => made.Source.Disposed));
    }
}
