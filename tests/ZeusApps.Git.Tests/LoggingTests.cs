using ZeusApps.Git.Server;

namespace ZeusApps.Git.Tests;

public sealed class LoggingTests
{
    [Fact]
    public async Task Tokens_and_cookies_do_not_appear_in_the_log()
    {
        string token;
        string cookieValue;
        string log;
        await using (var app = await TestServer.StartAsync(logToFile: true))
        {
            var url = app.Server.CreateConnectUrl();
            token = url[(url.IndexOf("token=", StringComparison.Ordinal) + 6)..];
            var signedIn = await app.GetAsync(url);
            var cookie = app.CookieOf(signedIn);
            cookieValue = cookie[(cookie.IndexOf('=') + 1)..];
            await app.GetAsync("/api/info", cookie);
            await app.GetAsync(url); // refused: the token was used
            await app.GetAsync("/api/info"); // refused: no credential
            await app.GetAsync("/missing.js", cookie);
            log = await ReadLogAfterStopAsync(app);
        }

        Assert.Contains("Local server started", log, StringComparison.Ordinal);
        Assert.Contains("Refused", log, StringComparison.Ordinal);
        Assert.DoesNotContain(token, log, StringComparison.Ordinal);
        Assert.DoesNotContain(cookieValue, log, StringComparison.Ordinal);
        Assert.DoesNotContain("token=", log, StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("GET /connect?token=0123abcd HTTP/1.1", "GET /connect?token=<redacted> HTTP/1.1")]
    [InlineData("Cookie: switchyard-00ff00ff00ff00ff=abc123; other=1", "Cookie: switchyard-00ff00ff00ff00ff=<redacted>; other=1")]
    [InlineData("value 0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef end", "value <redacted> end")]
    public void Secrets_are_removed_from_log_lines_even_when_a_library_writes_them(string line, string expected)
    {
        Assert.Equal(expected, FileLoggerProvider.RedactPatterns(line));
    }

    private static async Task<string> ReadLogAfterStopAsync(TestServer app)
    {
        await app.Server.StopAsync();
        return await File.ReadAllTextAsync(app.LogFile);
    }
}
