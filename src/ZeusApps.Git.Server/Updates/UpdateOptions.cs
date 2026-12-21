using ZeusApps.Git.Distribution;

namespace ZeusApps.Git.Server.Updates;

/// <summary>
/// How updates reach the app. The defaults are the official feed and the key built into this version. A test replaces the repository, the
/// key and the HTTP handler, so that it never contacts GitHub; none of this is a setting of the user.
/// </summary>
public sealed record UpdateOptions
{
    public const string OfficialRepository = "zeusapps/switchyard";

    /// <summary>The GitHub repository whose releases are the feed, as <c>owner/name</c>.</summary>
    public string Repository { get; init; } = OfficialRepository;

    /// <summary>The public key that a description's signature must match. Null: the key built into this version.</summary>
    public string? PublicKeyPem { get; init; }

    /// <summary>The handler of the HTTP client for the feed and the download. Null: the system's. Tests answer from memory.</summary>
    public HttpMessageHandler? Handler { get; init; }

    /// <summary>Whether the server checks by itself once a day. Tests turn it off and call the check directly.</summary>
    public bool BackgroundChecks { get; init; } = true;

    /// <summary>Starts the launcher of the installation so that it waits for this process and then starts the selected version. Null: really starts it.</summary>
    public Action<Installation, int, IReadOnlyList<string>>? StartLauncher { get; init; }

    /// <summary>Closes the window the normal way, so that preferences and tabs are saved. Null when there is no window.</summary>
    public Action? CloseApp { get; init; }

    /// <summary>Opens a web page of the release notes in the user's browser. Null when there is no way to, as in tests.</summary>
    public Func<string, Task>? OpenPage { get; init; }

    /// <summary>The arguments that the new start gets after <c>--after &lt;pid&gt;</c>: the data folder, so that it opens the same state.</summary>
    public IReadOnlyList<string> RestartArguments { get; init; } = [];
}
