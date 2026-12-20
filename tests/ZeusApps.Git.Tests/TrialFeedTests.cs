using System.Diagnostics;
using ZeusApps.Git.Server.Updates;

namespace ZeusApps.Git.Tests;

/// <summary>The trial feed (docs/development.md "Trying updates"): what a trial build accepts, and that a release can never be one.</summary>
public sealed class TrialFeedTests
{
    private const string Official = "-----BEGIN PUBLIC KEY-----\nOFFICIAL\n-----END PUBLIC KEY-----\n";

    [Fact]
    public void A_trial_build_accepts_only_a_loopback_http_address_and_trusts_the_trial_key()
    {
        using var key = new TestKey();
        var body = string.Concat(key.PublicPem.Split('\n').Where(line => !line.StartsWith("-----", StringComparison.Ordinal)).Select(line => line.Trim()));

        foreach (var good in new[] { "http://127.0.0.1:5199", "http://localhost:5199/", "http://[::1]:5199" })
        {
            var settings = FeedSettings.Create(good, body, Official);
            Assert.True(settings.IsTrial);
            Assert.StartsWith("http://", settings.TrialFeed);
            Assert.DoesNotContain("OFFICIAL", settings.KeyPem);
            using var imported = System.Security.Cryptography.ECDsa.Create();
            imported.ImportFromPem(settings.KeyPem);
            using var original = System.Security.Cryptography.ECDsa.Create();
            original.ImportFromPem(key.PublicPem);
            Assert.Equal(original.ExportSubjectPublicKeyInfo(), imported.ExportSubjectPublicKeyInfo());
            Assert.Equal("0.1.0 (trial feed)", settings.Label("0.1.0"));
        }

        foreach (var bad in new[] { "https://127.0.0.1:5199", "http://127.0.0.1", "http://192.168.1.5:5199", "http://example.com:5199", "http://127.0.0.1:5199/feed", "http://user@127.0.0.1:5199", "http://127.0.0.1.example.com:5199", "ftp://127.0.0.1:5199" })
        {
            Assert.Throws<ArgumentException>(() => FeedSettings.Create(bad, body, Official));
        }

        Assert.Throws<ArgumentException>(() => FeedSettings.Create("http://127.0.0.1:5199", null, Official));

        var release = FeedSettings.Create(null, null, Official);
        Assert.False(release.IsTrial);
        Assert.Equal(Official, release.KeyPem);
        Assert.Equal("0.1.0", release.Label("0.1.0"));
        Assert.False(FeedSettings.Current.IsTrial);
    }

    [Theory]
    [InlineData("""{ "contract": { "version": "0.1.1", "commit": "abc1234" }, "archiveHash": "x", "trialFeed": "http://127.0.0.1:5199" }""", false)]
    [InlineData("""{ "contract": { "version": "0.1.1", "commit": "abc1234-modified" }, "archiveHash": "x" }""", false)]
    [InlineData("""{ "contract": { "version": "0.1.1", "commit": "abc1234" }, "archiveHash": "x" }""", true)]
    public async Task The_publish_check_refuses_a_trial_description_and_a_modified_tree(string description, bool publishable)
    {
        using var folder = new TempFolder();
        var path = folder.File("switchyard-0.1.1-win-x64.release.json");
        File.WriteAllText(path, description);
        var script = Path.Combine(FindRoot(), "scripts", "assert-release-description.ps1");
        var start = new ProcessStartInfo("pwsh") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var argument in new[] { "-NoProfile", "-File", script, "-Description", path })
        {
            start.ArgumentList.Add(argument);
        }

        using var process = Process.Start(start)!;
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();

        Assert.True((process.ExitCode == 0) == publishable, await output + await error);
    }

    private static string FindRoot()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !File.Exists(Path.Combine(folder.FullName, "ZeusApps.Git.slnx")))
        {
            folder = folder.Parent;
        }

        return folder?.FullName ?? throw new InvalidOperationException("The repository root was not found.");
    }
}
