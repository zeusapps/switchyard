using System.ComponentModel;
using System.Diagnostics;
using System.Text;

namespace ZeusApps.Git.Processes;

/// <summary>One program to run. Arguments are passed as a list, never through a shell.</summary>
public sealed record ProcessRequest(string FileName, IReadOnlyList<string> Arguments)
{
    public string? WorkingDirectory { get; init; }

    /// <summary>Bytes written to standard input. Standard input is closed afterwards, or at once when null.</summary>
    public byte[]? Input { get; init; }

    /// <summary>Sets GIT_OPTIONAL_LOCKS=0 so that background reads do not take git's optional locks.</summary>
    public bool DisableOptionalLocks { get; init; }

    /// <summary>Extra environment variables, applied after the defaults.</summary>
    public IReadOnlyDictionary<string, string>? Environment { get; init; }
}

public sealed record ProcessResult(int ExitCode, byte[] StandardOutput, byte[] StandardError)
{
    public string StandardOutputText => Encoding.UTF8.GetString(StandardOutput);

    public string StandardErrorText => Encoding.UTF8.GetString(StandardError);
}

public class ProcessRunner
{
    /// <summary>Runs the program to its end. Cancellation ends the program and everything it started.</summary>
    /// <exception cref="Win32Exception">The program could not be started.</exception>
    /// <exception cref="OperationCanceledException">The token was cancelled; the process tree has been ended.</exception>
    public async Task<ProcessResult> RunAsync(ProcessRequest request, CancellationToken cancellationToken = default)
    {
        byte[] output = [];
        var result = await RunStreamingAsync(request, async stream => output = await ReadAllAsync(stream), cancellationToken);
        return result with { StandardOutput = output };
    }

    /// <summary>
    /// Like <see cref="RunAsync"/>, but hands standard output to <paramref name="consumeOutput"/> as a stream instead of
    /// collecting it, so a big output is never held whole. The consumer reads to the end of the stream. If it throws, the
    /// program is ended and the exception is rethrown. The result's standard output is empty.
    /// </summary>
    public virtual async Task<ProcessResult> RunStreamingAsync(ProcessRequest request, Func<Stream, Task> consumeOutput, CancellationToken cancellationToken = default)
    {
        var startInfo = new ProcessStartInfo(request.FileName)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            WorkingDirectory = request.WorkingDirectory ?? string.Empty,
        };
        foreach (var argument in request.Arguments)
        {
            startInfo.ArgumentList.Add(argument);
        }

        startInfo.Environment["GIT_TERMINAL_PROMPT"] = "0";
        if (request.DisableOptionalLocks)
        {
            startInfo.Environment["GIT_OPTIONAL_LOCKS"] = "0";
        }

        foreach (var (name, value) in request.Environment ?? new Dictionary<string, string>())
        {
            startInfo.Environment[name] = value;
        }

        using var process = new Process { StartInfo = startInfo };
        process.Start();
        using var killOnCancel = cancellationToken.Register(() => Kill(process));

        var output = ConsumeAsync(process, consumeOutput);
        var error = ReadAllAsync(process.StandardError.BaseStream);
        var input = WriteInputAsync(process, request.Input);
        try
        {
            await process.WaitForExitAsync(cancellationToken);
            await Task.WhenAll(output, error, input);
        }
        catch (OperationCanceledException)
        {
            Kill(process);
            await Task.WhenAll(output, error, input).ContinueWith(_ => { }, TaskScheduler.Default);
            await WaitForEndAsync(process);
            throw;
        }

        await output;
        return new ProcessResult(process.ExitCode, [], await error);
    }

    /// <summary>
    /// Waits a short time for an ended program to be gone, so that its working folder is no longer in use when the caller returns.
    /// Windows refuses to remove a folder while a program that is being ended still has it as its current folder.
    /// </summary>
    private static async Task WaitForEndAsync(Process process)
    {
        try
        {
            using var limit = new CancellationTokenSource(TimeSpan.FromSeconds(5));
            await process.WaitForExitAsync(limit.Token);
        }
        catch (Exception e) when (e is OperationCanceledException or InvalidOperationException)
        {
            // Still running after the limit, or already disposed. Nothing more can be done here.
        }
    }

    private static async Task ConsumeAsync(Process process, Func<Stream, Task> consume)
    {
        try
        {
            await consume(process.StandardOutput.BaseStream);
        }
        catch
        {
            Kill(process);
            throw;
        }
    }

    private static async Task<byte[]> ReadAllAsync(Stream stream)
    {
        using var buffer = new MemoryStream();
        await stream.CopyToAsync(buffer);
        return buffer.ToArray();
    }

    private static async Task WriteInputAsync(Process process, byte[]? input)
    {
        try
        {
            if (input is { Length: > 0 })
            {
                await process.StandardInput.BaseStream.WriteAsync(input);
            }

            process.StandardInput.Close();
        }
        catch (IOException)
        {
            // The program ended or stopped reading before taking all input. Its exit code tells the caller.
        }
    }

    private static void Kill(Process process)
    {
        try
        {
            process.Kill(entireProcessTree: true);
        }
        catch (Exception e) when (e is InvalidOperationException or Win32Exception)
        {
            // Already ended.
        }
    }
}
