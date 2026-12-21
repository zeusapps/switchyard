using System.Security.Cryptography;
using System.Text;

namespace ZeusApps.Git.Avatars;

/// <summary>Where a person's picture comes from. Only the email decides it; nothing else about the commit is used.</summary>
public abstract record AvatarSource
{
    /// <summary>A known agent. The interface has its picture built in, so no request is made.</summary>
    public sealed record Agent(string Name) : AvatarSource;

    /// <summary>A picture to fetch from <paramref name="Url"/>. It never holds the email: the GitHub form holds the account id, and the Gravatar form the hash.</summary>
    public sealed record Remote(string Key, Uri Url) : AvatarSource;
}

/// <summary>The rules that turn an email into a picture source. Pure functions: no request is made here.</summary>
public static class AvatarSources
{
    public const string Claude = "claude";
    public const string Codex = "codex";

    private const string GitHubNoreplySuffix = "@users.noreply.github.com";

    /// <summary>
    /// The exact identities that agents write in their <c>Co-authored-by</c> trailer. Claude Code writes <c>Claude &lt;noreply@anthropic.com&gt;</c>;
    /// Codex writes <c>Codex &lt;noreply@openai.com&gt;</c> (openai/codex, <c>codex-rs/ext/git-attribution/src/world_state.rs</c>). A name alone never matches.
    /// </summary>
    private static readonly Dictionary<string, string> Agents = new(StringComparer.Ordinal)
    {
        ["noreply@anthropic.com"] = Claude,
        ["noreply@openai.com"] = Codex,
    };

    /// <summary>The email trimmed and lowercased, or null when there is no usable email (empty, or no <c>@</c>).</summary>
    public static string? Normalize(string? email)
    {
        var normal = email?.Trim().ToLowerInvariant();
        return normal is { Length: > 0 } && normal.Contains('@') ? normal : null;
    }

    /// <summary>The cache key of a normal-form email: the SHA256 hex of it. The key never holds the email.</summary>
    public static string KeyOf(string normalEmail) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(normalEmail)));

    /// <summary>True for the form of a cache key: 64 lowercase hex digits.</summary>
    public static bool IsKey(string? value) => value is { Length: 64 } && value.All(c => c is (>= '0' and <= '9') or (>= 'a' and <= 'f'));

    /// <summary>The source of the picture for an email, in this order: a known agent, the GitHub account of a noreply email, Gravatar. Null when the email is unusable.</summary>
    public static AvatarSource? Resolve(string? email)
    {
        if (Normalize(email) is not { } normal)
        {
            return null;
        }

        if (Agents.TryGetValue(normal, out var agent))
        {
            return new AvatarSource.Agent(agent);
        }

        var key = KeyOf(normal);
        return GitHubAccountId(normal) is { } id
            ? new AvatarSource.Remote(key, new Uri($"https://avatars.githubusercontent.com/u/{id}?s=60&v=4"))
            : new AvatarSource.Remote(key, new Uri($"https://gravatar.com/avatar/{key}?s=60&d=404"));
    }

    /// <summary>The account id of <c>&lt;digits&gt;+&lt;name&gt;@users.noreply.github.com</c>. The older form without digits has none.</summary>
    private static string? GitHubAccountId(string normal)
    {
        if (!normal.EndsWith(GitHubNoreplySuffix, StringComparison.Ordinal))
        {
            return null;
        }

        var local = normal[..^GitHubNoreplySuffix.Length];
        var plus = local.IndexOf('+');
        if (plus <= 0 || plus == local.Length - 1)
        {
            return null;
        }

        var id = local[..plus];
        return id.Length <= 18 && id.All(char.IsAsciiDigit) ? id : null;
    }
}
