using System.Diagnostics;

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
