using System.Net;
using System.Reflection;
using System.Text.RegularExpressions;

namespace ZeusApps.Git.Server.Updates;

/// <summary>
/// Where this build looks for updates and which key it trusts. A release build uses the official feed and the committed key. A trial
/// build (<c>SwitchyardTrialFeed</c> and <c>SwitchyardTrialKey</c> given at build time, docs/development.md "Trying updates") uses a feed on
/// this computer and a throwaway key instead, and says "trial feed" wherever it shows its version. Nothing here is a setting of the user.
/// </summary>
public sealed record FeedSettings(string? TrialFeed, string KeyPem)
{
    public const string TrialLabel = "trial feed";

    /// <summary>The settings compiled into this build.</summary>
    public static FeedSettings Current { get; } = FromAssembly();

    public bool IsTrial => TrialFeed is not null;

    /// <summary>The version as shown to the user: the number, with "(trial feed)" for a trial build.</summary>
    public string Label(string number) => IsTrial ? number + " (" + TrialLabel + ")" : number;

    /// <summary>
    /// A trial feed must be a plain <c>http://</c> address on this computer with a port and nothing else; anything else is refused, so
    /// that a trial build can never be pointed at a network address. Returns the address without a trailing slash.
    /// </summary>
    public static string ParseTrialFeed(string address)
    {
        if (!Uri.TryCreate(address, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttp || uri.IsDefaultPort || uri.UserInfo.Length != 0
            || uri.PathAndQuery != "/" || uri.Fragment.Length != 0 || !IsLoopback(uri))
        {
            throw new ArgumentException("A trial feed must be http://127.0.0.1:PORT (or localhost or [::1]), nothing else.", nameof(address));
        }

        return uri.GetLeftPart(UriPartial.Authority);
    }

    /// <summary>
    /// Settings for a trial build when <paramref name="trialFeed"/> is given, otherwise the official ones. <paramref name="trialKeyBody"/> is the
    /// base64 of the trial public key (the body of its PEM); a trial feed without a key is refused.
    /// </summary>
    public static FeedSettings Create(string? trialFeed, string? trialKeyBody, string officialKeyPem)
    {
        if (string.IsNullOrWhiteSpace(trialFeed))
        {
            return new FeedSettings(null, officialKeyPem);
        }

        var feed = ParseTrialFeed(trialFeed);
        if (string.IsNullOrWhiteSpace(trialKeyBody) || !Regex.IsMatch(trialKeyBody, "^[A-Za-z0-9+/=]+$"))
        {
            throw new ArgumentException("A trial feed needs a trial public key.", nameof(trialKeyBody));
        }

        return new FeedSettings(feed, "-----BEGIN PUBLIC KEY-----\n" + trialKeyBody + "\n-----END PUBLIC KEY-----\n");
    }

    private static bool IsLoopback(Uri uri) =>
        uri.HostNameType switch
        {
            UriHostNameType.IPv4 or UriHostNameType.IPv6 => IPAddress.TryParse(uri.IdnHost, out var ip) && IPAddress.IsLoopback(ip),
            _ => uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase),
        };

    private static FeedSettings FromAssembly()
    {
        string? Metadata(string key) => typeof(FeedSettings).Assembly.GetCustomAttributes<AssemblyMetadataAttribute>().FirstOrDefault(a => a.Key == key)?.Value;
        return Create(Metadata("SwitchyardTrialFeed"), Metadata("SwitchyardTrialKey"), ReleaseSignatureVerifier.OfficialKeyPem);
    }
}
