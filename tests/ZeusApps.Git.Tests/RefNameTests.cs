using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class RefNameTests
{
    [Theory]
    [InlineData("feature/login", true)]
    [InlineData("v1.0", true)]
    [InlineData("caf\u00e9", true)]
    [InlineData("\u65e5\u672c\u8a9e", true)]
    [InlineData("a..b", false)]
    [InlineData("-x", false)]
    [InlineData("--force", false)]
    [InlineData("HEAD", false)]
    [InlineData("topic.lock", false)]
    [InlineData("has space", false)]
    [InlineData("a~b", false)]
    [InlineData("a:b", false)]
    [InlineData("a\\b", false)]
    [InlineData("a/", false)]
    [InlineData("/a", false)]
    [InlineData("@{-1}", false)]
    [InlineData("@", false)]
    [InlineData("", false)]
    [InlineData("   ", false)]
    [InlineData("tab\there", false)]
    public async Task Names_are_valid_or_invalid_for_branches_and_tags_as_git_says(string name, bool valid)
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var branch = await open.CheckRefNameAsync(RefKind.Branch, name);
        var tag = await open.CheckRefNameAsync(RefKind.Tag, name);

        Assert.Equal(valid, branch.Valid);
        Assert.Equal(valid, tag.Valid);
        Assert.False(branch.Exists);
        if (!valid && name.Trim().Length > 0)
        {
            Assert.False(string.IsNullOrEmpty(branch.Reason));
            Assert.False(string.IsNullOrEmpty(tag.Reason));
        }
    }

    [Fact]
    public async Task An_existing_branch_or_tag_name_is_valid_and_says_that_it_exists()
    {
        using var repo = new GitTestRepo();
        repo.Commit("one");
        repo.Run("branch", "feature");
        repo.Run("tag", "v1");
        var open = await ChangeTestSupport.OpenAsync(repo);

        var branch = await open.CheckRefNameAsync(RefKind.Branch, "feature");
        var tag = await open.CheckRefNameAsync(RefKind.Tag, "v1");
        var otherKind = await open.CheckRefNameAsync(RefKind.Tag, "feature");

        Assert.True(branch.Valid);
        Assert.True(branch.Exists);
        Assert.Contains("already exists", branch.Reason);
        Assert.True(tag.Exists);
        Assert.False(otherKind.Exists);
    }

    [Fact]
    public async Task A_write_checks_the_name_again_inside_the_queue()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        var open = await ChangeTestSupport.OpenAsync(repo);

        await Assert.ThrowsAsync<ArgumentException>(() => open.CreateBranchAsync("bad..name", first, false));
        await Assert.ThrowsAsync<ArgumentException>(() => open.CreateBranchAsync("-x", first, false));
        await open.CreateBranchAsync("fresh", first, false);
        await Assert.ThrowsAsync<WriteRefusedException>(() => open.CreateBranchAsync("fresh", first, false));
        await Assert.ThrowsAsync<ArgumentException>(() => open.CreateTagAsync("a b", first, null));
    }

    [Fact]
    public async Task A_hash_that_moved_since_it_was_read_is_refused_and_nothing_changes()
    {
        using var repo = new GitTestRepo();
        var first = repo.Commit("one");
        repo.Run("branch", "topic");
        repo.Run("tag", "v1");
        var open = await ChangeTestSupport.OpenAsync(repo);
        var second = repo.Commit("two");
        repo.Run("branch", "-f", "topic", second);
        repo.Run("tag", "-f", "v1", second);

        var branch = await Assert.ThrowsAsync<WriteRefusedException>(() => open.CheckoutBranchAsync("topic", first));
        var tag = await Assert.ThrowsAsync<WriteRefusedException>(() => open.DeleteTagAsync("v1", first));
        var malformed = await Assert.ThrowsAsync<ArgumentException>(() => open.CheckoutBranchAsync("topic", "abc"));

        Assert.Equal("The branches changed; look again.", branch.Message);
        Assert.Equal("The tags changed; look again.", tag.Message);
        Assert.NotNull(malformed);
        Assert.Equal("main", repo.Run("branch", "--show-current"));
        Assert.Equal(second, repo.Run("rev-parse", "v1"));
    }
}
