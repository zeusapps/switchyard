#Requires -Version 7.0
<#
.SYNOPSIS
Runs a build or test command quietly, so that the computer stays usable: ./scripts/quiet.ps1 [-Full] <command> [arguments]

.DESCRIPTION
The command and every process that it starts get a priority below normal and, on Windows, at most half of the logical processors.
Browser tests get two workers, the dotnet commands that build get two build processes, and no build server stays behind. Only one
quiet run works at a time for a user; a second one waits. -Full, before the command, runs it without the limits and without
waiting. See "Quiet runs" in docs/development.md.
#>
# No param block, on purpose: PowerShell would take arguments such as "-c" or "-v" of the command as parameters of this script.

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$PSNativeCommandArgumentPassing = 'Standard' # Keeps empty arguments and quotes.

# The arguments as the caller wrote them.
function Get-CommandArguments([object[]]$Values, [Management.Automation.InvocationInfo]$Invocation) {
    # "pwsh -File": the process has the exact arguments, but $args would have "-m:2" as "-m" and "2".
    if (-not $Invocation.Line) {
        $all = [Environment]::GetCommandLineArgs()
        $name = Split-Path $Invocation.MyCommand.Path -Leaf
        for ($i = 1; $i -lt $all.Count; $i++) {
            if ((Split-Path $all[$i] -Leaf) -eq $name) { return @($all | Select-Object -Skip ($i + 1)) }
        }
    }

    # Called from PowerShell: it removes the first "--" that was typed, and splits "-name:value" in two.
    $list = [Collections.Generic.List[object]]::new()
    foreach ($value in $Values) { $list.Add($value) }
    # A PowerShell script gets no "--" without this script either, and would not take one. This script itself reads it.
    $target = $Values | Where-Object { $_ -ne '-Full' } | Select-Object -First 1
    $keeps = $target -notlike '*.ps1' -or (Split-Path $target -Leaf) -eq 'quiet.ps1'

    $ast = [Management.Automation.Language.Parser]::ParseInput("$($Invocation.Statement)", [ref]$null, [ref]$null)
    $call = $ast.FindAll({ param($node) $node -is [Management.Automation.Language.CommandAst] }, $true) | Where-Object {
        if ($Invocation.InvocationName -eq '&') { $_.InvocationOperator -eq 'Ampersand' }
        else { $_.CommandElements[0].Extent.Text -eq $Invocation.InvocationName }
    } | Select-Object -First 1
    if ($call -and $keeps) {
        $elements = @($call.CommandElements | Select-Object -Skip 1)
        $at = 0
        while ($at -lt $elements.Count -and -not ($elements[$at] -is [Management.Automation.Language.CommandParameterAst] -and $elements[$at].Extent.Text -eq '--')) { $at++ }
        if ($at -lt $elements.Count) {
            # The place of the removed "--" among the values, counted from the side that has no splatted array.
            $width = {
                param($part)
                $splatted = @($part | Where-Object { $_ -is [Management.Automation.Language.VariableExpressionAst] -and $_.Splatted })
                if ($splatted) { return -1 }
                $count = 0
                foreach ($element in $part) { $count += ($element -is [Management.Automation.Language.CommandParameterAst] -and $element.Argument) ? 2 : 1 }
                $count
            }
            $before = & $width @($elements | Select-Object -First $at)
            $after = & $width @($elements | Select-Object -Skip ($at + 1))
            if ($before -ge 0) { $list.Insert($before, '--') }
            elseif ($after -ge 0) { $list.Insert($list.Count - $after, '--') }
        }
    }

    for ($i = 0; $i -lt $list.Count - 1; $i++) {
        if ($list[$i] -is [string] -and $list[$i] -match '^--?[A-Za-z][\w.-]*:$') {
            $list[$i] = $list[$i] + ($list[$i + 1] -join ',')
            $list.RemoveAt($i + 1)
        }
    }
    $list.ToArray()
}

