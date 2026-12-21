#Requires -Version 7.0
<#
.SYNOPSIS
Takes the pictures of the README into docs/images/readme/ from a clean Release build.

.DESCRIPTION
Builds the app (Release), then runs ui/e2e/readme-screenshots.spec.ts, which starts the backend without a window, with a disposable data folder, on a demo repository
that it builds in a temporary folder and with the fake AI client. It writes exactly eight files, <view>-<light|dark>.png, for the views graph, diff-code,
diff-markdown and staging. Nothing leaves the machine: the spec points the backend's proxy settings at a local listener that refuses every connection (author
pictures are looked up by the backend), and the browser may reach only the backend. The pictures are 1280 x 800 at device scale 2; when they total more than
4 MB the script takes them again at scale 1. Run it when the look of the app changes, from the Windows machine, since the README says the pictures come from Windows.
#>
param(
    [string]$OutputDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'docs/images/readme'),
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$limit = 4MB

if (-not $SkipBuild) {
    Push-Location $root
    try {
        dotnet build -c Release --no-restore
        if ($LASTEXITCODE -ne 0) { throw 'The build failed.' }
    } finally { Pop-Location }
}

$OutputDirectory = [IO.Path]::GetFullPath($OutputDirectory)
function Save-Pictures([int]$scale) {
    if (Test-Path $OutputDirectory) { Get-ChildItem $OutputDirectory -Filter '*.png' | Remove-Item -Force }
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    $env:SWITCHYARD_SCREENSHOT_DIR = $OutputDirectory
    $env:SWITCHYARD_SCREENSHOT_SCALE = "$scale"
    $env:SWITCHYARD_E2E_WORKERS = '1'
    Push-Location (Join-Path $root 'ui')
    try {
        # The path filter names the folder, because a worktree's own name can contain the spec's name.
        npx playwright test e2e/readme-screenshots.spec.ts --reporter=list | Out-Host
        if ($LASTEXITCODE -ne 0) { throw 'The capture failed.' }
    } finally {
        Pop-Location
        Remove-Item Env:SWITCHYARD_SCREENSHOT_DIR, Env:SWITCHYARD_SCREENSHOT_SCALE, Env:SWITCHYARD_E2E_WORKERS -ErrorAction SilentlyContinue
    }
    $files = @(Get-ChildItem $OutputDirectory -Filter '*.png')
    if ($files.Count -ne 8) { throw "Expected 8 pictures, found $($files.Count)." }
    return [long]($files | Measure-Object Length -Sum).Sum
}

$total = Save-Pictures 2
if ($total -gt $limit) {
    Write-Host "The pictures total $([math]::Round($total / 1MB, 2)) MB at scale 2; taking them again at scale 1."
    $total = Save-Pictures 1
}
Write-Host "Wrote 8 pictures, $([math]::Round($total / 1MB, 2)) MB, to $OutputDirectory"
