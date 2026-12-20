#Requires -Version 7.0
<#
.SYNOPSIS
Serves a folder of TRIAL packages as GitHub's releases/latest feed, on this computer only. A test tool for docs/development.md "Trying updates".

.DESCRIPTION
Listens on http://127.0.0.1:<Port>/ and answers exactly what a trial build asks for:
  GET /repos/zeusapps/switchyard/releases/latest                              the newest version in the folder, as GitHub's JSON
  GET /zeusapps/switchyard/releases/download/vX.Y.Z/<package file>            one of its four files
The newest version is the highest one whose ZIP, .sha256, .release.json and .release.json.sig (scripts/sign-trial-release.ps1) are all in
the folder; it is read again on every request, so copying a newer package in offers it at once. Nothing else is served: no other path, no
listing, no file outside the folder. The listener is bound to the loopback address only. Stop it with Ctrl+C, with -ForSeconds, or by
creating the file named by -StopFile; it releases the port when it stops. It never contacts any other address.
#>
param(
    [Parameter(Mandatory)][string]$Folder,
    [Parameter(Mandatory)][ValidateRange(1024, 65535)][int]$Port,
    [int]$ForSeconds = 0,
    [string]$StopFile
)

$ErrorActionPreference = 'Stop'
$Folder = (Resolve-Path -LiteralPath $Folder).Path
$origin = "http://127.0.0.1:$Port"
$repository = 'zeusapps/switchyard'
$names = '^switchyard-(\d+\.\d+\.\d+)-win-x64\.(zip|zip\.sha256|release\.json|release\.json\.sig)$'

function Get-Latest {
    $versions = foreach ($zip in Get-ChildItem -LiteralPath $Folder -File -Filter 'switchyard-*-win-x64.zip') {
        if ($zip.Name -match $names) {
            $base = $zip.FullName.Substring(0, $zip.FullName.Length - 4)
            if ((Test-Path -LiteralPath "$base.zip.sha256") -and (Test-Path -LiteralPath "$base.release.json") -and (Test-Path -LiteralPath "$base.release.json.sig")) { [version]$Matches[1] }
        }
    }
    return $versions | Sort-Object -Descending | Select-Object -First 1
}

function Send([Net.HttpListenerResponse]$Response, [int]$Status, [string]$Type, [byte[]]$Body) {
    $Response.StatusCode = $Status
    $Response.ContentType = $Type
    $Response.ContentLength64 = $Body.Length
    $Response.OutputStream.Write($Body, 0, $Body.Length)
    $Response.Close()
}

$listener = [Net.HttpListener]::new()
$listener.Prefixes.Add("$origin/")
$listener.Start()
Write-Host "Trial feed for $Folder at $origin (Ctrl+C to stop)"
$deadline = if ($ForSeconds -gt 0) { [DateTime]::UtcNow.AddSeconds($ForSeconds) } else { [DateTime]::MaxValue }
try {
    $pending = $listener.GetContextAsync()
    while ([DateTime]::UtcNow -lt $deadline -and !($StopFile -and (Test-Path -LiteralPath $StopFile))) {
        if (-not $pending.Wait(300)) { continue }
        $context = $pending.Result
        $pending = $listener.GetContextAsync()
        $path = $context.Request.Url.AbsolutePath
        $status = 404
        try {
            if ($context.Request.HttpMethod -eq 'GET' -and $path -eq "/repos/$repository/releases/latest") {
                $latest = Get-Latest
                if ($latest) {
                    $tag = "v$latest"
                    $download = "$origin/$repository/releases/download/$tag"
                    $assets = foreach ($suffix in 'zip', 'zip.sha256', 'release.json', 'release.json.sig') {
                        $name = "switchyard-$latest-win-x64.$suffix"
                        [ordered]@{ name = $name; browser_download_url = "$download/$name" }
                    }
                    $release = [ordered]@{ draft = $false; prerelease = $false; tag_name = $tag; html_url = "$origin/$repository/releases/tag/$tag"; assets = @($assets) }
                    Send $context.Response 200 'application/json' ([Text.Encoding]::UTF8.GetBytes(($release | ConvertTo-Json -Depth 5)))
                    $status = 200
                } else { Send $context.Response 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('no release')) }
            } elseif ($context.Request.HttpMethod -eq 'GET' -and $path -match "^/$repository/releases/download/v(\d+\.\d+\.\d+)/([^/]+)$") {
                $tagVersion = $Matches[1]
                $name = $Matches[2]
                if ($name -match $names -and $Matches[1] -eq $tagVersion -and (Test-Path -LiteralPath (Join-Path $Folder $name) -PathType Leaf)) {
                    Send $context.Response 200 'application/octet-stream' ([IO.File]::ReadAllBytes((Join-Path $Folder $name)))
                    $status = 200
                } else { Send $context.Response 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('no file')) }
            } else { Send $context.Response 404 'text/plain' ([Text.Encoding]::UTF8.GetBytes('not found')) }
        } catch {
            $status = 500
            try { $context.Response.Abort() } catch { }
        }
        Write-Host "$($context.Request.HttpMethod) $path -> $status"
    }
} finally {
    $listener.Stop()
    $listener.Close()
    Write-Host 'Trial feed stopped.'
}
