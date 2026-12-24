using System.Collections.Concurrent;
using System.ComponentModel;
using Microsoft.Extensions.Logging;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>At most the first names of a list, and how many there are.</summary>
internal sealed record NamedDto(int Count, IReadOnlyList<string> Names);

internal sealed record LostCommitDto(string Hash, string Subject);

internal sealed record LostCommitsDto(int Count, IReadOnlyList<LostCommitDto> Items);

internal sealed record RefusalDto(string Message);

internal sealed record BranchChoiceDto(string Name, bool CanDelete, string? Why);

/// <summary>
/// The question before a removal. <c>Token</c> goes back with the confirmation: what was shown under it is what may be lost.
/// <c>LosesWork</c> is false when only ignored folders would go.
/// </summary>
internal sealed record RemovalQuestionDto(
    string Token,
    string Path,
    string? Branch,
    bool FolderGone,
    bool LosesWork,
    bool IndexUnread,
    RefusalDto? Refusal,
    NamedDto Changes,
    NamedDto IgnoredFiles,
    NamedDto IgnoredFolders,
    LostCommitsDto Commits,
    string? Operation,
    NamedDto Links,
    BranchChoiceDto? BranchChoice);

internal sealed record RemovalItemRequest(string? Path, string? Token, bool? DeleteBranch);

internal sealed record RemovalRequest(RemovalItemRequest[]? Items);

internal sealed record ProgramDto(string Name, int ProcessId);

/// <summary>Files that a removal left; <c>Id</c> is for Try again.</summary>
internal sealed record LeftoverDto(string Id, string Folder);

/// <summary><c>Outcome</c> is <c>removed</c>, <c>changed</c>, <c>inUse</c>, <c>refused</c>, <c>filesLeft</c> or <c>failed</c>.</summary>
internal sealed record RemovalResultDto(
    string Path,
    string Outcome,
    string? Message,
    IReadOnlyList<string> Files,
    IReadOnlyList<ProgramDto> Programs,
    RemovalQuestionDto? Question,
    LeftoverDto? Left,
    bool BranchDeleted,
    string? BranchMessage);

internal sealed record RemovalResultsDto(IReadOnlyList<RemovalResultDto> Results);

internal sealed record FinishedWorktreeDto(string Path, string? Branch, string Reason, RemovalQuestionDto Question);

internal sealed record FinishedWorktreesDto(IReadOnlyList<FinishedWorktreeDto> Worktrees);

/// <summary>
/// The removal of worktrees (step 9a): the question, the removal in the repository's write queue with the worktree's own tab paused,
/// and what is left to delete. A path from the interface is only ever matched against git's own list.
/// </summary>
internal sealed class RemovalManager(RepositoryManager repositories, ILogger<RemovalManager> log)
{
    private const int Shown = 20;
    private const int ReadsAtOnce = 4;

    private sealed record Question(string Repository, string Path, IReadOnlySet<string> Keys);

    private sealed record Leftover(string Path, string Folder);

    private readonly ConcurrentDictionary<string, Question> questions = new();
    private readonly ConcurrentDictionary<string, Leftover> leftovers = new();

    public static string Name(FinishedReason reason) => reason switch
    {
        FinishedReason.FolderGone => "folderGone",
        FinishedReason.Merged => "merged",
        _ => "upstreamGone",
    };

    public async Task<RemovalQuestionDto> AskAsync(RepositoryTab tab, string path, CancellationToken cancellationToken)
    {
        var repository = await OpenAsync(tab, cancellationToken);
        return Ask(repository, await new WorktreeRemoval(repository).ReadAsync(path, cancellationToken));
    }

