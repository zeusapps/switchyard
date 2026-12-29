using System.Text;
using System.Text.Encodings.Web;
using System.Text.Json;

namespace ZeusApps.Git;

/// <summary>
/// A command of the key file with its keys; no key means that the command has none. <c>Group</c> is the heading under which a new file
/// lists it, and is not part of what is read.
/// </summary>
public sealed record KeyFileEntry(string Command, IReadOnlyList<string> Keys, string? Group = null);

/// <summary>What the key file says, and what is wrong with it, one sentence each.</summary>
public sealed record KeyFileContent(IReadOnlyList<KeyFileEntry> Entries, IReadOnlyList<string> Faults)
{
    public static KeyFileContent Empty { get; } = new([], []);
}

/// <summary>
/// The user's key file, <c>keymap.json</c> in the data folder: one object whose names are command ids and whose values are a key, or a
/// list of keys, and <c>""</c> for none. Which commands and keys there are is the interface's knowledge, so only the form is checked
/// here. A new file lists every command as a comment, so it changes nothing until the user takes a comment sign away, and a later
/// change of a default still reaches every other command. The file is the user's: it is written once, when there is none, and never
/// changed.
/// </summary>
public static class KeyFile
{
    private const int MaximumBytes = 256 * 1024;

    private static readonly JsonDocumentOptions Lenient = new() { CommentHandling = JsonCommentHandling.Skip, AllowTrailingCommas = true };

    private static readonly JsonSerializerOptions Written = new() { Encoder = JavaScriptEncoder.UnsafeRelaxedJsonEscaping };

    /// <summary>Reads the file. Without one there are no entries and no faults.</summary>
    public static KeyFileContent Read(string path)
    {
        string text;
        try
        {
            if (!File.Exists(path))
            {
                return KeyFileContent.Empty;
            }

            if (new FileInfo(path).Length > MaximumBytes)
            {
                return Unusable("is too large");
            }

            // Reading as text leaves out a byte order mark, which some editors write.
            text = File.ReadAllText(path);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException)
        {
            return Unusable("could not be read");
        }

        try
        {
            using var document = JsonDocument.Parse(text, Lenient);
            if (document.RootElement.ValueKind != JsonValueKind.Object)
            {
                return Unusable("is not an object of commands and keys");
            }

            var entries = new List<KeyFileEntry>();
            var faults = new List<string>();
            var named = new HashSet<string>(StringComparer.Ordinal);
            foreach (var entry in document.RootElement.EnumerateObject())
            {
                if (!named.Add(entry.Name))
                {
                    faults.Add($"{entry.Name}: it is named twice; the first entry counts.");
                }
                else if (KeysOf(entry.Value) is { } keys)
                {
                    entries.Add(new KeyFileEntry(entry.Name, keys));
                }
                else
                {
                    faults.Add($"{entry.Name}: the key must be a text or a list of texts.");
                }
            }

            return new KeyFileContent(entries, faults);
        }
        catch (JsonException e)
        {
            return Unusable($"is not valid JSON (line {(e.LineNumber ?? 0) + 1})");
        }
    }

    /// <summary>Makes a new file that lists these commands and keys as comments. A file that exists is left as it is.</summary>
    /// <returns>Whether the file was made.</returns>
    public static bool Create(string path, IEnumerable<KeyFileEntry> entries)
    {
        if (File.Exists(path))
        {
            return false;
        }

        var text = new StringBuilder("""
            // Your own keys for Switchyard.
            // To change a key, take the comment sign (//) away from its line and change the key.
            // An empty text ("") removes a key. Save the file, then run "Reload key map".
            {

            """.ReplaceLineEndings("\n"));
        string? group = null;
        foreach (var entry in entries)
        {
            if (entry.Group != group)
            {
                group = entry.Group;
                text.Append("\n  // ").Append(string.Concat((group ?? string.Empty).Where(c => !char.IsControl(c)))).Append('\n');
            }

            var keys = entry.Keys.Count switch
            {
                0 => "\"\"",
                1 => Quoted(entry.Keys[0]),
                _ => $"[{string.Join(", ", entry.Keys.Select(Quoted))}]",
            };
            // The comma at the end is allowed, so that any line can be taken in by itself.
            text.Append("  // ").Append(Quoted(entry.Command)).Append(": ").Append(keys).Append(",\n");
        }

        text.Append("}\n");

        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        var temporary = $"{path}.{Environment.ProcessId}.tmp";
        File.WriteAllText(temporary, text.ToString());
        try
        {
            // Without overwrite: a file that appeared meanwhile stays.
            File.Move(temporary, path);
            return true;
        }
        catch (IOException) when (File.Exists(path))
        {
            File.Delete(temporary);
            return false;
        }
    }

    // A key such as Mod+` is written as it is, so that the user can read and edit it.
    private static string Quoted(string value) => JsonSerializer.Serialize(value, Written);

    private static KeyFileContent Unusable(string what) => new([], [$"The file {what}, so the default keys apply."]);

    private static List<string>? KeysOf(JsonElement value)
    {
        if (value.ValueKind == JsonValueKind.String)
        {
            return value.GetString() is { Length: > 0 } key ? [key] : [];
        }

        return value.ValueKind == JsonValueKind.Array && value.EnumerateArray().All(item => item.ValueKind == JsonValueKind.String)
            ? [.. value.EnumerateArray().Select(item => item.GetString()!).Where(key => key.Length > 0)]
            : null;
    }
}
