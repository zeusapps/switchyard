#Requires -Version 7.0
<#
.SYNOPSIS
Makes the release signing key pair: the public key goes into the repository, the private key into a file that you name outside it.

.DESCRIPTION
Writes a P-256 key pair. The public key is written to docs/release-signing-key.pub.pem (embedded in the app and read by the release
workflow). The private key is written only to -PrivateKeyPath, which must be outside this repository and must not exist yet, so that
it can never be committed and an old key is never overwritten. Keep that file somewhere safe: without it no release can be signed.
Nothing is sent anywhere. The script prints the fingerprint of the public key (for docs/releases.md) and the command that stores the
private key as the RELEASE_SIGNING_KEY secret of the protected "release" environment; run that command yourself.

The committed public key is the real release key. Running this script again replaces it, which needs -ReplacePublicKey and the
key-change procedure in docs/releases.md (a key change after a release needs the bridging release described there).
#>
param(
    [Parameter(Mandatory)][string]$PrivateKeyPath,
    [string]$PublicKeyPath = (Join-Path (Split-Path $PSScriptRoot -Parent) 'docs/release-signing-key.pub.pem'),
    [switch]$ReplacePublicKey
)

$ErrorActionPreference = 'Stop'
$repository = [IO.Path]::GetFullPath((Split-Path $PSScriptRoot -Parent)).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
$private = [IO.Path]::GetFullPath($PrivateKeyPath)
$public = [IO.Path]::GetFullPath($PublicKeyPath)
$comparison = if ($IsWindows) { [StringComparison]::OrdinalIgnoreCase } else { [StringComparison]::Ordinal }

if ($private.StartsWith($repository + [IO.Path]::DirectorySeparatorChar, $comparison) -or $private.Equals($repository, $comparison)) {
    throw "The private key must be outside the repository ($repository). Choose a folder that is not under it."
}
if (Test-Path -LiteralPath $private) { throw "$private exists already. It is never overwritten; choose a new path." }
if ((Test-Path -LiteralPath $public) -and -not $ReplacePublicKey) {
    throw "$public exists already. Run again with -ReplacePublicKey to replace it (see docs/releases.md for a key change after a release)."
}

$key = [Security.Cryptography.ECDsa]::Create([Security.Cryptography.ECCurve]::CreateFromFriendlyName('nistP256'))
try {
    [byte[]]$der = $key.ExportSubjectPublicKeyInfo()
    $fingerprint = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($der)).ToLowerInvariant()

    New-Item -ItemType Directory -Path (Split-Path $private -Parent) -Force | Out-Null
    New-Item -ItemType File -Path $private | Out-Null
    if (-not $IsWindows) { chmod 600 $private }
    [IO.File]::WriteAllText($private, $key.ExportPkcs8PrivateKeyPem() + "`n")
    New-Item -ItemType Directory -Path (Split-Path $public -Parent) -Force | Out-Null
    [IO.File]::WriteAllText($public, $key.ExportSubjectPublicKeyInfoPem() + "`n")
} finally {
    $key.Dispose()
}

Write-Host "Public key:  $public"
Write-Host "Private key: $private (keep it safe and outside the repository; it is not printed)"
Write-Host "Fingerprint (SHA-256 of the DER public key): $fingerprint"
Write-Host ''
Write-Host 'Next, in this order:'
Write-Host '  1. Put the fingerprint in docs/releases.md and commit the public key.'
Write-Host '  2. Create the protected "release" environment on GitHub, then store the private key as its secret:'
Write-Host "       Get-Content -Raw -LiteralPath '$private' | gh secret set RELEASE_SIGNING_KEY --env release"
