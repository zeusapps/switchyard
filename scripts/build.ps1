#Requires -Version 7.0
<#
.SYNOPSIS
Builds the self-contained Windows folder and its zip under artifacts/ (ignored by Git).

.DESCRIPTION
Runs a locked restore, then publishes for win-x64 without a restore of its own (a restore with both --locked-mode and a runtime
identifier fails with NU1004). The result needs no .NET runtime, Node.js or administrator rights on the machine that runs it.
The version has the form "0.1.0 (58dc2e5)", with ", modified" when the working tree has uncommitted changes.
#>
param(
    [string]$OutputDirectory = (Join-Path (Split-Path $PSScriptRoot -Parent) 'artifacts')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$repository = Split-Path $PSScriptRoot -Parent
$runtime = 'win-x64'

function Invoke-Checked {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command $($Arguments -join ' ') failed with exit code $LASTEXITCODE." }
}

Push-Location $repository
try {
    Invoke-Checked dotnet @('restore', '--locked-mode')
    $staging = Join-Path ([IO.Path]::GetTempPath()) "switchyard-build-$([guid]::NewGuid().ToString('N'))"
    Invoke-Checked dotnet @('publish', 'src/ZeusApps.Git.Desktop', '-c', 'Release', '-r', $runtime, '--self-contained', '--no-restore', '-o', $staging)

    $version = (Get-Item (Join-Path $staging 'ZeusApps.Git.Core.dll')).VersionInfo.ProductVersion
    $fileName = 'switchyard-' + (($version -replace '[(),]', '' -replace '\s+', '-').Trim('-')) + "-$runtime"
    Get-ChildItem $staging -Filter '*.pdb' | Remove-Item

    $folder = Join-Path $OutputDirectory $fileName
    $zip = "$folder.zip"
    New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
    Remove-Item $folder, $zip -Recurse -Force -ErrorAction SilentlyContinue
    Move-Item $staging $folder
    [IO.Compression.ZipFile]::CreateFromDirectory($folder, $zip, [IO.Compression.CompressionLevel]::Optimal, $true)

    Write-Host "Version: $version"
    Write-Host "Folder:  $folder"
    Write-Host "Zip:     $zip ($([math]::Round((Get-Item $zip).Length / 1MB, 1)) MB)"
} finally {
    Pop-Location
}
