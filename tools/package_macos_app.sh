#!/usr/bin/env bash
set -euo pipefail

# Build the Mac app and pack it for a release: dist/Abandon-Zoo-<version>-macOS.zip
# and its SHA-256 beside it. The Release workflow runs this, and so does CI, so
# what is attached to a release was packed by a script that ran before the tag.
#
# The signature is ad hoc. Without an Apple Developer ID the app cannot be
# notarized, and macOS asks whoever downloads it to allow it once by hand.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="${ROOT_DIR}/dist/Abandon Zoo.app"

VERSION="$(sed -n 's/^version = "\(.*\)"$/\1/p' "${ROOT_DIR}/pyproject.toml")"
[ -n "${VERSION}" ] || { echo "pyproject.toml states no version" >&2; exit 1; }
NAME="Abandon-Zoo-${VERSION}-macOS.zip"

"${ROOT_DIR}/tools/build_macos_app.sh"

BUILT="$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "${APP_DIR}/Contents/Info.plist")"
if [ "${BUILT}" != "${VERSION}" ]; then
    echo "the app says ${BUILT}, pyproject.toml says ${VERSION}" >&2
    exit 1
fi

cd "${ROOT_DIR}/dist"
rm -f "${NAME}" "${NAME}.sha256"
# ditto, not zip: it keeps what the signature covers as the signature saw it.
ditto -c -k --norsrc --keepParent "Abandon Zoo.app" "${NAME}"
shasum -a 256 "${NAME}" > "${NAME}.sha256"

echo "==> Packed: dist/${NAME} ($(du -h "${NAME}" | cut -f1 | tr -d ' '))"
