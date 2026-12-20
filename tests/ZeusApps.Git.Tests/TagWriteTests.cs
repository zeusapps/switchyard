using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class TagWriteTests
{
    [Fact]
    public async Task A_tag_without_a_message_is_lightweight_and_deleting_it_keeps_the_commit()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CreateTagAsync("v1.0", first, null);
        Assert.Equal("commit", repo.Run("cat-file", "-t", "refs/tags/v1.0"));

        await open.DeleteTagAsync("v1.0", first);
        Assert.Equal(string.Empty, repo.Run("tag", "--list"));
        Assert.Equal(first, repo.Run("rev-parse", "HEAD"));
    }

    [Fact]
    public async Task An_existing_tag_name_is_refused()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);
        await open.CreateTagAsync("v1.0", first, null);

        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CreateTagAsync("v1.0", first, "again"));
    }

    [Theory]
    [InlineData("First beta")]
    [InlineData("-n \"quoted\" and 'single' $HOME `tick` %s \\ #123 stays")]
    [InlineData("\u00e9\u4e2d\ud83d\ude00 non-ASCII")]
    [InlineData("Summary\n\nSecond paragraph.\n\n- a list item")]
    public async Task An_annotated_tag_holds_the_message_as_typed(string message)
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await open.CreateTagAsync("v1.1", first, message);

        Assert.Equal("tag", repo.Run("cat-file", "-t", "refs/tags/v1.1"));
        var tag = (await repo.Client.RunAsync(repo.Path, ["cat-file", "tag", "refs/tags/v1.1"])).StandardOutputText;
        Assert.Equal(message + "\n", tag[(tag.IndexOf("\n\n", StringComparison.Ordinal) + 2)..].ReplaceLineEndings("\n"));
        Assert.Equal(first, repo.Run("rev-parse", "v1.1^{commit}"));
    }
}
