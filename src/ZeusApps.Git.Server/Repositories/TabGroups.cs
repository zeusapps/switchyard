using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Server.Repositories;

/// <summary>A tab as grouping sees it: its top folder, once known its repository, and the names that the user gave the two.</summary>
internal sealed record TabPlace(string Path, TabRepository? Repository, string? GivenName = null, string? GivenProjectName = null)
{
    public bool IsMain => Repository is not null && RepositoryPath.AreSame(Path, Repository.MainWorktree);

    /// <summary>A worktree other than the main one.</summary>
    public bool IsLinked => Repository is not null && !IsMain;
}

/// <summary>
/// <c>Group</c> and <c>GroupName</c> are null for a plain tab, whose short name is its folder name or its project's given name.
/// <c>Renamed</c> says that the user gave the short name.
/// </summary>
internal sealed record TabLabel(string? Group, string? GroupName, string ShortName, bool IsMain, bool Renamed = false);

/// <summary>Which tabs form a group, how they are named and in what order they stand. No file system or git work.</summary>
internal static class TabGroups
{
    public const string MainName = "Main";

    private const string Separators = "-_.";

    /// <summary>The tabs of a repository stand together where its first one stood, Main first and the others in their order.</summary>
    public static List<T> Order<T>(IEnumerable<T> tabs, Func<T, TabPlace> place) where T : notnull =>
        [.. tabs
            .Select(tab => (Tab: tab, Place: place(tab)))
            .GroupBy(entry => Key(entry.Place) is { } key ? (object)key : entry.Tab)
            .SelectMany(group => group.OrderByDescending(entry => entry.Place.IsMain))
            .Select(entry => entry.Tab)];

    /// <summary>The label of each tab, in the order given.</summary>
    public static IReadOnlyList<TabLabel> Label(IReadOnlyList<TabPlace> tabs)
    {
        // A plain tab carries the project's name.
        var labels = tabs.Select(tab => new TabLabel(null, null, tab.GivenProjectName ?? FolderName(tab.Path), tab.IsMain, tab.GivenProjectName is not null)).ToArray();
        foreach (var group in Enumerable.Range(0, tabs.Count).Where(i => Key(tabs[i]) is not null).GroupBy(i => Key(tabs[i])!))
        {
            var members = group.ToArray();

            // A repository whose only tab is its main worktree stays a plain tab.
            if (members.Length == 1 && tabs[members[0]].IsMain)
            {
                continue;
            }

            var named = members.FirstOrDefault(i => tabs[i].IsMain, members[0]);
            var project = ProjectName(tabs[named].Repository!);
            var names = ShortNames([.. members.Select(i => tabs[i])], project);
            var shown = tabs[named].GivenProjectName ?? project;
            for (var n = 0; n < members.Length; n++)
            {
                var member = tabs[members[n]];
                labels[members[n]] = new TabLabel(group.Key, shown, member.GivenName ?? names[n], member.IsMain, member.GivenName is not null);
            }
        }

        return labels;
    }

    /// <summary>
    /// The short names of one group. Names that are the same, ignoring case, give way to the full folder name, and to the parent
    /// folder with it when those are the same too. A tab with a given name takes no part; its place here is not used.
    /// </summary>
    private static string[] ShortNames(TabPlace[] members, string project)
    {
        var levels = new int[members.Length];
        while (true)
        {
            var names = members.Select((member, i) => levels[i] switch
            {
                0 => member.IsMain ? MainName : Cut(FolderName(member.Path), project),
                1 => FolderName(member.Path),
                _ => ParentName(member.Path) + "/" + FolderName(member.Path),
            }).ToArray();
            var raise = Enumerable.Range(0, members.Length)
                .Where(i => levels[i] < 2 && members[i].GivenName is null
                    && names.Where((name, other) => members[other].GivenName is null && string.Equals(name, names[i], StringComparison.OrdinalIgnoreCase)).Count() > 1)
                .ToArray();
            if (raise.Length == 0)
            {
                return names;
            }

            foreach (var i in raise)
            {
                levels[i]++;
            }
        }
    }

    /// <summary>The folder name without a leading project name and the separator after it.</summary>
    private static string Cut(string folder, string project) =>
        folder.Length > project.Length + 1 && folder.StartsWith(project, StringComparison.OrdinalIgnoreCase) && Separators.Contains(folder[project.Length])
            ? folder[(project.Length + 1)..]
            : folder;

    /// <summary>The main worktree's folder name. A bare repository loses its <c>.git</c> ending, and one named just <c>.git</c> takes its parent's name.</summary>
    public static string ProjectName(TabRepository repository)
    {
        var name = FolderName(repository.MainWorktree);
        if (!RepositoryPath.AreSame(repository.MainWorktree, repository.CommonFolder) || !name.EndsWith(".git", StringComparison.OrdinalIgnoreCase))
        {
            return name;
        }

        return name.Length > 4 ? name[..^4] : ParentName(repository.MainWorktree);
    }

    /// <summary>One key for one repository, in the file system's case rule.</summary>
    private static string? Key(TabPlace tab)
    {
        if (tab.Repository is not { } repository)
        {
            return null;
        }

        var folder = RepositoryPath.Normalize(repository.CommonFolder);
        return RepositoryPath.Comparer.Equals("a", "A") ? folder.ToUpperInvariant() : folder;
    }

    public static string FolderName(string path)
    {
        var trimmed = Path.TrimEndingDirectorySeparator(path);
        return Path.GetFileName(trimmed) is { Length: > 0 } name ? name : trimmed;
    }

    public static string ParentName(string path) =>
        Path.GetDirectoryName(Path.TrimEndingDirectorySeparator(path)) is { } parent ? Path.GetFileName(Path.TrimEndingDirectorySeparator(parent)) : string.Empty;
}
