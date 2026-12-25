#!/usr/bin/env bash
set -euo pipefail

# The Mac App Store build, from macos/AbandonZoo.xcodeproj: the same sources and
# files as the app on GitHub, in the sandbox the store asks for.
#
#   tools/package_app_store.sh --check   build it unsigned and see that it starts
#                                        in the sandbox; needs no Apple account
#   tools/package_app_store.sh           sign it and write the .pkg to
#                                        dist/AppStore; uploads nothing
#
# Signing takes the team from macos/Signing.local.xcconfig and lets Xcode make
# whatever certificate and profile that team still lacks.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_NAME="Abandon Zoo"
OUT="${ROOT_DIR}/dist/AppStore"
MODE="${1:-sign}"

VERSION="$(sed -n 's/^version = "\(.*\)"$/\1/p' "${ROOT_DIR}/pyproject.toml")"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT
ARCHIVE="${WORK}/${APP_NAME}.xcarchive"

node "${ROOT_DIR}/tools/build_engine_bundle.mjs" --check

archive() {
    if ! xcodebuild -project "${ROOT_DIR}/macos/AbandonZoo.xcodeproj" -scheme "${APP_NAME}" \
        -destination "generic/platform=macOS" -derivedDataPath "${WORK}/build" \
        -archivePath "${ARCHIVE}" archive "$@" >"${WORK}/xcodebuild.log" 2>&1; then
        grep -E "error:|FAILED" "${WORK}/xcodebuild.log" >&2 || tail -40 "${WORK}/xcodebuild.log" >&2
        exit 1
    fi
}

# What Apple would turn away, said here first.
inspect() {
    local app="$1" info="$1/Contents/Info.plist" granted
    [ "$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "${info}")" = "${VERSION}" ] ||
        { echo "the app and pyproject.toml state different versions" >&2; exit 1; }
    # An upload is refused for one file that still remembers being downloaded.
    if xattr -r "${app}" | grep -q com.apple.quarantine; then
        echo "a file in the app carries the quarantine mark" >&2; exit 1
    fi
    codesign --verify --deep --strict "${app}"
    granted="$(codesign -d --entitlements - --xml "${app}" 2>/dev/null)"
    grep -q "com.apple.security.app-sandbox" <<<"${granted}" ||
        { echo "the app is not sandboxed" >&2; exit 1; }
    if grep -qaF -e "${HOME}/" -e "${ROOT_DIR}/" "${app}/Contents/MacOS/EnigmaTerminal"; then
        echo "the binary says whose computer built it" >&2; exit 1
    fi
}

case "${MODE}" in
--check)
    archive CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- DEVELOPMENT_TEAM=
    inspect "${ARCHIVE}/Products/Applications/${APP_NAME}.app"
    ditto -c -k --norsrc --keepParent "${ARCHIVE}/Products/Applications/${APP_NAME}.app" "${WORK}/store.zip"
    "${ROOT_DIR}/tools/check_macos_launch.sh" "${WORK}/store.zip"
    echo "==> The App Store build ${VERSION} starts in its sandbox"
    ;;
sign)
    [ -f "${ROOT_DIR}/macos/Signing.local.xcconfig" ] ||
        { echo "macos/Signing.local.xcconfig is missing: DEVELOPMENT_TEAM = <your team>" >&2; exit 1; }
    archive -allowProvisioningUpdates
    inspect "${ARCHIVE}/Products/Applications/${APP_NAME}.app"
    cat >"${WORK}/export.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>method</key>
    <string>app-store-connect</string>
    <key>destination</key>
    <string>export</string>
    <key>signingStyle</key>
    <string>automatic</string>
</dict>
</plist>
PLIST
    rm -rf "${OUT}"
    xcodebuild -exportArchive -archivePath "${ARCHIVE}" -exportPath "${OUT}" \
        -exportOptionsPlist "${WORK}/export.plist" -allowProvisioningUpdates
    pkgutil --check-signature "${OUT}/${APP_NAME}.pkg"
    echo "==> Ready to upload with Transporter: dist/AppStore/${APP_NAME}.pkg"
    ;;
*)
    echo "usage: tools/package_app_store.sh [--check]" >&2
    exit 2
    ;;
esac