# The program to start and its arguments.
function Resolve-Target([string]$Name, [object[]]$Arguments) {
    $types = $Name -like '*.ps1' ? @('ExternalScript') : @('Application', 'ExternalScript')
    $command = $null
    foreach ($type in $types) {
        $command = Get-Command -Name $Name -CommandType $type -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($command) { break }
    }
    if (-not $command) { throw "quiet: '$Name' is not a program or a script." }

    if ($command.CommandType -eq 'ExternalScript') {
        return [Environment]::ProcessPath, (@('-NoProfile', '-File', $command.Source) + $Arguments)
    }

    # npm and npx on Windows: their .cmd files would let cmd.exe read characters such as "|" and "&", so start what they start.
    $folder = Split-Path $command.Source -Parent
    $script = Join-Path $folder "node_modules/npm/bin/$([IO.Path]::GetFileNameWithoutExtension($command.Source))-cli.js"
    if ($command.Source -match '[\\/](npm|npx)\.cmd$' -and (Test-Path $script)) {
        $node = Join-Path $folder 'node.exe'
        if (-not (Test-Path $node)) { $node = (Get-Command node -CommandType Application | Select-Object -First 1).Source }
        return $node, (@($script) + $Arguments)
    }

    $command.Source, $Arguments
}

# -low:true and -m:2 for the dotnet commands that build, each unless the caller gave that switch. Without -low:true an MSBuild
# worker node raises itself to normal priority, and the tests that it runs inherit it.
function Add-BuildLimits([string]$File, [object[]]$Arguments) {
    if ([IO.Path]::GetFileNameWithoutExtension($File) -ne 'dotnet' -or $Arguments.Count -eq 0) { return $Arguments }
    # Not "run": it gives -m:2 to the app instead of the build.
    if ($Arguments[0] -notin 'build', 'test', 'publish', 'pack', 'msbuild', 'restore') { return $Arguments }
    $priority = '-low:true'
    $processes = '-m:2'
    foreach ($argument in $Arguments) {
        if ($argument -eq '--') { break }
        if ($argument -match '^(--?|/)(low|lowPriority)(:.*)?$') { $priority = $null }
        if ($argument -match '^(--?|/)(m|maxcpucount)(:.*)?$') { $processes = $null }
        # "dotnet test some.dll" goes to the test runner, which has no such switch.
        if ($Arguments[0] -eq 'test' -and $argument -match '\.(dll|exe)$') { return $Arguments }
    }
    @($Arguments[0]) + @($priority, $processes | Where-Object { $_ }) + @($Arguments | Select-Object -Skip 1)
}

# Holds the lock file until the script ends; the system releases it also when the process is killed.
function Enter-SingleRun([string]$Description) {
    $lockFile = Join-Path ([IO.Path]::GetTempPath()) 'switchyard-quiet.lock'
    # A second file, because nobody can read the locked one on macOS.
    $holderFile = Join-Path ([IO.Path]::GetTempPath()) 'switchyard-quiet.txt'
    $said = $null
    while ($true) {
        try {
            $stream = [IO.File]::Open($lockFile, 'OpenOrCreate', 'ReadWrite', 'None')
            break
        } catch [IO.IOException] {
            $holder = try { [IO.File]::ReadAllText($holderFile) } catch { 'another command' }
            if ($holder -ne $said) {
                Write-Host "quiet: waiting for another quiet run: $holder"
                $said = $holder
            }
            Start-Sleep -Milliseconds 500
        }
    }
    try {
        [IO.File]::WriteAllText($holderFile, $Description)
    } catch {
        Write-Host "quiet: could not write $holderFile; a waiting run cannot name this one."
    }
    $stream
}

$arguments = @(Get-CommandArguments $args $MyInvocation)
$full = $arguments.Count -gt 0 -and $arguments[0] -eq '-Full'
if ($full) { $arguments = @($arguments | Select-Object -Skip 1) }
if ($arguments.Count -eq 0) {
    [Console]::Error.WriteLine('Usage: ./scripts/quiet.ps1 [-Full] <command> [arguments]')
    exit 2
}

# Set inside a quiet run; holds the earlier values of the environment variables that the run changed.
$marker = 'SWITCHYARD_QUIET'
$nested = [bool][Environment]::GetEnvironmentVariable($marker)

