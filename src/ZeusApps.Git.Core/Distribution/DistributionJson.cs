using System.Text.Json;

namespace ZeusApps.Git.Distribution;

/// <summary>Reads and writes the small JSON files of an installation. A write replaces the file as a whole.</summary>
public static class DistributionJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web) { WriteIndented = true, MaxDepth = 24 };

    public static T Read<T>(string path, int limit = 1024 * 1024)
    {
        using var stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
        if (stream.Length > limit)
        {
            throw new InvalidDataException("Metadata exceeds its size limit.");
        }

        return JsonSerializer.Deserialize<T>(stream, Options) ?? throw new InvalidDataException("Missing metadata.");
    }

    /// <summary>Writes a temporary file beside the target and renames it over the target, so a reader sees the old or the new content.</summary>
    public static void Write<T>(string path, T value)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(path))!);
        var temporary = path + "." + Guid.NewGuid().ToString("N") + ".tmp";
        try
        {
            File.WriteAllText(temporary, JsonSerializer.Serialize(value, Options));
            File.Move(temporary, path, true);
        }
        finally
        {
            if (File.Exists(temporary))
            {
                File.Delete(temporary);
            }
        }
    }
}
