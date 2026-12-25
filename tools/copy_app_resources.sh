#!/usr/bin/env bash
set -euo pipefail

# What goes into the app beside its binary. Both ways of building it call this:
# tools/build_macos_app.sh and the Xcode project the App Store build comes from.
#
#   tools/copy_app_resources.sh "<...>/Abandon Zoo.app/Contents/Resources"

OUT="${1:?usage: tools/copy_app_resources.sh <Contents/Resources>}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FROM="${ROOT_DIR}/macos/EnigmaTerminal/Resources"

mkdir -p "${OUT}/web/docs/data" "${OUT}/licences"

cp "${FROM}/AppIcon.icns" "${FROM}/PrivacyInfo.xcprivacy" "${OUT}/"

# The web build's game core for JavaScriptCore. The app runs the same modules
# GitHub Pages serves; only the interface is native.
cp "${FROM}/enigma_engine.js" "${FROM}/enigma_forge_worker.js" "${OUT}/"

# The one file the core fetches at runtime: the contracts board, at the path the
# web build asks for it by.
cp "${ROOT_DIR}/docs/data/contracts.json" "${OUT}/web/docs/data/contracts.json"

# The city's map, with the note its licence asks for.
rm -rf "${OUT}/city" "${OUT}/portraits"
cp -R "${FROM}/city" "${OUT}/city"

# Portraits and hero renders, when the checkout has them. Without them the app
# draws initials and glyphs instead.
if [ -d "${FROM}/portraits" ]; then
    cp -R "${FROM}/portraits" "${OUT}/portraits"
fi

# The licences that ask to travel with every copy: the game's own, and that of
# minidenticons, whose port draws the sigils.
cp "${ROOT_DIR}/LICENSE" "${OUT}/licences/abandon-zoo.txt"
cp "${ROOT_DIR}/docs/js/vendor/LICENSE" "${OUT}/licences/minidenticons.txt"
