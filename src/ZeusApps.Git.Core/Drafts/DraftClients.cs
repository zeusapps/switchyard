using System.Text;
using System.Text.Json;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Drafts;

public enum DraftFailureKind
{
    /// <summary>The client could not be started, exited with an error, or gave no answer.</summary>
    Failed,

    /// <summary>The client reported that it used a tool or ran a command, so the draft was discarded.</summary>
    ToolUsed,

    /// <summary>The client ran longer than the limit.</summary>
    TimedOut,

    /// <summary>The program is missing.</summary>
    NotInstalled,

    /// <summary>The program is installed but not signed in.</summary>
    SignedOut,

    /// <summary>There is nothing to draft from (nothing staged, no commit to amend).</summary>
    NothingToDraft,
}

/// <summary>A draft that did not produce a message. The text is short, names the client, and holds no output of the client.</summary>
public sealed class DraftException(DraftFailureKind kind, string message) : Exception(message)
{
    public DraftFailureKind Kind { get; } = kind;
}

public sealed record DraftAnswer(string Text);

/// <summary>
/// One AI client (decision 1): its program, its sign-in check, its command line and how to read its answer. Nothing else differs
/// between clients. The prompt and the diff go to standard input; no argument holds text from the repository.
/// </summary>
public interface IDraftClient
{
    /// <summary>The ID used in preferences and in the interface.</summary>
    string Id { get; }

    /// <summary>The name shown to the user.</summary>
    string Name { get; }

    /// <summary>The program name that is searched for.</summary>
    string ProgramName { get; }

    /// <summary>What to do when the program is missing.</summary>
    string InstallHint { get; }

    /// <summary>What to do when the client is signed out.</summary>
    string SignInHint { get; }

    IReadOnlyList<string> VersionArguments { get; }

    IReadOnlyList<string> StatusArguments { get; }

    /// <summary>Whether the client's own sign-in check says that it is signed in. Nothing of its output is kept.</summary>
    bool IsSignedIn(ProcessResult status);

    /// <summary>The arguments of a draft run. The run starts in an empty folder of its own, so paths are relative to it.</summary>
    IReadOnlyList<string> DraftArguments { get; }

    /// <summary>The answer of a finished run, from its result and the run's folder, or a <see cref="DraftException"/>.</summary>
    DraftAnswer ReadAnswer(ProcessResult result, string folder);
}

public static class DraftClientIds
{
    public const string Claude = "claude";
    public const string Codex = "codex";

    public static bool IsValid(string? value) => value is Claude or Codex;
}

public static class DraftClientList
{
    /// <summary>Claude Code first: it is the default when the user has not chosen and both are installed.</summary>
    public static IReadOnlyList<IDraftClient> Default { get; } = [new ClaudeDraftClient(), new CodexDraftClient()];
}

/// <summary>
/// Claude Code: <c>claude -p --safe-mode --tools "" --no-session-persistence --output-format json</c>. No tools, no session and none of
/// the user's customizations, hooks included. The answer is the <c>result</c> of the JSON.
/// </summary>
public sealed class ClaudeDraftClient : IDraftClient
{
    public string Id => DraftClientIds.Claude;

    public string Name => "Claude Code";

    public string ProgramName => "claude";

    public string InstallHint => "Install Claude Code, then run claude once in a terminal to sign in.";

    public string SignInHint => "Sign in to Claude Code by running claude in a terminal.";

    public IReadOnlyList<string> VersionArguments { get; } = ["--version"];

    public IReadOnlyList<string> StatusArguments { get; } = ["auth", "status"];

    public IReadOnlyList<string> DraftArguments { get; } = ["-p", "--safe-mode", "--tools", "", "--no-session-persistence", "--output-format", "json"];

    public bool IsSignedIn(ProcessResult status)
    {
        try
        {
            using var document = JsonDocument.Parse(status.StandardOutput);
            return document.RootElement.ValueKind == JsonValueKind.Object
                && document.RootElement.TryGetProperty("loggedIn", out var loggedIn)
                && loggedIn.ValueKind == JsonValueKind.True;
        }
        catch (JsonException)
        {
            return false;
        }
    }

    // A client that failed and printed nothing readable gets the failure message with advice, not a message about its output.
    private DraftException Unreadable(ProcessResult result) =>
        result.ExitCode != 0
            ? new DraftException(DraftFailureKind.Failed, $"{Name} could not draft a message. Check that it is signed in, or try again.")
            : new DraftException(DraftFailureKind.Failed, $"{Name} gave an answer that could not be read.");

    public DraftAnswer ReadAnswer(ProcessResult result, string folder)
    {
        JsonDocument? document = null;
        try
        {
            try
            {
                document = JsonDocument.Parse(result.StandardOutput);
            }
            catch (JsonException)
            {
                throw Unreadable(result);
            }

            var root = document.RootElement;
            if (root.ValueKind != JsonValueKind.Object)
            {
                throw Unreadable(result);
            }

            if (root.TryGetProperty("permission_denials", out var denials) && denials is { ValueKind: JsonValueKind.Array } && denials.GetArrayLength() > 0
                || root.TryGetProperty("num_turns", out var turns) && turns.ValueKind == JsonValueKind.Number && turns.GetInt32() > 1)
            {
                throw new DraftException(DraftFailureKind.ToolUsed, $"{Name} tried to use a tool, so the draft was discarded.");
            }

            if (result.ExitCode != 0 || root.TryGetProperty("is_error", out var isError) && isError.ValueKind == JsonValueKind.True
                || root.TryGetProperty("subtype", out var subtype) && subtype.ValueKind == JsonValueKind.String && subtype.GetString() != "success")
            {
                throw new DraftException(DraftFailureKind.Failed, $"{Name} could not draft a message. Check that it is signed in, or try again.");
            }

            return DraftText.Answer(Name, root.TryGetProperty("result", out var text) && text.ValueKind == JsonValueKind.String ? text.GetString() : null);
        }
        finally
        {
            document?.Dispose();
        }
    }
}

