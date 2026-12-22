using ZeusApps.Git.Distribution;

namespace ZeusApps.Git;

/// <summary>
/// What the running copy is. A release is a build that the packaging command marked (<see cref="AppInfo.IsMarkedRelease"/>) and that runs
/// from an installation. Every other copy is a development build. <paramref name="Installation"/> is the installation the copy runs from,
/// whatever its kind, or null. <paramref name="Updatable"/> is the installation it may update: a release, or a package for a trial feed.
/// </summary>
public sealed record RunningCopy(bool IsDevelopment, InstalledRelease? Installation, InstalledRelease? Updatable)
{
    public static RunningCopy Of(bool markedRelease, bool trialFeed, InstalledRelease? installation)
    {
        // A trial feed never makes a release, whatever else the build was given.
        var development = !markedRelease || trialFeed || installation is null;
        return new RunningCopy(development, installation, !development || trialFeed ? installation : null);
    }
}
