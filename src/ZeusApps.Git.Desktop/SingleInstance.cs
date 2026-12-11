using System.IO.Pipes;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Desktop;

/// <summary>
/// One running copy per user and data folder (design decision 10). The first copy owns a named pipe. A later copy connects,
/// reads the owner's process ID, and sends one message: the absolute folder from its command line, or none. The owner answers with
/// its process ID first so that the sender, which holds the foreground right, can pass it on.
/// </summary>
/// <remarks>
/// Message: a 4-byte little-endian length, then that many bytes of UTF-8 (the folder). Length 0 means no folder. The owner's
/// greeting is its process ID as a 4-byte little-endian integer. The owner keeps the same pipe between messages, so a sender that
/// arrives while the previous message is still handled waits in the queue and is served next.
/// </remarks>
internal sealed class SingleInstance : IAsyncDisposable
{
    /// <summary>The longest folder message that is accepted, in bytes.</summary>
    public const int MaximumMessageBytes = 32 * 1024;

    /// <summary>Only the user who started the first copy can reach it.</summary>
    internal const PipeOptions Options = PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly;

    /// <summary>
    /// The server's options. Without FirstPipeInstance a Unix server unlinks the running copy's socket and binds its own, so a second
    /// launch would never hand over. The client must not get this flag.
    /// </summary>
    internal const PipeOptions ServerOptions = Options | PipeOptions.FirstPipeInstance;

    private static readonly TimeSpan MessageTimeout = TimeSpan.FromSeconds(5);

    private readonly string pipeName;
    private ILogger log = Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance;
    private readonly CancellationTokenSource stop = new();
    private NamedPipeServerStream? pipe;
    private Task? listener;

    private SingleInstance(string pipeName, NamedPipeServerStream pipe)
    {
        this.pipeName = pipeName;
        this.pipe = pipe;
    }

    /// <summary>The pipe name for a fully resolved data folder: the same folder always gives the same name, another folder another name.</summary>
    public static string PipeName(string dataFolder)
    {
        var full = Path.GetFullPath(dataFolder).TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        if (OperatingSystem.IsWindows())
        {
            full = full.ToUpperInvariant();
        }

        // Short, because a Unix socket path is limited to about 100 characters.
        return "switchyard-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(full)))[..16].ToLowerInvariant();
    }

    /// <summary>Becomes the owner, or returns null when another copy of this user owns the pipe.</summary>
    public static SingleInstance? TryOwn(string pipeName)
    {
        var pipe = TryCreate(pipeName);
        return pipe is null ? null : new SingleInstance(pipeName, pipe);
    }

    /// <summary>Removes the pipe left behind by an owner that was killed. Only Unix systems keep such a file; call it when nobody answers on the pipe.</summary>
    public static void RemoveStaleEndpoint(string pipeName)
    {
        if (OperatingSystem.IsWindows())
        {
            return;
        }

        try
        {
            File.Delete(Path.Combine(Path.GetTempPath(), "CoreFxPipe_" + pipeName));
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // Then the start fails with the message of the hand-over.
        }
    }

    /// <summary>
    /// Sends the folder to the owner. <paramref name="allowForeground"/> gets the owner's process ID before the message is sent.
    /// Throws TimeoutException when nobody accepts the connection within <paramref name="connectTimeout"/>.
    /// </summary>
    public static async Task HandOverAsync(string pipeName, string? folder, Action<int>? allowForeground, TimeSpan connectTimeout, TimeSpan exchangeTimeout)
    {
        await using var client = new NamedPipeClientStream(".", pipeName, PipeDirection.InOut, Options);
        await client.ConnectAsync(connectTimeout == Timeout.InfiniteTimeSpan ? Timeout.Infinite : (int)connectTimeout.TotalMilliseconds);
        using var exchange = new CancellationTokenSource(exchangeTimeout);
        var greeting = new byte[sizeof(int)];
        await client.ReadExactlyAsync(greeting, exchange.Token);
        allowForeground?.Invoke(BitConverter.ToInt32(greeting));
        await client.WriteAsync(Encode(folder), exchange.Token);
        await client.FlushAsync(exchange.Token);
    }

    /// <summary>Starts to answer other copies. <paramref name="onMessage"/> gets the folder, or null when there is none.</summary>
    public void Listen(ILogger logger, Func<string?, Task> onMessage)
    {
        log = logger;
        listener = Task.Run(() => ListenAsync(onMessage));
    }

    public async ValueTask DisposeAsync()
    {
        await stop.CancelAsync();
        pipe?.Dispose();

        // A handler can be blocked in the window host; never wait for it without limit.
        if (listener is not null)
        {
            await Task.WhenAny(listener, Task.Delay(TimeSpan.FromSeconds(1)));
        }
    }

    internal static byte[] Encode(string? folder)
    {
        var text = folder is null ? [] : Encoding.UTF8.GetBytes(folder);
        var message = new byte[sizeof(int) + text.Length];
        BitConverter.TryWriteBytes(message, text.Length);
        text.CopyTo(message, sizeof(int));
        return message;
    }

    /// <summary>Reads one message. A length that is negative or too large, or a message that ends early, throws.</summary>
    internal static async Task<string?> ReadMessageAsync(Stream stream, CancellationToken cancellationToken)
    {
        var header = new byte[sizeof(int)];
        await stream.ReadExactlyAsync(header, cancellationToken);
        var length = BitConverter.ToInt32(header);
        if (length is < 0 or > MaximumMessageBytes)
        {
            throw new InvalidDataException("The message length is not valid.");
        }

        if (length == 0)
        {
            return null;
        }

        var body = new byte[length];
        await stream.ReadExactlyAsync(body, cancellationToken);
        return Encoding.UTF8.GetString(body);
    }

    private static NamedPipeServerStream? TryCreate(string pipeName)
    {
        try
        {
            return new NamedPipeServerStream(pipeName, PipeDirection.InOut, 1, PipeTransmissionMode.Byte, ServerOptions);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    private static bool Disconnect(NamedPipeServerStream stream)
    {
        try
        {
            // A broken pipe (a sender that left before the greeting) can be disconnected too; only a stream that was never connected,
            // already disconnected or closed throws, and that one is replaced.
            stream.Disconnect();
            return true;
        }
        catch (Exception e) when (e is IOException or InvalidOperationException or ObjectDisposedException)
        {
            return false;
        }
    }

    private async Task ListenAsync(Func<string?, Task> onMessage)
    {
        while (!stop.IsCancellationRequested && pipe is { } current)
        {
            try
            {
                await current.WaitForConnectionAsync(stop.Token);
                using var exchange = CancellationTokenSource.CreateLinkedTokenSource(stop.Token);
                exchange.CancelAfter(MessageTimeout);
                await current.WriteAsync(BitConverter.GetBytes(Environment.ProcessId), exchange.Token);
                var folder = await ReadMessageAsync(current, exchange.Token);
                await onMessage(folder);
            }
            catch (OperationCanceledException) when (stop.IsCancellationRequested)
            {
                return;
            }
            catch (Exception e)
            {
                // A broken or partial message, or a sender that left: the next sender is served as usual.
                log.LogWarning(e, "A message from another copy of the app was ignored");
            }

            // The same pipe serves the next sender. On Unix, disposing it closes the listening socket and drops a sender that is
            // already queued on it, which would then never get the greeting.
            if (!Disconnect(current))
            {
                current.Dispose();
                pipe = TryCreate(pipeName);
                if (pipe is null)
                {
                    log.LogError("The pipe for other copies of the app could not be created again; later launches will not reach this copy");
                }
            }
        }
    }
}
