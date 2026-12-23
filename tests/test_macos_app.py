"""Tests for the native macOS SwiftUI application bundle and build artifacts."""

from __future__ import annotations

import os
import plistlib
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
BUILD_SCRIPT = ROOT / "tools" / "build_macos_app.sh"
APP_DIR = ROOT / "dist" / "Abandon Zoo.app"
MACOS_DIR = ROOT / "macos" / "EnigmaTerminal"


@pytest.fixture(scope="module")
def built_app():
    """Ensure the macOS .app bundle is built before testing."""
    if sys.platform != "darwin":
        pytest.skip("the macOS app builds only on macOS")
    if not (APP_DIR / "Contents" / "MacOS" / "EnigmaTerminal").exists():
        subprocess.run([str(BUILD_SCRIPT)], cwd=ROOT, check=True)
    return APP_DIR


def test_macos_app_build_script_exists_and_is_executable():
    assert BUILD_SCRIPT.exists(), "tools/build_macos_app.sh does not exist"
    assert os.access(BUILD_SCRIPT, os.X_OK), "tools/build_macos_app.sh must be executable"


def test_macos_app_bundle_structure_and_plist(built_app):
    info_plist_path = built_app / "Contents" / "Info.plist"
    assert info_plist_path.exists(), "Contents/Info.plist is missing"

    with info_plist_path.open("rb") as f:
        plist = plistlib.load(f)

    assert plist.get("CFBundleIdentifier") == "com.enigmaterminal.app"
    assert plist.get("CFBundleName") == "Abandon Zoo"
    assert plist.get("CFBundlePackageType") == "APPL"
    assert plist.get("CFBundleExecutable") == "EnigmaTerminal"
    assert plist.get("LSMinimumSystemVersion") == "26.0"
    assert plist.get("NSHighResolutionCapable") is True


def test_macos_app_binary_target_and_architecture(built_app):
    binary = built_app / "Contents" / "MacOS" / "EnigmaTerminal"
    assert binary.exists(), "Executable binary missing"
    assert os.access(binary, os.X_OK), "Binary must be executable"

    done = subprocess.run(
        ["otool", "-l", str(binary)],
        capture_output=True,
        text=True,
        check=True,
    )
    assert "minos 26.0" in done.stdout, f"Binary was not built with minos 26.0:\n{done.stdout}"
    assert "platform 1" in done.stdout, f"Binary platform is not macOS:\n{done.stdout}"

    # Verify native SwiftUI and JavaScriptCore linkage with zero WebKit dependency
    libs = subprocess.run(
        ["otool", "-L", str(binary)],
        capture_output=True,
        text=True,
        check=True,
    ).stdout
    assert "SwiftUI.framework" in libs, "Binary does not link native SwiftUI"
    assert "JavaScriptCore.framework" in libs, "Binary does not link JavaScriptCore"
    assert "WebKit.framework" not in libs, "Binary unexpectedly links WebKit; must be pure native SwiftUI"


def test_macos_app_bundled_resources(built_app):
    resources_dir = built_app / "Contents" / "Resources"
    engine_js = resources_dir / "enigma_engine.js"
    assert engine_js.exists(), "enigma_engine.js missing from app bundle Resources"
    assert engine_js.stat().st_size > 10000, "enigma_engine.js is unexpectedly truncated"
    assert (resources_dir / "enigma_forge_worker.js").exists(), "the Nameforge worker is missing"
    # The one file the core fetches at runtime, at the path the web build asks for.
    board = resources_dir / "web" / "docs" / "data" / "contracts.json"
    assert board.exists(), "the contracts board is missing"
    assert board.read_bytes() == (ROOT / "docs" / "data" / "contracts.json").read_bytes()

    # The map, with the note its licence asks for.
    for name in ("buenos-aires.json", "README.md"):
        assert (resources_dir / "city" / name).exists(), f"city/{name} is missing"

    # The licences that ask to travel with every copy.
    for name in ("abandon-zoo.txt", "minidenticons.txt"):
        assert "Permission is hereby granted" in (
            resources_dir / "licences" / name).read_text(encoding="utf-8")

    # AppIcon.icns check
    icon = resources_dir / "AppIcon.icns"
    assert icon.exists(), "Contents/Resources/AppIcon.icns is missing"
    assert icon.stat().st_size > 1024, "AppIcon.icns is too small"


def test_macos_app_entitlements():
    entitlements_path = MACOS_DIR / "Resources" / "Entitlements.plist"
    assert entitlements_path.exists(), "Entitlements.plist is missing"

    with entitlements_path.open("rb") as f:
        plist = plistlib.load(f)

    assert plist.get("com.apple.security.network.client") is True


def test_macos_app_ships_without_review_tooling(built_app):
    """The snapshot walker is compiled only with -D SNAPSHOTS."""
    binary = built_app / "Contents" / "MacOS" / "EnigmaTerminal"
    assert b"ENIGMA_SNAPSHOT_DIR" not in binary.read_bytes(), "the snapshot hook shipped"


def test_macos_app_does_not_say_whose_computer_built_it(built_app):
    """#filePath and precondition write a source path into the binary."""
    binary = (built_app / "Contents" / "MacOS" / "EnigmaTerminal").read_bytes()
    for path in (Path.home(), ROOT):
        assert str(path).encode() not in binary, f"the app carries the path {path}"


def test_a_release_carries_the_app_and_ci_builds_it_the_same_way():
    """A release that builds the app some other way than CI is a build nobody tried."""
    release, ci = ((ROOT / ".github" / "workflows" / name).read_text(encoding="utf-8")
                   for name in ("release.yml", "ci.yml"))
    for shared in ("run: tools/package_macos_app.sh", "tools/check_macos_launch.sh dist/",
                   "runs-on: xcode-27", "DEVELOPER_DIR: /Applications/Xcode_27.3.app"):
        assert shared in release, f"release.yml lacks {shared}"
        assert shared in ci, f"ci.yml lacks {shared}"
    built = release.index("run: tools/package_macos_app.sh")
    published = release.index("gh release create")
    assert built < published, "the release is published before the app is built"
    assert "dist/Abandon-Zoo-*-macOS.zip" in release[published:], "the app is not attached"
