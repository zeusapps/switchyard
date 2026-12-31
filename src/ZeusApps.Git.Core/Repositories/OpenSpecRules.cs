using System.Diagnostics.CodeAnalysis;
using System.Text.RegularExpressions;

namespace ZeusApps.Git.Repositories;

/// <summary>The checked tasks of a <c>tasks.md</c>, all its tasks, and the heading of the first task that is not checked.</summary>
public sealed record TaskProgress(int Done, int Total, string? NextHeading)
{
    public static TaskProgress None { get; } = new(0, 0, null);
}

/// <summary>What the section Now of a ledger says about the stage and about what waits for the user.</summary>
public sealed record LedgerStatus(string? Stage, string? Waiting);

/// <summary>The rules of the OpenSpec mode that have a right and a wrong answer, each a function of its input only.</summary>
public static partial class OpenSpecRules
{
    private const string LedgerFirstLine = "Ledger format: 1";
    private const string Stage = "- Stage:";
    private const string Waiting = "- Waiting for the user:";

    /// <summary>
    /// The rule that Bell Tower uses for the same files, copied: a task is a line that, after its indent, starts with a checkbox, and
    /// its heading is the last line before it that starts with <c>## </c>.
    /// </summary>
    public static TaskProgress Progress(string tasks)
    {
        var done = 0;
        var total = 0;
        string? heading = null;
        string? next = null;
        var open = false;
        foreach (var line in Lines(tasks.TrimStart('\uFEFF')))
        {
            if (line.StartsWith("## ", StringComparison.Ordinal))
            {
                heading = line[3..].Trim();
                continue;
            }

            var task = line.AsSpan().TrimStart(" \t");
            if (task.Length < 5 || task[0] is not ('-' or '*') || task[1] != ' ' || task[2] != '[' || task[3] is not (' ' or 'x' or 'X') || task[4] != ']')
            {
                continue;
            }

            total++;
            if (task[3] != ' ')
            {
                done++;
            }
            else if (!open)
            {
                open = true;
                next = heading;
            }
        }

        return new TaskProgress(done, total, next);
    }

    /// <summary>
    /// The open change of a worktree: the one named like the worktree's folder, else the longest name that the branch holds as a
    /// whole part, else the one that shares a ticket with the folder's name, or else with the branch. All compare without case.
    /// Null when none fits, and when several changes hold the ticket.
    /// </summary>
    public static string? ChangeOfWorktree(string folderName, string? branch, IEnumerable<string> changes)
    {
        var names = changes.OrderBy(name => name, StringComparer.Ordinal).ToList();
        var folder = names.FirstOrDefault(name => name == folderName) ?? names.FirstOrDefault(name => name.Equals(folderName, StringComparison.OrdinalIgnoreCase));
        var named = folder ?? (branch is null ? null : names.Where(name => HoldsPart(branch, name)).MaxBy(name => name.Length));
        if (named is not null)
        {
            return named;
        }

        var shared = OfTicket(folderName, names);
        if (shared.Count == 0 && branch is not null)
        {
            shared = OfTicket(branch, names);
        }

        return shared.Count == 1 ? shared[0] : null;
    }

    /// <summary>The status of a ledger from the start of its file, or null when it is of another format or has neither entry.</summary>
    public static LedgerStatus? Status(string ledger)
    {
        var first = true;
        var now = false;
        string? stage = null;
        string? waiting = null;
        foreach (var line in Lines(ledger))
        {
            if (first)
            {
                if (line.TrimStart('\uFEFF').TrimEnd() != LedgerFirstLine)
                {
                    return null;
                }

                first = false;
            }
            else if (line.StartsWith("## ", StringComparison.Ordinal))
            {
                now = line.TrimEnd() == "## Now";
            }
            else if (now && line.StartsWith(Stage, StringComparison.Ordinal))
            {
                stage ??= Entry(line, Stage);
            }
            else if (now && line.StartsWith(Waiting, StringComparison.Ordinal))
            {
                waiting ??= Entry(line, Waiting);
            }
        }

        return stage is null && waiting is null ? null : new LedgerStatus(stage, waiting);

        static string? Entry(string line, string start) => line[start.Length..].Trim() is { Length: > 0 } text ? text : null;
    }

    private static IEnumerable<string> Lines(string text) => text.Split('\n').Select(line => line.TrimEnd('\r'));

    /// <summary>The changes whose names hold a ticket of this text.</summary>
    private static List<string> OfTicket(string text, List<string> names)
    {
        var tickets = Tickets(text).ToHashSet(StringComparer.OrdinalIgnoreCase);
        return tickets.Count == 0 ? [] : names.Where(name => Tickets(name).Any(tickets.Contains)).ToList();
    }

