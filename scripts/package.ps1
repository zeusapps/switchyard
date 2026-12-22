#Requires -Version 7.0
<#
.SYNOPSIS
Builds the release package for one version: the ZIP, its SHA-256 file and the release description, under artifacts/releases (ignored by Git).

.DESCRIPTION
The ZIP holds the installation: switchyard.exe (the launcher), installation.json, current.json, versions/<version>/ (the app and its
release.json) and licenses/. The description beside the ZIP holds the version, the commit, every file of the version with its size and
SHA-256, and the SHA-256 of the ZIP. Needs no .NET runtime, Node.js or administrator rights on the machine that runs the result.

Only a package made without -AllowDirty, -TrialFeed and -TrialKey is a release (the MSBuild property SwitchyardRelease). Every other
package is a development build, with its own data folder, title and icon.

The script refuses a version that is not MAJOR.MINOR.PATCH or differs from Directory.Build.props, and a working tree with uncommitted
changes. -AllowDirty is for trial packages made before the change is committed; the commit in the description then ends in "-modified".
-TrialFeed and -TrialKey make a TRIAL package for trying updates by hand (docs/development.md, "Trying updates"): the app is built to look for
updates at that address on this computer (http://127.0.0.1:PORT only) and to trust the given public key PEM instead of the official ones.
Its description says "trialFeed", the app says "trial feed" next to its version, and the release workflow refuses it. Only a trial package
may take -Version other than Directory.Build.props, and it needs -OutputDirectory, so that it never lands among the real packages.
The script does not touch any installed Switchyard or the data folder. It runs at below-normal priority.
#>
param(
    [string]$Version,
    [string]$OutputDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/releases'),
    [switch]$AllowDirty,
    [string]$TrialFeed,
    [string]$TrialKey
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repository = Split-Path $PSScriptRoot -Parent
$runtime = 'win-x64'
try { [Diagnostics.Process]::GetCurrentProcess().PriorityClass = [Diagnostics.ProcessPriorityClass]::BelowNormal } catch { }

function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command $($Arguments -join ' ') failed with exit code $LASTEXITCODE." }
}

function Get-RelativeName([string]$Root, [string]$Path) {
    return [IO.Path]::GetRelativePath($Root, $Path).Replace('\', '/')
}

function Get-FileEntry([string]$Path) {
    return [ordered]@{ size = (Get-Item -LiteralPath $Path).Length; sha256 = (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }
}

Push-Location $repository
$staging = Join-Path ([IO.Path]::GetTempPath()) "switchyard-package-$([guid]::NewGuid().ToString('N'))"
try {
    $projectVersion = ([xml](Get-Content -LiteralPath 'Directory.Build.props' -Raw)).Project.PropertyGroup.Version
    if (!$Version) { $Version = $projectVersion }
    if ($Version -notmatch '^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$') { throw "Expected a version of the form MAJOR.MINOR.PATCH, not '$Version'." }
    $properties = @()
    if ($TrialFeed -or $TrialKey) {
        if (!$TrialFeed -or !$TrialKey) { throw 'A trial package needs both -TrialFeed and -TrialKey.' }
        if ($TrialFeed -notmatch '^http://(127\.0\.0\.1|localhost|\[::1\]):[0-9]{1,5}$') { throw "-TrialFeed must be http://127.0.0.1:PORT (or localhost or [::1]), not '$TrialFeed'." }
        if (!$PSBoundParameters.ContainsKey('OutputDirectory')) { throw 'A trial package needs -OutputDirectory, so that it is not mixed with real packages.' }
        $TrialKey = (Resolve-Path -LiteralPath $TrialKey).Path
        $keyText = Get-Content -LiteralPath $TrialKey -Raw
        if ($keyText -notmatch '-----BEGIN PUBLIC KEY-----' -or $keyText -match 'PRIVATE KEY') { throw '-TrialKey must be a public key PEM and nothing else.' }
        $properties = @("-p:SwitchyardTrialFeed=$TrialFeed", "-p:SwitchyardTrialKey=$TrialKey")
        if ($Version -cne $projectVersion) { $properties += "-p:Version=$Version" }
    } elseif ($Version -cne $projectVersion) { throw "Version $Version differs from Directory.Build.props ($projectVersion)." }
    $changes = (git --no-optional-locks status --porcelain) -join "`n"
    if ($LASTEXITCODE -ne 0) { throw 'git status failed.' }
    if ($changes -and !$AllowDirty) { throw "The working tree has uncommitted changes, so no package was made:`n$changes" }
    $commit = (git --no-optional-locks rev-parse --short=7 HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $commit -notmatch '^[0-9a-f]{7,40}$') { throw 'Could not determine the commit.' }
    if ($changes) { $commit += '-modified' }
    # Marks the app and the launcher as a release. -AllowDirty makes no release, also on a clean tree.
    if (!$AllowDirty -and !$TrialFeed) { $properties += '-p:SwitchyardRelease=true' }

    $name = "switchyard-$Version-$runtime"
    $package = [IO.Path]::GetFullPath((Join-Path $OutputDirectory $name))
    $zip = "$package.zip"
    $versionFolder = Join-Path $package "versions/$Version"
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    Remove-Item -LiteralPath $package, $zip, "$zip.sha256", "$package.release.json" -Recurse -Force -ErrorAction SilentlyContinue
    New-Item -ItemType Directory -Path $versionFolder -Force | Out-Null

    # A restore with both --locked-mode and a runtime identifier fails with NU1004; the runtime is already part of the locked restore.
    Invoke-Checked dotnet @('restore', '--locked-mode')
    Invoke-Checked dotnet (@('publish', 'src/ZeusApps.Git.Desktop', '-c', 'Release', '-r', $runtime, '--self-contained', '--no-restore', '-o', $versionFolder) + $properties)
    Get-ChildItem $versionFolder -Filter '*.pdb' | Remove-Item
    Invoke-Checked dotnet (@('publish', 'src/ZeusApps.Git.Launcher', '-c', 'Release', '-r', $runtime, '--self-contained', '--no-restore', '-p:PublishSingleFile=true', '-o', "$staging/launcher") + $properties)
    Copy-Item -LiteralPath "$staging/launcher/switchyard.exe" -Destination (Join-Path $package 'switchyard.exe')

    & (Join-Path $PSScriptRoot 'collect-licenses.ps1') -PublishFolder $versionFolder -OutputFolder (Join-Path $package 'licenses')

    $files = [ordered]@{}
    foreach ($file in Get-ChildItem $versionFolder -File -Recurse | Sort-Object { Get-RelativeName $versionFolder $_.FullName }) {
        $files[(Get-RelativeName $versionFolder $file.FullName)] = Get-FileEntry $file.FullName
    }
    $contract = [ordered]@{ version = $Version; commit = $commit; runtime = $runtime; selfContained = $true; layout = 1; files = $files }
    $json = { param($value) ($value | ConvertTo-Json -Depth 10) }
    & $json $contract | Set-Content -LiteralPath (Join-Path $versionFolder 'release.json') -Encoding utf8NoBOM
    & $json ([ordered]@{ layout = 1 }) | Set-Content -LiteralPath (Join-Path $package 'installation.json') -Encoding utf8NoBOM
    & $json ([ordered]@{ version = $Version }) | Set-Content -LiteralPath (Join-Path $package 'current.json') -Encoding utf8NoBOM

    [IO.Compression.ZipFile]::CreateFromDirectory($package, $zip, [IO.Compression.CompressionLevel]::Optimal, $false)
    $archiveHash = (Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash.ToLowerInvariant()
    "$archiveHash  $name.zip" | Set-Content -LiteralPath "$zip.sha256" -Encoding ascii
    $description = [ordered]@{ contract = $contract; archiveHash = $archiveHash }
    if ($TrialFeed) { $description['trialFeed'] = $TrialFeed }
    & $json $description | Set-Content -LiteralPath "$package.release.json" -Encoding utf8NoBOM

    # Check what was built: every listed file is in the ZIP under versions/<version>/ with its size and hash.
    $archive = [IO.Compression.ZipFile]::OpenRead($zip)
    try {
        $entries = @{}
        foreach ($entry in $archive.Entries) { $entries[$entry.FullName] = $entry }
        foreach ($required in @('switchyard.exe', 'installation.json', 'current.json', "versions/$Version/release.json", 'licenses/LICENSE.txt', 'licenses/NOTICES.txt')) {
            if (!$entries.ContainsKey($required)) { throw "The ZIP lacks $required." }
        }
        foreach ($listed in $files.GetEnumerator()) {
            $entry = $entries["versions/$Version/$($listed.Key)"]
            if (!$entry) { throw "The ZIP lacks the listed file $($listed.Key)." }
            $stream = $entry.Open()
            try { $hash = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream)).ToLowerInvariant() } finally { $stream.Dispose() }
            if ($entry.Length -ne $listed.Value.size -or $hash -ne $listed.Value.sha256) { throw "The ZIP's copy of $($listed.Key) does not match the description." }
        }
    } finally { $archive.Dispose() }

    Write-Host "Version: $Version ($commit)$(if ($TrialFeed) { " TRIAL PACKAGE for the feed $TrialFeed, never to be released" } elseif ($AllowDirty) { ' DEVELOPMENT BUILD, not a release' })"
    Write-Host "Package: $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB)"
    Write-Host "SHA-256: $archiveHash"
    Write-Host "Files:   $($files.Count) listed in $package.release.json"
} finally {
    Remove-Item -LiteralPath $staging -Recurse -Force -ErrorAction SilentlyContinue
    Pop-Location
}
