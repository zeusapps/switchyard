#Requires -Version 7.0
<#
.SYNOPSIS
Extracts a release package into a disposable folder and starts it through its launcher in a real window, as an installed release runs.

.DESCRIPTION
Uses a disposable install folder, data folder and Start menu folder, never the user's. The check passes when the window reports that it
is ready and closes (the exit code of the app passes through the launcher), and the version wrote its start marker, which only a copy
that runs from an installation does. The package is the ZIP from scripts/package.ps1.

-ExpectedKind is the kind the package must run as, "release" by default: the app names a development build in its first log line, and a
release does not. So a release package without the release mark fails here. Pass "development" for a package made with -AllowDirty or for
a trial feed. A release package checks the official feed for updates when it starts.
#>
param(
    [Parameter(Mandatory)][string]$Package,
    [ValidateSet('release', 'development')][string]$ExpectedKind = 'release',
    [string]$LogDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/smoke-package')
)

$ErrorActionPreference = 'Stop'
$Package = (Resolve-Path $Package).Path
$root = Join-Path ([IO.Path]::GetTempPath()) "switchyard-package-smoke-$([guid]::NewGuid().ToString('N'))"
$install = Join-Path $root 'install'
$menu = Join-Path $root 'start-menu'
try {
    Expand-Archive -LiteralPath $Package -DestinationPath $install
    $launcher = Join-Path $install 'switchyard.exe'
    if (-not (Test-Path $launcher)) { throw 'The package has no launcher at its top.' }
    $selection = Get-Content (Join-Path $install 'current.json') -Raw | ConvertFrom-Json
    # A log of an earlier run must not answer for this one.
    $log = Join-Path $LogDirectory 'switchyard.log'
    Remove-Item -LiteralPath $log -Force -ErrorAction SilentlyContinue
    & (Join-Path $PSScriptRoot 'smoke-test.ps1') -Executable $launcher -LogDirectory $LogDirectory -ExtraArguments @('--start-menu', $menu)
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    $first = Get-Content -LiteralPath $log -TotalCount 1
    if ($first -notmatch ' starting( \(development build\))?$') { throw "The first log line does not say what started: $first" }
    $kind = if ($Matches[1]) { 'development' } else { 'release' }
    if ($kind -ne $ExpectedKind) { throw "The package ran as a $kind build, but a $ExpectedKind build was expected." }
    $marker = Join-Path $install "versions/$($selection.version)/.started"
    if (-not (Test-Path $marker)) { throw "The version $($selection.version) did not write its start marker, so it did not run from the installation." }
    if (-not (Test-Path (Join-Path $menu 'Switchyard.lnk'))) { throw 'The first start did not add the Start menu shortcut to the folder it was given.' }
    Write-Host "The installed package started through its launcher (version $($selection.version), $kind build)."
} finally {
    Remove-Item $root -Recurse -Force -ErrorAction SilentlyContinue
}
