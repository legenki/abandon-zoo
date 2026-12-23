#!/usr/bin/env bash
set -euo pipefail

# Does the packed app start? Unpacks a release archive the way a player would,
# checks the signature survived, runs the app and waits for the line it logs once
# the game core and the contracts board are up. None of that needs the network.
#
#   tools/check_macos_launch.sh dist/Abandon-Zoo-3.2.0-macOS.zip
#
# It runs under a bundle id of its own, so the save of whoever runs this is
# never opened.

ZIP="${1:?usage: tools/check_macos_launch.sh <archive.zip>}"
ID="com.enigmaterminal.app.launchcheck"
WAIT=40

WORK="$(mktemp -d)"
PID=""
cleanup() {
    if [ -n "${PID}" ]; then kill "${PID}" 2>/dev/null || true; wait "${PID}" 2>/dev/null || true; fi
    defaults delete "${ID}" >/dev/null 2>&1 || true
    rm -f "${HOME}/Library/Preferences/${ID}.plist"
    rm -rf "${WORK}"
}
trap cleanup EXIT

if [ -f "${ZIP}.sha256" ]; then
    (cd "$(dirname "${ZIP}")" && shasum -a 256 -c "$(basename "${ZIP}").sha256")
fi

ditto -x -k "${ZIP}" "${WORK}"
APP="${WORK}/Abandon Zoo.app"
codesign --verify --deep --strict "${APP}"
echo "signature survived the archive"

PLIST="${APP}/Contents/Info.plist"
VERSION="$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "${PLIST}")"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier ${ID}" "${PLIST}"
codesign --force --sign - "${APP}" 2>/dev/null
defaults delete "${ID}" >/dev/null 2>&1 || true

# From a folder of its own: started in the repository, the app would take a file
# missing from the archive out of the source tree, and this would pass.
cd "${WORK}"
"${APP}/Contents/MacOS/EnigmaTerminal" >"${WORK}/output.txt" 2>&1 &
PID=$!
for ((second = 1; second <= WAIT; second++)); do
    sleep 1
    if ! kill -0 "${PID}" 2>/dev/null; then
        code=0; wait "${PID}" || code=$?
        PID=""
        echo "the app quit after ${second} s with code ${code}" >&2
        cat "${WORK}/output.txt" >&2
        exit 1
    fi
    if grep -qF "[app] core ${VERSION} up, 256 contracts" "${WORK}/output.txt"; then
        # Still up a moment later, not only at the start.
        sleep 3
        kill -0 "${PID}" 2>/dev/null || { echo "the app quit right after it started" >&2; exit 1; }
        echo "it starts on macOS $(sw_vers -productVersion): core ${VERSION} was up after ${second} s"
        exit 0
    fi
done
echo "the app is running but its core ${VERSION} did not come up whole in ${WAIT} s" >&2
cat "${WORK}/output.txt" >&2
exit 1
