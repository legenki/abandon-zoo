#!/usr/bin/env bash
set -euo pipefail

# Build script for Abandon Zoo Native SwiftUI macOS App
# Target: macOS 26.0 and above

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"

APP_NAME="Abandon Zoo"
BUNDLE_NAME="${APP_NAME}.app"
DIST_DIR="${ROOT_DIR}/dist"
APP_DIR="${DIST_DIR}/${BUNDLE_NAME}"
MACOS_DIR="${ROOT_DIR}/macos/EnigmaTerminal"
MIN_MACOS_VERSION="26.0"
TARGET_TRIPLE="arm64-apple-macos${MIN_MACOS_VERSION}"

echo "==> Building native SwiftUI ${APP_NAME} for macOS ${MIN_MACOS_VERSION}+ (${TARGET_TRIPLE})"

# 1. Clean previous build artifact
rm -rf "${APP_DIR}"
mkdir -p "${APP_DIR}/Contents/MacOS"
mkdir -p "${APP_DIR}/Contents/Resources"

# 2. Ensure AppIcon exists
if [ ! -f "${MACOS_DIR}/Resources/AppIcon.icns" ]; then
    echo "==> Generating AppIcon.icns..."
    swift "${ROOT_DIR}/tools/generate_icon.swift"
    iconutil -c icns /tmp/AppIcon.iconset -o "${MACOS_DIR}/Resources/AppIcon.icns"
    rm -rf /tmp/AppIcon.iconset
fi

# 3. Copy Info.plist
cp "${MACOS_DIR}/Resources/Info.plist" "${APP_DIR}/Contents/Info.plist"

# 4. Bundle the web build's game core for JavaScriptCore. The app runs the
#    same modules GitHub Pages serves; only the interface is native.
echo "==> Bundling the game core (docs/js) for JavaScriptCore..."
node "${ROOT_DIR}/tools/build_engine_bundle.mjs"
"${ROOT_DIR}/tools/copy_app_resources.sh" "${APP_DIR}/Contents/Resources"

# 5. Compile Native SwiftUI sources
echo "==> Compiling Native SwiftUI sources targeting ${TARGET_TRIPLE}..."
# Named from the repository root, not in full: #filePath and precondition write
# the path they were given into the binary, and a full one says whose computer
# built it.
cd "${ROOT_DIR}"
# Collected into an array, so a path with spaces stays one argument.
SOURCES=()
while IFS= read -r -d '' source; do
    SOURCES+=("${source}")
done < <(find "macos/EnigmaTerminal/Sources" -name '*.swift' -print0 | sort -z)
swiftc \
    -target "${TARGET_TRIPLE}" \
    -O \
    -parse-as-library \
    "${SOURCES[@]}" \
    -o "${APP_DIR}/Contents/MacOS/EnigmaTerminal"

chmod +x "${APP_DIR}/Contents/MacOS/EnigmaTerminal"

# 6. Ad-hoc codesign bundle
echo "==> Signing bundle with ad-hoc identity..."
codesign --force --deep --sign - \
    --entitlements "${MACOS_DIR}/Resources/Entitlements.plist" \
    "${APP_DIR}"

codesign --verify --deep "${APP_DIR}"

echo "==> Build successful: ${APP_DIR}"
echo "==> Size: $(du -sh "${APP_DIR}" | cut -f1)"
