using System.Security.Cryptography;

namespace ZeusApps.Git.Server.Updates;

/// <summary>Verifies the detached publisher signature (ECDSA P-256 / SHA-256, DER) over the exact bytes of a release description.</summary>
public sealed class ReleaseSignatureVerifier(string publicKeyPem)
{
    /// <summary>The key built into this version: <c>docs/release-signing-key.pub.pem</c>, which the release workflow also checks against.</summary>
    public static string OfficialKeyPem { get; } = ReadOfficialKey();

    public bool IsValid(byte[] description, byte[] signature)
    {
        try
        {
            using var key = ECDsa.Create();
            key.ImportFromPem(publicKeyPem);
            return key.VerifyData(description, signature, HashAlgorithmName.SHA256, DSASignatureFormat.Rfc3279DerSequence);
        }
        catch (Exception e) when (e is CryptographicException or ArgumentException)
        {
            return false;
        }
    }

    private static string ReadOfficialKey()
    {
        using var stream = typeof(ReleaseSignatureVerifier).Assembly.GetManifestResourceStream("release-signing-key.pub.pem")!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
