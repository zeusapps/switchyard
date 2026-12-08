using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Server;

/// <summary>
/// The credentials of one run: single-use connect tokens that the window exchanges for a session cookie. Everything is kept
/// in memory, so nothing survives a restart and a credential from an earlier run never matches.
/// </summary>
public sealed class LocalAccess(TimeProvider timeProvider)
{
    public static readonly TimeSpan TokenLifetime = TimeSpan.FromSeconds(60);
    private const int MaximumPendingTokens = 100;

    private readonly Lock gate = new();
    private readonly List<(byte[] Token, DateTimeOffset Expires)> pending = [];
    private readonly byte[] session = Encoding.ASCII.GetBytes(NewSecret());

    /// <summary>Includes a random ID of the run: cookies are shared between ports on one address, so two copies must not clash.</summary>
    public string CookieName { get; } = "switchyard-" + Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(8));

    public string SessionValue => Encoding.ASCII.GetString(session);

    public string IssueToken()
    {
        var token = NewSecret();
        lock (gate)
        {
            var now = timeProvider.GetUtcNow();
            pending.RemoveAll(entry => entry.Expires <= now);
            if (pending.Count >= MaximumPendingTokens)
            {
                throw new InvalidOperationException("Too many connect tokens are waiting to be used.");
            }

            pending.Add((Encoding.ASCII.GetBytes(token), now + TokenLifetime));
        }

        return token;
    }

    /// <summary>Accepts a token once. Every waiting token is compared, so the time taken does not show which one matched.</summary>
    public bool TryExchange(string? token)
    {
        if (token is null)
        {
            return false;
        }

        var candidate = Encoding.UTF8.GetBytes(token);
        lock (gate)
        {
            var now = timeProvider.GetUtcNow();
            var match = -1;
            for (var i = 0; i < pending.Count; i++)
            {
                if (SameBytes(candidate, pending[i].Token) && pending[i].Expires > now)
                {
                    match = i;
                }
            }

            if (match < 0)
            {
                return false;
            }

            pending.RemoveAt(match);
            return true;
        }
    }

    public bool IsValidSession(string? cookie) => cookie is not null && SameBytes(Encoding.UTF8.GetBytes(cookie), session);

    private static bool SameBytes(byte[] a, byte[] b) => a.Length == b.Length && CryptographicOperations.FixedTimeEquals(a, b);

    private static string NewSecret() => Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(32));
}
