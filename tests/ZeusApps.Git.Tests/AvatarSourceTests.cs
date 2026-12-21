using ZeusApps.Git.Avatars;

namespace ZeusApps.Git.Tests;

public sealed class AvatarSourceTests
{
    [Fact]
    public void An_email_is_trimmed_and_lowercased()
    {
        Assert.Equal("ann@example.com", AvatarSources.Normalize(" Ann@Example.COM "));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not an email")]
    public void An_email_without_an_at_sign_has_no_source(string? email)
    {
        Assert.Null(AvatarSources.Normalize(email));
        Assert.Null(AvatarSources.Resolve(email));
    }

    [Fact]
    public void Gravatar_is_asked_by_the_hash_of_the_normal_form_and_the_address_holds_no_email()
    {
        var source = Assert.IsType<AvatarSource.Remote>(AvatarSources.Resolve(" Ann@Example.COM "));

        Assert.Equal(AvatarSources.KeyOf("ann@example.com"), source.Key);
        Assert.Equal($"https://gravatar.com/avatar/{source.Key}?s=60&d=404", source.Url.ToString());
        Assert.Equal(64, source.Key.Length);
        Assert.DoesNotContain("ann", source.Url.ToString(), StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void A_github_noreply_email_with_an_id_gives_the_picture_of_the_account_and_sends_no_email()
    {
        var source = Assert.IsType<AvatarSource.Remote>(AvatarSources.Resolve("12345+Octo@users.noreply.github.com"));

        Assert.Equal("https://avatars.githubusercontent.com/u/12345?s=60&v=4", source.Url.ToString());
        Assert.DoesNotContain("octo", source.Url.ToString(), StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("octo@users.noreply.github.com")]
    [InlineData("abc+octo@users.noreply.github.com")]
    [InlineData("+octo@users.noreply.github.com")]
    [InlineData("12345+@users.noreply.github.com")]
    public void A_github_noreply_email_without_an_id_goes_to_gravatar(string email)
    {
        var source = Assert.IsType<AvatarSource.Remote>(AvatarSources.Resolve(email));

        Assert.StartsWith("https://gravatar.com/avatar/", source.Url.ToString(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("noreply@anthropic.com", AvatarSources.Claude)]
    [InlineData(" NoReply@Anthropic.com ", AvatarSources.Claude)]
    [InlineData("noreply@openai.com", AvatarSources.Codex)]
    public void A_known_agent_email_gives_the_built_in_picture(string email, string agent)
    {
        Assert.Equal(new AvatarSource.Agent(agent), AvatarSources.Resolve(email));
    }

    [Fact]
    public void A_name_alone_never_makes_an_agent()
    {
        Assert.IsType<AvatarSource.Remote>(AvatarSources.Resolve("claude@example.com"));
    }

    [Fact]
    public void Only_sixty_four_lowercase_hex_digits_are_a_key()
    {
        Assert.True(AvatarSources.IsKey(AvatarSources.KeyOf("ann@example.com")));
        Assert.False(AvatarSources.IsKey(AvatarSources.KeyOf("ann@example.com").ToUpperInvariant()));
        Assert.False(AvatarSources.IsKey("ann@example.com"));
        Assert.False(AvatarSources.IsKey("../" + new string('a', 61)));
        Assert.False(AvatarSources.IsKey(null));
    }
}