$process = [Diagnostics.Process]::GetCurrentProcess()
$earlierEnvironment = @{}
$earlierPriority = $null
$earlierAffinity = $null
$lock = $null
$code = 1

function Set-RunVariable([string]$Name, $Value) {
    if (-not $earlierEnvironment.ContainsKey($Name)) { $earlierEnvironment[$Name] = [Environment]::GetEnvironmentVariable($Name) }
    if ($null -eq $Value) { Remove-Item "env:$Name" -ErrorAction SilentlyContinue }
    else { Set-Item "env:$Name" $Value }
}

try {
    $rest = @($arguments | Select-Object -Skip 1)
    $file, $rest = Resolve-Target $arguments[0] $rest
    $rest = @($rest)

    if ($full) {
        if ($nested) {
            # Take back what the outer quiet run set. On macOS a process cannot raise its priority again.
            $outer = [Environment]::GetEnvironmentVariable($marker) | ConvertFrom-Json -AsHashtable
            foreach ($name in @($outer.Keys)) { Set-RunVariable $name $outer[$name] }
            Set-RunVariable $marker $null
        }
        if ($IsWindows) {
            $total = [Math]::Min(64, [int][Environment]::GetEnvironmentVariable('NUMBER_OF_PROCESSORS', 'Machine'))
            $earlierPriority = $process.PriorityClass
            $earlierAffinity = $process.ProcessorAffinity
            $process.PriorityClass = 'Normal'
            $process.ProcessorAffinity = [IntPtr]($total -eq 64 ? -1L : (1L -shl $total) - 1)
        }
    } else {
        $rest = @(Add-BuildLimits $file $rest)
        if (-not $nested) {
            $shown = ($arguments | ForEach-Object { "$_" -match '^$|\s' ? "`"$_`"" : "$_" }) -join ' '
            $lock = Enter-SingleRun "$shown, in $((Get-Location).ProviderPath), since $(Get-Date -Format 'HH:mm:ss') (process $PID)"

            if ($IsWindows) {
                $earlierPriority = $process.PriorityClass
                $earlierAffinity = $process.ProcessorAffinity
                if ($earlierPriority -ne 'Idle') { $process.PriorityClass = 'BelowNormal' }
                # Half of the logical processors, rounded down, at least one: the highest ones that this process may use.
                $total = [int][Environment]::GetEnvironmentVariable('NUMBER_OF_PROCESSORS', 'Machine')
                $wanted = [Math]::Max(1, [Math]::Floor($total / 2))
                $mask = 0L
                for ($bit = 63; $bit -ge 0 -and $wanted -gt 0; $bit--) {
                    if ($earlierAffinity.ToInt64() -band (1L -shl $bit)) {
                        $mask = $mask -bor (1L -shl $bit)
                        $wanted--
                    }
                }
                $process.ProcessorAffinity = [IntPtr]$mask
            } else {
                # Only the command gets the lower priority: this process could not take it back.
                $rest = @('-n', '10', $file) + $rest
                $file = 'nice'
            }

            if (-not $env:SWITCHYARD_E2E_WORKERS) { Set-RunVariable 'SWITCHYARD_E2E_WORKERS' '2' }
            # No MSBuild node, MSBuild server or compiler server that stays after the run, with these limits or without them.
            Set-RunVariable 'MSBUILDDISABLENODEREUSE' '1'
            Set-RunVariable 'DOTNET_CLI_USE_MSBUILD_SERVER' '0'
            Set-RunVariable 'UseSharedCompilation' 'false'
            Set-RunVariable 'UseRazorBuildServer' 'false'
            Set-RunVariable $marker (ConvertTo-Json $earlierEnvironment -Compress)
        }
    }

    & $file @rest
    $code = $LASTEXITCODE
} catch {
    [Console]::Error.WriteLine("$($_.Exception.Message)")
} finally {
    foreach ($name in @($earlierEnvironment.Keys)) { Set-RunVariable $name $earlierEnvironment[$name] }
    if ($null -ne $earlierAffinity) { $process.ProcessorAffinity = $earlierAffinity }
    if ($null -ne $earlierPriority) { $process.PriorityClass = $earlierPriority }
    if ($lock) { $lock.Dispose() }
}
exit $code
