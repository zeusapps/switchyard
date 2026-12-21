using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>
/// The one place that writes git failures to the log. Never the repository's path, file contents, diffs or commit messages: the ID
/// of the tab, the git subcommand (not its arguments) and the exit code. A read also logs git's message (capped), which names refs and
/// objects. A write does not, because a hook can print file contents; the user still sees the message in the interface.
/// </summary>
internal static class GitFailureLog
{
    private const int MaximumMessage = 500;

    public static void Read(ILogger log, string id, GitException e) =>
        log.LogWarning("Repository {Id}: git {Command} failed with exit code {ExitCode}: {Message}", id, e.Command ?? "(unknown)", e.ExitCode, Shorten(e.Message));

    public static void Write(ILogger log, string id, GitException e) =>
        log.LogWarning("Repository {Id}: git {Command} failed with exit code {ExitCode}", id, e.Command ?? "(unknown)", e.ExitCode);

    /// <summary>Git could not be started, or its files could not be reached. Only the kind of failure is logged, because its message can hold a path.</summary>
    public static void Unreachable(ILogger log, string id, Exception e) =>
        log.LogWarning("Repository {Id}: git could not be run or its files not reached: {Type}", id, e.GetType().Name);

    private static string Shorten(string message) => message.Length > MaximumMessage ? message[..MaximumMessage] + "..." : message;
}
