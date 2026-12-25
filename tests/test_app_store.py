"""What the Mac App Store asks of the app, checked before Apple does."""

from __future__ import annotations

import plistlib
import re
import subprocess
from pathlib import Path

import pytest

from .answers import ACCUSATION, RETIRO_SOLUTION, SEAL_PASSPHRASE, SOLUTIONS

ROOT = Path(__file__).resolve().parent.parent
MACOS = ROOT / "macos"
RESOURCES = MACOS / "EnigmaTerminal" / "Resources"
SOURCES = MACOS / "EnigmaTerminal" / "Sources"
PROJECT = MACOS / "AbandonZoo.xcodeproj" / "project.pbxproj"
PAGE = MACOS / "AppStore" / "metadata"
PRIVACY = "https://legenki.github.io/abandon-zoo/privacy.html"

#: The app's own languages, as App Store Connect names them.
LOCALES = {"en-US": "en", "es-MX": "es", "it": "it"}


def plist(path: Path) -> dict:
    with path.open("rb") as file:
        return plistlib.load(file)


def swift() -> str:
    return "\n".join(path.read_text(encoding="utf-8") for path in sorted(SOURCES.rglob("*.swift")))


def test_the_store_build_is_sandboxed_and_asks_for_nothing_it_does_not_use():
    assert plist(RESOURCES / "AppStore.entitlements") == {
        "com.apple.security.app-sandbox": True,
        # The explorers.
        "com.apple.security.network.client": True,
        # The journal is saved where the player says.
        "com.apple.security.files.user-selected.read-write": True,
    }


def test_the_bundle_says_what_the_store_reads():
    info = plist(RESOURCES / "Info.plist")
    assert info["LSApplicationCategoryType"] == "public.app-category.puzzle-games"
    assert info["NSHumanReadableCopyright"].startswith("©")
    assert info["CFBundleLocalizations"] == ["en", "es", "it"]
    # Every address the core knows is https, so nothing needs the exception.
    assert "NSAppTransportSecurity" not in info
    core = (RESOURCES / "enigma_engine.js").read_text(encoding="utf-8")
    assert not re.findall(r"['\"`]http://(?!www\.w3\.org)[^'\"`]+", core)


def test_the_privacy_manifest_covers_what_the_sources_call():
    manifest = plist(RESOURCES / "PrivacyInfo.xcprivacy")
    assert manifest["NSPrivacyTracking"] is False
    assert manifest["NSPrivacyTrackingDomains"] == []
    assert manifest["NSPrivacyCollectedDataTypes"] == []
    declared = {entry["NSPrivacyAccessedAPIType"].removeprefix("NSPrivacyAccessedAPICategory"):
                entry["NSPrivacyAccessedAPITypeReasons"]
                for entry in manifest["NSPrivacyAccessedAPITypes"]}
    used = {
        "UserDefaults": r"\bUserDefaults\b",
        "SystemBootTime": r"\bsystemUptime\b|\bmach_absolute_time\b",
        "FileTimestamp": r"\b(creationDate|modificationDate|contentModificationDate)\b",
        "DiskSpace": r"\bvolumeAvailableCapacity|\bsystemFreeSize\b",
        "ActiveKeyboards": r"\bactiveInputModes\b",
    }
    text = swift()
    assert set(declared) == {name for name, call in used.items() if re.search(call, text)}
    assert all(declared.values()), "an API is named without a reason"


def test_the_project_builds_the_same_app_as_the_script():
    project = PROJECT.read_text(encoding="utf-8")
    info = plist(RESOURCES / "Info.plist")
    for setting in (
        f'PRODUCT_BUNDLE_IDENTIFIER = {info["CFBundleIdentifier"]};',
        f'EXECUTABLE_NAME = {info["CFBundleExecutable"]};',
        f'MACOSX_DEPLOYMENT_TARGET = {info["LSMinimumSystemVersion"]};',
        "CODE_SIGN_ENTITLEMENTS = EnigmaTerminal/Resources/AppStore.entitlements;",
        "INFOPLIST_FILE = EnigmaTerminal/Resources/Info.plist;",
        "path = EnigmaTerminal/Sources;",
        "tools/copy_app_resources.sh",
    ):
        assert setting in project, f"the project lacks {setting}"
    assert "tools/copy_app_resources.sh" in (
        ROOT / "tools" / "build_macos_app.sh").read_text(encoding="utf-8")


