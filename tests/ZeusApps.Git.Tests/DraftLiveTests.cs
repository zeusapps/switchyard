using ZeusApps.Git.Drafts;

namespace ZeusApps.Git.Tests;

/// <summary>
/// Checks against the real, installed clients. They run only when SWITCHYARD_LIVE_DRAFTS is set to 1 (status checks, which cost nothing) or
/// 2 (status checks and one real draft per signed-in client, which sends a small synthetic diff to the provider). QA runs them on Windows.
/// </summary>
public sealed class DraftLiveTests
{
    private static int Level => int.TryParse(Environment.GetEnvironmentVariable("SWITCHYARD_LIVE_DRAFTS"), out var level) ? level : 0;

    private const string SyntheticInput = """
        You write the git commit message for the staged changes below. Reply with the message only: a summary of at most 72 characters, a blank line, and a short body.

        ## Recent commit subjects (newest first)

        - Add greeting module

        ## Staged changes

        <staged-diff>
        diff --git a/greet.py b/greet.py
        --- a/greet.py
        +++ b/greet.py
        @@ -1,2 +1,4 @@
         def greet(name):
        -    return "Hello " + name
        +    if not name:
        +        return "Hello, stranger"
        +    return "Hello, " + name
        </staged-diff>
        """;

    [Fact]
    public async Task The_real_clients_are_found_and_report_their_sign_in_without_account_details()
    {
        if (Level < 1)
        {
            return;
        }

        var statuses = await new DraftClientService().RefreshAsync();

        foreach (var status in statuses)
        {
            Console.WriteLine($"{status.Id}: installed={status.Installed} signedIn={status.SignedIn} version={status.Version}");
            Assert.Null(status.Message is { } message && message.Contains('@') ? message : null);
        }
    }

    [Fact]
    public async Task One_real_draft_per_signed_in_client_leaves_nothing_behind()
    {
        if (Level < 2)
        {
            return;
        }

        var service = new DraftClientService();
        var temporary = new TempFolder();
        foreach (var status in (await service.RefreshAsync()).Where(status => status.Usable))
        {
            var client = service.Find(status.Id)!;
            var program = (await service.FindProgramAsync(client))!;

            var answer = await new DraftRunner(temporaryRoot: () => temporary.Path).RunAsync(client, program, SyntheticInput, DraftRunner.DefaultTimeout, CancellationToken.None);

            Console.WriteLine($"{status.Id}: answered with {answer.Text.Length} characters");
            Assert.NotEmpty(DraftText.Split(answer.Text).Summary);
            Assert.Empty(Directory.EnumerateFileSystemEntries(temporary.Path));
        }

        temporary.Dispose();
    }
}
