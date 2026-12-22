#!/usr/bin/env bash
set -euo pipefail

# How well the on-device model does the Mac app's jobs: 50 phrases per language
# for each. Compiles the app's own Core/Wits.swift. Needs a Mac with Apple
# Intelligence on, so CI does not run it. Exits 1 below 95% in any job.
#
#   tools/measure_model.sh               every job
#   tools/measure_model.sh topic form    some of them

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "${WORK}"' EXIT

swiftc -O -target arm64-apple-macos26.0 \
    "${ROOT}/macos/EnigmaTerminal/Sources/Core/Wits.swift" \
    "${ROOT}/tools/model/main.swift" -o "${WORK}/measure"
node "${ROOT}/tools/model/prepare.mjs" > "${WORK}/phrases.json"
"${WORK}/measure" "$@" < "${WORK}/phrases.json"
