using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Extensions.Logging;

namespace ZeusApps.Git.Server;

/// <summary>Appends log lines to one file in the data folder. Secrets are removed from every line before it is written.</summary>
public sealed partial class FileLoggerProvider(string path) : ILoggerProvider
{
    private const long MaximumBytes = 2_000_000;

    private readonly Lock gate = new();

    public ILogger CreateLogger(string categoryName) => new FileLogger(this, categoryName);

    public void Dispose()
    {
    }

    /// <summary>Strips what must never be logged: connect tokens in a query string, cookies, and anything shaped like one of our secrets.</summary>
    public static string RedactPatterns(string text)
    {
        text = TokenPattern().Replace(text, "$1=<redacted>");
        text = CookiePattern().Replace(text, "$1=<redacted>");
        return SecretPattern().Replace(text, "<redacted>");
    }

    private void Write(string category, LogLevel level, string message, Exception? exception)
    {
        var line = new StringBuilder()
            .Append(DateTimeOffset.Now.ToString("yyyy-MM-dd HH:mm:ss.fff zzz"))
            .Append(' ').Append(level.ToString().ToUpperInvariant())
            .Append(' ').Append(category)
            .Append(": ").Append(message);
        if (exception is not null)
        {
            line.Append(' ').Append(exception);
        }

        var text = RedactPatterns(line.ToString()) + Environment.NewLine;
        lock (gate)
        {
            try
            {
                Directory.CreateDirectory(Path.GetDirectoryName(path)!);
                if (File.Exists(path) && new FileInfo(path).Length > MaximumBytes)
                {
                    File.Move(path, path + ".old", overwrite: true);
                }

                File.AppendAllText(path, text);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                // Logging must never stop the app.
            }
        }
    }

    [GeneratedRegex(@"\b(token)=[^&\s""]+", RegexOptions.IgnoreCase)]
    private static partial Regex TokenPattern();

    [GeneratedRegex(@"\b(switchyard-[0-9a-f]+)=[^;\s""]+", RegexOptions.IgnoreCase)]
    private static partial Regex CookiePattern();

    // Tokens and the session value are 32 random bytes in hexadecimal.
    [GeneratedRegex(@"\b[0-9a-f]{64}\b", RegexOptions.IgnoreCase)]
    private static partial Regex SecretPattern();

    private sealed class FileLogger(FileLoggerProvider owner, string category) : ILogger
    {
        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => logLevel != LogLevel.None;

        public void Log<TState>(LogLevel logLevel, EventId eventId, TState state, Exception? exception, Func<TState, Exception?, string> formatter)
        {
            if (IsEnabled(logLevel))
            {
                owner.Write(category, logLevel, formatter(state, exception), exception);
            }
        }
    }
}
