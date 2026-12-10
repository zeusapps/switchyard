using System.Text;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class CommitStreamParserTests
{
    private const char Us = '\u001f';

    private static string Record(string hash, string parents, string name, string email, string subject, string body, long time = 1000) =>
        string.Join(Us, hash, parents, name, email, time, time + 1, subject, body) + "\0";

    private static readonly string A = new('a', 40);
    private static readonly string B = new('b', 40);
    private static readonly string C = new('c', 40);

    private static List<GraphRow> Parse(byte[] bytes, int chunk)
    {
        var parser = new CommitStreamParser();
        for (var offset = 0; offset < bytes.Length; offset += chunk)
        {
            parser.Feed(bytes.AsSpan(offset, Math.Min(chunk, bytes.Length - offset)));
        }

        return parser.Complete();
    }

    private static readonly string Output =
        Record(A, B + " " + C, "Zoë Łukasz", "zoë@example.com", "Größe 日本語 ✓ 😀", "first line\nsecond  line") + "\n" +
        Record(B, C, "Zoë Łukasz", "zoë@example.com", "two", string.Empty) +
        Record(C, string.Empty, "Ann", "ann@example.com", "three", "😀😀");

    [Theory]
    [InlineData(1)]
    [InlineData(2)]
    [InlineData(3)]
    [InlineData(7)]
    [InlineData(64)]
    [InlineData(100000)]
    public void Rows_are_the_same_whatever_the_chunk_size_even_when_a_multi_byte_character_is_split(int chunk)
    {
        var rows = Parse(Encoding.UTF8.GetBytes(Output), chunk);

        Assert.Equal([A, B, C], rows.Select(row => row.Hash));
        Assert.Equal([B, C], rows[0].Parents);
        Assert.Equal([C], rows[1].Parents);
        Assert.Empty(rows[2].Parents);
        Assert.Equal("Größe 日本語 ✓ 😀", rows[0].Subject);
        Assert.Equal(("Zoë Łukasz", "zoë@example.com"), (rows[0].AuthorName, rows[0].AuthorEmail));
        Assert.Equal("first line second line", rows[0].BodyPreview);
        Assert.Equal("😀😀", rows[2].BodyPreview);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1000), rows[1].AuthorTime);
        Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(1001), rows[1].CommitterTime);
    }

    [Fact]
    public void A_last_record_without_its_terminator_still_counts()
    {
        var text = Record(A, string.Empty, "Ann", "ann@example.com", "one", string.Empty).TrimEnd('\0');

        var rows = Parse(Encoding.UTF8.GetBytes(text), 5);

        Assert.Equal("one", Assert.Single(rows).Subject);
    }

    [Fact]
    public void Hashes_names_and_emails_are_one_string_each_for_the_whole_read()
    {
        var rows = Parse(Encoding.UTF8.GetBytes(Output), 11);

        Assert.Same(rows[0].Parents[0], rows[1].Hash);
        Assert.Same(rows[0].Parents[1], rows[2].Hash);
        Assert.Same(rows[1].Parents[0], rows[2].Hash);
        Assert.Same(rows[0].AuthorName, rows[1].AuthorName);
        Assert.Same(rows[0].AuthorEmail, rows[1].AuthorEmail);
    }

    [Fact]
    public void The_preview_is_cut_at_the_limit_without_splitting_a_surrogate_pair()
    {
        var body = new string('x', HistoryReader.BodyPreviewLength - 1) + "😀 more";

        var rows = Parse(Encoding.UTF8.GetBytes(Record(A, string.Empty, "Ann", "a@b", "s", body)), 9);

        Assert.Equal(new string('x', HistoryReader.BodyPreviewLength - 1), Assert.Single(rows).BodyPreview);
    }

    [Fact]
    public void A_record_with_too_few_fields_is_skipped()
    {
        var text = "broken" + Us + "record\0" + Record(A, string.Empty, "Ann", "a@b", "ok", string.Empty);

        Assert.Equal("ok", Assert.Single(Parse(Encoding.UTF8.GetBytes(text), 4)).Subject);
    }
}
