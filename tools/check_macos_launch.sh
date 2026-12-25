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
    if [ -n "${SANDBOXED:-}" ]; then rm -rf "${HOME}/Library/Containers/${ID}" 2>/dev/null || true; fi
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
# With what the app was allowed, so a sandboxed one is tried in its sandbox.
codesign --force --sign - --preserve-metadata=entitlements "${APP}" 2>/dev/null
SANDBOXED=""
if codesign -d --entitlements - --xml "${APP}" 2>/dev/null | grep -q "com.apple.security.app-sandbox"; then
    SANDBOXED=yes
    ID="${ID}.store"
    /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier ${ID}" "${PLIST}"
    codesign --force --sign - --preserve-metadata=entitlements "${APP}" 2>/dev/null
fi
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
        # A first window has room for the names of the pages. Where macOS has not
        # written the widths down yet, there is nothing to hold against it.
        column="$(defaults read "${ID}" "NSSplitView Subview Frames main, SidebarNavigationSplitView" 2>/dev/null |
            sed -n '2s/.*"[0-9.]*, [0-9.]*, \([0-9]*\).*/\1/p' || true)"
        if [ -n "${column}" ]; then
            [ "${column}" -ge 200 ] || { echo "the sidebar opens ${column} points wide and cuts its labels" >&2; exit 1; }
            echo "the sidebar opens ${column} points wide"
        fi
        if [ -n "${SANDBOXED}" ]; then
            [ -d "${HOME}/Library/Containers/${ID}" ] || { echo "the app ran outside the sandbox" >&2; exit 1; }
            echo "it runs in its sandbox"
        fi
        echo "it starts on macOS $(sw_vers -productVersion): core ${VERSION} was up after ${second} s"
        exit 0
    fi
done
echo "the app is running but its core ${VERSION} did not come up whole in ${WAIT} s" >&2
cat "${WORK}/output.txt" >&2
exit 1
