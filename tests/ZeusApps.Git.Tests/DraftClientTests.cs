using System.Text;
using ZeusApps.Git.Drafts;
using ZeusApps.Git.Processes;

namespace ZeusApps.Git.Tests;

public sealed class DraftClientTests
{
    private static ProcessResult Result(int exit, string output, string error = "") =>
        new(exit, Encoding.UTF8.GetBytes(output), Encoding.UTF8.GetBytes(error));

    // The shape of Claude Code 2.1.353's answer to a draft, without the usage and account fields.
    private const string ClaudeSuccess = """{"type":"result","subtype":"success","is_error":false,"num_turns":1,"permission_denials":[],"result":"Handle empty name in greet\n\nReturn a fallback greeting."}""";

    [Fact]
    public void Claude_uses_no_tools_no_session_and_safe_mode_and_nothing_from_the_repository_on_its_command_line()
    {
        var client = new ClaudeDraftClient();

        Assert.Equal(["-p", "--safe-mode", "--tools", "", "--no-session-persistence", "--output-format", "json"], client.DraftArguments);
        Assert.DoesNotContain("--model", client.DraftArguments);
        Assert.Equal(["auth", "status"], client.StatusArguments);
    }

    [Fact]
    public void Codex_uses_an_ephemeral_read_only_run_in_its_own_folder_with_relative_paths_and_no_model()
    {
        var client = new CodexDraftClient();

        Assert.Equal(
            ["exec", "-", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--disable", "hooks", "-s", "read-only", "--skip-git-repo-check", "--json", "-C", ".", "-o", "last-message.txt"],
            client.DraftArguments);
        Assert.DoesNotContain("-m", client.DraftArguments);
        Assert.Equal(["login", "status"], client.StatusArguments);
    }

    [Fact]
    public void Claude_is_signed_in_only_when_its_status_says_loggedIn_true()
    {
        var client = new ClaudeDraftClient();

        Assert.True(client.IsSignedIn(Result(0, """{"loggedIn":true,"authMethod":"x"}""")));
        Assert.False(client.IsSignedIn(Result(1, """{"loggedIn":false}""")));
        Assert.False(client.IsSignedIn(Result(0, "not json")));
        Assert.False(client.IsSignedIn(Result(0, "[]")));
    }

    [Fact]
    public void Codex_is_signed_in_when_its_login_status_exits_with_0()
    {
        var client = new CodexDraftClient();

        Assert.True(client.IsSignedIn(Result(0, "Logged in")));
        Assert.False(client.IsSignedIn(Result(1, "Not logged in")));
    }

    [Fact]
    public void Claude_s_answer_is_the_result_of_the_JSON()
    {
        var answer = new ClaudeDraftClient().ReadAnswer(Result(0, ClaudeSuccess), string.Empty);

        Assert.Equal("Handle empty name in greet\n\nReturn a fallback greeting.", answer.Text);
    }

    [Theory]
    [InlineData("""{"is_error":false,"num_turns":1,"permission_denials":[{"tool_name":"Bash"}],"result":"x"}""", DraftFailureKind.ToolUsed)]
    [InlineData("""{"is_error":false,"num_turns":3,"permission_denials":[],"result":"x"}""", DraftFailureKind.ToolUsed)]
    [InlineData("""{"is_error":true,"num_turns":1,"permission_denials":[],"result":"x"}""", DraftFailureKind.Failed)]
    [InlineData("""{"subtype":"error_max_turns","is_error":false,"num_turns":1,"result":"x"}""", DraftFailureKind.Failed)]
    [InlineData("""{"is_error":false,"num_turns":1,"result":"  \n"}""", DraftFailureKind.Failed)]
    [InlineData("""{"is_error":false,"num_turns":1}""", DraftFailureKind.Failed)]
    [InlineData("garbage", DraftFailureKind.Failed)]
    public void Claude_s_answer_is_discarded_or_fails_with_a_message_that_names_the_client(string output, DraftFailureKind kind)
    {
        var failure = Assert.Throws<DraftException>(() => new ClaudeDraftClient().ReadAnswer(Result(0, output), string.Empty));

        Assert.Equal(kind, failure.Kind);
        Assert.Contains("Claude Code", failure.Message);
    }

    [Fact]
    public void Claude_failing_with_an_exit_code_is_a_failure()
    {
        var failure = Assert.Throws<DraftException>(() => new ClaudeDraftClient().ReadAnswer(Result(1, ClaudeSuccess), string.Empty));

        Assert.Equal(DraftFailureKind.Failed, failure.Kind);
    }

    [Fact]
    public void Claude_failing_with_an_exit_code_and_no_output_gets_the_failure_message_with_advice()
    {
        var failure = Assert.Throws<DraftException>(() => new ClaudeDraftClient().ReadAnswer(Result(1, string.Empty), string.Empty));

        Assert.Contains("could not draft a message. Check that it is signed in", failure.Message);
    }

    private const string CodexEvents = """
        {"type":"thread.started","thread_id":"t"}
        {"type":"turn.started"}
        {"type":"item.completed","item":{"id":"item_0","type":"agent_message","text":"Add a fallback greeting"}}
        {"type":"turn.completed","usage":{"input_tokens":1}}
        """;

    [Fact]
    public void Codex_s_answer_is_the_output_file_and_a_warning_line_is_ignored()
    {
        using var folder = new TempFolder();
        File.WriteAllText(folder.File("last-message.txt"), "Add a fallback greeting\r\n\r\nBody text.\r\n");

        var answer = new CodexDraftClient().ReadAnswer(Result(0, "WARNING: approvals\n" + CodexEvents), folder.Path);

        Assert.Equal("Add a fallback greeting\n\nBody text.", answer.Text);
    }

    [Theory]
    [InlineData("""{"type":"item.completed","item":{"type":"command_execution","command":"ls"}}""")]
    [InlineData("""{"type":"item.started","item":{"type":"command_execution","command":"ls"}}""")]
    [InlineData("""{"type":"item.completed","item":{"type":"file_change"}}""")]
    [InlineData("""{"type":"item.completed","item":{"type":"mcp_tool_call"}}""")]
    public void Codex_discards_a_draft_when_a_command_or_tool_ran(string event_)
    {
        using var folder = new TempFolder();
        File.WriteAllText(folder.File("last-message.txt"), "Something");

        var failure = Assert.Throws<DraftException>(() => new CodexDraftClient().ReadAnswer(Result(0, CodexEvents + "\n" + event_), folder.Path));

        Assert.Equal(DraftFailureKind.ToolUsed, failure.Kind);
        Assert.Contains("Codex", failure.Message);
    }

    [Fact]
    public void Codex_fails_on_an_exit_code_a_failed_turn_or_a_missing_or_empty_file()
    {
        using var folder = new TempFolder();
        var codex = new CodexDraftClient();

        Assert.Equal(DraftFailureKind.Failed, Assert.Throws<DraftException>(() => codex.ReadAnswer(Result(1, CodexEvents), folder.Path)).Kind);
        Assert.Equal(DraftFailureKind.Failed, Assert.Throws<DraftException>(() => codex.ReadAnswer(Result(0, CodexEvents + "\n{\"type\":\"turn.failed\"}"), folder.Path)).Kind);
        Assert.Equal(DraftFailureKind.Failed, Assert.Throws<DraftException>(() => codex.ReadAnswer(Result(0, CodexEvents), folder.Path)).Kind);
        File.WriteAllText(folder.File("last-message.txt"), " \n");
        Assert.Equal(DraftFailureKind.Failed, Assert.Throws<DraftException>(() => codex.ReadAnswer(Result(0, CodexEvents), folder.Path)).Kind);
    }

    [Theory]
    [InlineData("Fix it\n\nBody here", "Fix it", "Body here")]
    [InlineData("\n\nFix it\n\n\nBody\nmore\n", "Fix it", "Body\nmore")]
    [InlineData("Only a summary", "Only a summary", "")]
    [InlineData("```\nFix it\n\nBody\n```", "Fix it", "Body")]
    public void A_message_splits_into_a_summary_and_a_description(string text, string summary, string description)
    {
        Assert.Equal((summary, description), DraftText.Split(DraftText.Clean(text)));
    }

    [Theory]
    [InlineData("Add a fallback greeting", "Add a fallback greeting")]
    [InlineData("\n\nAdd a fallback greeting\n\nBody that a stash does not need.", "Add a fallback greeting")]
    [InlineData("```\nHalf-done rename\n\nBody\n```", "Half-done rename")]
    [InlineData("Rework the sync button so that it shows progress while pushing and pulling at once ok", "Rework the sync button so that it shows progress while pushing and")]
    [InlineData("Supercalifragilisticexpialidocious-and-so-on-without-any-space-at-all-in-this-long-line", "Supercalifragilisticexpialidocious-and-so-on-without-any-space-at-all-in")]
    public void A_stash_message_is_the_first_line_cut_to_72_characters_at_a_word(string answer, string expected)
    {
        var line = DraftText.StashLine(DraftText.Clean(answer));

        Assert.Equal(expected, line);
        Assert.InRange(line.Length, 1, DraftText.StashLineLength);
    }

    [Fact]
    public void Both_clients_answers_give_the_same_stash_line()
    {
        using var folder = new TempFolder();
        File.WriteAllText(folder.File("last-message.txt"), "Add a fallback greeting\n\nBody text.\n");

        var claude = new ClaudeDraftClient().ReadAnswer(Result(0, ClaudeSuccess), string.Empty);
        var codex = new CodexDraftClient().ReadAnswer(Result(0, CodexEvents), folder.Path);

        Assert.Equal("Handle empty name in greet", DraftText.StashLine(claude.Text));
        Assert.Equal("Add a fallback greeting", DraftText.StashLine(codex.Text));
    }
}
