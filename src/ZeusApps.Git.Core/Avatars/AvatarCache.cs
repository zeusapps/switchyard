using System.Text.Json;

namespace ZeusApps.Git.Avatars;

/// <summary>What the cache knows about one person: whether there is a picture, its type, and when the answer came.</summary>
public sealed record AvatarEntry(bool HasPicture, string? ContentType, DateTimeOffset FetchedAt);

/// <summary>
/// The pictures in the data folder: <c>&lt;key&gt;.img</c> with <c>&lt;key&gt;.json</c> beside it. The key is a hash, so no email is in a file name.
/// The <c>.json</c> is written last, so a file that has none is not an answer. A damaged one is not an answer either.
/// </summary>
public sealed class AvatarCache(string folder)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public AvatarEntry? Read(string key)
    {
        try
        {
            var entry = JsonSerializer.Deserialize<AvatarEntry>(File.ReadAllText(MetaPath(key)), Json);
            if (entry is null || (entry.HasPicture && (string.IsNullOrEmpty(entry.ContentType) || !File.Exists(PicturePath(key)))))
            {
                return null;
            }

            return entry;
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException or JsonException)
        {
            return null;
        }
    }

    /// <summary>The bytes of a stored picture, or null when there is none.</summary>
    public byte[]? ReadPicture(string key)
    {
        try
        {
            return File.ReadAllBytes(PicturePath(key));
        }
        catch (Exception ex) when (ex is IOException or UnauthorizedAccessException)
        {
            return null;
        }
    }

    public void WritePicture(string key, byte[] bytes, string contentType, DateTimeOffset now)
    {
        Directory.CreateDirectory(folder);
        WriteAtomically(PicturePath(key), bytes);
        WriteMeta(key, new AvatarEntry(true, contentType, now));
    }

    public void WriteNoPicture(string key, DateTimeOffset now)
    {
        Directory.CreateDirectory(folder);
        WriteMeta(key, new AvatarEntry(false, null, now));
    }

    private void WriteMeta(string key, AvatarEntry entry) => WriteAtomically(MetaPath(key), JsonSerializer.SerializeToUtf8Bytes(entry, Json));

    private static void WriteAtomically(string path, byte[] bytes)
    {
        var temporary = $"{path}.{Guid.NewGuid():N}.tmp";
        File.WriteAllBytes(temporary, bytes);
        File.Move(temporary, path, overwrite: true);
    }

    private string PicturePath(string key) => Path.Combine(folder, key + ".img");

    private string MetaPath(string key) => Path.Combine(folder, key + ".json");
}
