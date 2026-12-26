using System.ComponentModel;
using System.Diagnostics;
using System.Runtime.CompilerServices;
using System.Text;

namespace ZeusApps.Git.Processes;

/// <summary>One program to run. Arguments are passed as a list, never through a shell; the one exception is <see cref="RawArguments"/>, which only Core's <c>ProgramCommand</c> sets for <c>cmd.exe</c>.</summary>
public sealed record ProcessRequest(string FileName, IReadOnlyList<string> Arguments)
{
    public string? WorkingDirectory { get; init; }

    /// <summary>
    /// A command line used as it is, instead of <see cref="Arguments"/>, for a program that parses its own command line
    /// (<c>cmd.exe /s /c</c>). Only code in Core can set it, and it does the quoting; <see cref="Arguments"/> is then ignored.
    /// </summary>
    public string? RawArguments { get; internal init; }

    /// <summary>Bytes written to standard input. Standard input is closed afterwards, or at once when null.</summary>
    public byte[]? Input { get; init; }

    /// <summary>Sets GIT_OPTIONAL_LOCKS=0 so that background reads do not take git's optional locks.</summary>
    public bool DisableOptionalLocks { get; init; }

    /// <summary>Extra environment variables, applied after the defaults.</summary>
    public IReadOnlyDictionary<string, string>? Environment { get; init; }

    /// <summary>
    /// Called with each piece of standard error that ends in a carriage return or a line feed (git redraws its progress line with
    /// <c>\r</c>), as it arrives and without the line end. Empty pieces are skipped. The result still holds all of standard error.
    /// The callback runs on a pool thread and must not throw; an exception is dropped.
    /// </summary>
    public Action<string>? OnErrorSegment { get; init; }
}

public sealed record ProcessResult(int ExitCode, byte[] StandardOutput, byte[] StandardError)
{
    /// <summary>True when the cancellation ended the program while it ran. A program that ended by itself is not, whatever the token says afterwards.</summary>
    public bool EndedByCancel { get; init; }

    public string StandardOutputText => Encoding.UTF8.GetString(StandardOutput);

    public string StandardErrorText => Encoding.UTF8.GetString(StandardError);
}

public class ProcessRunner
{
    private static readonly TimeSpan AfterKillWait = TimeSpan.FromSeconds(2);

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
        if (request.RawArguments is not null)
        {
            startInfo.Arguments = request.RawArguments;
        }
        else
        {
            foreach (var argument in request.Arguments)
            {
                startInfo.ArgumentList.Add(argument);
            }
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
        var endedByCancel = new StrongBox<bool>();
        using var killOnCancel = cancellationToken.Register(() =>
        {
            try
            {
                endedByCancel.Value = !process.HasExited;
            }
            catch (InvalidOperationException)
            {
                // The process is gone already.
            }

            Kill(process);
        });

        var output = ConsumeAsync(process, consumeOutput);
        var error = request.OnErrorSegment is { } onSegment ? ReadSegmentsAsync(process.StandardError.BaseStream, onSegment) : ReadAllAsync(process.StandardError.BaseStream);
        var input = WriteInputAsync(process, request.Input);
        try
        {
            await process.WaitForExitAsync(cancellationToken);
            await Task.WhenAll(output, error, input);
        }
        catch (OperationCanceledException)
        {
            Kill(process);

            // A kill does not wait, so the program's end is awaited: on Unix its pipes close before it is reaped, and until then its ID stays taken.
            // A program that the tree kill missed (on Windows a child of a shell script can be listed under a parent that no longer exists)
            // may keep the pipes open, so the wait is bounded; the readers end when the pipes close or the process is disposed.
            try
            {
                await Task.WhenAll(process.WaitForExitAsync(CancellationToken.None), output, error, input).WaitAsync(AfterKillWait);
            }
            catch (Exception)
            {
                // Whatever the readers or the wait say after a cancel is of no interest.
            }

            throw;
        }

        await output;
        return new ProcessResult(process.ExitCode, [], await error) { EndedByCancel = endedByCancel.Value };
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

    private static async Task<byte[]> ReadSegmentsAsync(Stream stream, Action<string> onSegment)
    {
        using var all = new MemoryStream();
        var decoder = Encoding.UTF8.GetDecoder();
        var segment = new StringBuilder();
        var bytes = new byte[4096];
        var chars = new char[Encoding.UTF8.GetMaxCharCount(bytes.Length)];
        int read;
        while ((read = await stream.ReadAsync(bytes)) > 0)
        {
            all.Write(bytes, 0, read);
            var count = decoder.GetChars(bytes, 0, read, chars, 0);
            for (var i = 0; i < count; i++)
            {
                if (chars[i] is '\r' or '\n')
                {
                    Emit(segment, onSegment);
                }
                else
                {
                    segment.Append(chars[i]);
                }
            }
        }

        Emit(segment, onSegment);
        return all.ToArray();
    }

    private static void Emit(StringBuilder segment, Action<string> onSegment)
    {
        if (segment.Length == 0)
        {
            return;
        }

        var text = segment.ToString();
        segment.Clear();
        try
        {
            onSegment(text);
        }
        catch (Exception)
        {
            // A callback that fails must not stop the program from being read.
        }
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