    private static IEnumerable<string> Tickets(string text) => Ticket().Matches(text).Select(match => match.Value);

    /// <summary>A ticket, such as <c>DEP-123</c>, that stands as a whole part, with the ends that <see cref="Ends"/> knows.</summary>
    [GeneratedRegex(@"(?<![^/\-_.])[A-Za-z]+-[0-9]+(?![^/\-_.])")]
    private static partial Regex Ticket();

    private static bool Ends(char c) => c is '/' or '-' or '_' or '.';

    private static bool HoldsPart(string branch, string name)
    {
        for (var at = branch.IndexOf(name, StringComparison.OrdinalIgnoreCase); at >= 0; at = branch.IndexOf(name, at + 1, StringComparison.OrdinalIgnoreCase))
        {
            var end = at + name.Length;
            if ((at == 0 || Ends(branch[at - 1])) && (end == branch.Length || Ends(branch[end])))
            {
                return true;
            }
        }

        return false;
    }
}

/// <summary>
/// The place of the OpenSpec folder: a path of plain names below the top of a checkout, written with <c>/</c>. It is kept in the
/// preferences by git's common folder, so that all worktrees of a repository share it.
/// </summary>
public static class OpenSpecPlace
{
    public const string Default = "openspec";

    /// <summary>
    /// True for a place that stays inside the checkout: no root, no drive, no empty part, no <c>.</c> or <c>..</c> and no <c>.git</c>.
    /// Also no name that Windows would read as another.
    /// </summary>
    public static bool IsValid([NotNullWhen(true)] string? place) => Problem(place) is null;

    /// <summary>
    /// The place to store for what the user typed: null with no problem for an empty text, which clears the setting. On Windows a
    /// backslash is a separator. A refused text gives the words to show.
    /// </summary>
    public static (string? Place, string? Problem) Parse(string? typed)
    {
        var place = typed?.Trim();
        if (string.IsNullOrEmpty(place))
        {
            return (null, null);
        }

        if (OperatingSystem.IsWindows())
        {
            place = place.Replace('\\', '/');
        }

        return Problem(place) is { } problem ? (null, problem) : (place, null);
    }

    /// <summary>The stored value of a repository as it is, valid or not, or null.</summary>
    public static string? Stored(Preferences preferences, RepositoryLocation location) =>
        (preferences.OpenSpecPlaces ?? []).FirstOrDefault(pair => RepositoryPath.AreSame(pair.Key, location.CommonFolder)).Value;

    /// <summary>The setting of a repository that is used, or null for the default place. A stored value that is not valid is not used.</summary>
    public static string? Setting(Preferences preferences, RepositoryLocation location) =>
        Stored(preferences, location) is { } stored && IsValid(stored) ? stored : null;

    /// <summary>The preferences with the place of a repository set, or cleared with null.</summary>
    public static Preferences With(Preferences preferences, RepositoryLocation location, string? place)
    {
        var all = (preferences.OpenSpecPlaces ?? [])
            .Where(pair => !RepositoryPath.AreSame(pair.Key, location.CommonFolder))
            .ToDictionary(pair => pair.Key, pair => pair.Value);
        if (place is not null)
        {
            all[RepositoryPath.Normalize(location.CommonFolder)] = place;
        }

        return preferences with { OpenSpecPlaces = all };
    }

    private static string? Problem(string? place)
    {
        if (string.IsNullOrEmpty(place))
        {
            return "A path is needed.";
        }

        if (place[0] is '/' || Path.IsPathRooted(place) || place.Length > 1 && char.IsAsciiLetter(place[0]) && place[1] == ':')
        {
            return "Give a path from the top of the checkout, not a full path.";
        }

        var parts = place.Split('/');
        if (parts.Any(part => part is "." or ".."))
        {
            return "The folder must be inside the checkout: the path cannot hold '.' or '..'.";
        }

        if (parts.Any(part => part.Length == 0))
        {
            return "The path has an empty part: remove the extra '/'.";
        }

        if (parts.Any(part => part.Equals(".git", StringComparison.OrdinalIgnoreCase)))
        {
            return "The folder cannot be inside '.git'.";
        }

        return parts.Any(part => part.Any(c => char.IsControl(c) || c is '*' or '?')
                || OperatingSystem.IsWindows() && (part.Contains('\\') || part.Contains(':') || part.EndsWith('.') || part.EndsWith(' ')))
            ? "The path has a name that a folder cannot have."
            : null;
    }
}
