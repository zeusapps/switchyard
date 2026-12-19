using System.Text;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Drafts;

/// <summary>
/// Runs one draft (decision 1 and 3): the client in an empty folder of its own, the input on standard input, a time limit, and the
/// folder removed afterwards. Cancelling ends the process and everything it started.
/// </summary>
public sealed class DraftRunner(ProcessRunner? runner = null, Func<string>? temporaryRoot = null, ProgramSearchEnvironment? search = null)
{
    public static readonly TimeSpan DefaultTimeout = TimeSpan.FromMinutes(2);

    private readonly ProcessRunner runner = runner ?? new ProcessRunner();
    private readonly Func<string> temporaryRoot = temporaryRoot ?? Path.GetTempPath;

    /// <exception cref="DraftException">The run failed, timed out, or its answer was discarded.</exception>
    /// <exception cref="OperationCanceledException">The caller cancelled; the process tree has been ended.</exception>
    public async Task<DraftAnswer> RunAsync(IDraftClient client, ResolvedProgram program, string input, TimeSpan timeout, CancellationToken cancellationToken)
    {
        var folder = Path.Combine(temporaryRoot(), "switchyard-draft-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(folder);
        try
        {
            using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
            limit.CancelAfter(timeout);
            ProcessResult result;
            try
            {
                result = await runner.RunAsync(ProgramCommand.Create(program, client.DraftArguments, folder, Encoding.UTF8.GetBytes(input), search), limit.Token);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                throw new DraftException(DraftFailureKind.TimedOut, $"{client.Name} took longer than {timeout.TotalMinutes:0.##} minutes. Try again.");
            }
            catch (Exception e) when (e is System.ComponentModel.Win32Exception or ArgumentException)
            {
                throw new DraftException(DraftFailureKind.Failed, $"{client.Name} could not be started. Check that it is installed.");
            }

            return client.ReadAnswer(result, folder);
        }
        finally
        {
            Remove(folder);
        }
    }

    private static void Remove(string folder)
    {
        // After a kill, Windows can hold the folder for a moment.
        if (!Directory.Exists(folder))
        {
            return;
        }

        for (var attempt = 0; attempt < 10; attempt++)
        {
            try
            {
                Directory.Delete(folder, recursive: true);
                return;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                Thread.Sleep(50);
            }
        }
    }
}
