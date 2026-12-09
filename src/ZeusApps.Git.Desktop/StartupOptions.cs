namespace ZeusApps.Git.Desktop;

/// <summary>The command line: <c>switchyard [folder]</c> and the options below. <c>--no-window</c> and <c>--smoke-test</c> exist for tests.</summary>
public sealed record StartupOptions
{
    public string? DataDirectory { get; init; }

    /// <summary>Run only the server and print the connect address to standard output.</summary>
    public bool NoWindow { get; init; }

    /// <summary>Open the real window, wait until the interface reports that it is ready, close the window and return 0, or 1 after 30 seconds.</summary>
    public bool SmokeTest { get; init; }

    /// <summary>The folder given as the one positional argument, as typed. Program resolves it against the current folder.</summary>
    public string? Folder { get; init; }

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
                case "--data-dir" when i + 1 < args.Count:
                    options = options with { DataDirectory = args[++i] };
                    break;
                case { Length: > 0 } when args[i][0] != '-':
                    if (options.Folder is not null)
                    {
                        return options with { Error = $"Only one folder can be given, not also: {args[i]}" };
                    }

                    options = options with { Folder = args[i] };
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
