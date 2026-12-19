using System.Text.RegularExpressions;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Drafts;

/// <summary>
/// What the app knows about one client. Never holds output of the client's own checks: only whether it is installed, signed in,
/// its version, and the words to show when it cannot be used.
/// </summary>
public sealed record DraftClientStatus(string Id, string Name, bool Installed, bool SignedIn, string? Version, string? Message)
{
    public bool Usable => Installed && SignedIn;
}

/// <summary>Finds the clients and checks their sign-in (decision 2). The answers are kept until <see cref="RefreshAsync"/>.</summary>
public sealed partial class DraftClientService
{
    private static readonly TimeSpan CheckTimeout = TimeSpan.FromSeconds(20);

    private readonly ProgramLocator locator;
    private readonly ProcessRunner runner;
    private readonly SemaphoreSlim gate = new(1, 1);
    private IReadOnlyList<DraftClientStatus>? statuses;

    public DraftClientService(IReadOnlyList<IDraftClient>? clients = null, ProgramLocator? locator = null, ProcessRunner? runner = null)
    {
        Clients = clients ?? DraftClientList.Default;
        this.locator = locator ?? new ProgramLocator();
        this.runner = runner ?? new ProcessRunner();
    }

    public IReadOnlyList<IDraftClient> Clients { get; }

    public IDraftClient? Find(string? id) => Clients.FirstOrDefault(client => client.Id == id);

    public async Task<IReadOnlyList<DraftClientStatus>> GetAsync(CancellationToken cancellationToken = default)
    {
        if (statuses is { } known)
        {
            return known;
        }

        return await RefreshAsync(cancellationToken);
    }

    /// <summary>Looks for the programs and checks the sign-in again.</summary>
    public async Task<IReadOnlyList<DraftClientStatus>> RefreshAsync(CancellationToken cancellationToken = default)
    {
        await gate.WaitAsync(cancellationToken);
        try
        {
            locator.Forget();
            var checks = await Task.WhenAll(Clients.Select(client => CheckAsync(client, cancellationToken)));
            statuses = checks;
            return checks;
        }
        finally
        {
            gate.Release();
        }
    }

    /// <summary>The program of an installed client, from the last search.</summary>
    public Task<ResolvedProgram?> FindProgramAsync(IDraftClient client, CancellationToken cancellationToken = default) =>
        locator.FindAsync(client.ProgramName, cancellationToken);

    private async Task<DraftClientStatus> CheckAsync(IDraftClient client, CancellationToken cancellationToken)
    {
        var program = await locator.FindAsync(client.ProgramName, cancellationToken);
        if (program is null)
        {
            return new DraftClientStatus(client.Id, client.Name, false, false, null, client.InstallHint);
        }

        var signedIn = RunAsync(program, client.StatusArguments, cancellationToken);
        var version = RunAsync(program, client.VersionArguments, cancellationToken);
        var signed = await signedIn is { } status && client.IsSignedIn(status);
        var text = await version is { ExitCode: 0 } versionResult ? VersionPattern().Match(versionResult.StandardOutputText) : null;
        return new DraftClientStatus(client.Id, client.Name, true, signed, text is { Success: true } ? text.Value : null, signed ? null : client.SignInHint);
    }

    /// <summary>Runs a check and returns its result, or null when it could not run. Nothing of its output is logged.</summary>
    private async Task<ProcessResult?> RunAsync(ResolvedProgram program, IReadOnlyList<string> arguments, CancellationToken cancellationToken)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeout.CancelAfter(CheckTimeout);
        try
        {
            return await runner.RunAsync(ProgramCommand.Create(program, arguments, search: locator.Search), timeout.Token);
        }
        catch (Exception e) when (e is System.ComponentModel.Win32Exception or ArgumentException or OperationCanceledException && !cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    [GeneratedRegex(@"\d+\.\d+\.\d+[\w.\-+]*")]
    private static partial Regex VersionPattern();
}
