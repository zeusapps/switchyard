using System.Net;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Connections;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Server;

public sealed record LocalServerOptions(PreferencesStore Preferences, GitVersionCheck Git)
{
    public TimeProvider TimeProvider { get; init; } = TimeProvider.System;

    /// <summary>Where log lines go. When null, nothing is logged.</summary>
    public ILoggerProvider? LogProvider { get; init; }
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
        Access = access;
        Readiness = readiness;
        log = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger<LocalServer>();
        BoundAddresses = [.. app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses];
    }

    public LocalAccess Access { get; }

    public ClientReadiness Readiness { get; }

    /// <summary>Every address the server listens on. There is exactly one, on 127.0.0.1.</summary>
    public IReadOnlyList<string> BoundAddresses { get; }

    public string Address => BoundAddresses.Single();

    /// <summary>The address that signs the window in. The token in it is single use and expires.</summary>
    public string CreateConnectUrl() => $"{Address}/connect?token={Access.IssueToken()}";

    public static async Task<LocalServer> StartAsync(LocalServerOptions options, CancellationToken cancellationToken = default)
    {
        var builder = WebApplication.CreateSlimBuilder(new WebApplicationOptions { Args = [] });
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
        builder.Services.Configure<HostOptions>(host => host.ShutdownTimeout = TimeSpan.FromSeconds(3));
        builder.WebHost.ConfigureKestrel(kestrel =>
        {
            kestrel.AddServerHeader = false;
            kestrel.Listen(IPAddress.Loopback, 0);
        });

        var app = builder.Build();
        var log = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger<LocalServer>();
        app.Use((context, next) => CheckRequestAsync(context, next, access, log));
        MapEndpoints(app, access, options);
        await app.StartAsync(cancellationToken);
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

    private static async Task CheckRequestAsync(HttpContext context, RequestDelegate next, LocalAccess access, ILogger log)
    {
        var port = context.Connection.LocalPort;
        var expectedOrigin = $"http://127.0.0.1:{port}";
        var response = context.Response;
        response.Headers["X-Content-Type-Options"] = "nosniff";
        response.Headers["Referrer-Policy"] = "no-referrer";
        response.Headers["Cache-Control"] = "no-store";
        response.Headers["Content-Security-Policy"] = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; "
            + $"connect-src 'self' ws://127.0.0.1:{port}; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";

        var request = context.Request;
        var path = request.Path.Value ?? "/";
        var isLive = path.StartsWith(LivePath, StringComparison.Ordinal);
        var origin = request.Headers.Origin.ToString();
        var site = request.Headers["Sec-Fetch-Site"].ToString();

        // The window navigates itself ("none"), and a page of this app calls back to itself ("same-origin"). Anything else is another site.
        string? refusal =
            request.Host.Host != "127.0.0.1" || request.Host.Port != port ? "unexpected Host"
            : origin.Length > 0 && origin != expectedOrigin ? "foreign Origin"
            : isLive && origin.Length == 0 ? "live connection without Origin"
            : site.Length > 0 && site is not ("same-origin" or "none") ? "foreign fetch metadata"
            : null;
        if (refusal is not null)
        {
            log.LogWarning("Refused {Method} {Path}: {Reason}", request.Method, path, refusal);
            response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }

        if (path.StartsWith("/api/", StringComparison.Ordinal) && !access.IsValidSession(request.Cookies[access.CookieName]))
        {
            log.LogWarning("Refused {Method} {Path}: no valid session", request.Method, path);
            response.StatusCode = StatusCodes.Status401Unauthorized;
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
            log.LogInformation("A connect token was accepted");
            return Results.Redirect("/");
        });

        app.MapGet("/api/info", () => new InfoResponse(AppInfo.DisplayName, AppInfo.Version));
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
        app.MapHub<AppHub>(LivePath, hub => hub.Transports = HttpTransportType.WebSockets);
        app.Map("/api/{**rest}", () => Results.NotFound());
        app.MapFallback("/{**path}", (HttpContext context) => EmbeddedInterface.Find(context.Request.Path.Value ?? "/"));
    }
}

internal sealed record InfoResponse(string Name, string Version);

internal sealed record GitResponse(bool Found, string? Version, string? Problem);

internal sealed record PreferencesResponse(string Theme, int SidebarWidth, int DetailsWidth)
{
    public static PreferencesResponse From(Preferences value) => new(value.Theme, value.SidebarWidth, value.DetailsWidth);
}

/// <summary>The fields the interface may change. Fields that are left out keep their value, and the window's fields are never touched.</summary>
internal sealed record PreferencesChange(string? Theme, int? SidebarWidth, int? DetailsWidth)
{
    private const int MinimumWidth = 100;
    private const int MaximumWidth = 4000;

    public string? Validate() =>
        Theme is not null && !Themes.IsValid(Theme) ? "Unknown theme."
        : SidebarWidth is < MinimumWidth or > MaximumWidth ? "Sidebar width is out of range."
        : DetailsWidth is < MinimumWidth or > MaximumWidth ? "Details panel width is out of range."
        : null;

    public Preferences ApplyTo(Preferences current) => current with
    {
        Theme = Theme ?? current.Theme,
        SidebarWidth = SidebarWidth ?? current.SidebarWidth,
        DetailsWidth = DetailsWidth ?? current.DetailsWidth,
    };
}
