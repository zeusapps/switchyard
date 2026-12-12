#Requires -Version 7.0
<#
.SYNOPSIS
Measures the changed-file and diff-view targets of review-code-diffs on a generated repository.

.DESCRIPTION
Builds a disposable repository with 5,000 added files, then changes all 5,000 files, a 10,000-line C# file, a 100,000-line text file,
and a 6 MiB generated file. The Playwright probe measures the time from the actual changes/diff request to the first rendered result,
the 10,000-line syntax highlighting, a full virtual-list scroll, and the 6 MiB size gate. It deletes only the repository it created under
the system temporary folder. It does not read or modify any of the user's repositories or git configuration.
#>
param(
    [ValidateRange(1, 10)][int]$Runs = 3,
    [string]$Executable
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$ui = Join-Path $repositoryRoot 'ui'
if (-not $Executable) {
    $name = $IsWindows ? 'switchyard.exe' : 'switchyard'
    $Executable = Join-Path $repositoryRoot "src/ZeusApps.Git.Desktop/bin/Release/net10.0/$name"
}
$Executable = (Resolve-Path $Executable).Path

$temporaryRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd([IO.Path]::DirectorySeparatorChar, [IO.Path]::AltDirectorySeparatorChar)
$workRoot = Join-Path $temporaryRoot "switchyard-measure-diffs-$([guid]::NewGuid().ToString('N'))"
$repository = Join-Path $workRoot 'repo'
$emptyConfig = Join-Path $workRoot 'empty.gitconfig'
$utf8 = [Text.UTF8Encoding]::new($false)
New-Item -ItemType Directory -Path $repository -Force | Out-Null
New-Item -ItemType File -Path $emptyConfig -Force | Out-Null

$previousEnvironment = @{
    GIT_CONFIG_GLOBAL = $env:GIT_CONFIG_GLOBAL
    GIT_CONFIG_NOSYSTEM = $env:GIT_CONFIG_NOSYSTEM
    GIT_TERMINAL_PROMPT = $env:GIT_TERMINAL_PROMPT
    SWITCHYARD_EXECUTABLE = $env:SWITCHYARD_EXECUTABLE
    SWITCHYARD_MEASURE_DIFFS_REPOSITORY = $env:SWITCHYARD_MEASURE_DIFFS_REPOSITORY
    SWITCHYARD_MEASURE_RUNS = $env:SWITCHYARD_MEASURE_RUNS
}

try {
    $env:GIT_CONFIG_GLOBAL = $emptyConfig
    $env:GIT_CONFIG_NOSYSTEM = '1'
    $env:GIT_TERMINAL_PROMPT = '0'

    function Invoke-Git([string[]]$Arguments) {
        $output = & git -C $repository @Arguments 2>&1
        if ($LASTEXITCODE -ne 0) { throw "git $($Arguments -join ' ') failed: $output" }
        return $output
    }

    Write-Host 'Creating the generated repository fixtures...'
    Invoke-Git @('init', '--quiet', '--initial-branch=main') | Out-Null
    Invoke-Git @('config', '--local', 'user.name', 'Switchyard Measurement') | Out-Null
    Invoke-Git @('config', '--local', 'user.email', 'measure@example.test') | Out-Null
    Invoke-Git @('config', '--local', 'core.autocrlf', 'false') | Out-Null
    Invoke-Git @('config', '--local', 'core.filemode', 'false') | Out-Null

    $fixtures = Join-Path $repository 'fixtures'
    New-Item -ItemType Directory -Path $fixtures | Out-Null

    $csharpLines = [string[]]::new(10000)
    for ($line = 1; $line -le $csharpLines.Length; $line++) {
        $csharpLines[$line - 1] = '    public int Value{0:D5} => {0};' -f $line
    }
    $csharpPath = Join-Path $fixtures 'Benchmark.cs'
    [IO.File]::WriteAllLines($csharpPath, $csharpLines, $utf8)

    $scrollLines = [string[]]::new(100000)
    for ($line = 1; $line -le $scrollLines.Length; $line++) {
        $scrollLines[$line - 1] = 'scroll-line-{0:D6}' -f $line
    }
    $scrollPath = Join-Path $fixtures 'Scroll.txt'
    [IO.File]::WriteAllLines($scrollPath, $scrollLines, $utf8)

    $generatedPath = Join-Path $fixtures 'Generated.js'
    $payload = 'const generated = "' + ('x' * (6 * 1024 * 1024)) + '";' + [Environment]::NewLine
    [IO.File]::WriteAllText($generatedPath, $payload, $utf8)

    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Baseline fixtures') | Out-Null

    Write-Host 'Adding 5,000 files...'
    $addedFolder = Join-Path $repository 'files'
    New-Item -ItemType Directory -Path $addedFolder | Out-Null
    for ($file = 1; $file -le 5000; $file++) {
        $path = Join-Path $addedFolder ('file-{0:D5}.txt' -f $file)
        [IO.File]::WriteAllText($path, ('baseline-{0:D5}' -f $file) + [Environment]::NewLine, $utf8)
    }
    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Add 5000 files') | Out-Null

    Write-Host 'Modifying the same 5,000 files...'
    for ($file = 1; $file -le 5000; $file++) {
        $path = Join-Path $addedFolder ('file-{0:D5}.txt' -f $file)
        [IO.File]::WriteAllText($path, ('modified-{0:D5}' -f $file) + [Environment]::NewLine, $utf8)
    }
    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Modify 5000 files') | Out-Null

    Write-Host 'Modifying the 10,000-line C# file...'
    $csharpLines[4999] = '    public int ChangedValue => 5000;'
    [IO.File]::WriteAllLines($csharpPath, $csharpLines, $utf8)
    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Modify 10000-line C# file') | Out-Null

    Write-Host 'Modifying the 100,000-line file...'
    $scrollLines[49999] = 'scroll-line-CHANGED'
    [IO.File]::WriteAllLines($scrollPath, $scrollLines, $utf8)
    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Modify 100000-line file') | Out-Null

    Write-Host 'Modifying the 6 MiB generated file...'
    $generatedChars = [IO.File]::ReadAllText($generatedPath).ToCharArray()
    $generatedChars[[int]($generatedChars.Length / 2)] = 'y'
    [IO.File]::WriteAllText($generatedPath, [string]::new($generatedChars), $utf8)
    Invoke-Git @('add', '--all') | Out-Null
    Invoke-Git @('commit', '--quiet', '--message', 'Modify 6 MiB generated file') | Out-Null

    $env:SWITCHYARD_EXECUTABLE = $Executable
    $env:SWITCHYARD_MEASURE_DIFFS_REPOSITORY = $repository
    $env:SWITCHYARD_MEASURE_RUNS = [string]$Runs
    Write-Host "Running the Release interface probe ($Runs run(s))..."
    Push-Location $ui
    try {
        & npx playwright test e2e/measure-diffs.spec.ts --output=test-results/measure-diffs --reporter=list
        if ($LASTEXITCODE -ne 0) { throw "The measurement probe failed with exit code $LASTEXITCODE." }
    } finally {
        Pop-Location
    }
} finally {
    foreach ($name in $previousEnvironment.Keys) {
        if ($null -eq $previousEnvironment[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
        else { Set-Item "Env:$name" $previousEnvironment[$name] }
    }
    $resolvedWork = [IO.Path]::GetFullPath($workRoot)
    if (-not $resolvedWork.StartsWith($temporaryRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Refusing to remove a measurement folder outside the system temporary directory.'
    }
    Remove-Item -LiteralPath $resolvedWork -Recurse -Force -ErrorAction SilentlyContinue
}
