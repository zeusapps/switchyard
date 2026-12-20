using System.Diagnostics;
using System.Text.Json;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Distribution;
using ZeusApps.Git.Server.Repositories;

namespace ZeusApps.Git.Server.Updates;

/// <summary>What the interface shows of updates. <c>Phase</c> is idle, downloading, installing, ready or failed.</summary>
internal sealed record UpdateState(
    bool Installed,
    string Current,
    bool Automatic,
    DateTimeOffset? LastChecked,
    bool Checking,
    UpdateOfferDto? Offer,
    string Phase,
    int Percent,
    string? Message,
    string? CheckKind,
    string? CheckMessage);

internal sealed record UpdateOfferDto(string Version, string NotesUrl);

internal sealed record RestartResult(bool Started, string? Refusal);

/// <summary>The times of the last check, the last offer with the exact bytes that were verified, and the newest version that failed to start and was undone (never offered again). Kept in the data folder as <c>updates.json</c>.</summary>
internal sealed record UpdateCache(DateTimeOffset? Attempted = null, DateTimeOffset? RetryAfter = null, byte[]? Description = null, byte[]? Signature = null, string? Failed = null);

/// <summary>
/// The update state of one running app: the daily check, the offer, the install and the restart. Only an installed release updates; a
/// development build answers that it does not. Changes go to the interface over the live connection as <c>UpdatesChanged</c>.
/// </summary>
internal sealed class UpdateManager : IDisposable
{
    public const string ChangedMessage = "UpdatesChanged";

    private static readonly TimeSpan CheckInterval = TimeSpan.FromDays(1);
    private static readonly TimeSpan WakeInterval = TimeSpan.FromHours(1);

    private readonly LocalServerOptions options;
    private readonly IHubContext<AppHub> hub;
    private readonly RepositoryManager repositories;
    private readonly SyncManager syncs;
    private readonly ILogger log;
    private readonly InstalledRelease? release;
    private readonly HttpClient client;
    private readonly ReleaseFeed feed;
    private readonly System.Version running;
    private readonly string? cachePath;
    private readonly CancellationTokenSource stop = new();
    private readonly Lock gate = new();
    private UpdateCache cache = new();
    private SignedRelease? offer;
    private string phase = "idle";
    private int percent;
    private string? message;
    private string? checkKind;
    private string? checkMessage;
    private bool checking;
    private string? installedVersion;
    private CancellationTokenSource? install;
    private Task? background;

    public UpdateManager(LocalServerOptions options, IHubContext<AppHub> hub, RepositoryManager repositories, SyncManager syncs, ILogger<UpdateManager> log)
    {
        this.options = options;
        this.hub = hub;
        this.repositories = repositories;
        this.syncs = syncs;
        this.log = log;
        release = options.Release;
        var updates = options.Updates;
        client = updates.Handler is null ? new HttpClient { Timeout = TimeSpan.FromMinutes(5) } : new HttpClient(updates.Handler, false) { Timeout = TimeSpan.FromMinutes(5) };
        feed = new ReleaseFeed(client, new ReleaseSignatureVerifier(updates.PublicKeyPem ?? FeedSettings.Current.KeyPem), updates.Repository, FeedSettings.Current.TrialFeed);
        running = ReleaseContract.Parse(AppInfo.Number);
        cachePath = options.DataFolder is null ? null : Path.Combine(options.DataFolder, "updates.json");
        LoadCache();
    }

    private bool Installed => release is not null;

    private DateTimeOffset Now => options.TimeProvider.GetUtcNow();

    public UpdateState State()
    {
        lock (gate)
        {
            NoticeUndoneInstall();
            return new UpdateState(
                Installed,
                AppInfo.Number,
                options.Preferences.Current.AutomaticUpdateChecks,
                cache.Attempted,
                checking,
                offer is null ? null : new UpdateOfferDto(offer.Description.Contract.Version, feed.PageOf(offer.Description.Contract.Version)),
                phase,
                percent,
                message,
                checkKind,
                checkMessage);
        }
    }

