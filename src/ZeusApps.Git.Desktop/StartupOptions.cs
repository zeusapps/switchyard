namespace ZeusApps.Git.Desktop;

/// <summary>The command line. <c>--no-window</c> and <c>--smoke-test</c> exist for tests.</summary>
public sealed record StartupOptions
{
    public string? DataDirectory { get; init; }

    /// <summary>Run only the server and print the connect address to standard output.</summary>
    public bool NoWindow { get; init; }

    /// <summary>Open the real window, wait until the interface reports that it is ready, close the window and return 0, or 1 after 30 seconds.</summary>
    public bool SmokeTest { get; init; }

#if DEBUG
    /// <summary>Show a panel for trying the folder dialog and file drops by hand, in place of the app's page. Debug builds only; Release rejects it.</summary>
    public bool TrialHostFeatures { get; init; }

#endif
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
#if DEBUG
                case "--trial-host-features":
                    options = options with { TrialHostFeatures = true };
                    break;
#endif
                case "--data-dir" when i + 1 < args.Count:
                    options = options with { DataDirectory = args[++i] };
                    break;
                default:
                    return options with { Error = $"Unknown or incomplete option: {args[i]}" };
            }
        }

#if DEBUG
        if (options.TrialHostFeatures && (options.NoWindow || options.SmokeTest))
        {
            return options with { Error = "--trial-host-features needs the window and cannot be combined with --no-window or --smoke-test." };
        }

#endif
        return options.NoWindow && options.SmokeTest
            ? options with { Error = "--no-window and --smoke-test cannot be combined." }
            : options;
    }
}
