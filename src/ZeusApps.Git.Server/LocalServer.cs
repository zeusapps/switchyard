using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Agents;
using ZeusApps.Git.Distribution;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;
using ZeusApps.Git.Server.Avatars;
using ZeusApps.Git.Server.Repositories;
using ZeusApps.Git.Server.Updates;

namespace ZeusApps.Git.Server;

public sealed record LocalServerOptions(PreferencesStore Preferences, GitVersionCheck Git)
{
    public TimeProvider TimeProvider { get; init; } = TimeProvider.System;

    /// <summary>Where log lines go. When null, nothing is logged.</summary>
    public ILoggerProvider? LogProvider { get; init; }

    /// <summary>Opens the system folder dialog and returns the chosen folder, or null on cancel. Null when there is no window.</summary>
    public Func<CancellationToken, Task<string?>>? PickFolder { get; init; }

    /// <summary>
    /// Opens a file of a repository with the system's default application (Windows: the shell's default action; macOS: <c>open</c>), given its
    /// full path. The server has already refused paths outside the working tree, links and files that would run. Null when there is no
    /// way to open a file, as in tests; the request is refused then.
    /// </summary>
    public Func<string, CancellationToken, Task>? OpenInEditor { get; init; }

    /// <summary>Extra environment for every git process. Tests use it to isolate git from the user's configuration.</summary>
    public IReadOnlyDictionary<string, string>? GitEnvironment { get; init; }

    /// <summary>Runs git for the repositories of the tabs. Tests replace it to count the commands; null is the ordinary runner.</summary>
    internal ProcessRunner? GitRunner { get; init; }

    /// <summary>Makes the source of file change events for one repository. Tests replace it; the default watches the file system.</summary>
    public Func<RepositoryLocation, IChangeSource>? ChangeSources { get; init; }

    /// <summary>Makes the source of file change events for the target of a linked OpenSpec folder. Tests replace it.</summary>
    public Func<string, IChangeSource>? FolderSources { get; init; }

    /// <summary>How the AI clients for commit message drafts are found and run. Tests replace it with fake programs.</summary>
    public DraftOptions? Drafts { get; init; }

    /// <summary>How Bell Tower's list of agent sessions is found. Tests replace it, so that none starts the user's Bell Tower.</summary>
    public BellTowerEnvironment? BellTower { get; init; }

    /// <summary>
    /// The installation the running copy may update: that of an installed release or of a trial-feed package. Null for every other copy,
    /// which never updates.
    /// </summary>
    public InstalledRelease? Release { get; init; }

    /// <summary>Whether the running copy is a development build, which the title and the status bar say. True unless the caller knows it is a release.</summary>
    public bool Development { get; init; } = true;

    /// <summary>The data folder, where the time of the last update check is kept. Null keeps it in memory only (tests).</summary>
    public string? DataFolder { get; init; }

    /// <summary>How updates are checked and installed. The defaults are the official feed; tests replace the feed and the key.</summary>
    public Updates.UpdateOptions Updates { get; init; } = new();

    /// <summary>How author pictures are fetched. Tests replace the handler, so that no picture request reaches the network.</summary>
    public AvatarOptions Avatars { get; init; } = new();
}

/// <summary>The app's local server: loopback only, one credential set per run, and the embedded interface.</summary>
public sealed class LocalServer : IAsyncDisposable
{
    private const string LivePath = "/api/live";

    private readonly WebApplication app;
    private readonly ILogger log;

    private LocalServer(WebApplication app, LocalAccess access, ClientReadiness readiness)
    {
        this.app = app;
        Repositories = app.Services.GetRequiredService<RepositoryManager>();
        Access = access;
        Readiness = readiness;
        log = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger<LocalServer>();
        BoundAddresses = [.. app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses];
    }

    public LocalAccess Access { get; }

    /// <summary>The open repositories. The window host and the single-instance code reach them through the methods below.</summary>
    public RepositoryManager Repositories { get; }

    /// <summary>Opens a folder as a tab and activates it, as the folder dialog does. For the command line and a second launch: a refusal is also sent to the interface as RepositoryOpenFailed.</summary>
    public Task<OpenOutcome> OpenFolderAsync(string path, CancellationToken cancellationToken = default) => Repositories.OpenFromOutsideAsync(path, cancellationToken);

