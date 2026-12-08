using System.ComponentModel;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git;

/// <summary>The outcome of looking for git. Version is the number only, for example 2.51.0.windows.1.</summary>
public sealed record GitStatus(bool Found, string? Path, string? Version, string? Problem);

public sealed class GitVersionCheck(GitLocator locator, ProcessRunner runner)
{
    private const string Prefix = "git version ";

    /// <summary>Searches again every time, so the user can install git while the app runs and check again.</summary>
    public async Task<GitStatus> CheckAsync(CancellationToken cancellationToken = default)
    {
        var path = await locator.FindAsync(cancellationToken);
        if (path is null)
        {
            return new GitStatus(false, null, null, "git was not found");
        }

        try
        {
            var result = await runner.RunAsync(new ProcessRequest(path, ["--version"]), cancellationToken);
            var line = result.StandardOutputText.Trim();
            if (result.ExitCode != 0 || !line.StartsWith(Prefix, StringComparison.Ordinal))
            {
                return new GitStatus(false, path, null, $"git at {path} did not report a version");
            }

            return new GitStatus(true, path, line[Prefix.Length..].Trim(), null);
        }
        catch (Win32Exception e)
        {
            return new GitStatus(false, path, null, $"git at {path} could not be started: {e.Message}");
        }
    }
}
