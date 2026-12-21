using ZeusApps.Git.Avatars;

namespace ZeusApps.Git.Tests;

public sealed class AvatarCacheTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 8, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void A_picture_and_a_no_picture_answer_are_read_back_by_key()
    {
        using var folder = new TempFolder();
        var cache = new AvatarCache(DataFolder.AvatarsFolder(folder.Path));
        cache.WritePicture("a", [1, 2, 3], "image/png", Now);
        cache.WriteNoPicture("b", Now);

        Assert.Equal(new AvatarEntry(true, "image/png", Now), cache.Read("a"));
        Assert.Equal([1, 2, 3], cache.ReadPicture("a"));
        Assert.Equal(new AvatarEntry(false, null, Now), cache.Read("b"));
        Assert.Null(cache.Read("missing"));
    }

    [Fact]
    public void A_damaged_json_or_a_missing_picture_is_no_answer()
    {
        using var folder = new TempFolder();
        var path = DataFolder.AvatarsFolder(folder.Path);
        var cache = new AvatarCache(path);
        cache.WritePicture("a", [1], "image/png", Now);
        File.WriteAllText(Path.Combine(path, "a.json"), "{ not json");
        cache.WritePicture("b", [1], "image/png", Now);
        File.Delete(Path.Combine(path, "b.img"));

        Assert.Null(cache.Read("a"));
        Assert.Null(cache.Read("b"));
    }
}