    public ClientReadiness Readiness { get; }

    /// <summary>The picture service of this run. For tests of the cache and the background fetch.</summary>
    internal AvatarService Avatars => app.Services.GetRequiredService<AvatarService>();

    /// <summary>The update state of this run. For tests of the daily check, which the background loop would otherwise drive.</summary>
    internal UpdateManager Updates => app.Services.GetRequiredService<UpdateManager>();

    /// <summary>Every address the server listens on. There is exactly one, on 127.0.0.1.</summary>
    public IReadOnlyList<string> BoundAddresses { get; }

    public string Address => BoundAddresses.Single();

    /// <summary>Every route of the server, with whether it works without the session cookie. For the test that guards the default.</summary>
    internal IReadOnlyList<(string Pattern, bool Public)> Routes => [.. app.Services.GetRequiredService<EndpointDataSource>().Endpoints
        .OfType<RouteEndpoint>()
        .Select(endpoint => (endpoint.RoutePattern.RawText ?? string.Empty, endpoint.Metadata.GetMetadata<PublicEndpoint>() is not null))];

    /// <summary>The address that signs the window in. The token in it is single use and expires.</summary>
    public string CreateConnectUrl() => $"{Address}/connect?token={Access.IssueToken()}";

    public static async Task<LocalServer> StartAsync(LocalServerOptions options, CancellationToken cancellationToken = default)
    {
        // The empty builder reads no settings file, environment variable or command line, so nothing outside the app can change
        // the address, the logging or the allowed hosts of a server that guards repositories.
        var builder = WebApplication.CreateEmptyBuilder(new WebApplicationOptions { Args = [], ContentRootPath = AppContext.BaseDirectory });
        builder.WebHost.UseKestrelCore();
        builder.Services.AddRoutingCore();
        var access = new LocalAccess(options.TimeProvider);
        var readiness = new ClientReadiness();
        builder.Logging.ClearProviders();
        if (options.LogProvider is not null)
        {
            builder.Logging.AddProvider(options.LogProvider);
        }

        // The request log of ASP.NET writes the full address of each request, query string included.
        builder.Logging.SetMinimumLevel(LogLevel.Information).AddFilter("Microsoft", LogLevel.Warning);
        builder.Services.AddSignalR();
        builder.Services.AddSingleton(readiness);
        builder.Services.AddSingleton(options);
        builder.Services.AddSingleton<RepositoryManager>();
        builder.Services.AddSingleton(_ => new AgentSessionReader(options.BellTower ?? new BellTowerEnvironment(), time: options.TimeProvider));
        builder.Services.AddSingleton<RemovalManager>();
        builder.Services.AddSingleton<CreationManager>();
        builder.Services.AddSingleton<DraftManager>();
        builder.Services.AddSingleton<SyncManager>();
        builder.Services.AddSingleton<UpdateManager>();
        builder.Services.AddSingleton<AvatarService>();
        builder.Services.AddHostedService(services => services.GetRequiredService<SyncManager>());
        builder.Services.Configure<HostOptions>(host => host.ShutdownTimeout = TimeSpan.FromSeconds(3));
        builder.WebHost.ConfigureKestrel(kestrel =>
        {
            kestrel.AddServerHeader = false;
            kestrel.Listen(IPAddress.Loopback, 0);
        });

        var app = builder.Build();
        var log = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger<LocalServer>();
        app.Use((context, next) => AnswerUnexpectedAsync(context, next, log));
        app.Use((context, next) => CheckSenderAsync(context, next, log));
        app.UseRouting();
        app.Use((context, next) => CheckEndpointAsync(context, next, access, log));
        var repositories = app.Services.GetRequiredService<RepositoryManager>();
        await repositories.RestoreAsync(cancellationToken);
        MapEndpoints(app, access, options);
        var removals = app.Services.GetRequiredService<RemovalManager>();
        RepositoryEndpoints.Map(app, repositories, removals, options);
        RemovalEndpoints.Map(app, repositories, removals);
        AgentEndpoints.Map(app, repositories, app.Services.GetRequiredService<AgentSessionReader>());
        CreationEndpoints.Map(app, repositories, app.Services.GetRequiredService<CreationManager>(), options);
        DraftEndpoints.Map(app, repositories, app.Services.GetRequiredService<DraftManager>(), options);
        RefEndpoints.Map(app, repositories);
        SyncEndpoints.Map(app, repositories, app.Services.GetRequiredService<SyncManager>());
        IntegrationEndpoints.Map(app, repositories, options);
        KeyMapEndpoints.Map(app, options);
        var updates = app.Services.GetRequiredService<UpdateManager>();
        UpdateEndpoints.Map(app, updates);
        AvatarEndpoints.Map(app, app.Services.GetRequiredService<AvatarService>());
        await app.StartAsync(cancellationToken);
        updates.StartBackground();
        var server = new LocalServer(app, access, readiness);
        server.log.LogInformation("Local server started on {Address}", server.Address);
        return server;
    }

