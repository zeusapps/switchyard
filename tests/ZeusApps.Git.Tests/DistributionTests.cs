using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Tests;

public sealed class DistributionTests
{
    private static ReleaseContract Contract(string version, string folder, params string[] names)
    {
        var files = new Dictionary<string, ReleaseFile>();
        foreach (var name in names)
        {
            var path = Path.Combine(folder, name);
            Directory.CreateDirectory(Path.GetDirectoryName(path)!);
            File.WriteAllText(path, "content of " + name);
            files[name] = new ReleaseFile(new FileInfo(path).Length, Installation.Hash(path));
        }

        return new ReleaseContract(version, "abc1234", ReleaseContract.WindowsRuntime, true, 1, files);
    }

    [Fact]
    public void A_valid_description_survives_a_round_trip_and_its_files_verify()
    {
        using var folder = new TempFolder();
        var contract = Contract("0.1.0", folder.Path, "switchyard.exe", "wwwroot/app.js");
        var path = folder.File("release.json");

        DistributionJson.Write(path, new ReleaseDescription(contract, new string('a', 64)));
        var read = DistributionJson.Read<ReleaseDescription>(path);

        Assert.Equal("0.1.0", read.Contract.Version);
        Assert.Equal("abc1234", read.Contract.Commit);
        Assert.Equal(contract.Files["wwwroot/app.js"], read.Contract.Files["wwwroot/app.js"]);
        read.Contract.Validate();
        Installation.VerifyFiles(folder.Path, read.Contract);
        Assert.Equal("switchyard-0.1.0-win-x64.zip", read.Contract.PackageName);
    }

    [Theory]
    [InlineData("0.1")]
    [InlineData("0.1.0-beta")]
    [InlineData("01.2.3")]
    [InlineData("1.2.3.4")]
    [InlineData("")]
    public void A_version_that_is_not_major_minor_patch_is_refused(string version)
    {
        using var folder = new TempFolder();
        var contract = Contract(version, folder.Path, "switchyard.exe");

        Assert.Throws<InvalidDataException>(contract.Validate);
    }

    [Fact]
    public void A_file_with_the_wrong_hash_is_named_in_the_error()
    {
        using var folder = new TempFolder();
        var contract = Contract("0.1.0", folder.Path, "switchyard.exe", "data.bin");
        File.WriteAllText(folder.File("data.bin"), "content of dat?.bin");

        var error = Assert.Throws<InvalidDataException>(() => Installation.VerifyFiles(folder.Path, contract));

        Assert.Contains("data.bin", error.Message);
    }

    [Fact]
    public void A_missing_file_is_named_in_the_error()
    {
        using var folder = new TempFolder();
        var contract = Contract("0.1.0", folder.Path, "switchyard.exe", "data.bin");
        File.Delete(folder.File("data.bin"));

        var error = Assert.Throws<InvalidDataException>(() => Installation.VerifyFiles(folder.Path, contract));

        Assert.Contains("data.bin", error.Message);
    }

    [Theory]
    [InlineData("../outside.txt")]
    [InlineData("a/../../outside.txt")]
    [InlineData("/absolute.txt")]
    [InlineData("C:/absolute.txt")]
    [InlineData("back\\slash.txt")]
    public void A_listed_path_that_leaves_the_version_folder_is_refused(string name)
    {
        using var folder = new TempFolder();

        Assert.Throws<InvalidDataException>(() => Installation.OwnedPath(folder.Path, name));
    }

    [Fact]
    public void An_interrupted_selection_write_leaves_the_old_selection()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.AddVersion("0.1.1", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var installation = install.Open();

        // A write that stopped halfway leaves only its temporary file, never a broken current.json.
        File.WriteAllText(installation.SelectionPath + ".0123456789abcdef.tmp", "{\"version\": \"0.1.1\", \"prev");

        Assert.Equal("0.1.0", installation.Selection().Version);
        installation.Select(new VersionSelection("0.1.1", "0.1.0", "0.1.1"));
        Assert.Equal(new VersionSelection("0.1.1", "0.1.0", "0.1.1"), installation.Selection());
    }

    [Fact]
    public void Selecting_a_version_that_is_not_complete_changes_nothing()
    {
        using var install = new FakeInstallation();
        install.AddVersion("0.1.0", "exit");
        install.Select(new VersionSelection("0.1.0"));
        var installation = install.Open();

        Assert.ThrowsAny<IOException>(() => installation.Select(new VersionSelection("0.1.1")));

        Assert.Equal("0.1.0", installation.Selection().Version);
    }
}
