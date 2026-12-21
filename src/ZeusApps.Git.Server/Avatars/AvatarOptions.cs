namespace ZeusApps.Git.Server.Avatars;

/// <summary>How author pictures are fetched. A test replaces the HTTP handler, so that it never reaches Gravatar or GitHub; none of this is a setting of the user.</summary>
public sealed record AvatarOptions
{
    /// <summary>The handler of the HTTP client for pictures. Null: the system's, with no cookies. Tests answer from memory.</summary>
    public HttpMessageHandler? Handler { get; init; }
}