    /// <summary>Starts the once-a-day check in the background; the first look is at once.</summary>
    public void StartBackground()
    {
        if (!Installed || !options.Updates.BackgroundChecks || background is not null)
        {
            return;
        }

        background = Task.Run(async () =>
        {
            try
            {
                while (!stop.IsCancellationRequested)
                {
                    await CheckIfDueAsync(stop.Token);
                    await Task.Delay(WakeInterval, options.TimeProvider, stop.Token);
                }
            }
            catch (OperationCanceledException)
            {
            }
        });
    }

    /// <summary>The automatic check: only when it is on, the last attempt is more than a day old, and the feed did not ask to wait.</summary>
    public async Task CheckIfDueAsync(CancellationToken cancellationToken = default)
    {
        if (!Installed || !options.Preferences.Current.AutomaticUpdateChecks)
        {
            return;
        }

        bool due;
        lock (gate)
        {
            due = !checking && (cache.Attempted is null || Now - cache.Attempted >= CheckInterval) && (cache.RetryAfter is null || Now >= cache.RetryAfter);
        }

        if (due)
        {
            await CheckAsync(false, cancellationToken);
        }
    }

    /// <summary>Checks the feed now. A check the user asked for also says why nothing is offered; an automatic one fails quietly.</summary>
    public async Task<UpdateState> CheckAsync(bool userAsked, CancellationToken cancellationToken = default)
    {
        if (!Installed)
        {
            lock (gate)
            {
                checkKind = "development";
                checkMessage = "Development builds do not update.";
            }

            return State();
        }

        lock (gate)
        {
            if (checking)
            {
                return State();
            }

            if (cache.RetryAfter is { } wait && Now < wait)
            {
                if (userAsked)
                {
                    checkKind = "unreachable";
                    checkMessage = "The release feed asked Switchyard to wait before the next check. Try again later.";
                }

                return State();
            }

            checking = true;
            if (userAsked)
            {
                checkKind = null;
                checkMessage = null;
            }
        }

        await PublishAsync();
        ReleaseCheck result;
        try
        {
            result = await feed.CheckAsync(running, cancellationToken);
        }
        catch (OperationCanceledException)
        {
            lock (gate)
            {
                checking = false;
            }

            throw;
        }

        lock (gate)
        {
            checking = false;
            // An answer that says nothing about the newest release (no connection, a release that is not trusted) keeps the offer from before.
            if (result.Kind == CheckKind.Available && !IsOfferable(result.Offer!.Description.Contract.Version))
            {
                // The version that was undone is not offered again; only a newer one is.
                offer = null;
                cache = cache with { Attempted = Now, RetryAfter = result.RetryAfter, Description = null, Signature = null };
                result = new ReleaseCheck(CheckKind.NotOffered, UndoneSentence(cache.Failed!), RetryAfter: result.RetryAfter);
            }
            else if (result.Kind == CheckKind.Available)
            {
                offer = result.Offer;
                cache = cache with { Attempted = Now, RetryAfter = result.RetryAfter, Description = result.Offer!.Bytes, Signature = result.Offer.Signature };
            }
            else if (result.Kind is CheckKind.UpToDate or CheckKind.NotOffered)
            {
                offer = null;
                cache = cache with { Attempted = Now, RetryAfter = result.RetryAfter, Description = null, Signature = null };
            }
            else
            {
                cache = cache with { Attempted = Now, RetryAfter = result.RetryAfter };
            }

            if (userAsked || result.Kind == CheckKind.Available)
            {
                checkKind = result.Kind.ToString()[..1].ToLowerInvariant() + result.Kind.ToString()[1..];
                checkMessage = result.Message;
            }
        }

        SaveCache();
        log.LogInformation("Update check ({Trigger}): {Kind}", userAsked ? "asked" : "daily", result.Kind);
        await PublishAsync();
        return State();
    }

    /// <summary>A version is offered only when it is newer than the newest version that failed to start and was undone.</summary>
    private bool IsOfferable(string version) => cache.Failed is not { } failed || ReleaseContract.Parse(version) > ReleaseContract.Parse(failed);

    private static string UndoneSentence(string version) => $"Version {version} failed to start and was undone, so it is not offered again. A newer version will be offered when it is released.";

