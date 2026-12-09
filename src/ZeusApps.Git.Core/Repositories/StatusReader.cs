namespace ZeusApps.Git.Repositories;

/// <summary>Files with uncommitted changes. Untracked files count as added, renames as modified.</summary>
public sealed record StatusCounts(int Modified, int Added, int Deleted)
{
    public bool HasChanges => Modified + Added + Deleted > 0;
}

public static class StatusReader
{
    public static async Task<StatusCounts> ReadAsync(GitClient git, RepositoryLocation location, CancellationToken cancellationToken = default)
    {
        var result = await git.RunCheckedAsync(location.TopFolder, GitCommands.Status, cancellationToken);
        return Parse(result.StandardOutputText);
    }

    internal static StatusCounts Parse(string text)
    {
        int modified = 0, added = 0, deleted = 0;
        var fields = text.Split('\0');
        for (var i = 0; i < fields.Length; i++)
        {
            var field = fields[i];
            if (field.Length == 0)
            {
                continue;
            }

            switch (field[0])
            {
                case '?':
                    added++;
                    break;
                case '1' or '2' when field.Length >= 4:
                    var x = field[2];
                    var y = field[3];
                    if (x == 'D' || y == 'D')
                    {
                        deleted++;
                    }
                    else if (x == 'A' || y == 'A')
                    {
                        added++;
                    }
                    else
                    {
                        modified++;
                    }

                    if (field[0] == '2')
                    {
                        i++; // The original path of a rename or copy is a field of its own.
                    }

                    break;
                case 'u':
                    modified++;
                    break;
            }
        }

        return new StatusCounts(modified, added, deleted);
    }
}
