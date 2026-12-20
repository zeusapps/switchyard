using System.Text.RegularExpressions;

namespace ZeusApps.Git.Repositories;

/// <summary>
/// Decision 5: removes the user info of a URL (<c>scheme://user:secret@host</c> becomes <c>scheme://host</c>) from any text. Every
/// message that the server sends and every line that it logs for network work passes through it. The user info ends at the last
/// <c>@</c> before the first <c>/</c> or white space, so a token that contains an <c>@</c> is removed whole.
/// </summary>
public static partial class UrlRedactor
{
    [GeneratedRegex(@"(?<scheme>[A-Za-z][A-Za-z0-9+.\-]*://)[^/\s]*@", RegexOptions.CultureInvariant)]
    private static partial Regex UserInfo();

    public static string Redact(string text) => string.IsNullOrEmpty(text) ? text : UserInfo().Replace(text, "${scheme}");
}
