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
cp "${MACOS_DIR}/Resources/AppIcon.icns" "${APP_DIR}/Contents/Resources/AppIcon.icns"

# 3. Copy Info.plist
cp "${MACOS_DIR}/Resources/Info.plist" "${APP_DIR}/Contents/Info.plist"

# 4. Bundle the web build's game core for JavaScriptCore. The app runs the
#    same modules GitHub Pages serves; only the interface is native.
echo "==> Bundling the game core (docs/js) for JavaScriptCore..."
node "${ROOT_DIR}/tools/build_engine_bundle.mjs"
cp "${MACOS_DIR}/Resources/enigma_engine.js" "${APP_DIR}/Contents/Resources/enigma_engine.js"
cp "${MACOS_DIR}/Resources/enigma_forge_worker.js" "${APP_DIR}/Contents/Resources/enigma_forge_worker.js"

# 4b. The one file the core fetches at runtime: the contracts board, at the
#     path the web build asks for it by.
echo "==> Bundling the contracts board..."
mkdir -p "${APP_DIR}/Contents/Resources/web/docs/data"
cp "${ROOT_DIR}/docs/data/contracts.json" "${APP_DIR}/Contents/Resources/web/docs/data/contracts.json"

# 4c. The city's map, with the note its licence asks for.
cp -R "${MACOS_DIR}/Resources/city" "${APP_DIR}/Contents/Resources/city"

# 4d. Portraits and hero renders, when the checkout has them. Without them the
#     app draws initials and glyphs instead.
if [ -d "${MACOS_DIR}/Resources/portraits" ]; then
    cp -R "${MACOS_DIR}/Resources/portraits" "${APP_DIR}/Contents/Resources/portraits"
fi

# 4e. The licences that ask to travel with every copy: the game's own, and that
#     of minidenticons, whose port draws the sigils.
mkdir -p "${APP_DIR}/Contents/Resources/licences"
cp "${ROOT_DIR}/LICENSE" "${APP_DIR}/Contents/Resources/licences/abandon-zoo.txt"
cp "${ROOT_DIR}/docs/js/vendor/LICENSE" "${APP_DIR}/Contents/Resources/licences/minidenticons.txt"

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
