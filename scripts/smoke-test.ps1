#Requires -Version 7.0
<#
.SYNOPSIS
Opens the real window of a built switchyard executable, waits until the interface reports that it is ready, and returns the exit code.

.DESCRIPTION
Uses a disposable data folder, never the user's, and tells the app that there is no Bell Tower, so that it never runs the user's. Output and the app's own log are saved to -LogDirectory, and shown when the test fails.
The executable is a GUI program on Windows, so the exit code is taken from the started process, not from a shell. On macOS it is an
ordinary program, and the same start works.
#>
param(
    [Parameter(Mandatory)][string]$Executable,
    [string]$LogDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/smoke'),
    [string[]]$ExtraArguments = @()
)

$ErrorActionPreference = 'Stop'
$Executable = (Resolve-Path $Executable).Path
$dataDirectory = Join-Path ([IO.Path]::GetTempPath()) "switchyard-smoke-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $dataDirectory, $LogDirectory -Force | Out-Null
$output = Join-Path $LogDirectory 'smoke-output.txt'
$errors = Join-Path $LogDirectory 'smoke-error.txt'

$bellTower = $env:SWITCHYARD_BELL_TOWER
try {
    # A path that does not exist, inside the disposable folder: the app takes it instead of searching for Bell Tower.
    $env:SWITCHYARD_BELL_TOWER = Join-Path $dataDirectory 'no-bell-tower'
    $process = Start-Process -FilePath $Executable `
        -ArgumentList (@('--smoke-test', '--data-dir', $dataDirectory) + $ExtraArguments) `
        -PassThru -RedirectStandardOutput $output -RedirectStandardError $errors
    if ($IsWindows) { $null = $process.Handle } # keeps the handle, so that the exit code is still known after the process ended
    # The app ends itself after 30 seconds; this limit only stops a window that hangs.
    if (-not $process.WaitForExit(60 * 1000)) {
        $process.Kill($true)
        $process.WaitForExit()
        $exitCode = -1
        Write-Host 'The window did not close in time and was stopped.'
    } else {
        $exitCode = $process.ExitCode
    }
} finally {
    $env:SWITCHYARD_BELL_TOWER = $bellTower
    $appLog = Join-Path $dataDirectory 'logs/switchyard.log'
    if (Test-Path $appLog) { Copy-Item $appLog (Join-Path $LogDirectory 'switchyard.log') -Force }
    Remove-Item $dataDirectory -Recurse -Force -ErrorAction SilentlyContinue
}

if ($exitCode -ne 0) {
    foreach ($file in $output, $errors, (Join-Path $LogDirectory 'switchyard.log')) {
        if (Test-Path $file) {
            Write-Host "--- $(Split-Path $file -Leaf)"
            Get-Content $file | Write-Host
        }
    }
    Write-Host "Smoke test failed with exit code $exitCode."
} else {
    Write-Host 'Smoke test passed.'
}
exit $exitCode
