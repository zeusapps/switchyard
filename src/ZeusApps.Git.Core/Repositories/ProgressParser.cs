using System.Text.RegularExpressions;

namespace ZeusApps.Git.Repositories;

/// <summary>A phase of a network command and, where git gives one, its percentage (0 to 100).</summary>
public sealed record SyncProgressInfo(string Phase, int? Percent);

/// <summary>
/// Decision 4: reads the progress that git writes to standard error with <c>--progress</c>: <c>Receiving objects:  45% (9/20)</c>,
/// the same with a <c>remote: </c> prefix, and the counting phases that have no percentage (<c>Counting objects: 5</c>). Every other
/// line (<c>From</c>, <c>To</c>, <c>error:</c>, hook output) is not progress.
/// </summary>
public static partial class ProgressParser
{
    [GeneratedRegex(@"^(?:remote:\s*)?(?<phase>[A-Z][A-Za-z ]*?):\s+(?<percent>\d{1,3})%\s*\(\d+/\d+\)", RegexOptions.CultureInvariant)]
    private static partial Regex WithPercent();

    [GeneratedRegex(@"^(?:remote:\s*)?(?<phase>Enumerating objects|Counting objects|Compressing objects|Writing objects|Receiving objects|Resolving deltas|Unpacking objects):\s*\d+", RegexOptions.CultureInvariant)]
    private static partial Regex WithoutPercent();

    [GeneratedRegex(@"^(?:remote:\s*)?Total \d+ \(delta \d+\)", RegexOptions.CultureInvariant)]
    private static partial Regex Summary();

    [GeneratedRegex(@"^(?:remote:\s*)?Delta compression using up to \d+ threads?", RegexOptions.CultureInvariant)]
    private static partial Regex DeltaThreads();

    /// <summary>The progress that a piece of standard error reports, or null when it is not a progress line.</summary>
    public static SyncProgressInfo? Parse(string segment)
    {
        var line = segment.Trim();
        if (WithPercent().Match(line) is { Success: true } match)
        {
            return new SyncProgressInfo(match.Groups["phase"].Value, Math.Min(100, int.Parse(match.Groups["percent"].Value, System.Globalization.CultureInfo.InvariantCulture)));
        }

        return WithoutPercent().Match(line) is { Success: true } plain ? new SyncProgressInfo(plain.Groups["phase"].Value, null) : null;
    }

    /// <summary>True for progress lines, the transfer summary and the thread count of the compression, which git's failure messages leave out.</summary>
    public static bool IsNoise(string segment) =>
        Parse(segment) is not null || Summary().IsMatch(segment.Trim()) || DeltaThreads().IsMatch(segment.Trim());

    /// <summary>Standard error without its progress lines: the message that git would show after a failure.</summary>
    public static string Clean(string standardError) =>
        string.Join("\n", standardError.Split(['\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Where(line => !IsNoise(line)));
}

/// <summary>Decides which progress messages to send: at most ten a second, and every change of phase.</summary>
public sealed class ProgressThrottle(TimeProvider time)
{
    private static readonly TimeSpan Gap = TimeSpan.FromMilliseconds(100);

    private string? phase;
    private long last = long.MinValue;

    public bool ShouldSend(SyncProgressInfo info)
    {
        var now = time.GetTimestamp();
        var changed = info.Phase != phase;
        if (!changed && info.Percent != 100 && last != long.MinValue && time.GetElapsedTime(last, now) < Gap)
        {
            return false;
        }

        phase = info.Phase;
        last = now;
        return true;
    }
}
