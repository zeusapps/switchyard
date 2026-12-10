using System.Globalization;
using System.Text;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Reads the output of the history log (decision 3) as it arrives, in chunks of any size, and builds the rows without ever
/// holding the whole output. Fields are decoded from UTF-8 bytes; the separators (NUL, 0x1f and the space between parents)
/// never occur inside a multi-byte sequence, so a record is cut at them before decoding. Hashes are one string each for the
/// whole read, shared between a row and every row that has it as a parent, and author names and emails are shared too.
/// </summary>
internal sealed class CommitStreamParser
{
    private const byte Separator = (byte)GitCommands.FieldSeparator;

    // The decoding buffer grows for a very long body; it goes back to its small size after the record.
    private const int KeptCharacters = 1 << 16;

    private readonly List<GraphRow> rows = [];
    private readonly HashSet<string> hashes = new(StringComparer.Ordinal);
    private readonly HashSet<string> names = new(StringComparer.Ordinal);
    private readonly HashSet<string> emails = new(StringComparer.Ordinal);
    private readonly HashSet<string>.AlternateLookup<ReadOnlySpan<char>> hashLookup;
    private readonly HashSet<string>.AlternateLookup<ReadOnlySpan<char>> nameLookup;
    private readonly HashSet<string>.AlternateLookup<ReadOnlySpan<char>> emailLookup;
    private byte[] pending = new byte[1 << 16];
    private int pendingLength;
    private char[] characters = new char[1 << 10];

    public CommitStreamParser()
    {
        hashLookup = hashes.GetAlternateLookup<ReadOnlySpan<char>>();
        nameLookup = names.GetAlternateLookup<ReadOnlySpan<char>>();
        emailLookup = emails.GetAlternateLookup<ReadOnlySpan<char>>();
    }

    /// <summary>Takes the next bytes of the output. A record that is not complete yet waits for the next chunk.</summary>
    public void Feed(ReadOnlySpan<byte> chunk)
    {
        ReadOnlySpan<byte> data;
        if (pendingLength == 0)
        {
            data = chunk;
        }
        else
        {
            Reserve(pendingLength + chunk.Length);
            chunk.CopyTo(pending.AsSpan(pendingLength));
            pendingLength += chunk.Length;
            data = pending.AsSpan(0, pendingLength);
        }

        var consumed = 0;
        while (data[consumed..].IndexOf((byte)0) is var end and >= 0)
        {
            ParseRecord(data.Slice(consumed, end));
            consumed += end + 1;
        }

        var rest = data[consumed..];
        Reserve(rest.Length);
        rest.CopyTo(pending);
        pendingLength = rest.Length;
    }

    /// <summary>Ends the output: a last record without a terminator counts. Returns the rows in the order they came.</summary>
    public List<GraphRow> Complete()
    {
        if (pendingLength > 0)
        {
            ParseRecord(pending.AsSpan(0, pendingLength));
            pendingLength = 0;
        }

        return rows;
    }

    private void Reserve(int length)
    {
        if (pending.Length >= length)
        {
            return;
        }

        var bigger = new byte[Math.Max(length, pending.Length * 2)];
        pending.AsSpan(0, pendingLength).CopyTo(bigger);
        pending = bigger;
    }

    private void ParseRecord(ReadOnlySpan<byte> record)
    {
        record = record.TrimStart((byte)'\n');

        // Seven separators give eight fields; the body is the last one.
        Span<Range> fields = stackalloc Range[8];
        var count = 0;
        var start = 0;
        while (count < 7)
        {
            var next = record[start..].IndexOf(Separator);
            if (next < 0)
            {
                break;
            }

            fields[count++] = start..(start + next);
            start += next + 1;
        }

        if (count < 7)
        {
            return;
        }

        var bodyLength = record[start..].IndexOf(Separator);
        fields[7] = start..(bodyLength < 0 ? record.Length : start + bodyLength);

        rows.Add(new GraphRow(
            RowKind.Commit,
            Intern(hashLookup, hashes, record[fields[0]]),
            ParseParents(record[fields[1]]),
            Intern(nameLookup, names, record[fields[2]]),
            Intern(emailLookup, emails, record[fields[3]]),
            ParseSeconds(record[fields[4]]),
            ParseSeconds(record[fields[5]]),
            new string(DecodeToBuffer(record[fields[6]])),
            HistoryReader.Preview(DecodeToBuffer(record[fields[7]]))));

        if (characters.Length > KeptCharacters)
        {
            characters = new char[1 << 10];
        }
    }

    private string[] ParseParents(ReadOnlySpan<byte> field)
    {
        var count = 0;
        foreach (var range in field.Split((byte)' '))
        {
            if (range.End.Value > range.Start.Value)
            {
                count++;
            }
        }

        if (count == 0)
        {
            return [];
        }

        var parents = new string[count];
        var next = 0;
        foreach (var range in field.Split((byte)' '))
        {
            if (range.End.Value > range.Start.Value)
            {
                parents[next++] = Intern(hashLookup, hashes, field[range]);
            }
        }

        return parents;
    }

    private string Intern(HashSet<string>.AlternateLookup<ReadOnlySpan<char>> lookup, HashSet<string> set, ReadOnlySpan<byte> utf8)
    {
        var text = DecodeToBuffer(utf8);
        if (lookup.TryGetValue(text, out var existing))
        {
            return existing;
        }

        var created = new string(text);
        set.Add(created);
        return created;
    }

    private ReadOnlySpan<char> DecodeToBuffer(ReadOnlySpan<byte> utf8)
    {
        if (characters.Length < utf8.Length)
        {
            characters = new char[Math.Max(utf8.Length, characters.Length * 2)];
        }

        var length = Encoding.UTF8.GetChars(utf8, characters);
        var text = characters.AsSpan(0, length);
        return text;
    }

    private static DateTimeOffset ParseSeconds(ReadOnlySpan<byte> seconds) =>
        long.TryParse(seconds, NumberStyles.None, CultureInfo.InvariantCulture, out var value) ? DateTimeOffset.FromUnixTimeSeconds(value) : DateTimeOffset.UnixEpoch;
}
