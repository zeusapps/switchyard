namespace ZeusApps.Git.Repositories;

/// <summary>
/// A private copy of the index for the reads that compare with the working tree. <c>git diff</c> refreshes the index when a
/// file's time differs and writes it back, whatever <c>GIT_OPTIONAL_LOCKS</c> says (git 2.51), and a write could replace a
/// staging that another program made a moment ago. Pointing git at a copy lets it do its refresh there and leaves the
/// repository's index alone. A missing index is an empty one, as for git itself.
/// </summary>
internal sealed class IndexCopy : IDisposable
{
    private readonly string path;

    private IndexCopy(string path)
    {
        this.path = path;
        Environment = new Dictionary<string, string> { ["GIT_INDEX_FILE"] = path };
    }

    /// <summary>The variable that makes git use the copy.</summary>
    public IReadOnlyDictionary<string, string> Environment { get; }

    public static IndexCopy Create(RepositoryLocation location)
    {
        var copy = new IndexCopy(Path.Combine(Path.GetTempPath(), "switchyard-index-" + Guid.NewGuid().ToString("N")));
        try
        {
            File.Copy(Path.Combine(location.GitFolder, "index"), copy.path, overwrite: true);
        }
        catch (Exception e) when (e is FileNotFoundException or DirectoryNotFoundException)
        {
            // No index yet: git reads a missing file as an empty index.
        }

        return copy;
    }

    public void Dispose()
    {
        foreach (var file in new[] { path, path + ".lock" })
        {
            try
            {
                File.Delete(file);
            }
            catch (IOException)
            {
                // A leftover temporary file does no harm.
            }
        }
    }
}
