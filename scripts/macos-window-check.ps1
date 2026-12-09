#Requires -Version 7.0
<#
.SYNOPSIS
macOS only: starts a built switchyard executable, checks that its window is on the screen, sends it one key press, and
checks that the page reported the input to the app (the line "The interface received input" in the app's log).

.DESCRIPTION
The smoke test shows that the page loads and connects, which needs no mouse or keyboard events. This check shows that the window also
receives input. It uses System Events, which needs the "assistive access" permission. When the machine does not give it, the script says
exactly why, writes a GitHub warning and exits with 0, so that the gap is visible but does not stop CI. That permission is the only one
the check needs: the screen size is read without Apple Events. Only a real refusal of access counts as "not allowed". A window that is
not there yet is waited for, and one that never appears, or that is on the screen but does not pass the input on, fails the check
(exit code 1). The log lines are defined in src/ZeusApps.Git.Server/AppHub.cs (LogLines); change them together. Uses a disposable data folder, never the user's.
#>
param(
    [Parameter(Mandatory)][string]$Executable,
    [string]$LogDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts/macos-window'),
    [int]$TimeoutSeconds = 30
)

$ErrorActionPreference = 'Stop'
if (-not $IsMacOS) { throw 'This check runs on macOS only.' }
$Executable = (Resolve-Path $Executable).Path
$dataDirectory = Join-Path ([IO.Path]::GetTempPath()) "switchyard-window-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $dataDirectory, $LogDirectory -Force | Out-Null
$appLog = Join-Path $dataDirectory 'logs/switchyard.log'

# The log lines the app writes (LogLines in AppHub.cs).
$connectedLine = 'A connect token was accepted'
$readyLine = 'The interface is ready'
$inputLine = 'The interface received input'

# What a real refusal of access looks like. "Invalid index" (-1719) is not one: it means the window does not exist yet.
$refusalPattern = 'assistive access|-25211|-1743'

function Invoke-AppleScript([string]$Script) {
    $output = & osascript -e $Script 2>&1
    [pscustomobject]@{ Ok = ($LASTEXITCODE -eq 0); Text = ($output | Out-String).Trim() }
}

# The size of the main screen, read without Apple Events, so that no second permission is involved.
function Get-ScreenSize {
    $jxa = 'ObjC.import("AppKit"); var f = $.NSScreen.screens.objectAtIndex(0).frame; Math.round(f.size.width) + ", " + Math.round(f.size.height)'
    $output = & osascript -l JavaScript -e $jxa 2>&1
    [pscustomobject]@{ Ok = ($LASTEXITCODE -eq 0); Text = ($output | Out-String).Trim() }
}

function Test-LogLine([string]$Line) {
    (Test-Path $appLog) -and (Select-String -Path $appLog -Pattern $Line -SimpleMatch -Quiet)
}

function Wait-For([scriptblock]$Condition, [int]$Seconds) {
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    while ([DateTime]::UtcNow -lt $deadline) {
        if (& $Condition) { return $true }
        Start-Sleep -Milliseconds 500
    }
    return $false
}

function Stop-Check([int]$Code, [string]$Message) {
    Write-Host $Message
    if (Test-Path $appLog) {
        Copy-Item $appLog (Join-Path $LogDirectory 'switchyard.log') -Force
        Write-Host '--- switchyard.log'
        Get-Content $appLog | Write-Host
    }
    exit $Code
}

$process = Start-Process -FilePath $Executable -ArgumentList '--data-dir', $dataDirectory -PassThru
try {
    $pidText = $process.Id
    $windowQuery = "tell application `"System Events`" to tell (first process whose unix id is $pidText) to return (position of window 1) & (size of window 1)"
    $numbers = $null
    $found = Wait-For {
        $answer = Invoke-AppleScript $windowQuery
        if ($answer.Ok -and $answer.Text -match '^-?\d+(, -?\d+){3}$') { $script:numbers = [int[]]($answer.Text -split ',\s*'); return $true }
        if (-not $answer.Ok -and $answer.Text -match $refusalPattern) { $script:blocked = $answer.Text; return $true }
        return $false
    } $TimeoutSeconds

    if ($blocked) {
        # The machine does not allow the check. Name the reason, so that it is not mistaken for a pass.
        Write-Host "::warning title=macOS window check not run::System Events refused access: $blocked"
        Write-Host "The on-screen and input check could not run on this machine. Reason: $blocked"
        exit 0
    }
    if (-not $found) { Stop-Check 1 'The window did not appear within the time limit.' }

    $x, $y, $width, $height = $numbers
    $screen = Get-ScreenSize
    if (-not ($screen.Ok -and $screen.Text -match '^\d+, \d+$')) { Stop-Check 1 "The screen size could not be read: $($screen.Text)" }
    $screenWidth, $screenHeight = [int[]]($screen.Text -split ',\s*')
    # System Events positions have their origin at the top left of the main screen, so only the size of that screen is needed.
    $onScreen = $width -gt 100 -and $height -gt 100 -and $x -lt $screenWidth -and $x + $width -gt 0 -and $y -lt $screenHeight -and $y + $height -gt 0
    Write-Host "Window at $x,$y, size ${width}x$height; main screen ${screenWidth}x$screenHeight."
    if (-not $onScreen) { Stop-Check 1 'The window is not on the screen.' }

    # The page must have loaded and told the app that it is ready before the input is sent, or the listener may not be there yet.
    if (-not (Wait-For { Test-LogLine $connectedLine } $TimeoutSeconds)) { Stop-Check 1 'The window never connected to the server.' }
    if (-not (Wait-For { Test-LogLine $readyLine } $TimeoutSeconds)) { Stop-Check 1 'The interface never reported that it is ready.' }

    $sent = Invoke-AppleScript @"
tell application "System Events"
  set frontmost of (first process whose unix id is $pidText) to true
  delay 1
  keystroke "a"
end tell
"@
    if (-not $sent.Ok) {
        if ($sent.Text -match $refusalPattern) {
            Write-Host "::warning title=macOS input check not run::System Events could not send input: $($sent.Text)"
            Write-Host "The window is on the screen, but input could not be sent. Reason: $($sent.Text)"
            exit 0
        }
        Stop-Check 1 "The key press could not be sent: $($sent.Text)"
    }

    & screencapture -x (Join-Path $LogDirectory 'window.png') 2>$null
    if (-not (Wait-For { Test-LogLine $inputLine } 15)) { Stop-Check 1 'A key press was sent, but the page did not report any input.' }
    Write-Host 'The window is on the screen and received input.'
} finally {
    if (-not $process.HasExited) { $process.Kill($true) }
    Remove-Item $dataDirectory -Recurse -Force -ErrorAction SilentlyContinue
}
