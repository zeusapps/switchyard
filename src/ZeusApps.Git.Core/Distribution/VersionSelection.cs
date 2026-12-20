namespace ZeusApps.Git.Distribution;

/// <summary>
/// <c>current.json</c>: the version to start, the one to fall back to, and the version that was selected but has not yet shown its
/// window (<c>Pending</c> equals <c>Version</c> then).
/// </summary>
public sealed record VersionSelection(string Version, string? Previous = null, string? Pending = null);

/// <summary><c>installation.json</c>.</summary>
public sealed record InstallationManifest(int Layout = 1);

/// <summary>Why a newly selected version was given up: written by the launcher, shown once by the version that took over.</summary>
public sealed record UpdateOutcome(string Version, string Reason, int? ExitCode, DateTimeOffset At);
