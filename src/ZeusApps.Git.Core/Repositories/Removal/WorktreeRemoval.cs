using System.ComponentModel;

namespace ZeusApps.Git.Repositories;

public enum RemovalOutcome
{
    /// <summary>The folder is gone and git does not list it.</summary>
    Removed,

    /// <summary>Something would be lost that the question did not name. Nothing was removed; ask again.</summary>
    Changed,

    /// <summary>A program uses the folder or a file in it. Nothing was removed.</summary>
    InUse,

    /// <summary>The worktree cannot be removed. Nothing was removed.</summary>
    Refused,

    /// <summary>Git does not list the worktree any more, and files are left in <see cref="RemovalResult.LeftFolder"/>.</summary>
    FilesLeft,

    /// <summary>A step failed. No file of the worktree was deleted; the message says when git may have dropped a part of its entry.</summary>
    Failed,
}

/// <summary>The end of one removal. <c>Files</c> are relative to the worktree, or to <c>LeftFolder</c> when files are left.</summary>
public sealed record RemovalResult(RemovalOutcome Outcome, string? Message = null)
{
    public IReadOnlyList<string> Files { get; init; } = [];

    public IReadOnlyList<ProgramUse> Programs { get; init; } = [];

    /// <summary>What would be lost now, for <see cref="RemovalOutcome.Changed"/>.</summary>
    public RemovalRead? Read { get; init; }

    public string? LeftFolder { get; init; }

    public bool BranchDeleted { get; init; }

    /// <summary>Why the branch that was chosen for deletion is still there.</summary>
    public string? BranchMessage { get; init; }
}

/// <summary>The steps of a removal, for tests that make one fail.</summary>
public enum RemovalStep
{
    LastLook,
    Forget,
    Delete,
    DeleteBranch,
}

/// <summary>
/// Removes one worktree in the order of design decision 2. The caller holds the repository's write queue. Until the folder is renamed
/// nothing has changed; when git cannot drop its entry, the folder gets its name back. The app deletes the files itself, because git
/// follows links.
/// </summary>
public sealed class WorktreeRemoval(RepositoryFolder repository)
{
    /// <summary>The marker in the name of a folder whose removal did not end.</summary>
    public const string Marker = ".removing-";

    private const int RenameTries = 5;
    private const int EntryTries = 3;

    /// <summary>For tests: runs before each step.</summary>
    public Func<RemovalStep, string, Task>? Before { get; set; }

    public Task<RemovalRead> ReadAsync(string path, CancellationToken cancellationToken) => RemovalReader.ReadAsync(repository, path, cancellationToken);

    /// <param name="accepted">The <see cref="RemovalRead.Keys"/> of the question that the user confirmed.</param>
    /// <param name="cancellationToken">Ends the reads before anything changes; once the folder is renamed the removal runs to its end.</param>
    public async Task<RemovalResult> RemoveAsync(string path, IReadOnlySet<string> accepted, bool deleteBranch, CancellationToken cancellationToken)
    {
        var read = await ReadAsync(path, cancellationToken);
        if (read.Refusal is { } refusal)
        {
            return new(RemovalOutcome.Refused, refusal.Message);
        }

        if (!read.Keys.All(accepted.Contains))
        {
            return new(RemovalOutcome.Changed, "There is more that would be lost than the question said.") { Read = read };
        }

        if (deleteBranch && read.BranchChoice is not { CanDelete: true })
        {
            return new(RemovalOutcome.Changed, "The branch cannot be deleted any more.") { Read = read };
        }

        path = read.Path;
        using var block = await FolderReads.BlockAsync(path);
        return read.FolderGone
            ? await ForgetGoneAsync(read, deleteBranch, cancellationToken)
            : await RemoveFolderAsync(read, accepted, deleteBranch, cancellationToken);
    }

