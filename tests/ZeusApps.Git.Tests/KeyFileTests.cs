using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace ZeusApps.Git.Tests;

public sealed class KeyFileTests
{
    [Fact]
    public void Entries_are_read_with_one_key_several_or_none_also_with_comments()
    {
        using var folder = new TempFolder();
        var path = folder.File("keymap.json");
        File.WriteAllText(path, """
            // my keys
            { "fetch": "Mod+Shift+F", "go-in": ["Right", "Enter"], "pop": "", }
            """, System.Text.Encoding.UTF8);

        var content = KeyFile.Read(path);

        Assert.Empty(content.Faults);
        Assert.Equal(["fetch:Mod+Shift+F", "go-in:Right,Enter", "pop:"], content.Entries.Select(entry => $"{entry.Command}:{string.Join(',', entry.Keys)}"));
    }

    [Fact]
    public void No_file_gives_no_entries_and_no_faults()
    {
        using var folder = new TempFolder();

        Assert.Equal(KeyFileContent.Empty, KeyFile.Read(folder.File("keymap.json")));
    }

    [Theory]
    [InlineData("{ \"fetch\": ")]
    [InlineData("[\"fetch\"]")]
    public void A_file_that_cannot_be_used_is_named_once_and_gives_no_entries(string text)
    {
        using var folder = new TempFolder();
        var path = folder.File("keymap.json");
        File.WriteAllText(path, text);

        var content = KeyFile.Read(path);

        Assert.Empty(content.Entries);
        Assert.Contains("the default keys apply", Assert.Single(content.Faults));
        Assert.Equal(text, File.ReadAllText(path));
    }

    [Fact]
    public void A_faulty_entry_is_named_and_the_others_are_read()
    {
        using var folder = new TempFolder();
        var path = folder.File("keymap.json");
        File.WriteAllText(path, """{ "fetch": 5, "pull": "Mod+K", "push": ["Mod+J", 1], "pull": "Mod+L" }""");

        var content = KeyFile.Read(path);

        Assert.Equal("pull", Assert.Single(content.Entries).Command);
        Assert.Equal(["fetch", "push", "pull"], content.Faults.Select(fault => fault[..fault.IndexOf(':')]));
    }

    [Fact]
    public void A_new_file_lists_the_commands_as_comments_and_a_line_that_the_user_takes_in_is_read()
    {
        using var folder = new TempFolder();
        var path = folder.File("keymap.json");

        Assert.True(KeyFile.Create(path, [new("go-uncommitted", ["Mod+`"], "Review"), new("go-in", ["Right", "Enter"], "Review"), new("pop", [], "Git")]));

        Assert.Equal(KeyFileContent.Empty.Entries, KeyFile.Read(path).Entries);
        Assert.Empty(KeyFile.Read(path).Faults);
        var lines = File.ReadAllLines(path);
        Assert.Equal(["  // Review", "  // \"go-uncommitted\": \"Mod+`\",", "  // \"go-in\": [\"Right\", \"Enter\"],", "", "  // Git", "  // \"pop\": \"\","], lines[5..^1]);

        File.WriteAllLines(path, lines.Select(line => line.Contains("go-in") ? "  \"go-in\": \"Mod+Enter\"," : line));

        var changed = KeyFile.Read(path);
        Assert.Empty(changed.Faults);
        var entry = Assert.Single(changed.Entries);
        Assert.Equal(("go-in", "Mod+Enter"), (entry.Command, Assert.Single(entry.Keys)));
    }

    [Fact]
    public async Task The_file_is_made_from_the_keys_in_use_once_then_opened_and_never_rewritten()
    {
        using var folder = new TempFolder();
        var opened = new List<string>();
        await using var app = await TestServer.StartAsync(configure: options => options with
        {
            DataFolder = folder.Path,
            OpenInEditor = (file, _) =>
            {
                opened.Add(file);
                return Task.CompletedTask;
            },
        });
        var cookie = await app.SignInAsync();
        var path = folder.File("keymap.json");

        async Task<HttpResponseMessage> PostAsync(string url, object? body = null)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = body is null ? null : JsonContent.Create(body) };
            return await app.SendAsync(request, cookie);
        }

        Assert.Equal(HttpStatusCode.Conflict, (await PostAsync("/api/keymap/open")).StatusCode);
        var keys = new { entries = new[] { new { command = "go-uncommitted", keys = new[] { "Mod+`" } }, new { command = "go-in", keys = new[] { "Right", "Enter" } } } };
        Assert.Equal(HttpStatusCode.OK, (await PostAsync("/api/keymap", keys)).StatusCode);
        var made = File.ReadAllText(path);
        Assert.Contains("// \"go-uncommitted\": \"Mod+`\",", made);

        var read = await (await app.GetAsync("/api/keymap", cookie)).Content.ReadFromJsonAsync<JsonElement>();
        Assert.Empty(read.GetProperty("entries").EnumerateArray());
        Assert.Empty(read.GetProperty("faults").EnumerateArray());

        File.WriteAllText(path, "mine");
        Assert.Equal(HttpStatusCode.OK, (await PostAsync("/api/keymap", keys)).StatusCode);
        Assert.Equal("mine", File.ReadAllText(path));
        Assert.Equal(HttpStatusCode.NoContent, (await PostAsync("/api/keymap/open")).StatusCode);
        Assert.Equal([path], opened);
    }
}
