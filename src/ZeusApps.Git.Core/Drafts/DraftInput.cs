using System.Text;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Drafts;

/// <summary>What a draft is asked for. The two instruction texts are the user's, for all repositories and for this one.</summary>
public sealed record DraftInputRequest(bool Amend, string? GeneralInstructions, string? RepositoryInstructions)
{
    /// <summary>The limit on the instruction texts, so a draft's input stays within what a client takes.</summary>
    public const int MaximumInstructionLength = 4000;
}

/// <summary>The text for standard input. <see cref="Partial"/> is true when a file was left out of the diff because of its size.</summary>
public sealed record DraftInput(string Text, bool Partial, int FilesShown, int FilesListed);

/// <summary>
/// Decision 4: the prompt, the user's instructions, the last subjects, and the staged diff within a budget. Lock files, files that
/// git marks <c>linguist-generated</c>, minified files and binary files are listed by name and counts. The other files go in whole,
/// in the diff's order, while they fit in about 100 kB; the rest are listed by name and counts, and the prompt says the diff is partial.
/// </summary>
public static class DraftInputBuilder
{
    public const int DefaultBudgetBytes = 100_000;

    /// <summary>How much of git's output is read at most. Past it, the remaining files are only listed.</summary>
    private const long ScanLimitBytes = 8L * 1024 * 1024;

    private const int SubjectCount = 10;

    private static readonly HashSet<string> LockFileNames = new(StringComparer.OrdinalIgnoreCase)
    {
        "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "packages.lock.json", "Cargo.lock", "poetry.lock", "composer.lock", "Gemfile.lock", "go.sum",
    };

    private sealed class StopReading : Exception;

    private sealed record Entry(DiffRecord Record, string? Reason);

    public static async Task<DraftInput> BuildAsync(
        GitClient git,
        RepositoryLocation location,
        DraftInputRequest request,
        int budgetBytes = DefaultBudgetBytes,
        CancellationToken cancellationToken = default)
    {
        var revisions = await RevisionsAsync(git, location, request.Amend, cancellationToken);
        var list = await git.RunCheckedAsync(location.TopFolder, GitCommands.DiffList(revisions), cancellationToken);
        var records = DiffRecordParser.Parse(list.StandardOutputText).Where(record => record.Status != 'U').ToList();
        if (records.Count == 0)
        {
            throw new DraftException(DraftFailureKind.NothingToDraft, "Nothing is staged.");
        }

        var generated = await GeneratedPathsAsync(git, location, records, cancellationToken);
        var entries = records.Select(record => new Entry(record, ListOnlyReason(record, generated))).ToList();
        var shown = await ReadWholeFilesAsync(git, location, revisions, entries, budgetBytes, cancellationToken);
        var subjects = await SubjectsAsync(git, location, cancellationToken);
        return Assemble(request, subjects, entries, shown);
    }

    private static async Task<string[]> RevisionsAsync(GitClient git, RepositoryLocation location, bool amend, CancellationToken cancellationToken)
    {
        if (!amend)
        {
            return ["--cached"];
        }

        try
        {
            var (commit, parents) = await ChangePlan.ReadCommitAsync(git, location, "HEAD", cancellationToken);
            return ["--cached", parents.Length > 0 ? parents[0] : ChangePlan.EmptyTree(commit)];
        }
        catch (GitException)
        {
            throw new DraftException(DraftFailureKind.NothingToDraft, "There is no commit to amend.");
        }
    }

    private static string? ListOnlyReason(DiffRecord record, HashSet<string> generated)
    {
        var name = record.Path[(record.Path.LastIndexOf('/') + 1)..];
        return record.IsBinary || record.Added is null ? "binary"
            : IsLockFile(name) ? "lock file"
            : IsMinified(name) ? "minified"
            : generated.Contains(record.Path) ? "generated"
            : null;
    }

    internal static bool IsLockFile(string name) => LockFileNames.Contains(name) || name.EndsWith(".lock", StringComparison.OrdinalIgnoreCase);

    internal static bool IsMinified(string name) =>
        name.EndsWith(".min.js", StringComparison.OrdinalIgnoreCase) || name.EndsWith(".min.css", StringComparison.OrdinalIgnoreCase);

    private static async Task<HashSet<string>> GeneratedPathsAsync(GitClient git, RepositoryLocation location, List<DiffRecord> records, CancellationToken cancellationToken)
    {
        var paths = records.Where(record => !record.IsBinary).Select(record => record.Path).ToList();
        var result = new HashSet<string>(StringComparer.Ordinal);
        if (paths.Count == 0)
        {
            return result;
        }

        var input = Encoding.UTF8.GetBytes(string.Concat(paths.Select(path => path + "\0")));
        var answer = await git.RunReadWithInputAsync(location.TopFolder, GitCommands.CheckGenerated, input, cancellationToken);
        if (answer.ExitCode != 0)
        {
            return result;
        }

        // path NUL attribute NUL value NUL
        var tokens = answer.StandardOutputText.Split('\0');
        for (var i = 0; i + 2 < tokens.Length; i += 3)
        {
            if (tokens[i + 2] is "set" or "true")
            {
                result.Add(tokens[i]);
            }
        }

        return result;
    }

