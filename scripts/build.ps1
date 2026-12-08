#Requires -Version 7.0
<#
.SYNOPSIS
Builds the self-contained Windows folder and its zip under artifacts/ (ignored by Git).

.DESCRIPTION
Runs a locked restore, then publishes for win-x64 without a restore of its own (a restore with both --locked-mode and a runtime
identifier fails with NU1004). The result needs no .NET runtime, Node.js or administrator rights on the machine that runs it.
The version has the form "0.1.0 (58dc2e5)", with ", modified" when the working tree has uncommitted changes.
The licenses of the bundled packages are collected from the build's dependency list, so a new package is covered without changing this script.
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

$mitText = @'
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR
ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH
THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
'@

# Writes the license texts that the bundled packages require into $Target, using the dependency list of the published app.
function Add-Licenses {
    param([string]$Published, [string]$Target)
    New-Item -ItemType Directory -Path $Target -Force | Out-Null
    $packageRoot = ((dotnet nuget locals global-packages --list) -replace '^global-packages:\s*', '').Trim()
    $dependencies = Get-Content (Join-Path $Published 'switchyard.deps.json') -Raw | ConvertFrom-Json
    $notices = [Collections.Generic.List[string]]::new()
    $notices.Add("Third-party components in this build`n")

    foreach ($library in $dependencies.libraries.PSObject.Properties) {
        $kind = $library.Value.type
        if ($kind -notin 'package', 'runtimepack') { continue }
        $name, $version = $library.Name -split '/'
        $name = $name -replace '^runtimepack\.', ''
        $folder = Join-Path $packageRoot "$($name.ToLowerInvariant())/$version"
        if (-not (Test-Path $folder)) { throw "Package folder not found for $name $version in $packageRoot." }

        if ($kind -eq 'runtimepack') {
            # The .NET runtime packs carry their own license and the notices of what they contain.
            foreach ($file in Get-ChildItem $folder -File | Where-Object { $_.Name -match '^(LICENSE|THIRD-PARTY-NOTICES)' }) {
                Copy-Item $file.FullName (Join-Path $Target "$name-$($file.BaseName)$($file.Extension.ToLowerInvariant())")
            }
            $notices.Add("$name $version`: see $name-LICENSE.txt and $name-THIRD-PARTY-NOTICES.txt")
            continue
        }

        $nuspec = [xml](Get-Content (Get-ChildItem $folder -Filter '*.nuspec' | Select-Object -First 1).FullName -Raw)
        $meta = $nuspec.package.metadata
        $copyright = "$($meta.copyright)".Trim()
        $license = $meta.license
        $licenseFile = Get-ChildItem $folder -File | Where-Object { $_.Name -match '^LICEN[CS]E' } | Select-Object -First 1
        if ($licenseFile) {
            Copy-Item $licenseFile.FullName (Join-Path $Target "$name-LICENSE.txt")
            $notices.Add("$name $version`: see $name-LICENSE.txt")
            continue
        }
        $expression = "$($license.'#text')".Trim()
        $text = switch ($expression) {
            'MIT' { "Copyright: $copyright`n`n$mitText" }
            'Apache-2.0' { "Copyright: $copyright`n`n" + (Get-Content (Join-Path $PSScriptRoot 'licenses/Apache-2.0.txt') -Raw) }
            default { throw "Package $name $version uses license '$expression', which this script has no text for. Add it to scripts/licenses and to Add-Licenses." }
        }
        Set-Content (Join-Path $Target "$name-LICENSE.txt") $text
        $notices.Add("$name $version`: $expression, see $name-LICENSE.txt")
    }

    $interfaceLicenses = Join-Path $repository 'ui/dist/ui/3rdpartylicenses.txt'
    if (-not (Test-Path $interfaceLicenses)) { throw 'The interface build did not write 3rdpartylicenses.txt.' }
    Copy-Item $interfaceLicenses (Join-Path $Target 'interface-3rdpartylicenses.txt')
    $notices.Add('Interface packages (Angular, RxJS, NgRx, SignalR and their dependencies): see interface-3rdpartylicenses.txt')
    Set-Content (Join-Path $Target 'README.txt') ($notices -join "`n")
}

Push-Location $repository
try {
    Invoke-Checked dotnet @('restore', '--locked-mode')
    $staging = Join-Path ([IO.Path]::GetTempPath()) "switchyard-build-$([guid]::NewGuid().ToString('N'))"
    Invoke-Checked dotnet @('publish', 'src/ZeusApps.Git.Desktop', '-c', 'Release', '-r', $runtime, '--self-contained', '--no-restore', '-o', $staging)

    $version = (Get-Item (Join-Path $staging 'ZeusApps.Git.Core.dll')).VersionInfo.ProductVersion
    $fileName = 'switchyard-' + (($version -replace '[(),]', '' -replace '\s+', '-').Trim('-')) + "-$runtime"
    Get-ChildItem $staging -Filter '*.pdb' | Remove-Item
    Add-Licenses -Published $staging -Target (Join-Path $staging 'licenses')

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
