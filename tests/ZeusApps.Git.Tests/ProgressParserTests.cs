using Microsoft.Extensions.Time.Testing;
using ZeusApps.Git.Processes;
using ZeusApps.Git.Repositories;

namespace ZeusApps.Git.Tests;

public sealed class ProgressParserTests
{
    // Recorded from git fetch and git push --progress against local remotes.
    [Theory]
    [InlineData("remote: Enumerating objects: 5, done.", "Enumerating objects", null)]
    [InlineData("remote: Counting objects: 100% (5/5), done.", "Counting objects", 100)]
    [InlineData("remote: Compressing objects:  50% (1/2)", "Compressing objects", 50)]
    [InlineData("Counting objects: 5", "Counting objects", null)]
    [InlineData("Receiving objects:  45% (9/20), 1.20 KiB | 1.20 MiB/s", "Receiving objects", 45)]
    [InlineData("Receiving objects: 100% (6/6), 1.2 KiB | 1.2 MiB/s, done.", "Receiving objects", 100)]
    [InlineData("Resolving deltas: 100% (1/1), completed with 1 local object.", "Resolving deltas", 100)]
    [InlineData("Writing objects:   0% (0/3)", "Writing objects", 0)]
    [InlineData("Writing objects: 100% (3/3), 250 bytes | 250.00 KiB/s, done.", "Writing objects", 100)]
    [InlineData("Updating files: 100% (3/3), done.", "Updating files", 100)]
    public void Progress_lines_give_their_phase_and_percentage(string line, string phase, int? percent)
    {
        var info = ProgressParser.Parse(line);

        Assert.NotNull(info);
        Assert.Equal(phase, info.Phase);
        Assert.Equal(percent, info.Percent);
    }

    [Theory]
    [InlineData("From ../remote")]
    [InlineData("To ../origin.git")]
    [InlineData("   1a2b3c4..5d6e7f8  main       -> origin/main")]
    [InlineData("error: failed to push some refs to '../origin.git'")]
    [InlineData("hint: Updates were rejected because the remote contains work that you do not have")]
    [InlineData("pre-push hook says: Counting is hard")]
    [InlineData("")]
    public void Other_lines_are_not_progress(string line)
    {
        Assert.Null(ProgressParser.Parse(line));
    }

    [Theory]
    [InlineData("Delta compression using up to 16 threads")]
    [InlineData("Delta compression using up to 1 thread")]
    [InlineData("remote: Delta compression using up to 8 threads")]
    public void The_thread_count_of_the_compression_is_noise_and_a_failure_message_leaves_it_out(string line)
    {
        Assert.True(ProgressParser.IsNoise(line));
        Assert.Equal("error: failed to push some refs", ProgressParser.Clean(line + "\nerror: failed to push some refs"));
    }

    [Fact]
    public void A_failure_message_keeps_git_s_words_and_leaves_the_progress_out()
    {
        const string error = "Enumerating objects: 3, done.\rCounting objects: 100% (3/3), done.\rWriting objects: 100% (2/2), done.\n"
            + "Total 2 (delta 0), reused 0 (delta 0)\nremote: pre-receive said no\nTo ../origin.git\n ! [remote rejected] main -> main (pre-receive hook declined)\nerror: failed to push some refs\n";

        var message = ProgressParser.Clean(error);

        Assert.Equal(
            "remote: pre-receive said no\nTo ../origin.git\n! [remote rejected] main -> main (pre-receive hook declined)\nerror: failed to push some refs",
            message);
    }

    [Fact]
    public void At_most_ten_messages_a_second_are_sent_and_every_new_phase_and_the_end_of_a_phase_always_go_out()
    {
        var time = new FakeTimeProvider();
        var throttle = new ProgressThrottle(time);

        Assert.True(throttle.ShouldSend(new("Receiving objects", 1)));
        Assert.False(throttle.ShouldSend(new("Receiving objects", 2)));
        time.Advance(TimeSpan.FromMilliseconds(99));
        Assert.False(throttle.ShouldSend(new("Receiving objects", 3)));
        time.Advance(TimeSpan.FromMilliseconds(1));
        Assert.True(throttle.ShouldSend(new("Receiving objects", 4)));
        Assert.True(throttle.ShouldSend(new("Receiving objects", 100)));
        Assert.True(throttle.ShouldSend(new("Resolving deltas", 5)));
    }

    [Fact]
    public async Task The_runner_hands_standard_error_to_the_callback_piece_by_piece_split_at_carriage_returns_and_line_feeds()
    {
        var helper = Path.Combine(AppContext.BaseDirectory, OperatingSystem.IsWindows() ? "ZeusApps.Git.Tests.Helper.exe" : "ZeusApps.Git.Tests.Helper");
        var pieces = new List<string>();

        var result = await new ProcessRunner().RunAsync(
            new ProcessRequest(helper, ["fail", "Receiving objects:  50% (1/2)\rReceiving objects: 100% (2/2), done.\n\nlast line", "3"]) { OnErrorSegment = pieces.Add },
            new CancellationTokenSource(TimeSpan.FromSeconds(60)).Token);

        Assert.Equal(3, result.ExitCode);
        Assert.Equal(["Receiving objects:  50% (1/2)", "Receiving objects: 100% (2/2), done.", "last line"], pieces);
        Assert.Contains("last line", result.StandardErrorText);
    }
}