    /// <summary>The diff of the files that are not list-only, split per file. A file is kept whole while it fits in what is left of the budget.</summary>
    private static async Task<Dictionary<Entry, string>> ReadWholeFilesAsync(
        GitClient git,
        RepositoryLocation location,
        string[] revisions,
        List<Entry> entries,
        int budgetBytes,
        CancellationToken cancellationToken)
    {
        var candidates = entries.Where(entry => entry.Reason is null).ToList();
        var shown = new Dictionary<Entry, string>();
        if (candidates.Count == 0)
        {
            return shown;
        }

        var paths = candidates.SelectMany(entry => entry.Record.OldPath is null ? [entry.Record.Path] : new[] { entry.Record.Path, entry.Record.OldPath }).ToList();
        var used = 0;
        var scanned = 0L;
        var index = -1;
        var text = new StringBuilder();
        var bytes = 0;
        var tooBig = false;

        void Finish()
        {
            if (index >= 0 && index < candidates.Count && !tooBig && used + bytes <= budgetBytes)
            {
                shown[candidates[index]] = text.ToString().TrimEnd('\n');
                used += bytes;
            }

            text.Clear();
            bytes = 0;
            tooBig = false;
        }

        try
        {
            await git.RunStreamingAsync(location.TopFolder, GitCommands.DiffDraft(revisions, paths), async stream =>
            {
                using var reader = new StreamReader(stream, new UTF8Encoding(false), false, 65536);
                while (await reader.ReadLineAsync(cancellationToken) is { } line)
                {
                    var size = Encoding.UTF8.GetByteCount(line) + 1;
                    scanned += size;
                    if (scanned > ScanLimitBytes)
                    {
                        throw new StopReading();
                    }

                    if (line.StartsWith("diff --git ", StringComparison.Ordinal))
                    {
                        Finish();
                        index++;
                    }

                    if (tooBig)
                    {
                        continue;
                    }

                    bytes += size;
                    if (used + bytes > budgetBytes)
                    {
                        tooBig = true;
                        text.Clear();
                        continue;
                    }

                    text.Append(line).Append('\n');
                }

                Finish();
            }, cancellationToken);
        }
        catch (StopReading)
        {
            // The rest is only listed. The file being read when git was stopped is cut off, so it is not kept.
            tooBig = true;
            Finish();
        }

        return shown;
    }

    private static async Task<IReadOnlyList<string>> SubjectsAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, GitCommands.RecentSubjects(SubjectCount), cancellationToken);
        return result.ExitCode != 0
            ? []
            : [.. result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(Printable)];
    }

    private static string Printable(string text) => new([.. text.Where(c => !char.IsControl(c))]);

    private static DraftInput Assemble(DraftInputRequest request, IReadOnlyList<string> subjects, List<Entry> entries, Dictionary<Entry, string> shown)
    {
        var partial = entries.Any(entry => entry.Reason is null && !shown.ContainsKey(entry));
        var text = new StringBuilder();
        text.Append(Prompt).Append('\n');
        AppendInstructions(text, "Instructions from the user for all repositories", request.GeneralInstructions);
        AppendInstructions(text, "Instructions from the user for this repository", request.RepositoryInstructions);

        text.Append("\n## Recent commit subjects (newest first)\n\n");
        text.Append(subjects.Count == 0 ? "(none yet)\n" : string.Concat(subjects.Select(subject => "- " + subject + "\n")));

        text.Append("\n## Staged changes\n\n");
        if (request.Amend)
        {
            text.Append("The message replaces the last commit's message (amend). The changes below are the last commit's changes together with the staged changes.\n\n");
        }

        if (partial)
        {
            text.Append("The diff is partial: files marked \"not shown\" were left out because the diff is too large. Describe the change as a whole from the file list.\n\n");
        }

        text.Append("Files:\n");
        foreach (var entry in entries)
        {
            text.Append("- ").Append(Describe(entry, shown)).Append('\n');
        }

        text.Append("\n<staged-diff>\n");
        foreach (var entry in entries.Where(shown.ContainsKey))
        {
            text.Append(shown[entry]).Append('\n');
        }

        text.Append("</staged-diff>\n");
        return new DraftInput(text.ToString(), partial, shown.Count, entries.Count - shown.Count);
    }

    private static void AppendInstructions(StringBuilder text, string heading, string? instructions)
    {
        if (!string.IsNullOrWhiteSpace(instructions))
        {
            text.Append("\n## ").Append(heading).Append("\n\n").Append(instructions.ReplaceLineEndings("\n").Trim()).Append('\n');
        }
    }

    private static string Describe(Entry entry, Dictionary<Entry, string> shown)
    {
        var record = entry.Record;
        var kind = record.Status switch
        {
            'A' => "added",
            'D' => "deleted",
            'R' => "renamed from " + record.OldPath,
            'C' => "copied from " + record.OldPath,
            'T' => "type changed",
            _ => "modified",
        };
        var counts = record.Added is null ? string.Empty : $" +{record.Added} -{record.Removed}";
        var note = entry.Reason is not null ? $" [listed only: {entry.Reason}]" : shown.ContainsKey(entry) ? string.Empty : " [not shown: diff too large]";
        return $"{record.Path} ({kind}{counts}){note}";
    }

    private static string Prompt { get; } = LoadPrompt();

    private static string LoadPrompt()
    {
        using var stream = typeof(DraftInputBuilder).Assembly.GetManifestResourceStream("DraftPrompt.md")
            ?? throw new InvalidOperationException("The draft prompt is not embedded.");
        using var reader = new StreamReader(stream, Encoding.UTF8);
        return reader.ReadToEnd().ReplaceLineEndings("\n").TrimEnd();
    }
}
