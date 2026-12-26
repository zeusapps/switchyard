using System.Diagnostics;

// Copied into a version folder as switchyard.exe, with a behavior.txt beside it, it stands in for a version of the app that the launcher starts.
if (File.Exists(Path.Combine(AppContext.BaseDirectory, "behavior.txt")))
{
    return FakeVersion(args);
}

// Copied into a folder as bell-tower, it stands in for Bell Tower, so that no test starts the user's.
if (Path.GetFileNameWithoutExtension(Environment.ProcessPath) == "bell-tower")
{
    return FakeBellTower(args);
}

// A small program that tests run in place of git, to exercise the process runner.
return args[0] switch
{
    "echo" => Echo(),
    "flood" => Flood(int.Parse(args[1])),
    "exit" => int.Parse(args[1]),
    "fail" => Fail(args[1], int.Parse(args[2])),
    "env" => Env(args[1]),
    "cwd" => Write(Directory.GetCurrentDirectory()),
    "args" => Write(string.Join("|", args.Skip(1))),
    "spawn" => Spawn(args[1]),
    "sleep" => Sleep(),
    "lock" => Lock(args[1], args[2]),
    _ => 99,
};

static int Echo()
{
    using var input = Console.OpenStandardInput();
    using var output = Console.OpenStandardOutput();
    input.CopyTo(output);
    return 0;
}

// Writes the same amount to both streams at once. A reader that drains them one after the other would deadlock.
static int Flood(int bytes)
{
    var chunk = new byte[8192];
    Array.Fill(chunk, (byte)'x');
    void Pump(Stream stream)
    {
        for (var written = 0; written < bytes; written += chunk.Length)
        {
            stream.Write(chunk, 0, Math.Min(chunk.Length, bytes - written));
        }
    }

    var error = new Thread(() => Pump(Console.OpenStandardError()));
    error.Start();
    Pump(Console.OpenStandardOutput());
    error.Join();
    return 0;
}

static int Fail(string message, int code)
{
    Console.Error.Write(message);
    return code;
}

static int Env(string name) => Write(Environment.GetEnvironmentVariable(name) ?? "<unset>");

static int Write(string text)
{
    Console.Out.Write(text);
    return 0;
}

// Starts a child that sleeps, records its process ID, and sleeps as well.
static int Spawn(string pidFile)
{
    var child = Process.Start(new ProcessStartInfo(Environment.ProcessPath!, "sleep") { UseShellExecute = false, CreateNoWindow = true })!;
    File.WriteAllText(pidFile, child.Id.ToString());
    return Sleep();
}

static int Sleep()
{
    Thread.Sleep(Timeout.Infinite);
    return 0;
}

// Holds a file open so that nobody else can delete it, says so by creating the second file, and runs until it is killed.
static int Lock(string file, string ready)
{
    using var held = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
    File.WriteAllBytes(ready, []);
    return Sleep();
}

// behavior.txt: line 1 the record file, line 2 the behavior, line 3 its argument. Every start appends "<folder name>|<arguments>" to the record.
//   exit <code>     exits at once without a start marker
//   mark <code>     writes .started and exits
//   mark-hold <f>   writes .started, then runs until the file f exists
//   hang            runs until it is killed, without a start marker
//   hold <f>        runs until the file f exists, without a start marker
//   where <f>       appends its current folder to the file f and exits without a start marker
static int FakeVersion(string[] args)
{
    var folder = AppContext.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar);
    var lines = File.ReadAllLines(Path.Combine(folder, "behavior.txt"));
    File.AppendAllText(lines[0], Path.GetFileName(folder) + "|" + string.Join(" ", args) + Environment.NewLine);
    var argument = lines.Length > 2 ? lines[2] : "";
    switch (lines[1])
    {
        case "mark":
            File.WriteAllBytes(Path.Combine(folder, ".started"), []);
            return int.Parse(argument);
        case "mark-hold":
            File.WriteAllBytes(Path.Combine(folder, ".started"), []);
            return Hold(argument);
        case "hold":
            return Hold(argument);
        case "hang":
            return Sleep();
        case "where":
            File.AppendAllText(argument, Directory.GetCurrentDirectory() + Environment.NewLine);
            return 0;
        default:
            return int.Parse(argument);
    }
}

static int Hold(string file)
{
    while (!File.Exists(file))
    {
        Thread.Sleep(20);
    }

    return 0;
}

// Files beside the program say what "list" does:
//   list.json  what it prints; "[]" without the file
//   fail       it prints the list and exits with 1
//   hold       it answers only when the file is gone, so it hangs while the file stays
// Every run appends "<process id> <arguments>" to runs.txt. Any other argument runs until it is killed, like the tray.
static int FakeBellTower(string[] args)
{
    var folder = AppContext.BaseDirectory;
    File.AppendAllText(Path.Combine(folder, "runs.txt"), Environment.ProcessId + " " + string.Join(" ", args) + "\n");
    if (args is not ["list"])
    {
        return Sleep();
    }

    while (File.Exists(Path.Combine(folder, "hold")))
    {
        Thread.Sleep(20);
    }

    var list = Path.Combine(folder, "list.json");
    Console.Out.Write(File.Exists(list) ? File.ReadAllText(list) : "[]");
    return File.Exists(Path.Combine(folder, "fail")) ? 1 : 0;
}
