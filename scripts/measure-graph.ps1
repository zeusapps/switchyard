#Requires -Version 7.0
<#
.SYNOPSIS
Measures the speed of the commit graph on a repository (decision 13 of the browse-repository-graph change). Runs on Windows and macOS.

.DESCRIPTION
For each run it starts the release backend with --no-window and a disposable data folder, opens the repository through the server API
and measures: the open request, the first page of the graph (which includes the full history read), a second page from the snapshot,
the backend's memory, the same git commands on their own, message searches, and the time from an outside empty commit to the change
notice and to the refreshed first page. At the end it prints the median, minimum and maximum of every measurement.

The script MAKES COMMITS in the repository (one empty commit for every run), so give it a disposable clone. It refuses a repository
outside the system's temporary folder unless -AllowOutsideTemp is given. It sets its own git configuration for the backend, for its git
commands and for the commits, and never reads the user's. It never uses the default data folder, and it stops only the processes it started.
The interface is not involved (no window and no browser).
#>
param(
    [Parameter(Mandatory)][string]$Repository,
    [string]$Executable,
    [int]$Runs = 3,
    [string[]]$SearchTerms = @('fix', 'rebase'),
    [int]$TimeoutSeconds = 120,
    [switch]$AllowOutsideTemp
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
if (-not $Executable) {
    $name = $IsWindows ? 'switchyard.exe' : 'switchyard'
    $Executable = Join-Path $repositoryRoot "src/ZeusApps.Git.Desktop/bin/Release/net10.0/$name"
}
$Executable = (Resolve-Path $Executable).Path
$Repository = (Resolve-Path $Repository).Path
$temp = (Resolve-Path ([IO.Path]::GetTempPath())).Path
if (-not $AllowOutsideTemp -and -not $Repository.StartsWith($temp, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'The script makes commits in the repository. Use a disposable clone in the temporary folder, or pass -AllowOutsideTemp.'
}
if (-not (Test-Path (Join-Path $Repository '.git'))) { throw 'The folder is not the top folder of a repository.' }

$workRoot = Join-Path ([IO.Path]::GetTempPath()) "switchyard-measure-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory -Path $workRoot | Out-Null
$emptyConfig = Join-Path $workRoot 'empty.gitconfig'
New-Item -ItemType File -Path $emptyConfig | Out-Null

# Git must not read the user's or the system's configuration, whether the backend or the script runs it.
$isolation = @{
    GIT_CONFIG_GLOBAL   = $emptyConfig
    GIT_CONFIG_NOSYSTEM = '1'
    GIT_TERMINAL_PROMPT = '0'
}
$identity = @{
    GIT_AUTHOR_NAME     = 'Measurement Script'
    GIT_AUTHOR_EMAIL    = 'measure@example.test'
    GIT_COMMITTER_NAME  = 'Measurement Script'
    GIT_COMMITTER_EMAIL = 'measure@example.test'
}

function New-Start([string]$File, [string[]]$Arguments, [string]$Directory, [hashtable]$Environment) {
    $start = [Diagnostics.ProcessStartInfo]::new($File)
    foreach ($argument in $Arguments) { $start.ArgumentList.Add($argument) }
    if ($Directory) { $start.WorkingDirectory = $Directory }
    $start.RedirectStandardInput = $true
    $start.RedirectStandardOutput = $true
    $start.RedirectStandardError = $true
    $start.UseShellExecute = $false
    $start.CreateNoWindow = $true
    foreach ($key in $Environment.Keys) { $start.Environment[$key] = $Environment[$key] }
    $start
}

# Runs git to the end, drops its output and returns the milliseconds and the output size.
function Measure-Git([string[]]$Arguments, [hashtable]$Environment = @{}) {
    $start = New-Start 'git' $Arguments $Repository ($isolation + @{ GIT_OPTIONAL_LOCKS = '0' } + $Environment)
    $watch = [Diagnostics.Stopwatch]::StartNew()
    $process = [Diagnostics.Process]::Start($start)
    $errors = $process.StandardError.ReadToEndAsync()
    $buffer = [byte[]]::new(1MB)
    $bytes = 0L
    while (($read = $process.StandardOutput.BaseStream.Read($buffer, 0, $buffer.Length)) -gt 0) { $bytes += $read }
    $process.WaitForExit()
    $watch.Stop()
    if ($process.ExitCode -ne 0) { throw "git $($Arguments -join ' ') failed: $($errors.Result)" }
    [pscustomobject]@{ Ms = $watch.Elapsed.TotalMilliseconds; Bytes = $bytes }
}

# Memory of the backend. The operating system's peak where .NET offers it, and the largest value seen while polling otherwise.
class Memory {
    [Diagnostics.Process]$Process
    [double]$SampledPeak = 0
    Memory([Diagnostics.Process]$process) { $this.Process = $process }
    [void] Sample() {
        $this.Process.Refresh()
        $this.SampledPeak = [Math]::Max($this.SampledPeak, [double]$this.Process.WorkingSet64)
    }
    [double] PeakMB() {
        $this.Sample()
        $peak = $this.SampledPeak
        try { $peak = [Math]::Max($peak, [double]$this.Process.PeakWorkingSet64) } catch { }
        return $peak / 1MB
    }
    [double] PrivateMB() {
        $this.Process.Refresh()
        return $this.Process.PrivateMemorySize64 / 1MB
    }
}

# Waits for a task and samples the backend's memory meanwhile.
function Wait-Task($Task, [Memory]$Memory, [int]$Seconds) {
    $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
    while (-not $Task.Wait(20)) {
        $Memory.Sample()
        if ([DateTime]::UtcNow -gt $deadline) { throw 'A request did not finish in time.' }
    }
}

# One request. Returns the milliseconds and the text of the answer.
function Invoke-Api($Client, [Memory]$Memory, [string]$Method, [string]$Url, $Body = $null) {
    $watch = [Diagnostics.Stopwatch]::StartNew()
    if ($Method -eq 'POST') {
        $content = [Net.Http.StringContent]::new(($Body | ConvertTo-Json -Compress), [Text.Encoding]::UTF8, 'application/json')
        $request = $Client.PostAsync($Url, $content)
    } else {
        $request = $Client.GetAsync($Url)
    }
    Wait-Task $request $Memory $TimeoutSeconds
    $response = $request.Result
    $read = $response.Content.ReadAsStringAsync()
    Wait-Task $read $Memory $TimeoutSeconds
    $watch.Stop()
    if (-not $response.IsSuccessStatusCode) { throw "$Method $Url answered $([int]$response.StatusCode): $($read.Result)" }
    [pscustomobject]@{ Ms = $watch.Elapsed.TotalMilliseconds; Text = $read.Result }
}

# The live connection of the interface (SignalR, JSON protocol), as far as the notices need it.
class LiveClient {
    [Net.WebSockets.ClientWebSocket]$Socket = [Net.WebSockets.ClientWebSocket]::new()
    [object]$Pending
    [byte[]]$Buffer = [byte[]]::new(65536)
    [Text.StringBuilder]$Text = [Text.StringBuilder]::new()
    [Collections.Generic.Queue[string]]$Messages = [Collections.Generic.Queue[string]]::new()

    [void] Connect([string]$authority, [string]$cookie) {
        $this.Socket.Options.SetRequestHeader('Cookie', $cookie)
        $this.Socket.Options.SetRequestHeader('Origin', "http://$authority")
        $this.Socket.ConnectAsync([uri]"ws://$authority/api/live", [Threading.CancellationToken]::None).GetAwaiter().GetResult()
        $this.Send('{"protocol":"json","version":1}')
        if ($null -eq $this.Next(10000)) { throw 'The live connection did not answer its handshake.' }
    }

    [void] Send([string]$json) {
        $bytes = [Text.Encoding]::UTF8.GetBytes($json + [char]0x1e)
        $this.Socket.SendAsync([ArraySegment[byte]]::new($bytes), [Net.WebSockets.WebSocketMessageType]::Text, $true, [Threading.CancellationToken]::None).GetAwaiter().GetResult()
    }

    # The next complete message, or $null after the time has run out.
    [string] Next([int]$timeoutMs) {
        $deadline = [DateTime]::UtcNow.AddMilliseconds($timeoutMs)
        while ($true) {
            if ($this.Messages.Count -gt 0) { return $this.Messages.Dequeue() }
            if ([DateTime]::UtcNow -gt $deadline) { return $null }
            if ($null -eq $this.Pending) {
                $this.Pending = $this.Socket.ReceiveAsync([ArraySegment[byte]]::new($this.Buffer), [Threading.CancellationToken]::None)
            }
            if ($this.Pending.Wait(2)) {
                $result = $this.Pending.Result
                $this.Pending = $null
                if ($result.MessageType -eq [Net.WebSockets.WebSocketMessageType]::Close) { throw 'The live connection was closed.' }
                [void]$this.Text.Append([Text.Encoding]::UTF8.GetString($this.Buffer, 0, $result.Count))
                $all = $this.Text.ToString()
                $cut = $all.LastIndexOf([char]0x1e)
                if ($cut -ge 0) {
                    foreach ($part in $all.Substring(0, $cut).Split([char]0x1e)) { if ($part) { $this.Messages.Enqueue($part) } }
                    [void]$this.Text.Clear().Append($all.Substring($cut + 1))
                }
            }
        }
        return $null
    }

    [void] Dispose() {
        try { $this.Socket.Dispose() } catch { }
    }
}

function Measure-Run([int]$Number) {
    $data = Join-Path $workRoot "data-$Number"
    New-Item -ItemType Directory -Path $data | Out-Null
    $app = $null
    $live = $null
    $client = $null
    try {
        $start = New-Start $Executable @('--no-window', '--data-dir', $data) $null $isolation
        $app = [Diagnostics.Process]::Start($start)
        $errors = $app.StandardError.ReadToEndAsync()
        $line = $app.StandardOutput.ReadLineAsync()
        if (-not $line.Wait($TimeoutSeconds * 1000)) { throw 'The backend did not print its address in time.' }
        $address = [uri]$line.Result
        $connect = Invoke-WebRequest -Uri $address -MaximumRedirection 0 -SkipHttpErrorCheck -ErrorAction SilentlyContinue
        $cookie = ($connect.Headers['Set-Cookie'] | Select-Object -First 1).Split(';')[0]
        $base = "http://$($address.Authority)"
        $client = [Net.Http.HttpClient]::new()
        $client.Timeout = [TimeSpan]::FromSeconds($TimeoutSeconds)
        $client.DefaultRequestHeaders.Add('Cookie', $cookie)
        $memory = [Memory]::new($app)
        $result = [ordered]@{}
        $result['Backend at start (MB)'] = $memory.PeakMB()

        $open = Invoke-Api $client $memory 'POST' "$base/api/repositories" @{ path = $Repository }
        $opened = $open.Text | ConvertFrom-Json
        if ($opened.outcome -ne 'opened') { throw "The repository was not opened: $($open.Text)" }
        $id = $opened.id
        $result['Open request (ms)'] = $open.Ms

        # The first page makes the backend read the whole history, so its time is the time to the first rows.
        $first = Invoke-Api $client $memory 'GET' "$base/api/repositories/$id/graph?start=0&count=200"
        $page = $first.Text | ConvertFrom-Json
        $result['First page, with the full history read (ms)'] = $first.Ms
        $result['Open and first page (ms)'] = $open.Ms + $first.Ms
        $result['Rows in the graph'] = $page.rowCount
        $result['Backend peak working set after the read (MB)'] = $memory.PeakMB()
        $result['Backend private bytes after the read (MB)'] = $memory.PrivateMB()

        $second = Invoke-Api $client $memory 'GET' "$base/api/repositories/$id/graph?start=40000&count=200"
        $result['A page from the snapshot (ms)'] = $second.Ms

        $references = Invoke-Api $client $memory 'GET' "$base/api/repositories/$id/references"
        $result['References request (ms)'] = $references.Ms

        # The same git commands on their own, as the floor for the numbers above. These are copies of GitCommands in Core.
        $log = Measure-Git @('-c', 'log.showSignature=false', '-c', 'i18n.logOutputEncoding=UTF-8', 'log', '--branches', '--remotes', '--tags', 'HEAD',
            '--date-order', '-z', '--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%ct%x1f%s%x1f%b', '--')
        $result['git log of the history alone (ms)'] = $log.Ms
        $result['git log output (MB)'] = $log.Bytes / 1MB
        $refs = Measure-Git @('for-each-ref', '--format=%(refname)%1f%(objectname)%1f%(*objectname)%1f%(HEAD)%1f%(upstream)%1f%(upstream:track,nobracket)%1f%(symref)%00',
            'refs/heads', 'refs/remotes', 'refs/tags')
        $result['git for-each-ref alone (ms)'] = $refs.Ms

        foreach ($term in $SearchTerms) {
            $search = Invoke-Api $client $memory 'GET' "$base/api/repositories/$id/search?q=$([uri]::EscapeDataString($term))"
            $result["Message search '$term' (ms)"] = $search.Ms
            $result["Message search '$term' matches"] = ($search.Text | ConvertFrom-Json).count
        }

        # An outside commit: the clock starts when git is launched, so it includes the commit itself.
        $live = [LiveClient]::new()
        $live.Connect($address.Authority, $cookie)
        $subject = "measurement $([guid]::NewGuid().ToString('N'))"
        $watch = [Diagnostics.Stopwatch]::StartNew()
        $commit = New-Start 'git' @('commit', '--allow-empty', '--no-verify', '--quiet', '-m', $subject) $Repository ($isolation + $identity)
        $git = [Diagnostics.Process]::Start($commit)
        $git.StandardError.ReadToEndAsync() | Out-Null
        $git.WaitForExit()
        $result['The outside git commit itself (ms)'] = $watch.Elapsed.TotalMilliseconds
        if ($git.ExitCode -ne 0) { throw 'The outside commit failed.' }
        $notice = $null
        while ($true) {
            $message = $live.Next($TimeoutSeconds * 1000)
            if ($null -eq $message) { throw 'No change notice arrived.' }
            $json = $message | ConvertFrom-Json
            if ($json.target -eq 'RepositoryChanged' -and $json.arguments[0].id -eq $id -and $json.arguments[0].parts -contains 'graph') {
                $result['From the commit to the change notice (ms)'] = $watch.Elapsed.TotalMilliseconds
                break
            }
        }
        $refreshed = Invoke-Api $client $memory 'GET' "$base/api/repositories/$id/graph?start=0&count=200"
        $result['From the commit to the refreshed first page (ms)'] = $watch.Elapsed.TotalMilliseconds
        if (($refreshed.Text | ConvertFrom-Json).rows[0].subject -ne $subject) { throw 'The refreshed first page does not show the outside commit.' }
        $result['Backend peak working set at the end (MB)'] = $memory.PeakMB()
        [pscustomobject]$result
    } finally {
        if ($live) { $live.Dispose() }
        if ($client) { $client.Dispose() }
        if ($app -and -not $app.HasExited) {
            $app.StandardInput.Close()
            if (-not $app.WaitForExit(15000)) { $app.Kill($true) }
        }
    }
}

function Get-Median([double[]]$Values) {
    $sorted = $Values | Sort-Object
    $middle = [int][Math]::Floor($sorted.Count / 2)
    $sorted.Count % 2 -eq 1 ? $sorted[$middle] : ($sorted[$middle - 1] + $sorted[$middle]) / 2
}

try {
    Write-Host "Repository: $Repository"
    Write-Host "Runs: $Runs. Each run starts its own backend with an empty data folder; the operating system's file cache stays warm between runs."
    $results = @()
    for ($run = 1; $run -le $Runs; $run++) {
        Write-Host "Run $run of $Runs ..."
        $results += Measure-Run $run
    }

    $culture = [Globalization.CultureInfo]::InvariantCulture
    $table = foreach ($property in $results[0].PSObject.Properties.Name) {
        $values = [double[]]($results | ForEach-Object { $_.$property })
        [pscustomobject]@{
            Measurement = $property
            Median      = (Get-Median $values).ToString('N1', $culture)
            Min         = ($values | Measure-Object -Minimum).Minimum.ToString('N1', $culture)
            Max         = ($values | Measure-Object -Maximum).Maximum.ToString('N1', $culture)
        }
    }
    Write-Host ''
    Write-Host ($table | Format-Table -AutoSize | Out-String)
    Write-Host "The operating system: $([Runtime.InteropServices.RuntimeInformation]::OSDescription), $([Environment]::ProcessorCount) logical processors."
} finally {
    Remove-Item $workRoot -Recurse -Force -ErrorAction SilentlyContinue
}