/// <summary>
/// Codex: <c>codex exec - --ephemeral --ignore-user-config --ignore-rules --disable hooks -s read-only --skip-git-repo-check --json -C . -o
/// last-message.txt</c>, started in the run's empty folder, so the two paths are relative and the line has nothing that <c>cmd.exe</c>
/// would change. Codex has no switch that removes its tools: the read-only sandbox in an empty folder is the fallback, and the JSON
/// events say whether a command ran. The approval warning on standard error is ignored.
/// </summary>
public sealed class CodexDraftClient : IDraftClient
{
    public const string OutputFile = "last-message.txt";

    // The only kinds of event item that a draft may contain. Anything else is a tool or a command.
    private static readonly HashSet<string> HarmlessItems = new(StringComparer.Ordinal) { "agent_message", "reasoning", "error" };

    public string Id => DraftClientIds.Codex;

    public string Name => "Codex";

    public string ProgramName => "codex";

    public string InstallHint => "Install Codex CLI (npm install -g @openai/codex), then run codex once in a terminal to sign in.";

    public string SignInHint => "Sign in to Codex by running codex in a terminal.";

    public IReadOnlyList<string> VersionArguments { get; } = ["--version"];

    public IReadOnlyList<string> StatusArguments { get; } = ["login", "status"];

    public IReadOnlyList<string> DraftArguments { get; } =
        ["exec", "-", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--disable", "hooks", "-s", "read-only", "--skip-git-repo-check", "--json", "-C", ".", "-o", OutputFile];

    public bool IsSignedIn(ProcessResult status) => status.ExitCode == 0;

    public DraftAnswer ReadAnswer(ProcessResult result, string folder)
    {
        var failed = false;
        foreach (var line in result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            try
            {
                using var document = JsonDocument.Parse(line);
                var root = document.RootElement;
                if (root.ValueKind != JsonValueKind.Object || !root.TryGetProperty("type", out var type) || type.ValueKind != JsonValueKind.String)
                {
                    continue;
                }

                var kind = type.GetString();
                if (kind is "turn.failed")
                {
                    failed = true;
                }
                else if (kind is "item.started" or "item.updated" or "item.completed"
                    && root.TryGetProperty("item", out var item) && item.ValueKind == JsonValueKind.Object
                    && item.TryGetProperty("type", out var itemType) && itemType.ValueKind == JsonValueKind.String
                    && !HarmlessItems.Contains(itemType.GetString() ?? string.Empty))
                {
                    throw new DraftException(DraftFailureKind.ToolUsed, $"{Name} ran a command or a tool, so the draft was discarded.");
                }
            }
            catch (JsonException)
            {
                // A line that is not an event (a warning) is ignored.
            }
        }

        if (result.ExitCode != 0 || failed)
        {
            throw new DraftException(DraftFailureKind.Failed, $"{Name} could not draft a message. Check that it is signed in, or try again.");
        }

        var file = Path.Combine(folder, OutputFile);
        return DraftText.Answer(Name, File.Exists(file) ? File.ReadAllText(file, Encoding.UTF8) : null);
    }
}

/// <summary>Turns a client's answer into plain message text, and the text into a summary and a description.</summary>
public static class DraftText
{
    public static DraftAnswer Answer(string clientName, string? text)
    {
        var clean = Clean(text);
        return clean.Length == 0
            ? throw new DraftException(DraftFailureKind.Failed, $"{clientName} gave an empty answer. Try again.")
            : new DraftAnswer(clean);
    }

    /// <summary>Unix line endings, no blank lines around the text, and no code fence if the client wrapped the message in one.</summary>
    public static string Clean(string? text)
    {
        var lines = (text ?? string.Empty).ReplaceLineEndings("\n").Trim().Split('\n').ToList();
        if (lines.Count >= 2 && lines[0].TrimStart().StartsWith("```", StringComparison.Ordinal) && lines[^1].Trim() == "```")
        {
            lines.RemoveAt(lines.Count - 1);
            lines.RemoveAt(0);
        }

        return string.Join('\n', lines).Trim();
    }

    /// <summary>The longest line of a stash message.</summary>
    public const int StashLineLength = 72;

    /// <summary>
    /// The stash message from a client's answer: its first non-empty line, at most <see cref="StashLineLength"/> characters, cut at a
    /// word boundary when it is longer.
    /// </summary>
    public static string StashLine(string answer)
    {
        var line = Split(answer).Summary;
        if (line.Length <= StashLineLength)
        {
            return line;
        }

        var cut = line.LastIndexOf(' ', StashLineLength);
        return (cut > 0 ? line[..cut] : line[..StashLineLength]).TrimEnd();
    }

    /// <summary>The first non-empty line is the summary. The rest, without the blank lines after the summary, is the description.</summary>
    public static (string Summary, string Description) Split(string message)
    {
        var lines = message.ReplaceLineEndings("\n").Split('\n').ToList();
        var first = lines.FindIndex(line => line.Trim().Length > 0);
        if (first < 0)
        {
            return (string.Empty, string.Empty);
        }

        var rest = lines.Skip(first + 1).SkipWhile(line => line.Trim().Length == 0);
        return (lines[first].Trim(), string.Join('\n', rest).TrimEnd());
    }
}