    /// <summary>
    /// Records that the launcher undid a version: it is not offered again, an offer of it is dropped, and a window that says it is
    /// installed stops saying so. Called with the gate held, or from <see cref="NoteUndone"/>.
    /// </summary>
    private void RecordUndone(string version)
    {
        if (cache.Failed is not { } known || ReleaseContract.Parse(version) > ReleaseContract.Parse(known))
        {
            cache = cache with { Failed = version };
        }

        if (offer is not null && !IsOfferable(offer.Description.Contract.Version))
        {
            offer = null;
            cache = cache with { Description = null, Signature = null };
        }

        if (phase == "ready" && installedVersion == version)
        {
            phase = "idle";
            installedVersion = null;
        }

        checkKind = "notOffered";
        checkMessage = UndoneSentence(version);
    }

    /// <summary>The launcher undid <paramref name="version"/> before this app started.</summary>
    public void NoteUndone(string version)
    {
        if (!Installed || !Installation.IsVersion(version))
        {
            return;
        }

        lock (gate)
        {
            RecordUndone(version);
        }

        SaveCache();
    }

    /// <summary>
    /// A second start can fall back while this window runs and says "installed, Restart now". When the selection no longer names the
    /// installed version, that version was undone. Called with the gate held.
    /// </summary>
    private void NoticeUndoneInstall()
    {
        if (phase != "ready" || installedVersion is not { } version || release is null)
        {
            return;
        }

        try
        {
            if (release.Installation.Selection(validate: false).Version == version)
            {
                return;
            }
        }
        catch (Exception e) when (e is IOException or InvalidDataException or JsonException or UnauthorizedAccessException)
        {
            return;
        }

        RecordUndone(version);
        SaveCache();
    }

    /// <summary>Starts the download and install of the offer. Returns a reason when it cannot start.</summary>
    public string? StartInstall()
    {
        lock (gate)
        {
            if (!Installed)
            {
                return "Development builds do not update.";
            }

            if (offer is null)
            {
                return "There is no update to install. Check for updates first.";
            }

            if (phase is "downloading" or "installing" or "ready")
            {
                return phase == "ready" ? "The update is installed already." : "The update is being installed.";
            }

            phase = "downloading";
            percent = 0;
            message = null;
            install = CancellationTokenSource.CreateLinkedTokenSource(stop.Token);
            var source = install;
            var chosen = offer;
            _ = Task.Run(() => InstallAsync(chosen, source));
        }

        return null;
    }

    private async Task InstallAsync(SignedRelease chosen, CancellationTokenSource source)
    {
        var version = chosen.Description.Contract.Version;
        try
        {
            await PublishAsync();
            var installer = new ReleaseInstaller(feed, release!.Installation);
            var last = -1;
            await installer.InstallAsync(
                chosen.Description,
                release.Version,
                value =>
                {
                    lock (gate)
                    {
                        percent = value;
                        phase = value >= 100 ? "installing" : "downloading";
                    }

                    if (value != last)
                    {
                        last = value;
                        _ = PublishAsync();
                    }
                },
                source.Token);
            lock (gate)
            {
                installedVersion = version;
            }

            Finish("ready", null);
            log.LogInformation("Update {Version} installed and selected for the next start", version);
        }
        catch (OperationCanceledException)
        {
            Finish("idle", null);
            log.LogInformation("Install of update {Version} was cancelled", version);
        }
        catch (Exception e) when (e is InvalidDataException or JsonException)
        {
            log.LogWarning(e, "The download of update {Version} was damaged", version);
            Finish("failed", "The download was damaged and was removed. Nothing was installed. Try again.");
        }
        catch (Exception e) when (e is HttpRequestException or IOException or UnauthorizedAccessException)
        {
            log.LogWarning(e, "Install of update {Version} failed", version);
            Finish("failed", e is HttpRequestException ? "The update could not be downloaded. Check the connection and try again." : "The update could not be installed: " + e.Message);
        }
        finally
        {
            source.Dispose();
        }
    }

    private void Finish(string next, string? text)
    {
        lock (gate)
        {
            phase = next;
            message = text;
            percent = 0;
            install = null;
        }

        _ = PublishAsync();
    }

