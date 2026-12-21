#Requires -Version 7.0
<#
.SYNOPSIS
Collects Switchyard's license and the license texts of everything a published folder ships into one output folder.

.DESCRIPTION
Reads the published folder's switchyard.deps.json for the NuGet packages and the runtime packs, and adds the interface's npm licenses,
the Material Icon Theme license, the Bootstrap Icons license (the openai icon) and the WebView2 loader license. Writes LICENSE.txt and NOTICES.txt to the output folder.
It fails, naming the package, when a shipped package has no license text: a license file in the package, a file named by its
nuspec, or a license expression whose text is a checked-in file in the SPDX folder.
#>
param(
    [Parameter(Mandatory)][string]$PublishFolder,
    [Parameter(Mandatory)][string]$OutputFolder,
    [string]$LicenseFile,
    [string]$PackagesFolder,
    [string]$SpdxFolder,
    [string]$WebView2LoaderLicense,
    [string]$BootstrapIconsLicense,
    [string]$NpmLicenses,
    [string]$IconThemeFolder
)

$ErrorActionPreference = 'Stop'
$repository = Split-Path $PSScriptRoot -Parent
if (!$LicenseFile) { $LicenseFile = Join-Path $repository 'LICENSE' }
if (!$PackagesFolder) { $PackagesFolder = if ($env:NUGET_PACKAGES) { $env:NUGET_PACKAGES } else { Join-Path $HOME '.nuget/packages' } }
if (!$SpdxFolder) { $SpdxFolder = Join-Path $repository 'third-party-licenses/spdx' }
if (!$WebView2LoaderLicense) { $WebView2LoaderLicense = Join-Path $repository 'third-party-licenses/webview2-loader.txt' }
if (!$BootstrapIconsLicense) { $BootstrapIconsLicense = Join-Path $repository 'third-party-licenses/bootstrap-icons.txt' }
if (!$NpmLicenses) { $NpmLicenses = Join-Path $repository 'ui/dist/ui/3rdpartylicenses.txt' }
if (!$IconThemeFolder) { $IconThemeFolder = Join-Path $repository 'ui/node_modules/material-icon-theme' }

$licenseName = '^(LICENSE|LICENCE|COPYING)([._-].*)?$'
$noticeName = '^(THIRD-PARTY-NOTICES|NOTICE)([._-].*)?$'

function Read-Text([string]$Path) { return (Get-Content -LiteralPath $Path -Raw -Encoding utf8).TrimEnd() }

function Get-TopFiles([string]$Folder, [string]$Pattern) {
    return @(Get-ChildItem -LiteralPath $Folder -File | Where-Object { $_.Name -match $Pattern })
}

function Read-Nuspec([string]$Folder) {
    $nuspec = Get-ChildItem -LiteralPath $Folder -Filter '*.nuspec' -File | Select-Object -First 1
    if (!$nuspec) { return $null }
    return [xml](Get-Content -LiteralPath $nuspec.FullName -Raw -Encoding utf8)
}

$sections = [System.Collections.Generic.List[string]]::new()

function Add-Section([string]$Name, [string]$Version, [string]$License, [string]$Source, [string[]]$Texts) {
    $head = "Package: $Name`nVersion: $Version`nLicense: $License`nSource: $Source"
    $sections.Add($head + "`n`n" + ($Texts -join "`n`n"))
}

