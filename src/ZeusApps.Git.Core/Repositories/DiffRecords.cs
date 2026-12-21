namespace ZeusApps.Git.Repositories;

/// <summary>One file of <c>git diff --raw --numstat -z</c>: the raw entry joined with its line counts.</summary>
internal sealed record DiffRecord(
    char Status,
    int Score,
    string OldMode,
    string NewMode,
    string OldId,
    string NewId,
    string Path,
    string? OldPath,
    int? Added,
    int? Removed,
    bool IsBinary)
{
    public const string NoMode = "000000";

    public const string SymbolicLink = "120000";

    public const string Submodule = "160000";

    public bool OldIsMissing => OldMode == NoMode;

    public bool NewIsMissing => NewMode == NoMode;
}

internal static class DiffRecordParser
{
    /// <summary>
    /// Parses the raw entries and then the numstat entries that git prints for the same files in the same order. Without numstat
    /// entries the counts stay null.
    /// </summary>
    public static List<DiffRecord> Parse(string text)
    {
        var tokens = text.Split('\0');
        var raw = new List<DiffRecord>();
        var i = 0;
        while (i < tokens.Length && tokens[i].StartsWith(':'))
        {
            var head = tokens[i++].Substring(1).Split(' ');
            if (head.Length < 5 || i >= tokens.Length)
            {
                throw new GitException("git gave an unexpected answer for the changed files.", 0, "diff");
            }

            var status = head[4][0];
            var path = tokens[i++];
            string? oldPath = null;
            if (status is 'R' or 'C')
            {
                oldPath = path;
                path = tokens[i++];
            }

            var score = head[4].Length > 1 && int.TryParse(head[4].AsSpan(1), out var parsed) ? parsed : 0;
            raw.Add(new DiffRecord(status, score, head[0], head[1], head[2], head[3], path, oldPath, null, null, false));
        }

        var numstat = new List<(int? Added, int? Removed, bool Binary)>();
        while (i < tokens.Length && tokens[i].Length > 0)
        {
            var fields = tokens[i++].Split('\t', 3);
            if (fields.Length < 3)
            {
                throw new GitException("git gave an unexpected answer for the changed files.", 0, "diff");
            }

            if (fields[2].Length == 0)
            {
                i += 2; // A rename or copy gives its two paths as fields of their own.
            }

            numstat.Add(fields[0] == "-" ? (null, null, true) : (int.Parse(fields[0]), int.Parse(fields[1]), false));
        }

        if (numstat.Count == raw.Count)
        {
            for (var n = 0; n < raw.Count; n++)
            {
                raw[n] = raw[n] with { Added = numstat[n].Added, Removed = numstat[n].Removed, IsBinary = numstat[n].Binary };
            }
        }

        return raw;
    }
}