    /// <summary>Opens the release notes of the offered version in the browser. Only the page of the current offer, never another address.</summary>
    public async Task<bool> OpenNotesAsync()
    {
        string? page;
        lock (gate)
        {
            page = offer is null ? null : feed.PageOf(offer.Description.Contract.Version);
        }

        if (page is null || options.Updates.OpenPage is not { } open)
        {
            return false;
        }

        await open(page);
        return true;
    }

    public void CancelInstall()
    {
        lock (gate)
        {
            install?.Cancel();
        }
    }

    /// <summary>
    /// Closes the app and lets the launcher start the selected version. Refused while a write operation runs. The interface asks
    /// first about a typed commit message; that is not known here.
    /// </summary>
    public RestartResult Restart()
    {
        lock (gate)
        {
            NoticeUndoneInstall();
            if (phase != "ready")
            {
                return new(false, "There is no installed update to start.");
            }
        }

        if (WriteRefusal() is { } refusal)
        {
            return new(false, refusal);
        }

        try
        {
            var arguments = options.Updates.RestartArguments;
            if (options.Updates.StartLauncher is { } start)
            {
                start(release!.Installation, Environment.ProcessId, arguments);
            }
            else
            {
                StartLauncher(release!.Installation, Environment.ProcessId, arguments);
            }
        }
        catch (Exception e) when (e is IOException or System.ComponentModel.Win32Exception or InvalidOperationException)
        {
            log.LogWarning(e, "The launcher could not be started for a restart");
            return new(false, "The new version could not be started: " + e.Message);
        }

        log.LogInformation("Restarting into the installed update");
        options.Updates.CloseApp?.Invoke();
        return new(true, null);
    }

    /// <summary>The sentence that says why Restart now is unavailable, or null when no write operation runs.</summary>
    public string? WriteRefusal()
    {
        foreach (var tab in repositories.Tabs)
        {
            if (syncs.StateOf(tab) is { Running: true, Kind: { } kind })
            {
                return WaitSentence(kind);
            }

            if (tab.IsWriting)
            {
                return $"Wait for the operation in {System.IO.Path.GetFileName(tab.Path)} to finish, then restart.";
            }
        }

        return null;
    }

    /// <summary>"Wait for the push to finish, then restart.", by the kind of network operation that runs.</summary>
    internal static string WaitSentence(string kind) => kind switch
    {
        "push" or "forcePush" or "pushTag" or "deleteRemoteBranch" => "Wait for the push to finish, then restart.",
        "fetch" => "Wait for the fetch to finish, then restart.",
        _ => "Wait for the pull to finish, then restart.",
    };

    private static void StartLauncher(Installation installation, int pid, IReadOnlyList<string> arguments)
    {
        var start = new ProcessStartInfo(installation.Launcher) { UseShellExecute = false, WorkingDirectory = installation.Root };
        start.ArgumentList.Add("--after");
        start.ArgumentList.Add(pid.ToString(System.Globalization.CultureInfo.InvariantCulture));
        foreach (var argument in arguments)
        {
            start.ArgumentList.Add(argument);
        }

        using var process = Process.Start(start) ?? throw new IOException("The launcher could not be started.");
    }

    private Task PublishAsync() => hub.Clients.All.SendAsync(ChangedMessage, State());

    private void LoadCache()
    {
        if (cachePath is null || !File.Exists(cachePath))
        {
            return;
        }

        try
        {
            cache = JsonSerializer.Deserialize<UpdateCache>(File.ReadAllBytes(cachePath), DistributionJson.Options) ?? new UpdateCache();
            if (cache.Description is { } description && cache.Signature is { } signature && feed.Verify(description, signature, running) is { Kind: CheckKind.Available, Offer: { } known } && (cache.Failed is not { } failed || ReleaseContract.Parse(known.Description.Contract.Version) > ReleaseContract.Parse(failed)))
            {
                offer = known;
            }
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException)
        {
            cache = new UpdateCache();
        }
    }

    private void SaveCache()
    {
        if (cachePath is null)
        {
            return;
        }

        try
        {
            UpdateCache value;
            lock (gate)
            {
                value = cache;
            }

            DistributionJson.Write(cachePath, value);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            log.LogWarning(e, "The time of the update check could not be saved");
        }
    }

    public void Dispose()
    {
        stop.Cancel();
        stop.Dispose();
        client.Dispose();
    }
}
