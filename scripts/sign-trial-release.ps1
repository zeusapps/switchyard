#Requires -Version 7.0
<#
.SYNOPSIS
Puts a TRIAL package into a trial feed folder and signs its description with a trial private key. A test tool for docs/development.md "Trying updates".

.DESCRIPTION
Copies the ZIP, its .sha256 and its .release.json (from scripts/package.ps1 -TrialFeed) into -FeedFolder and writes the .release.json.sig
beside them: ECDSA P-256 / SHA-256, DER, over the exact bytes of the description, as the release workflow does. Refuses a description
that is not a trial one, so it can never sign a real release, and a key that is not a PEM private key. The private key belongs to a
throwaway pair in a temporary folder; this script never writes it anywhere and sends nothing.
#>
param(
    [Parameter(Mandatory)][string]$Package,
    [Parameter(Mandatory)][string]$PrivateKey,
    [Parameter(Mandatory)][string]$FeedFolder
)

$ErrorActionPreference = 'Stop'
$Package = (Resolve-Path -LiteralPath $Package).Path
if ($Package -notmatch 'switchyard-(\d+\.\d+\.\d+)-win-x64\.zip$') { throw "Expected switchyard-VERSION-win-x64.zip, not $Package." }
$base = $Package.Substring(0, $Package.Length - 4)
$description = "$base.release.json"
$json = Get-Content -LiteralPath $description -Raw | ConvertFrom-Json
if (-not $json.trialFeed) { throw "$description is not a trial description (no trialFeed), so it is not signed." }

$signer = [Security.Cryptography.ECDsa]::Create()
try {
    $signer.ImportFromPem((Get-Content -LiteralPath $PrivateKey -Raw))
    $bytes = [IO.File]::ReadAllBytes($description)
    $signature = $signer.SignData($bytes, [Security.Cryptography.HashAlgorithmName]::SHA256, [Security.Cryptography.DSASignatureFormat]::Rfc3279DerSequence)
} finally { $signer.Dispose() }

New-Item -ItemType Directory -Path $FeedFolder -Force | Out-Null
foreach ($file in @($Package, "$Package.sha256", $description)) { Copy-Item -LiteralPath $file -Destination $FeedFolder -Force }
[IO.File]::WriteAllBytes((Join-Path $FeedFolder ([IO.Path]::GetFileName($description) + '.sig')), $signature)
Write-Host "Version $($Matches[1]) is in $FeedFolder, signed for the feed $($json.trialFeed)."
