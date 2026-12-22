#!/usr/bin/env bash
# macOS only: builds a self-contained Switchyard.app under artifacts/ (ignored by Git), and with --install copies it to /Applications.
#
# A local bundle for one Mac until step 13 of the roadmap packages the app properly: ad-hoc signed, not notarized, no updates.
# It is a development build, with its own data folder, title and badged icon; the bundle keeps the name Switchyard.
# Rebuild it after pulling changes. It is a shell script, not PowerShell like the others, so that it runs on a Mac without PowerShell 7.
# Needs the .NET SDK from global.json and Node.js 24 (checked as in the README). The result needs neither.
# Like build.ps1: a locked restore, then a publish without a restore of its own (--locked-mode with a runtime identifier fails with NU1004).
#
# Only Apple silicon is built, because the project restores only win-x64 and osx-arm64 until step 13 packages the app.
#
# Usage: ./scripts/build-macos-app.sh [--install]
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
    echo "This script runs on macOS only." >&2
    exit 1
fi

# hw.optional.arm64 is 1 on Apple silicon, also in a terminal that runs under Rosetta (where uname -m says x86_64).
if [[ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" != "1" ]]; then
    echo "Only Apple silicon is built until step 13 of the roadmap; this Mac is not one." >&2
    exit 1
fi

install=false
case "${1:-}" in
    "") ;;
    --install) install=true ;;
    *) echo "Usage: $0 [--install]" >&2; exit 2 ;;
esac

repository="$(cd "$(dirname "$0")/.." && pwd)"
artifacts="$repository/artifacts"
bundle="$artifacts/Switchyard.app"
runtime="osx-arm64"
installed="/Applications/Switchyard.app"
icon="$repository/src/ZeusApps.Git.Desktop/Assets/switchyard-dev.png"

# The SDK installed by dotnet-install.sh and the keg-only Homebrew node@24 are not on PATH by default.
if [[ -x "$HOME/.dotnet/dotnet" ]]; then
    export DOTNET_ROOT="$HOME/.dotnet"
    export PATH="$HOME/.dotnet:$PATH"
fi
if [[ "$(node --version 2>/dev/null)" != v24.* && -x /opt/homebrew/opt/node@24/bin/node ]]; then
    export PATH="/opt/homebrew/opt/node@24/bin:$PATH"
fi

# Checked before any build step, so that the build is not wasted, and again right before the swap, because the build takes minutes.
refuse_while_running() {
    if pgrep -f "$installed/Contents/MacOS/switchyard" >/dev/null; then
        echo "Switchyard is running. Quit it, then run this script with --install again." >&2
        exit 1
    fi
}
if $install; then
    refuse_while_running
fi

cd "$repository"
dotnet restore --locked-mode
staging="$(mktemp -d)"
trap 'rm -rf "$staging"' EXIT
dotnet publish src/ZeusApps.Git.Desktop -c Release -r "$runtime" --self-contained --no-restore -o "$staging/publish"

rm -rf "$bundle"
mkdir -p "$bundle/Contents/MacOS" "$bundle/Contents/Resources" "$staging/switchyard.iconset"
cp -R "$staging/publish/." "$bundle/Contents/MacOS/"

# The only drawing is 256 pixels, so the icon has no 512 and 1024 pixel images.
for size in 16 32 128 256; do
    sips -z "$size" "$size" "$icon" --out "$staging/switchyard.iconset/icon_${size}x${size}.png" >/dev/null
    if (( size * 2 <= 256 )); then
        sips -z $((size * 2)) $((size * 2)) "$icon" --out "$staging/switchyard.iconset/icon_${size}x${size}@2x.png" >/dev/null
    fi
done
iconutil -c icns "$staging/switchyard.iconset" -o "$bundle/Contents/Resources/switchyard.icns"

version="$(sed -n 's:.*<Version>\(.*\)</Version>.*:\1:p' Directory.Build.props | head -n 1)"
cat > "$bundle/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Switchyard</string>
  <key>CFBundleDisplayName</key><string>Switchyard</string>
  <key>CFBundleIdentifier</key><string>local.zeusapps.switchyard</string>
  <key>CFBundleExecutable</key><string>switchyard</string>
  <key>CFBundleIconFile</key><string>switchyard</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$version</string>
  <key>CFBundleVersion</key><string>$version</string>
  <key>LSMinimumSystemVersion</key><string>15.0</string>
  <key>NSHighResolutionCapable</key><true/>
</dict>
</plist>
EOF

# Ad-hoc signature: enough to run on the Mac that built it, not for another Mac.
codesign --force --deep --sign - "$bundle"
echo "Built $bundle ($version, $runtime)"

if $install; then
    refuse_while_running
    # Copy next to the installed app first, then swap: a failed copy leaves the installed app as it was.
    incoming="$installed.new"
    previous="$installed.old"
    rm -rf "$incoming" "$previous"
    if ! ditto "$bundle" "$incoming"; then
        rm -rf "$incoming"
        echo "Copying to /Applications failed; the installed app is unchanged." >&2
        exit 1
    fi
    if [[ -e "$installed" ]]; then
        mv "$installed" "$previous"
    fi
    if ! mv "$incoming" "$installed"; then
        [[ -e "$previous" ]] && mv "$previous" "$installed"
        rm -rf "$incoming"
        echo "Replacing the installed app failed; it is unchanged." >&2
        exit 1
    fi
    rm -rf "$previous"
    echo "Installed $installed"
fi