def test_the_project_names_no_team():
    """Whose account signs it is said in a file that git does not keep."""
    assert "DEVELOPMENT_TEAM" not in PROJECT.read_text(encoding="utf-8")
    ignored = subprocess.run(
        ["git", "check-ignore", "macos/Signing.local.xcconfig"],
        cwd=ROOT, capture_output=True, text=True,
    )
    assert ignored.returncode == 0, "Signing.local.xcconfig could be committed"


def test_the_app_and_the_page_lead_to_the_privacy_policy():
    assert PRIVACY in (SOURCES / "Views" / "AboutView.swift").read_text(encoding="utf-8")
    policy = (ROOT / "docs" / "privacy.html").read_text(encoding="utf-8")
    core = (RESOURCES / "enigma_engine.js").read_text(encoding="utf-8")
    asked = set(re.findall(r"https://([a-z.]+)/(?:api|rawaddr)", core)) | {"blockchain.info"}
    for host in asked:
        assert host in policy, f"the policy does not name {host}"
    for lang in ("en", "ru", "es", "pt", "it"):
        assert f'<section lang="{lang}"' in policy, f"the policy lacks {lang}"
    assert "<script" not in policy


@pytest.mark.parametrize("locale", LOCALES)
def test_the_store_page_fits_the_fields_it_goes_into(locale):
    limits = {"name": 30, "subtitle": 30, "keywords": 100, "promotional_text": 170,
              "description": 4000}
    text = {field: (PAGE / locale / f"{field}.txt").read_text(encoding="utf-8").strip()
            for field in (*limits, "privacy_url", "support_url")}
    for field, limit in limits.items():
        assert 0 < len(text[field]) <= limit, f"{locale} {field}: {len(text[field])} of {limit}"
    assert text["name"] == "Abandon Zoo"
    assert text["privacy_url"] == PRIVACY
    keys = text["keywords"].split(",")
    assert len(keys) == len({key.lower() for key in keys}), "a keyword is there twice"
    assert not any(key != key.strip() for key in keys), "a space costs a character"
    # Apple turns away a page that speaks of a price or of another platform.
    # The city's windows are lower case; the platform is not.
    for word in ("[Ff]ree", "[Gg]ratis", "Windows", "[Aa]ndroid", "[Bb]eta"):
        assert not re.search(rf"\b{word}\b", " ".join(text.values())), word


def test_the_reviewer_is_told_of_the_two_pages_that_are_tools():
    """Apple refuses what it finds by itself (2.3.1), and it would find these."""
    guide = (MACOS / "AppStore" / "README.md").read_text(encoding="utf-8")
    notes = "\n".join(line.removeprefix(">").strip() for line in guide.splitlines()
                      if line.startswith(">"))
    assert 0 < len(notes) <= 4000, f"App Review Information takes 4000 characters, not {len(notes)}"
    for page in ("Randomizer", "Nameforge"):
        assert page in notes, f"the notes do not mention {page}"
    # What the notes say of the search has to stay true of it.
    core = (ROOT / "docs" / "js" / "nameforge.js").read_text(encoding="utf-8")
    assert "Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1))" in core
    assert "on at most eight threads" in notes
    sidebar = {"en-US": "Randomizer", "es-MX": "Aleatorio", "it": "Casuale"}
    for locale, name in sidebar.items():
        text = (PAGE / locale / "description.txt").read_text(encoding="utf-8")
        assert name in text and "Nameforge" in text, f"{locale} leaves them out"


def test_the_store_page_gives_no_answer_away():
    page = "\n".join(path.read_text(encoding="utf-8")
                     for path in sorted((MACOS / "AppStore").rglob("*"))
                     if path.suffix in {".txt", ".md"}).lower()
    assert page
    for phrase in SOLUTIONS.values():
        assert " ".join(phrase.split()[:3]) not in page
    names = {ACCUSATION["who"], SEAL_PASSPHRASE, *(row["who"] for row in RETIRO_SOLUTION.values())}
    for name in names:
        assert not re.search(rf"\b{name}\b", page), "the page names somebody it should not"


def test_ci_tries_the_store_build():
    ci = (ROOT / ".github" / "workflows" / "ci.yml").read_text(encoding="utf-8")
    assert "tools/package_app_store.sh --check" in ci
