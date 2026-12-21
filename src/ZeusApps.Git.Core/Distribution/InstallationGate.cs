using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Distribution;

/// <summary>A machine-wide lock for changes to one installation's selection.</summary>
public sealed class InstallationGate : IDisposable
{
    private readonly Mutex mutex;

    public InstallationGate(string root, int timeoutMilliseconds = 10000)
    {
        var key = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Path.GetFullPath(root).ToUpperInvariant())));
        mutex = new Mutex(false, "Local\\Switchyard-install-" + key);
        try
        {
            if (!mutex.WaitOne(timeoutMilliseconds))
            {
                mutex.Dispose();
                throw new IOException("Another start or update of this installation is busy. Try again in a moment.");
            }
        }
        catch (AbandonedMutexException)
        {
        }
    }

    public void Dispose()
    {
        mutex.ReleaseMutex();
        mutex.Dispose();
    }
}
