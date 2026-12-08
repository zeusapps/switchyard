namespace ZeusApps.Git.Desktop;

/// <summary>The command line. <c>--no-window</c> and <c>--smoke-test</c> exist for tests.</summary>
public sealed record StartupOptions
{
    public const int DefaultSmokeTimeoutSeconds = 30;

    public string? DataDirectory { get; init; }

    /// <summary>Run only the server and print the connect address to standard output.</summary>
    public bool NoWindow { get; init; }

    /// <summary>Open the real window, wait until the interface reports that it is ready, close the window and return 0, or 1 after the timeout.</summary>
    public bool SmokeTest { get; init; }

    public int SmokeTimeoutSeconds { get; init; } = DefaultSmokeTimeoutSeconds;

    /// <summary>Opens the window with a token that the server refuses, to show that the smoke test fails when the interface cannot connect.</summary>
    public bool SmokeWithBadToken { get; init; }

    /// <summary>Set when the command line could not be understood.</summary>
    public string? Error { get; init; }

    public static StartupOptions Parse(IReadOnlyList<string> args)
    {
        var options = new StartupOptions();
        for (var i = 0; i < args.Count; i++)
        {
            switch (args[i])
            {
                case "--no-window":
                    options = options with { NoWindow = true };
                    break;
                case "--smoke-test":
                    options = options with { SmokeTest = true };
                    break;
                case "--smoke-test-bad-token":
                    options = options with { SmokeWithBadToken = true };
                    break;
                case "--data-dir" when i + 1 < args.Count:
                    options = options with { DataDirectory = args[++i] };
                    break;
                case "--smoke-timeout" when i + 1 < args.Count && int.TryParse(args[i + 1], out var seconds) && seconds > 0:
                    options = options with { SmokeTimeoutSeconds = seconds };
                    i++;
                    break;
                default:
                    return options with { Error = $"Unknown or incomplete option: {args[i]}" };
            }
        }

        return options.NoWindow && options.SmokeTest
            ? options with { Error = "--no-window and --smoke-test cannot be combined." }
            : options;
    }
}
