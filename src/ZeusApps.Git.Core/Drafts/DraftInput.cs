using System.Text;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Drafts;

/// <summary>What a draft is for: a commit message or the message of a stash.</summary>
public enum DraftKind
{
    Commit,
    Stash,
}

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
        var shown = await ReadWholeFilesAsync(git, location, revisions, entries, budgetBytes, null, cancellationToken);
        var subjects = await SubjectsAsync(git, location, cancellationToken);
        var branch = await BranchAsync(git, location, cancellationToken);
        return Assemble(request, branch, subjects, entries, shown, budgetBytes / 2);
    }

    /// <summary>
    /// The input of a stash message draft: the working tree against <c>HEAD</c> (staged and unstaged together, as a stash takes both) and
    /// the untracked files that are not ignored, with the rules and the budget of a commit draft. No subjects, no branch and none of
    /// the user's commit-message instructions: git adds the branch itself, and the instructions are written for commit messages.
    /// </summary>
    public static async Task<DraftInput> BuildStashAsync(
        GitClient git,
        RepositoryLocation location,
        int budgetBytes = DefaultBudgetBytes,
        CancellationToken cancellationToken = default)
    {
        var head = await git.RunAsync(location.TopFolder, GitCommands.HeadCommit, cancellationToken);
        if (head.ExitCode != 0)
        {
            throw new DraftException(DraftFailureKind.NothingToDraft, "There is nothing to stash.");
        }

        string[] revisions = ["HEAD"];
        using var index = IndexCopy.Create(location);
        var objects = Path.Combine(Path.GetTempPath(), "switchyard-objects-" + Guid.NewGuid().ToString("N"));
        try
        {
            // Untracked files become intent-to-add entries in the private index copy, so git's own diff describes them like any
            // other new file. The empty blob that git records goes to a temporary object folder, never into the repository.
            var capped = await MarkUntrackedAsync(git, location, index, objects, cancellationToken);
            var list = await git.RunCheckedAsync(location.TopFolder, GitCommands.DiffList(revisions), cancellationToken, index.Environment);
            var records = DiffRecordParser.Parse(list.StandardOutputText).Where(record => record.Status != 'U').ToList();
            if (records.Count == 0)
            {
                throw new DraftException(DraftFailureKind.NothingToDraft, "There is nothing to stash.");
            }

            var generated = await GeneratedPathsAsync(git, location, records, cancellationToken);
            var entries = records.Select(record => new Entry(record, ListOnlyReason(record, generated))).ToList();
            var shown = await ReadWholeFilesAsync(git, location, revisions, entries, budgetBytes, index.Environment, cancellationToken);
            return AssembleStash(entries, shown, budgetBytes / 2, capped);
        }
        finally
        {
            RemoveFolder(objects);
        }
    }

    /// <summary>Removes the temporary object folder. Git writes loose objects read-only, and Windows refuses to delete such a file, so the attribute goes first.</summary>
    private static void RemoveFolder(string folder)
    {
        try
        {
            if (!Directory.Exists(folder))
            {
                return;
            }

            foreach (var file in Directory.EnumerateFiles(folder, "*", SearchOption.AllDirectories))
            {
                File.SetAttributes(file, FileAttributes.Normal);
            }

            Directory.Delete(folder, recursive: true);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            // A leftover temporary folder does no harm.
        }
    }

    /// <summary>
    /// The value of <c>GIT_ALTERNATE_OBJECT_DIRECTORIES</c> for one folder. Git splits the value at the path separator (a colon, or a
    /// semicolon on Windows) and reads an entry that starts with a double quote as a C-style quoted string, so a path that holds the
    /// separator or starts with a quote is written in that form.
    /// </summary>
    internal static string AlternateEntry(string folder, char separator)
    {
        if (!folder.Contains(separator) && !folder.StartsWith('"'))
        {
            return folder;
        }

        var quoted = new StringBuilder("\"");
        foreach (var c in folder)
        {
            quoted.Append(c switch
            {
                '\\' => "\\\\",
                '"' => "\\\"",
                '\n' => "\\n",
                '\t' => "\\t",
                _ => c.ToString(),
            });
        }

        return quoted.Append('"').ToString();
    }

    /// <summary>At most this many untracked files go to git for intent-to-add. The first ones, in git's order, are described; the input then says it is partial.</summary>
    internal const int UntrackedLimit = 1000;

    /// <returns>True when there were more untracked files than <see cref="UntrackedLimit"/>.</returns>
    private static async Task<bool> MarkUntrackedAsync(GitClient git, RepositoryLocation location, IndexCopy index, string objects, CancellationToken cancellationToken)
    {
        var others = await git.RunCheckedAsync(location.TopFolder, GitCommands.OtherEntries(null), cancellationToken, index.Environment);
        var all = others.StandardOutputText.Split('\0', StringSplitOptions.RemoveEmptyEntries).Where(path => !path.EndsWith('/')).ToList();
        var capped = all.Count > UntrackedLimit;
        var paths = capped ? all.GetRange(0, UntrackedLimit) : all;
        if (paths.Count == 0)
        {
            return false;
        }

        Directory.CreateDirectory(objects);
        var environment = new Dictionary<string, string>(index.Environment)
        {
            ["GIT_OBJECT_DIRECTORY"] = objects,
            ["GIT_ALTERNATE_OBJECT_DIRECTORIES"] = AlternateEntry(Path.Combine(location.CommonFolder, "objects"), Path.PathSeparator),
        };
        var input = Encoding.UTF8.GetBytes(string.Concat(paths.Select(path => path + "\0")));
        cancellationToken.ThrowIfCancellationRequested();
        var result = await git.RunPrivateWriteAsync(location.TopFolder, GitCommands.IntentToAdd, input, environment, cancellationToken);
        if (result.ExitCode != 0)
        {
            throw new GitException(result.StandardErrorText.Trim(), result.ExitCode, "add");
        }

        return capped;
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

    /// <summary>
    /// The diff of the files that are not list-only, split per file. Git is asked for the whole patch with no paths, and the sections of
    /// list-only files are read past without being kept or counted. A file is kept whole while it fits in what is left of the budget.
    /// A section belongs to the record whose header it carries, so a type change (two sections for one record) or an unmerged path
    /// cannot move a later file's diff onto another entry.
    /// </summary>
    private static async Task<Dictionary<Entry, string>> ReadWholeFilesAsync(
        GitClient git,
        RepositoryLocation location,
        string[] revisions,
        List<Entry> entries,
        int budgetBytes,
        IReadOnlyDictionary<string, string>? environment,
        CancellationToken cancellationToken)
    {
        var shown = new Dictionary<Entry, string>();
        var candidates = new Dictionary<string, Entry>(StringComparer.Ordinal);
        foreach (var entry in entries.Where(entry => entry.Reason is null))
        {
            candidates[HeaderOf(entry.Record)] = entry;
        }

        if (candidates.Count == 0)
        {
            return shown;
        }

        var used = 0;
        var scanned = 0L;
        string? lastHeader = null;
        Entry? current = null;
        var text = new StringBuilder();
        var bytes = 0;
        var tooBig = false;

        void Finish()
        {
            if (current is not null && !tooBig && used + bytes <= budgetBytes)
            {
                shown[current] = text.ToString().TrimEnd('\n');
                used += bytes;
            }

            text.Clear();
            bytes = 0;
            tooBig = false;
            current = null;
        }

        try
        {
            await git.RunStreamingAsync(location.TopFolder, GitCommands.DiffDraft(revisions), async stream =>
            {
                using var reader = new StreamReader(stream, new UTF8Encoding(false), false, 65536);
                while (await reader.ReadLineAsync(cancellationToken) is { } line)
                {
                    if (line.StartsWith("* Unmerged path ", StringComparison.Ordinal))
                    {
                        // Git writes this line with no header of its own: it ends the previous file's section.
                        Finish();
                        lastHeader = null;
                        continue;
                    }

                    if (line.StartsWith("diff --git ", StringComparison.Ordinal))
                    {
                        // A type change is written as two sections under one header: the second continues the first.
                        if (line != lastHeader)
                        {
                            Finish();
                            lastHeader = line;
                            current = candidates.GetValueOrDefault(line);
                        }
                    }

                    if (current is null)
                    {
                        continue;
                    }

                    var size = Encoding.UTF8.GetByteCount(line) + 1;
                    scanned += size;
                    if (scanned > ScanLimitBytes)
                    {
                        throw new StopReading();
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
            }, cancellationToken, environment);
        }
        catch (StopReading)
        {
            // The rest is only listed. The file being read when git was stopped is cut off, so it is not kept.
            tooBig = true;
            Finish();
        }

        return shown;
    }

    /// <summary>The header git writes for a record's section. With <c>core.quotepath=false</c> only names with quotes, backslashes or control characters are written differently, and such a file is listed as not shown.</summary>
    private static string HeaderOf(DiffRecord record) => $"diff --git a/{record.OldPath ?? record.Path} b/{record.Path}";

    private static async Task<IReadOnlyList<string>> SubjectsAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, GitCommands.RecentSubjects(SubjectCount), cancellationToken);
        return result.ExitCode != 0
            ? []
            : [.. result.StandardOutputText.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(Printable)];
    }

    /// <summary>The short name of the current branch, or null when HEAD is detached. The name may hold a ticket id that the instructions can ask for.</summary>
    private static async Task<string?> BranchAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken)
    {
        var result = await git.RunAsync(location.TopFolder, GitCommands.HeadBranch, cancellationToken);
        const string prefix = "refs/heads/";
        var name = result.ExitCode == 0 ? Printable(result.StandardOutputText.Trim()) : string.Empty;
        return name.StartsWith(prefix, StringComparison.Ordinal) && name.Length > prefix.Length ? name[prefix.Length..] : null;
    }

    private static string Printable(string text) => new([.. text.Where(c => !char.IsControl(c))]);

    private static DraftInput Assemble(DraftInputRequest request, string? branch, IReadOnlyList<string> subjects, List<Entry> entries, Dictionary<Entry, string> shown, int listBudgetBytes)
    {
        var text = new StringBuilder();
        text.Append(Prompt).Append('\n');
        AppendInstructions(text, "Instructions from the user for all repositories", request.GeneralInstructions);
        AppendInstructions(text, "Instructions from the user for this repository", request.RepositoryInstructions);

        text.Append("\n## Current branch\n\n").Append(branch ?? "(none: HEAD is detached)").Append('\n');

        text.Append("\n## Recent commit subjects (newest first)\n\n");
        text.Append(subjects.Count == 0 ? "(none yet)\n" : string.Concat(subjects.Select(subject => "- " + subject + "\n")));

        var amend = request.Amend
            ? "The message replaces the last commit's message (amend). The changes below are the last commit's changes together with the staged changes.\n\n"
            : null;
        return AppendChanges(text, "Staged changes", amend, "change", "staged-diff", entries, shown, listBudgetBytes);
    }

    private static DraftInput AssembleStash(List<Entry> entries, Dictionary<Entry, string> shown, int listBudgetBytes, bool untrackedCapped)
    {
        var text = new StringBuilder();
        text.Append(StashPrompt).Append('\n');
        return AppendChanges(text, "Changes", null, "work", "working-tree-diff", entries, shown, listBudgetBytes, untrackedCapped);
    }

    /// <summary>The part both kinds end with, so the partial rule and its sentence exist once: the heading, the file list and the diff.</summary>
    private static DraftInput AppendChanges(StringBuilder text, string heading, string? intro, string whole, string tag, List<Entry> entries, Dictionary<Entry, string> shown, int listBudgetBytes, bool forcePartial = false)
    {
        var partial = forcePartial || entries.Any(entry => entry.Reason is null && !shown.ContainsKey(entry));
        text.Append("\n## ").Append(heading).Append("\n\n").Append(intro);
        if (partial)
        {
            text.Append($"The diff is partial: files marked \"not shown\" were left out because the diff is too large. Describe the {whole} as a whole from the file list.\n\n");
        }

        text.Append("Files:\n");
        AppendFileList(text, entries, shown, listBudgetBytes);

        text.Append($"\n<{tag}>\n");
        foreach (var entry in entries.Where(shown.ContainsKey))
        {
            text.Append(shown[entry]).Append('\n');
        }

        text.Append($"</{tag}>\n");
        return new DraftInput(text.ToString(), partial, shown.Count, entries.Count - shown.Count);
    }

    /// <summary>
    /// The file list stays within a share of the budget, like the diff. The files whose diff is sent are always named; the other names
    /// are listed while they fit, and the rest are summarized as a count with their line counts.
    /// </summary>
    private static void AppendFileList(StringBuilder text, List<Entry> entries, Dictionary<Entry, string> shown, int listBudgetBytes)
    {
        var used = 0;
        var more = 0;
        long added = 0;
        long removed = 0;
        foreach (var entry in entries)
        {
            var line = "- " + Describe(entry, shown) + "\n";
            used += Encoding.UTF8.GetByteCount(line);
            if (used > listBudgetBytes && !shown.ContainsKey(entry))
            {
                more++;
                added += entry.Record.Added ?? 0;
                removed += entry.Record.Removed ?? 0;
                continue;
            }

            text.Append(line);
        }

        if (more > 0)
        {
            text.Append($"- and {more} more files (+{added} -{removed} lines), not named here\n");
        }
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

    private static string Prompt { get; } = LoadPrompt("DraftPrompt.md");

    private static string StashPrompt { get; } = LoadPrompt("StashDraftPrompt.md");

    private static string LoadPrompt(string name)
    {
        using var stream = typeof(DraftInputBuilder).Assembly.GetManifestResourceStream(name)
            ?? throw new InvalidOperationException("The draft prompt is not embedded.");
        using var reader = new StreamReader(stream, Encoding.UTF8);
        return reader.ReadToEnd().ReplaceLineEndings("\n").TrimEnd();
    }
}