    public async Task StopAsync()
    {
        log.LogInformation("Local server stopping");
        await app.StopAsync(CancellationToken.None);
    }

    public async ValueTask DisposeAsync() => await app.DisposeAsync();

    /// <summary>
    /// An error that nothing answers (not a git failure, which the endpoints turn into their own messages) is logged with its type and
    /// message, and answered as JSON with that message instead of an empty 500, so the interface can show it. A request that the client
    /// ended is not an error.
    /// </summary>
    internal static async Task AnswerUnexpectedAsync(HttpContext context, RequestDelegate next, ILogger log)
    {
        try
        {
            await next(context);
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested)
        {
            // The window stopped waiting; nothing to answer.
        }
        catch (Exception e) when (!context.Response.HasStarted)
        {
            var route = (context.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? "(no route)";
            log.LogError(e, "Unexpected {Type} in {Method} {Route}", e.GetType().Name, context.Request.Method, route);
            context.Response.Clear();
            context.Response.StatusCode = StatusCodes.Status500InternalServerError;
            await context.Response.WriteAsJsonAsync(new { error = e.Message });
        }
    }

    /// <summary>Headers, and the checks that apply to every request, whichever endpoint it reaches: who sent it and to which address.</summary>
    private static async Task CheckSenderAsync(HttpContext context, RequestDelegate next, ILogger log)
    {
        var port = context.Connection.LocalPort;
        var expectedOrigin = $"http://127.0.0.1:{port}";
        var response = context.Response;
        response.Headers["X-Content-Type-Options"] = "nosniff";
        response.Headers["Referrer-Policy"] = "no-referrer";
        response.Headers["Cache-Control"] = "no-store";
        // The icon files change only with the app, and the interface asks for an icon whenever a row that shows it is drawn, so they may be kept.
        // An answer that is not a file (a name that does not exist) is not kept.
        if (context.Request.Path.StartsWithSegments("/file-icons", StringComparison.OrdinalIgnoreCase) && context.Request.Path.Value!.EndsWith(".svg", StringComparison.OrdinalIgnoreCase))
        {
            response.OnStarting(() =>
            {
                if (response.StatusCode == StatusCodes.Status200OK)
                {
                    response.Headers["Cache-Control"] = "private, max-age=86400";
                }

                return Task.CompletedTask;
            });
        }
        response.Headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            + $"connect-src 'self' ws://127.0.0.1:{port}; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

        var request = context.Request;
        var origin = request.Headers.Origin.ToString();
        var site = request.Headers["Sec-Fetch-Site"].ToString();

        // The window navigates itself ("none"), and a page of this app calls back to itself ("same-origin"). Anything else is another site.
        string? refusal =
            request.Host.Host != "127.0.0.1" || request.Host.Port != port ? "unexpected Host"
            : origin.Length > 0 && origin != expectedOrigin ? "foreign Origin"
            : site.Length > 0 && site is not ("same-origin" or "none") ? "foreign fetch metadata"
            : null;
        if (refusal is not null)
        {
            log.LogWarning("Refused {Method} {Path}: {Reason}", request.Method, request.Path.Value, refusal);
            response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }

        await next(context);
    }

    /// <summary>
    /// Runs after routing, so the decision is about the endpoint that was matched, not about how the path is spelled. An endpoint
    /// needs the session cookie unless it is marked <see cref="PublicEndpoint"/>; a request that matched nothing needs it too.
    /// </summary>
    private static async Task CheckEndpointAsync(HttpContext context, RequestDelegate next, LocalAccess access, ILogger log)
    {
        var metadata = context.GetEndpoint()?.Metadata;
        if (metadata?.GetMetadata<PublicEndpoint>() is not null)
        {
            await next(context);
            return;
        }

        var request = context.Request;
        if (metadata?.GetMetadata<RequiresOrigin>() is not null && request.Headers.Origin.Count == 0)
        {
            log.LogWarning("Refused {Method} {Path}: live connection without Origin", request.Method, request.Path.Value);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }

        if (!access.IsValidSession(request.Cookies[access.CookieName]))
        {
            log.LogWarning("Refused {Method} {Path}: no valid session", request.Method, request.Path.Value);
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return;
        }

        await next(context);
    }

    private static void MapEndpoints(WebApplication app, LocalAccess access, LocalServerOptions options)
    {
        var log = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("Connect");
        app.MapGet("/connect", (HttpContext context, string? token) =>
        {
            if (!access.TryExchange(token))
            {
                log.LogWarning("A connect token was refused");
                return Results.StatusCode(StatusCodes.Status401Unauthorized);
            }

            context.Response.Cookies.Append(access.CookieName, access.SessionValue, new CookieOptions
            {
                HttpOnly = true,
                SameSite = SameSiteMode.Strict,
                IsEssential = true,
                Path = "/",
            });
            log.LogInformation(LogLines.ConnectTokenAccepted);
            return Results.Redirect("/");
        }).WithMetadata(new PublicEndpoint());

        // The outcome of an update that the launcher undid is taken once at start, so that the next start does not show it again.
        var undone = options.Release?.Installation.TakeOutcome();
        if (undone is not null)
        {
            app.Services.GetRequiredService<UpdateManager>().NoteUndone(undone.Version);
        }

        var version = options.Release is null ? AppInfo.Version : ZeusApps.Git.Server.Updates.FeedSettings.Current.Label(AppInfo.Number);
        var info = new InfoResponse(AppInfo.DisplayName, AppInfo.Title(options.Development), version, AppInfo.Commit, options.Development, undone?.Version);
        app.MapGet("/api/info", () => info);
        app.MapGet("/api/git", async (CancellationToken cancellationToken) =>
        {
            var status = await options.Git.CheckAsync(cancellationToken);
            return new GitResponse(status.Found, status.Version, status.Problem);
        });
        app.MapGet("/api/preferences", () => PreferencesResponse.From(options.Preferences.Current));
        app.MapPut("/api/preferences", (PreferencesChange change) =>
        {
            if (change.Validate() is { } problem)
            {
                return Results.BadRequest(new { error = problem });
            }

            return Results.Ok(PreferencesResponse.From(options.Preferences.Update(change.ApplyTo)));
        });
        app.MapHub<AppHub>(LivePath, hub => hub.Transports = HttpTransportType.WebSockets).WithMetadata(new RequiresOrigin());
        app.Map("/api/{**rest}", () => Results.NotFound());

        // Public: the connect exchange above and the interface files here. Every other endpoint, and any path that matches none, needs the cookie.
        app.MapFallback("/{**path}", (HttpContext context) => EmbeddedInterface.Find(
            context.Request.Path.Value ?? "/",
            access.IsValidSession(context.Request.Cookies[access.CookieName]) ? options.Preferences.Current : null)).WithMetadata(new PublicEndpoint());
    }
}

/// <summary>Marks an endpoint that works without the session cookie. Nothing else does, so a new endpoint is protected until someone says otherwise.</summary>
internal sealed record PublicEndpoint;

/// <summary>Marks an endpoint that only a browser page of this app may call: the request must carry the app's own Origin.</summary>
internal sealed record RequiresOrigin;

/// <summary>
/// <c>Title</c> is the window's title, for the page. <c>Version</c> is the plain number for a copy that updates and the build's full
/// version for every other. <c>UndoneUpdate</c> is the version whose start failed, so that the launcher selected the one before it.
/// </summary>
internal sealed record InfoResponse(string Name, string Title, string Version, string? Commit, bool Development, string? UndoneUpdate);

internal sealed record GitResponse(bool Found, string? Version, string? Problem);

internal sealed record PreferencesResponse(
    string Theme,
    int SidebarWidth,
    int DetailsWidth,
    int LabelsWidth,
    string FileListMode,
    string DiffLayout,
    bool IgnoreWhitespace,
    string MarkdownView,
    string LightTheme,
    string DarkTheme,
    bool CalmMode,
    bool AutomaticUpdateChecks,
    bool AuthorPictures,
    bool KeyHints,
    string KeyLayout,
    bool SidebarCollapsed,
    bool DetailsCollapsed)
{
    public static PreferencesResponse From(Preferences value) =>
        new(value.Theme, value.SidebarWidth, value.DetailsWidth, value.LabelsWidth, value.FileListMode, value.DiffLayout, value.IgnoreWhitespace, value.MarkdownView, value.LightTheme, value.DarkTheme, value.CalmMode, value.AutomaticUpdateChecks, value.AuthorPictures, value.KeyHints, value.KeyLayout, value.SidebarCollapsed, value.DetailsCollapsed);
}

/// <summary>The fields the interface may change. Fields that are left out keep their value, and the window's fields are never touched.</summary>
internal sealed record PreferencesChange(
    string? Theme,
    int? SidebarWidth,
    int? DetailsWidth,
    int? LabelsWidth = null,
    string? FileListMode = null,
    string? DiffLayout = null,
    bool? IgnoreWhitespace = null,
    string? MarkdownView = null,
    string? LightTheme = null,
    string? DarkTheme = null,
    bool? CalmMode = null,
    bool? AutomaticUpdateChecks = null,
    bool? AuthorPictures = null,
    bool? KeyHints = null,
    string? KeyLayout = null,
    bool? SidebarCollapsed = null,
    bool? DetailsCollapsed = null)
{
    private const int MinimumWidth = 100;
    private const int MaximumWidth = 4000;

    public string? Validate() =>
        Theme is not null && !Themes.IsValid(Theme) ? "Unknown theme."
        : SidebarWidth is < MinimumWidth or > MaximumWidth ? "Sidebar width is out of range."
        : DetailsWidth is < MinimumWidth or > MaximumWidth ? "Details panel width is out of range."
        : LabelsWidth is < MinimumWidth or > MaximumWidth ? "Labels width is out of range."
        : FileListMode is not null && !FileListModes.IsValid(FileListMode) ? "Unknown file list mode."
        : DiffLayout is not null && !DiffLayouts.IsValid(DiffLayout) ? "Unknown diff layout."
        : MarkdownView is not null && !MarkdownViews.IsValid(MarkdownView) ? "Unknown Markdown view."
        : LightTheme is not null && !ColorThemes.IsValidId(LightTheme) ? "Invalid color theme for light."
        : DarkTheme is not null && !ColorThemes.IsValidId(DarkTheme) ? "Invalid color theme for dark."
        : KeyLayout is not null && !KeyLayouts.IsValidId(KeyLayout) ? "Invalid key layout."
        : null;

    public Preferences ApplyTo(Preferences current) => current with
    {
        Theme = Theme ?? current.Theme,
        SidebarWidth = SidebarWidth ?? current.SidebarWidth,
        DetailsWidth = DetailsWidth ?? current.DetailsWidth,
        LabelsWidth = LabelsWidth ?? current.LabelsWidth,
        FileListMode = FileListMode ?? current.FileListMode,
        DiffLayout = DiffLayout ?? current.DiffLayout,
        IgnoreWhitespace = IgnoreWhitespace ?? current.IgnoreWhitespace,
        MarkdownView = MarkdownView ?? current.MarkdownView,
        LightTheme = LightTheme ?? current.LightTheme,
        DarkTheme = DarkTheme ?? current.DarkTheme,
        CalmMode = CalmMode ?? current.CalmMode,
        AutomaticUpdateChecks = AutomaticUpdateChecks ?? current.AutomaticUpdateChecks,
        AuthorPictures = AuthorPictures ?? current.AuthorPictures,
        KeyHints = KeyHints ?? current.KeyHints,
        KeyLayout = KeyLayout ?? current.KeyLayout,
        SidebarCollapsed = SidebarCollapsed ?? current.SidebarCollapsed,
        DetailsCollapsed = DetailsCollapsed ?? current.DetailsCollapsed,
    };
}