    /// <summary>For a folder that is not there, git drops only this one entry.</summary>
    private async Task<RemovalResult> ForgetGoneAsync(RemovalRead read, bool deleteBranch, CancellationToken cancellationToken)
    {
        try
        {
            if (await CheckEntryAsync(read.Path, cancellationToken) is { } busy)
            {
                return busy;
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            return NotChecked(e);
        }

        await StepAsync(RemovalStep.Forget, read.Path);
        return await ForgetAsync(read.Path) is { } problem
            ? new(RemovalOutcome.Failed, problem)
            : await DeleteBranchAsync(new(RemovalOutcome.Removed), read, deleteBranch);
    }

    private async Task<RemovalResult> RemoveFolderAsync(RemovalRead read, IReadOnlySet<string> accepted, bool deleteBranch, CancellationToken cancellationToken)
    {
        var path = read.Path;
        FolderContent content;
        FilesInUse use;
        try
        {
            // Walked again: a repository could have appeared, and ignored folders are not compared file by file.
            content = FolderTree.Walk(path, cancellationToken);
            if (RemovalReader.Blocked(content) is { } blocked)
            {
                return new(RemovalOutcome.Refused, blocked.Message);
            }

            use = FilesInUseCheck.Find(content.Files, content.Links, cancellationToken);
            if (!use.Any && await CheckEntryAsync(path, cancellationToken) is { } busy)
            {
                return busy;
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            return NotChecked(e);
        }

        if (use.Any)
        {
            return new(RemovalOutcome.InUse, "A program uses files in the folder.")
            {
                Files = [.. use.Files.Select(content.Relative)],
                Programs = use.Programs,
            };
        }

        cancellationToken.ThrowIfCancellationRequested();
        var renamed = FreeName(path);
        if (!await TryRenameAsync(path, renamed))
        {
            return new(RemovalOutcome.InUse, "A program uses the folder, for example as its current folder.");
        }

        RemovalResult? stop;
        try
        {
            stop = await LookAgainAsync(path, renamed, accepted);
            if (stop is null)
            {
                await StepAsync(RemovalStep.Forget, path);
                // A folder that came back under the old name is not the one that was checked, and git must not look at it.
                var problem = Directory.Exists(path) || File.Exists(path) ? "Something new appeared under the worktree's name." : await ForgetAsync(path);
                stop = problem is null ? null : new(RemovalOutcome.Failed, problem);
            }
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            stop = new(RemovalOutcome.Failed, e.Message);
        }

        if (stop is not null)
        {
            return await TryRenameAsync(renamed, path)
                ? stop
                : new(RemovalOutcome.Failed, $"{stop.Message} The folder could not get its name back: it is now {renamed}.");
        }

        await StepAsync(RemovalStep.Delete, renamed);
        var left = FolderTree.Delete(renamed);
        var result = left.Count == 0
            ? new RemovalResult(RemovalOutcome.Removed)
            : new RemovalResult(RemovalOutcome.FilesLeft, $"Some files could not be deleted. They are in {renamed}.")
            {
                LeftFolder = renamed,
                Files = Relative(renamed, left),
            };
        return await DeleteBranchAsync(result, read, deleteBranch);
    }

    private static RemovalResult NotChecked(Exception e) => new(RemovalOutcome.Failed, $"The folder could not be checked: {e.Message} Nothing was removed.");

    /// <summary>
    /// Asks about the files of git's own folder for this worktree. Git deletes them one by one and stops at one that is held, which
    /// leaves a broken worktree, so this comes before anything changes. A second look or two lets a read of the app itself end.
    /// </summary>
    private async Task<RemovalResult?> CheckEntryAsync(string path, CancellationToken cancellationToken)
    {
        if (repository.FindWorktreeGitFolder(path) is not { } folder)
        {
            return null;
        }

        for (var attempt = 1; ; attempt++)
        {
            var use = FilesInUseCheck.Find(FolderTree.Walk(folder, cancellationToken).Files, [], cancellationToken);
            if (!use.Any)
            {
                return null;
            }

            if (attempt == EntryTries)
            {
                var top = Path.GetDirectoryName(repository.Path)!;
                return new(RemovalOutcome.InUse, "A program uses files in git's own folder for this worktree.")
                {
                    Files = Relative(top, use.Files),
                    Programs = use.Programs,
                };
            }

            await Task.Delay(100, cancellationToken);
        }
    }

    /// <summary>
    /// Reads once more in the renamed folder, which no program knows by that name, so that nothing written meanwhile is deleted
    /// unnamed. Null when the removal may go on.
    /// </summary>
    private async Task<RemovalResult?> LookAgainAsync(string path, string renamed, IReadOnlySet<string> accepted)
    {
        await StepAsync(RemovalStep.LastLook, renamed);
        RemovalRead now;
        try
        {
            now = await RemovalReader.ReadAsync(repository, path, CancellationToken.None, renamed);
        }
        catch (GitException e)
        {
            return new(RemovalOutcome.Refused, "What would be lost could not be read: " + e.Message);
        }

        if (now.Refusal is { } refusal)
        {
            return new(RemovalOutcome.Refused, refusal.Message);
        }

        return now.FolderGone || !now.Keys.All(accepted.Contains)
            ? new(RemovalOutcome.Changed, "There is more that would be lost than the question said.") { Read = now }
            : null;
    }

    /// <summary>Deletes what is left of a removal that could not delete every file.</summary>
    public static RemovalResult DeleteLeft(string folder)
    {
        if (!Path.GetFileName(folder).Contains(Marker, StringComparison.Ordinal) || FolderTree.IsLinkFolder(folder))
        {
            return new(RemovalOutcome.Failed, "The folder is not one that a removal left behind.");
        }

        var left = FolderTree.Delete(folder);
        return left.Count == 0
            ? new(RemovalOutcome.Removed)
            : new(RemovalOutcome.FilesLeft, $"Some files could not be deleted. They are in {folder}.") { LeftFolder = folder, Files = Relative(folder, left) };
    }

    private static IReadOnlyList<string> Relative(string root, IReadOnlyList<string> paths) =>
        [.. paths.Take(20).Select(path => Path.GetRelativePath(root, path).Replace(Path.DirectorySeparatorChar, '/'))];

    private async Task<string?> ForgetAsync(string path)
    {
        var result = await repository.WriteAsync("worktree", "remove", path);
        return result.ExitCode == 0
            ? null
            : $"git: {RepositoryWriter.Message(result).TrimEnd()}\nGit may have deleted a part of its own entry for this worktree. No file of the folder was deleted.";
    }

    /// <summary>
    /// The branch is looked at again right before: it must be where the question saw it and still merged. Then <c>git branch -D</c>,
    /// because <c>-d</c> compares with the main worktree's <c>HEAD</c>; <c>-D</c> still refuses a branch that is checked out.
    /// </summary>
    private async Task<RemovalResult> DeleteBranchAsync(RemovalResult result, RemovalRead read, bool deleteBranch)
    {
        if (!deleteBranch || read.BranchChoice is not { } branch)
        {
            return result;
        }

        RemovalResult Stays(string why) => result with { BranchMessage = $"The branch {branch.Name} stays. {why}" };
        try
        {
            await StepAsync(RemovalStep.DeleteBranch, read.Path);
            var worktrees = await repository.ReadWorktreesAsync(CancellationToken.None);
            var now = await RemovalReader.ReadBranchAsync(repository, branch.Name, -1, worktrees, CancellationToken.None);
            if (now is null || now.Tip != branch.Tip)
            {
                return Stays("It moved meanwhile.");
            }

            if (!now.CanDelete)
            {
                return Stays(now.Why!);
            }

            var deleted = await repository.WriteAsync("branch", "-D", "--", branch.Name);
            return deleted.ExitCode == 0 ? result with { BranchDeleted = true } : Stays("git: " + RepositoryWriter.Message(deleted));
        }
        catch (Exception e) when (e is IOException or Win32Exception or GitException)
        {
            // The worktree is gone all the same.
            return Stays(e.Message);
        }
    }

    private static string FreeName(string path)
    {
        for (var number = 1; ; number++)
        {
            var name = path + Marker + number;
            if (!Directory.Exists(name) && !File.Exists(name))
            {
                return name;
            }
        }
    }

    /// <summary>A few tries: Windows holds a program that has just ended, such as git, for a moment.</summary>
    private static async Task<bool> TryRenameAsync(string from, string to)
    {
        for (var attempt = 1; ; attempt++)
        {
            try
            {
                Directory.Move(FolderTree.Extended(from), FolderTree.Extended(to));
                return true;
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            {
                if (attempt == RenameTries)
                {
                    return false;
                }

                await Task.Delay(100);
            }
        }
    }

    private Task StepAsync(RemovalStep step, string folder) => Before?.Invoke(step, folder) ?? Task.CompletedTask;
}
