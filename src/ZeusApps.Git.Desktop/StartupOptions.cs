namespace ZeusApps.Git.Desktop;

/// <summary>The command line: <c>switchyard [folder]</c> and the options below. <c>--no-window</c> and <c>--smoke-test</c> exist for tests.</summary>
public sealed record StartupOptions
{
    public string? DataDirectory { get; init; }

    /// <summary>Run only the server and print the connect address to standard output.</summary>
    public bool NoWindow { get; init; }

    /// <summary>Open the real window, wait until the interface reports that it is ready, close the window and return 0, or 1 after 30 seconds.</summary>
    public bool SmokeTest { get; init; }

    /// <summary>
    /// The folder for the Start menu shortcut of a packaged build, instead of the user's. Tests and trials use it. A development build
    /// adds a shortcut only when it is given.
    /// </summary>
    public string? StartMenuDirectory { get; init; }

    /// <summary>The folder given as the one positional argument, as typed. Program resolves it against the current folder.</summary>
    public string? Folder { get; init; }

    /// <summary>Set when the command line could not be understood.</summary>
    public string? Error { get; init; }

    /// <summary>
    /// On Windows a quoted path that ends with a backslash, as tab completion writes it, reaches the program with the closing quote
    /// as part of the text, because the command line rule reads the backslash and quote as an escaped quote. The quote is dropped,
    /// and so is a trailing separator, unless the path is a drive root. Program resolves the result against the current folder.
    /// </summary>
    internal static string CleanFolder(string folder, bool windows)
    {
        if (!windows)
        {
            return folder;
        }

        var path = folder.EndsWith('"') ? folder[..^1] : folder;
        var trimmed = path.TrimEnd('\\', '/');
        if (trimmed.EndsWith(':') && trimmed != folder)
        {
            // A drive root whose quote or separator was removed ("D:\" arrives as D:"). D: alone means the current folder of drive D.
            return trimmed + '\\';
        }

        return trimmed.Length == 0 || trimmed.EndsWith(':') ? path : trimmed;
    }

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
                case "--start-menu" when i + 1 < args.Count:
                    options = options with { StartMenuDirectory = args[++i] };
                    break;
                case { Length: > 0 } when args[i][0] != '-':
                    if (options.Folder is not null)
                    {
                        return options with { Error = $"Only one folder can be given, not also: {args[i]}" };
                    }

                    options = options with { Folder = CleanFolder(args[i], OperatingSystem.IsWindows()) };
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
