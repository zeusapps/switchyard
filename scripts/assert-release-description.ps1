#Requires -Version 7.0
<#
.SYNOPSIS
Refuses a release description that must not be published: a trial package, or a package built from a modified tree.

.DESCRIPTION
The release workflow runs this on the description it is about to sign (and Validate runs it on the package it uploads). A package made with
scripts/package.ps1 -TrialFeed names that feed in "trialFeed" and looks for updates on this computer, so it can never be a release; a
commit ending in "-modified" means the package was made with -AllowDirty. The check reads the description itself, not the switches that
made it. Exits with an error when the description is not publishable.
#>
param(
    [Parameter(Mandatory)][string]$Description
)

$ErrorActionPreference = 'Stop'
$text = Get-Content -LiteralPath $Description -Raw
$json = $text | ConvertFrom-Json
if ($null -eq $json.contract -or [string]::IsNullOrEmpty($json.contract.commit)) { throw "$Description is not a release description." }
if ($json.PSObject.Properties.Name -contains 'trialFeed' -or $text -match '(?i)trial\s*feed') { throw "$Description is a trial package (feed $($json.trialFeed)), which must never be released." }
if ($json.contract.commit -match '-modified$') { throw "$Description was built from a modified working tree ($($json.contract.commit)), which must never be released." }
Write-Host "$Description is a publishable description (version $($json.contract.version), commit $($json.contract.commit))."
