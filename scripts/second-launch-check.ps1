#Requires -Version 7.0
<#
.SYNOPSIS
Starts a built switchyard executable without a window, starts it a second time with a folder, and checks that the second process
exits with 0 and that the first one opened that folder as a tab. Runs on Windows and macOS.

.DESCRIPTION
Tests the single-instance hand-over of both systems (the window itself is not involved, so nothing is minimized, focused or moved).
Uses a disposable data folder and a disposable repository, never the user's. Bringing the window to the front is not checked here.
#>
param(
    [Parameter(Mandatory)][string]$Executable,
    [int]$TimeoutSeconds = 60
)

$ErrorActionPreference = 'Stop'
$Executable = (Resolve-Path $Executable).Path
$root = Join-Path ([IO.Path]::GetTempPath()) "switchyard-second-$([guid]::NewGuid().ToString('N'))"
$dataDirectory = Join-Path $root 'data'
$repository = Join-Path $root 'repository'
New-Item -ItemType Directory -Path $dataDirectory, $repository -Force | Out-Null

function Start-App([string[]]$Arguments) {
    $start = [Diagnostics.ProcessStartInfo]::new($Executable)
    foreach ($argument in $Arguments) { $start.ArgumentList.Add($argument) }
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    # Git is only read, but keep it away from the configuration of the machine.
    $start.Environment['GIT_CONFIG_GLOBAL'] = [IO.Path]::GetTempFileName()
    $start.Environment['GIT_CONFIG_NOSYSTEM'] = '1'
    [Diagnostics.Process]::Start($start)
}

$first = $null
$second = $null
try {
    & git -C $repository init -q
    if ($LASTEXITCODE -ne 0) { throw 'git init failed.' }

    $first = Start-App @('--no-window', '--data-dir', $dataDirectory)
    $line = $first.StandardOutput.ReadLineAsync()
    if (-not $line.Wait($TimeoutSeconds * 1000)) { throw 'The first copy did not print its address in time.' }
    $address = [uri]$line.Result
    $connect = Invoke-WebRequest -Uri $address -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction SilentlyContinue
    $cookie = ($connect.Headers['Set-Cookie'] | Select-Object -First 1).Split(';')[0]
    $tabsUrl = "http://$($address.Authority)/api/repositories"

    $second = Start-App @('--no-window', '--data-dir', $dataDirectory, $repository)
    if (-not $second.WaitForExit($TimeoutSeconds * 1000)) { throw 'The second copy did not exit.' }
    if ($second.ExitCode -ne 0) { throw "The second copy exited with code $($second.ExitCode): $($second.StandardError.ReadToEnd())" }

    $deadline = [DateTime]::UtcNow.AddSeconds($TimeoutSeconds)
    do {
        $tabs = (Invoke-RestMethod -Uri $tabsUrl -Headers @{ Cookie = $cookie }).tabs
        if ($tabs.Count -gt 0) { break }
        Start-Sleep -Milliseconds 200
    } while ([DateTime]::UtcNow -lt $deadline)
    if ($tabs.Count -ne 1 -or $tabs[0].name -ne 'repository') { throw "The first copy did not open the folder as a tab. Tabs: $($tabs | ConvertTo-Json -Compress)" }
    Write-Host 'The second launch exited with 0 and the first copy opened the folder as a tab.'
} finally {
    foreach ($process in $first, $second) {
        if ($process -and -not $process.HasExited) { $process.Kill($true) }
    }
    $log = Join-Path $dataDirectory 'logs/switchyard.log'
    if ($env:GITHUB_ACTIONS -and (Test-Path $log)) { Write-Host '--- switchyard.log'; Get-Content $log | Write-Host }
    Remove-Item $root -Recurse -Force -ErrorAction SilentlyContinue
}
