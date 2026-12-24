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

    /// <summary>A step failed and nothing was removed.</summary>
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
    EndReads,
    CheckFiles,
    Rename,
    Forget,
    Delete,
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
        await StepAsync(RemovalStep.EndReads, path);
        using var block = await FolderReads.BlockAsync(path);
        return read.FolderGone
            ? await ForgetGoneAsync(read, deleteBranch)
            : await RemoveFolderAsync(read, deleteBranch, cancellationToken);
    }

    /// <summary>For a folder that is not there, git drops only this one entry.</summary>
    private async Task<RemovalResult> ForgetGoneAsync(RemovalRead read, bool deleteBranch)
    {
        await StepAsync(RemovalStep.Forget, read.Path);
        return await ForgetAsync(read.Path) is { } problem
            ? new(RemovalOutcome.Failed, problem)
            : await DeleteBranchAsync(new(RemovalOutcome.Removed), read, deleteBranch);
    }

    private async Task<RemovalResult> RemoveFolderAsync(RemovalRead read, bool deleteBranch, CancellationToken cancellationToken)
    {
        var path = read.Path;
        await StepAsync(RemovalStep.CheckFiles, path);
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
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            return new(RemovalOutcome.Failed, "The folder could not be checked: " + e.Message);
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
        await StepAsync(RemovalStep.Rename, path);
        var renamed = FreeName(path);
        if (!await TryRenameAsync(path, renamed))
        {
            return new(RemovalOutcome.InUse, "A program uses the folder, for example as its current folder.");
        }

        string? problem;
        try
        {
            await StepAsync(RemovalStep.Forget, path);
            // A folder that came back under the old name is not the one that was checked, and git must not look at it.
            problem = Directory.Exists(path) || File.Exists(path) ? "Something new appeared under the worktree's name." : await ForgetAsync(path);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or Win32Exception)
        {
            problem = e.Message;
        }

        if (problem is not null)
        {
            return await TryRenameAsync(renamed, path)
                ? new(RemovalOutcome.Failed, problem)
                : new(RemovalOutcome.Failed, $"{problem} The folder could not get its name back: it is now {renamed}.");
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
        return result.ExitCode == 0 ? null : RepositoryWriter.Message(result);
    }

    /// <summary>Git's own delete: it refuses a branch that it does not find merged, and nothing is forced.</summary>
    private async Task<RemovalResult> DeleteBranchAsync(RemovalResult result, RemovalRead read, bool deleteBranch)
    {
        if (!deleteBranch || read.BranchChoice is not { } branch)
        {
            return result;
        }

        try
        {
            if (await repository.ResolveAsync("refs/heads/" + branch.Name, CancellationToken.None) != branch.Tip)
            {
                return result with { BranchMessage = $"The branch {branch.Name} moved and stays." };
            }

            var deleted = await repository.WriteAsync("branch", "-d", "--", branch.Name);
            return deleted.ExitCode == 0
                ? result with { BranchDeleted = true }
                : result with { BranchMessage = $"The branch {branch.Name} stays. git: {RepositoryWriter.Message(deleted)}" };
        }
        catch (Exception e) when (e is IOException or Win32Exception)
        {
            // The worktree is gone all the same.
            return result with { BranchMessage = $"The branch {branch.Name} stays. {e.Message}" };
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