$deps = Get-Content -LiteralPath (Join-Path $PublishFolder 'switchyard.deps.json') -Raw | ConvertFrom-Json
foreach ($entry in $deps.libraries.PSObject.Properties) {
    $type = $entry.Value.type
    if ($type -notin @('package', 'runtimepack')) { continue }
    $slash = $entry.Name.LastIndexOf('/')
    $name = $entry.Name.Substring(0, $slash)
    $version = $entry.Name.Substring($slash + 1)
    $id = if ($type -eq 'runtimepack') { $name -replace '^runtimepack\.', '' } else { $name }
    $folder = Join-Path $PackagesFolder (Join-Path $id.ToLowerInvariant() $version)
    $label = "$id $version"
    if (!(Test-Path -LiteralPath $folder -PathType Container)) { throw "License text missing for package $label (its folder was not found)." }

    if ($type -eq 'runtimepack') {
        $files = @(Get-TopFiles $folder $licenseName) + @(Get-TopFiles $folder $noticeName)
        if (@(Get-TopFiles $folder $licenseName).Count -eq 0) { throw "License text missing for package $label." }
        Add-Section $id $version 'see the text' 'the runtime pack' ($files | ForEach-Object { "--- $($_.Name) ---`n" + (Read-Text $_.FullName) })
        continue
    }

    $nuspec = Read-Nuspec $folder
    $metadata = if ($nuspec) { $nuspec.package.metadata } else { $null }
    $texts = @()
    $expression = 'see the text'
    $source = 'the package'
    $files = Get-TopFiles $folder $licenseName
    if ($files.Count -gt 0) {
        $texts = $files | ForEach-Object { Read-Text $_.FullName }
    } elseif ($metadata -and $metadata.license -and $metadata.license.type -eq 'file') {
        $path = Join-Path $folder $metadata.license.InnerText
        if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "License text missing for package $label (the file named in its nuspec is absent)." }
        $texts = @(Read-Text $path)
    } elseif ($metadata -and $metadata.license -and $metadata.license.type -eq 'expression') {
        $expression = $metadata.license.InnerText
        $source = 'the SPDX text for the license expression'
        foreach ($spdx in ($expression -split '\s+(?:OR|AND|WITH)\s+|[()\s]+' | Where-Object { $_ })) {
            $path = Join-Path $SpdxFolder "$spdx.txt"
            if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "License text missing for package $label (no checked-in text for $spdx)." }
            $texts += "--- $spdx ---`n" + (Read-Text $path)
        }
    }
    if ($texts.Count -eq 0) { throw "License text missing for package $label." }
    $authors = if ($metadata -and $metadata.authors) { "`nAuthors: $($metadata.authors)" } else { '' }
    Add-Section $id $version ($expression + $authors) $source $texts
}

$loader = Join-Path $PublishFolder 'WebView2Loader.dll'
if (Test-Path -LiteralPath $loader) {
    if (!(Test-Path -LiteralPath $WebView2LoaderLicense -PathType Leaf)) { throw 'License text missing for WebView2Loader.dll.' }
    $loaderVersion = (Get-Item -LiteralPath $loader).VersionInfo.ProductVersion
    Add-Section 'WebView2 loader (WebView2Loader.dll)' $loaderVersion 'BSD-style, Microsoft' 'checked in: third-party-licenses/webview2-loader.txt' @(Read-Text $WebView2LoaderLicense)
}

$iconLicense = Join-Path $IconThemeFolder 'LICENSE'
if (!(Test-Path -LiteralPath $iconLicense -PathType Leaf)) { throw 'License text missing for package material-icon-theme.' }
$iconVersion = (Get-Content -LiteralPath (Join-Path $IconThemeFolder 'package.json') -Raw | ConvertFrom-Json).version
Add-Section 'material-icon-theme' $iconVersion 'MIT' 'its LICENSE file' @(Read-Text $iconLicense)

if (!(Test-Path -LiteralPath $BootstrapIconsLicense -PathType Leaf)) { throw 'License text missing for Bootstrap Icons (the openai icon).' }
Add-Section 'Bootstrap Icons (the openai icon)' 'icons/openai.svg' 'MIT' 'checked in: third-party-licenses/bootstrap-icons.txt' @(Read-Text $BootstrapIconsLicense)

if (!(Test-Path -LiteralPath $NpmLicenses -PathType Leaf) -or (Get-Item -LiteralPath $NpmLicenses).Length -eq 0) { throw 'License text missing for the interface packages (3rdpartylicenses.txt).' }
$sections.Add("Interface packages (npm), as written by the interface build:`n`n" + (Read-Text $NpmLicenses))

New-Item -ItemType Directory -Path $OutputFolder -Force | Out-Null
$rule = "`n`n" + ('=' * 78) + "`n`n"
$notices = "Third-party software shipped with Switchyard`n`nSwitchyard's own license is in LICENSE.txt.`n" + $rule + ($sections -join $rule) + "`n"
[IO.File]::WriteAllText((Join-Path $OutputFolder 'NOTICES.txt'), ($notices -replace "`r`n", "`n"), [Text.UTF8Encoding]::new($false))
Copy-Item -LiteralPath $LicenseFile -Destination (Join-Path $OutputFolder 'LICENSE.txt') -Force
Write-Host "Licenses: $($sections.Count - 1) entries and the interface licenses in $OutputFolder"
