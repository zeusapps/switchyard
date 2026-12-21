using System.Diagnostics;

namespace ZeusApps.Git.Tests;

/// <summary>scripts/collect-licenses.ps1 on small fake inputs: a published folder, a package cache and the checked-in texts.</summary>
public sealed class LicenseCollectionTests
{
    private static readonly string Script = Path.Combine(RepositoryRoot(), "scripts", "collect-licenses.ps1");

    private static string RepositoryRoot()
    {
        var folder = new DirectoryInfo(AppContext.BaseDirectory);
        while (folder is not null && !File.Exists(Path.Combine(folder.FullName, "ZeusApps.Git.slnx")))
        {
            folder = folder.Parent;
        }

        return folder?.FullName ?? throw new InvalidOperationException("The repository root was not found.");
    }

    private static string Write(string path, string text)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        File.WriteAllText(path, text);
        return path;
    }

    /// <summary>Lays out the inputs for a published folder with one package that has a license file, one with an SPDX expression, and the runtime pack.</summary>
    private static void Inputs(TempFolder folder, string extraLibrary = "")
    {
        Write(
            folder.File("publish/switchyard.deps.json"),
            """
            { "libraries": {
              "ZeusApps.Git.Core/0.1.0": { "type": "project" },
              "Runtime.Pack/1.0.0": { "type": "package" },
              "runtimepack.Microsoft.NETCore.App.Runtime.win-x64/10.0.1": { "type": "runtimepack" },
              "Has.File/1.2.3": { "type": "package" },
              "Has.Expression/4.5.6": { "type": "package" }
            """ + extraLibrary + "} }");
        Write(folder.File("packages/microsoft.netcore.app.runtime.win-x64/10.0.1/LICENSE.TXT"), "RUNTIME LICENSE");
        Write(folder.File("packages/microsoft.netcore.app.runtime.win-x64/10.0.1/THIRD-PARTY-NOTICES.TXT"), "RUNTIME NOTICES");
        Write(folder.File("packages/runtime.pack/1.0.0/LICENSE.md"), "RUNTIME PACK PACKAGE LICENSE");
        Write(folder.File("packages/has.file/1.2.3/license.txt"), "FILE LICENSE TEXT");
        Write(folder.File("packages/has.expression/4.5.6/has.expression.nuspec"), "<package><metadata><id>Has.Expression</id><license type=\"expression\">Apache-2.0</license></metadata></package>");
        Write(folder.File("spdx/Apache-2.0.txt"), "APACHE TEXT");
        Write(folder.File("loader.txt"), "LOADER LICENSE");
        Write(folder.File("publish/WebView2Loader.dll"), "");
        Write(folder.File("npm.txt"), "NPM LICENSES");
        Write(folder.File("icons/LICENSE"), "ICON LICENSE");
        Write(folder.File("icons/package.json"), "{ \"version\": \"9.9.9\" }");
        Write(folder.File("LICENSE"), "SWITCHYARD LICENSE");
    }

    private static (int ExitCode, string Output) Run(TempFolder folder)
    {
        var start = new ProcessStartInfo("pwsh") { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false };
        foreach (var argument in new[]
        {
            "-NoProfile", "-File", Script,
            "-PublishFolder", folder.File("publish"), "-OutputFolder", folder.File("out"), "-LicenseFile", folder.File("LICENSE"),
            "-PackagesFolder", folder.File("packages"), "-SpdxFolder", folder.File("spdx"), "-WebView2LoaderLicense", folder.File("loader.txt"),
            "-NpmLicenses", folder.File("npm.txt"), "-IconThemeFolder", folder.File("icons"),
        })
        {
            start.ArgumentList.Add(argument);
        }

        using var process = Process.Start(start)!;
        var output = process.StandardOutput.ReadToEndAsync();
        var error = process.StandardError.ReadToEndAsync();
        process.WaitForExit();
        return (process.ExitCode, output.Result + error.Result);
    }

    [Fact]
    public void The_notices_name_each_shipped_package_with_its_version_and_license_text()
    {
        using var folder = new TempFolder();
        Inputs(folder);

        var (code, output) = Run(folder);

        Assert.True(code == 0, output);
        Assert.Equal("SWITCHYARD LICENSE", File.ReadAllText(folder.File("out/LICENSE.txt")));
        var notices = File.ReadAllText(folder.File("out/NOTICES.txt"));
        foreach (var expected in new[]
        {
            "Package: Microsoft.NETCore.App.Runtime.win-x64", "Version: 10.0.1", "RUNTIME LICENSE", "RUNTIME NOTICES",
            "Package: Has.File", "Version: 1.2.3", "FILE LICENSE TEXT",
            "Package: Has.Expression", "Version: 4.5.6", "APACHE TEXT",
            "LOADER LICENSE", "ICON LICENSE", "Version: 9.9.9", "NPM LICENSES",
        })
        {
            Assert.Contains(expected, notices);
        }
    }

    [Fact]
    public void A_shipped_package_without_a_license_text_fails_packaging_and_is_named()
    {
        using var folder = new TempFolder();
        Inputs(folder, ", \"No.License/7.8.9\": { \"type\": \"package\" }");
        Write(folder.File("packages/no.license/7.8.9/no.license.nuspec"), "<package><metadata><id>No.License</id></metadata></package>");

        var (code, output) = Run(folder);

        Assert.NotEqual(0, code);
        Assert.Contains("No.License 7.8.9", output);
        Assert.False(File.Exists(folder.File("out/NOTICES.txt")));
    }
}