    /// <summary>The worktrees that look finished, each with its question.</summary>
    public async Task<IReadOnlyList<FinishedWorktreeDto>> ReadFinishedAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        var repository = await OpenAsync(tab, cancellationToken);
        var worktrees = await repository.ReadWorktreesAsync(cancellationToken);
        var references = await ReferenceReader.ReadAsync(repository.Git, repository.Location, cancellationToken);
        var finished = await FinishedWorktrees.ReadAsync(repository, worktrees, references, cancellationToken);
        var removal = new WorktreeRemoval(repository);
        using var slots = new SemaphoreSlim(ReadsAtOnce);
        // A few at a time, and listed in git's order whatever ends first.
        return await Task.WhenAll(worktrees.Where(entry => finished.ContainsKey(entry.Path)).Select(async entry =>
        {
            await slots.WaitAsync(cancellationToken);
            try
            {
                RemovalRead read;
                try
                {
                    read = await removal.ReadAsync(entry.Path, cancellationToken);
                }
                catch (Exception e) when (e is GitException or IOException or UnauthorizedAccessException)
                {
                    // One worktree that cannot be read does not hide the others.
                    read = new(entry.Path, entry.Branch, false, new(e.Message), [], [], [], [], null, [], null);
                }

                return new FinishedWorktreeDto(entry.Path, entry.Branch, Name(finished[entry.Path]), Ask(repository, read));
            }
            finally
            {
                slots.Release();
            }
        }));
    }

    /// <summary>The marks of the sidebar. A failure leaves the worktrees without marks and the sidebar as it is.</summary>
    public async Task<IReadOnlyDictionary<string, FinishedReason>> ReadMarksAsync(
        RepositoryTab tab, IReadOnlyList<WorktreeEntry> worktrees, ReferenceSet references, CancellationToken cancellationToken)
    {
        try
        {
            // The sidebar is read through the tab's open repository, so its git client serves the marks too.
            return worktrees.Count < 2 || tab.Repository is not { } open
                ? new Dictionary<string, FinishedReason>()
                : await FinishedWorktrees.ReadAsync(new RepositoryFolder(open.Git, open.Location.CommonFolder), worktrees, references, cancellationToken);
        }
        catch (GitException e)
        {
            GitFailureLog.Read(log, tab.Id, e);
            return new Dictionary<string, FinishedReason>();
        }
        catch (Exception e) when (e is Win32Exception or IOException or UnauthorizedAccessException)
        {
            GitFailureLog.Unreachable(log, tab.Id, e);
            return new Dictionary<string, FinishedReason>();
        }
    }

    /// <summary>Removes the worktrees one after the other, each with all checks. One that cannot go does not stop the others.</summary>
    public async Task<IReadOnlyList<RemovalResultDto>> RemoveAsync(RepositoryTab of, IReadOnlyList<RemovalItemRequest> items, CancellationToken cancellationToken)
    {
        var repository = await OpenAsync(of, cancellationToken);
        var results = new List<RemovalResultDto>();
        foreach (var item in items)
        {
            results.Add(await RemoveOneAsync(repository, item, cancellationToken));
        }

        return results;
    }

    /// <summary>Try again, for the files that a removal left. Null for an unknown ID.</summary>
    public RemovalResultDto? DeleteLeftover(string id)
    {
        if (!leftovers.TryGetValue(id, out var leftover))
        {
            return null;
        }

        var result = WorktreeRemoval.DeleteLeft(leftover.Folder);
        if (result.Outcome == RemovalOutcome.Removed)
        {
            leftovers.TryRemove(id, out _);
        }

        return ToDto(leftover.Path, result, null, result.Outcome == RemovalOutcome.FilesLeft ? new(id, leftover.Folder) : null);
    }

    private async Task<RemovalResultDto> RemoveOneAsync(RepositoryFolder repository, RemovalItemRequest item, CancellationToken cancellationToken)
    {
        var path = RepositoryPath.Normalize(item.Path!);
        var queue = WriteQueue.For(repository.Path);
        await queue.WaitAsync(cancellationToken);
        try
        {
            var tabs = repositories.Tabs;
            var own = tabs.Where(tab => RepositoryPath.AreSame(tab.Path, path)).ToList();
            var others = tabs.Where(tab => !own.Contains(tab) && RepositoryPath.AreSame(tab.Home?.CommonFolder, repository.Path)).ToList();
            var held = new List<(RepositoryTab Tab, IDisposable Lock)>();
            var gone = false;
            try
            {
                // As a write of the app does: their checks wait, and afterwards say that the change was the app's own.
                foreach (var tab in others)
                {
                    if (tab.Repository is { } open)
                    {
                        held.Add((tab, await open.WaitForWritesAsync(cancellationToken)));
                    }
                }

                foreach (var tab in own)
                {
                    await tab.PauseForRemovalAsync();
                }

                var removal = new WorktreeRemoval(repository);
                RemovalResult result;
                // An unknown or old token accepts nothing, so the user is asked again.
                var accepted = item.Token is { } token && questions.TryGetValue(token, out var question)
                    && RepositoryPath.AreSame(question.Repository, repository.Path) && RepositoryPath.AreSame(question.Path, path)
                        ? question.Keys
                        : null;
                if (accepted is null)
                {
                    var read = await removal.ReadAsync(path, cancellationToken);
                    result = read.Refusal is { } refusal
                        ? new(RemovalOutcome.Refused, refusal.Message)
                        : new(RemovalOutcome.Changed, "Look at what would be lost again.") { Read = read };
                }
                else
                {
                    result = await removal.RemoveAsync(path, accepted, item.DeleteBranch ?? false, cancellationToken);
                }

                gone = result.Outcome is RemovalOutcome.Removed or RemovalOutcome.FilesLeft;
                LeftoverDto? left = null;
                if (result.LeftFolder is { } folder)
                {
                    left = new(Guid.NewGuid().ToString("N"), folder);
                    leftovers[left.Id] = new(path, folder);
                }

                log.LogInformation("Removal of a worktree ended: {Outcome}", result.Outcome);
                return ToDto(path, result, result.Read is { } now ? Ask(repository, now) : null, left);
            }
            catch (Exception e) when (e is GitException or Win32Exception or IOException or UnauthorizedAccessException)
            {
                if (e is GitException failure)
                {
                    GitFailureLog.Write(log, of(own), failure);
                }
                else
                {
                    GitFailureLog.Unreachable(log, of(own), e);
                }

                return ToDto(path, new(RemovalOutcome.Failed, e.Message), null, null);
            }
            finally
            {
                if (gone)
                {
                    foreach (var token in questions.Where(pair => RepositoryPath.AreSame(pair.Value.Path, path)).Select(pair => pair.Key).ToList())
                    {
                        questions.TryRemove(token, out _);
                    }

                    await repositories.CloseAsync([.. own.Select(tab => tab.Id)]);
                }
                else
                {
                    own.ForEach(tab => tab.ResumeAfterRemoval());
                }

                foreach (var (tab, tabLock) in held)
                {
                    try
                    {
                        await tab.CheckAfterOwnWriteAsync();
                    }
                    finally
                    {
                        tabLock.Dispose();
                    }
                }
            }
        }
        finally
        {
            queue.Release();
        }

        static string of(List<RepositoryTab> tabs) => tabs.Count > 0 ? tabs[0].Id : "(removal)";
    }

    /// <exception cref="WriteRefusedException">The tab's repository is not known or cannot be reached.</exception>
    private async Task<RepositoryFolder> OpenAsync(RepositoryTab tab, CancellationToken cancellationToken)
    {
        if (tab.Home is not { } home || !File.Exists(System.IO.Path.Combine(home.CommonFolder, "HEAD")))
        {
            throw new WriteRefusedException("The repository of this tab is not known.");
        }

        var client = await repositories.CreateClientAsync(cancellationToken) ?? throw new WriteRefusedException("git was not found.");
        return new RepositoryFolder(client, home.CommonFolder);
    }

    /// <summary>Keeps what the question names, and replaces an earlier question for the same worktree.</summary>
    private RemovalQuestionDto Ask(RepositoryFolder repository, RemovalRead read)
    {
        foreach (var old in questions.Where(pair => RepositoryPath.AreSame(pair.Value.Path, read.Path)).Select(pair => pair.Key).ToList())
        {
            questions.TryRemove(old, out _);
        }

        var token = Guid.NewGuid().ToString("N");
        questions[token] = new(repository.Path, read.Path, read.Keys.ToHashSet(StringComparer.Ordinal));
        return new(
            token,
            read.Path,
            read.Branch,
            read.FolderGone,
            read.LosesWork,
            read.IndexUnread,
            read.Refusal is { } refusal ? new(refusal.Message) : null,
            Names(read.Changes),
            Names(read.IgnoredFiles),
            Names(read.IgnoredFolders),
            new(read.Commits.Count, [.. read.Commits.Take(Shown).Select(commit => new LostCommitDto(commit.Hash, commit.Subject))]),
            read.Operation,
            Names(read.Links),
            read.BranchChoice is { } branch ? new(branch.Name, branch.CanDelete, branch.Why) : null);
    }

    private static NamedDto Names(IReadOnlyList<string> names) => new(names.Count, [.. names.Take(Shown)]);

    private static RemovalResultDto ToDto(string path, RemovalResult result, RemovalQuestionDto? question, LeftoverDto? left) => new(
        path,
        result.Outcome switch
        {
            RemovalOutcome.Removed => "removed",
            RemovalOutcome.Changed => "changed",
            RemovalOutcome.InUse => "inUse",
            RemovalOutcome.Refused => "refused",
            RemovalOutcome.FilesLeft => "filesLeft",
            _ => "failed",
        },
        result.Message,
        result.Files,
        [.. result.Programs.Select(program => new ProgramDto(program.Name, program.ProcessId))],
        question,
        left,
        result.BranchDeleted,
        result.BranchMessage);
}
