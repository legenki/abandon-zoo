"""The native macOS app runs the web build's game core; these hold the seam.

The app draws its own SwiftUI interface, but every rule it plays by comes from
docs/js, linked into one JavaScriptCore bundle by tools/build_engine_bundle.mjs.
If that bundle drifts from the modules it was built from, the two front-ends
stop being one game — so it is checked like the web build's generated data.
"""

from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from tests.answers import ACCUSATION, RETIRO_SOLUTION, SEAL_PASSPHRASE, SOLUTIONS

ROOT = Path(__file__).resolve().parent.parent
MACOS = ROOT / "macos" / "EnigmaTerminal"
ENGINE = MACOS / "Resources" / "enigma_engine.js"
WORKER = MACOS / "Resources" / "enigma_forge_worker.js"
NODE = shutil.which("node")

needs_node = pytest.mark.skipif(NODE is None, reason="node is required to run the bundle")


@needs_node
def test_the_committed_bundles_are_built_from_the_current_modules():
    done = subprocess.run(
        [NODE, "tools/build_engine_bundle.mjs", "--check"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
    )
    assert done.returncode == 0, done.stderr


@needs_node
def test_the_bridge_plays_the_web_game():
    """Contracts, cases, decrypt, recovery, Acta, journal and the terminal."""
    key = {
        "accusation": ACCUSATION, "retiro": RETIRO_SOLUTION,
        "phrase": SOLUTIONS[8], "seal": SEAL_PASSPHRASE,
    }
    done = subprocess.run(
        [NODE, "tools/check_engine_bundle.mjs", json.dumps(key)],
        cwd=ROOT, capture_output=True, text=True, timeout=300,
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "engine bundle smoke test passed" in done.stdout


@needs_node
def test_one_block_brings_one_beat():
    """The Mac app's pacing, drafts and conversations: tools/check_beats.mjs."""
    done = subprocess.run(
        [NODE, "tools/check_beats.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "beats and play check passed" in done.stdout


@needs_node
def test_the_model_only_chooses_from_what_the_player_found():
    """The Mac app's own scenes: tools/check_scenes.mjs."""
    done = subprocess.run(
        [NODE, "tools/check_scenes.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "scenes check passed" in done.stdout


@needs_node
def test_every_puzzle_is_a_valid_phrase_that_can_be_found():
    """The Mac app's five puzzles: tools/check_games.mjs."""
    done = subprocess.run(
        [NODE, "tools/check_games.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "games check passed" in done.stdout


@needs_node
def test_a_case_can_be_walked_on_the_map():
    """The Mac app's clues on real streets: tools/check_trails.mjs."""
    done = subprocess.run(
        [NODE, "tools/check_trails.mjs"],
        cwd=ROOT, capture_output=True, text=True, timeout=120,
    )
    assert done.returncode == 0, (done.stdout + done.stderr)[-3000:]
    assert "trails check passed" in done.stdout


def test_the_model_never_hands_its_own_words_to_the_screen():
    """Only Wits.swift talks to the model, and it answers with choices."""
    sources = MACOS / "Sources"
    importers = [
        path.name for path in sources.rglob("*.swift")
        if "import FoundationModels" in path.read_text(encoding="utf-8")
    ]
    assert importers == ["Wits.swift"]
    wits = (sources / "Core" / "Wits.swift").read_text(encoding="utf-8")
    assert "known.count == count ? known : nil" in wits, "answers must be checked against the choices"
    assert "ids.contains($0)" in wits


def test_the_example_finding_is_not_an_answer():
    """It once named a real client, form and member from one of the sheets."""
    panels = (MACOS / "Sources" / "Core" / "Panels.swift").read_text(encoding="utf-8")
    line = next(row for row in panels.splitlines() if '"proseField":' in row)
    story = (ROOT / "data" / "story.json").read_text(encoding="utf-8")
    pages = re.findall(r"p\. (\d+:\d+)", line)
    years = re.findall(r"\b\d{4}\b", line)
    assert len(pages) == len(years) == 3
    assert not [word for word in pages + years if re.search(rf"\b{word}\b", story)]


@needs_node
def test_the_film_stage_knows_every_shape():
    """A shape, a movement, a colour or a face it does not know would draw nothing."""
    script = (
        "globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };"
        "const { FILM, MARKS } = await import('./docs/js/onboarding.js');"
        "const all = (key) => [...new Set(FILM.flatMap((f) => f.shapes.map((s) => s[key])).filter(Boolean))];"
        "console.log(JSON.stringify({ k: all('k'), fx: all('fx'), font: all('font'), align: all('align'),"
        " key: [...new Set(FILM.flatMap((f) => f.shapes.flatMap(Object.keys)))],"
        " colour: [...new Set([...all('fill'), ...all('line'), ...all('lit'), ...all('color')])],"
        " place: [...new Set(MARKS.map((m) => m.place))], go: MARKS.map((m) => m.go).filter(Boolean) }));"
    )
    done = subprocess.run(
        [NODE, "--input-type=module", "-e", script],
        cwd=ROOT, capture_output=True, text=True, timeout=60,
    )
    assert done.returncode == 0, done.stderr
    used = json.loads(done.stdout)
    views = MACOS / "Sources" / "Views"
    stage = (views / "FilmStage.swift").read_text(encoding="utf-8")
    known = set(re.findall(r'case "(\w+)"', stage)) | set(re.findall(r'case "\w+", "(\w+)"', stage))
    for kind in ("k", "fx", "font", "align", "colour"):
        assert set(used[kind]) <= known, f"{kind}: {set(used[kind]) - known}"
    model = (MACOS / "Sources" / "Core" / "Models.swift").read_text(encoding="utf-8")
    shape = model.split("struct Shape: Codable {")[1].split("}")[0]
    # `d` and `smooth` are worked out into `curve` before a shape gets there.
    assert set(used["key"]) - {"d", "smooth"} <= set(re.findall(r"let (\w+):", shape))
    pages = "".join(path.read_text(encoding="utf-8") for path in views.glob("*.swift"))
    assert set(used["place"]) == set(re.findall(r'\.marked\("(\w+)"', pages)), "every mark has its place"
    state = (MACOS / "Sources" / "App" / "AppState.swift").read_text(encoding="utf-8")
    follow = state.split("func follow(")[1].split("\n    }")[0]
    assert set(used["go"]) <= set(re.findall(r'case "(\w+)"', follow))


def test_the_bundle_carries_no_browser_only_module():
    """The panels and the canvas need a DOM; JavaScriptCore has none."""
    text = ENGINE.read_text(encoding="utf-8")
    linked = set(re.findall(r'^__define\("([^"]+)"', text, re.MULTILINE))
    assert "docs/js/engine.js" in linked, "the terminal engine is not in the bundle"
    assert "docs/js/story.js" in linked, "the Acta is not in the bundle"
    for browser_only in ("docs/js/gui/app.js", "docs/js/gui/dom.js", "docs/js/term.js",
                         "docs/js/glitch.js", "docs/js/main.js", "docs/js/select.js"):
        assert browser_only not in linked, f"{browser_only} needs a DOM"


def test_the_forge_worker_is_the_web_worker():
    text = WORKER.read_text(encoding="utf-8")
    assert '__define("docs/js/nameforge-worker.js"' in text
    assert "__nativePbkdf2" in text, "PBKDF2 should be answered natively, as WebCrypto is in the browser"


def test_the_shell_keeps_the_web_storage_keys():
    """Language, light and sound are remembered under the browser's own keys."""
    state = (MACOS / "Sources" / "App" / "AppState.swift").read_text(encoding="utf-8")
    for key in ("enigma-terminal/lang/v1", "enigma-terminal/light/v1", "enigma-terminal/sound/v1"):
        assert key in state, f"{key} is not the key the web build uses"


def test_every_page_has_its_own_icon():
    """Sixteen pages, sixteen glyphs: a silt layer, a front, one accent."""
    glyphs = (MACOS / "Sources" / "Core" / "Glyphs.swift").read_text(encoding="utf-8")
    panels = (MACOS / "Sources" / "Core" / "Panels.swift").read_text(encoding="utf-8")
    cases = re.search(r"case (desk, .+)", panels).group(1).split(", ")
    assert len(cases) == 16, cases
    glyphs = glyphs[: glyphs.index("static let folders")]
    drawn = re.findall(r"^        \.(\w+): \[(.+?)\],$", glyphs, re.MULTILINE | re.DOTALL)
    assert {name for name, _ in drawn} == set(cases)
    assert len({shape for _, shape in drawn}) == 16, "two pages share an icon"
    for name, shape in drawn:
        for layer in (".silt", ".glyph", ".accent"):
            assert layer in shape, f"{name} has no {layer} layer"


SEEDS = [
    "enigma-case-1-a4c4f0e64e9f",
    "enigma-addr-1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA",
    "enigma-addr-bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu",
    "enigma-seed-0000000000000000000000000000000000000000000000000000000000000000",
    "enigma-client-escribania",
    "enigma-search-sun",
    "ÑANDÚ ünïcode €",
]


@pytest.mark.skipif(
    sys.platform != "darwin" or shutil.which("swiftc") is None or NODE is None,
    reason="needs macOS, swiftc and node",
)
def test_native_sigils_are_the_browser_sigils(tmp_path):
    """The Swift port of minidenticons draws the same picture for every seed."""
    script = (
        "import { minidenticon } from './docs/js/vendor/minidenticons.js';"
        "const seeds = JSON.parse(process.argv[1]);"
        "console.log(JSON.stringify(seeds.map((s) => minidenticon(s, 92, 62))));"
    )
    done = subprocess.run(
        [NODE, "--input-type=module", "-e", script, json.dumps(SEEDS)],
        cwd=ROOT, capture_output=True, text=True, timeout=60,
    )
    assert done.returncode == 0, done.stderr
    browser = []
    for svg in json.loads(done.stdout):
        hue = re.search(r"hsl\((\d+(?:\.\d+)?) ", svg)
        cells = sorted((int(x), int(y)) for x, y in re.findall(r'x="(\d+)" y="(\d+)"', svg))
        browser.append({"hue": float(hue.group(1)) if hue else None, "cells": cells})

    main = tmp_path / "main.swift"
    main.write_text(
        "import Foundation\n"
        "let seeds = try! JSONDecoder().decode([String].self, from: Data(CommandLine.arguments[1].utf8))\n"
        "let out: [[String: Any]] = seeds.map { seed in\n"
        "    let sigil = Sigil(seed: seed)\n"
        "    return [\"hue\": sigil.hue, \"cells\": sigil.cells.map { [Int($0.x), Int($0.y)] }]\n"
        "}\n"
        "print(String(decoding: try! JSONSerialization.data(withJSONObject: out), as: UTF8.self))\n",
        encoding="utf-8",
    )
    binary = tmp_path / "sigil"
    sources = [MACOS / "Sources" / "Core" / "Sigil.swift", MACOS / "Sources" / "Core" / "Palette.swift", main]
    built = subprocess.run(
        ["swiftc", "-target", "arm64-apple-macos26.0", *map(str, sources), "-o", str(binary)],
        capture_output=True, text=True, timeout=600,
    )
    assert built.returncode == 0, built.stderr[-2000:]
    ran = subprocess.run([str(binary), json.dumps(SEEDS)], capture_output=True, text=True, timeout=60)
    assert ran.returncode == 0, ran.stderr
    native = [
        {"hue": entry["hue"], "cells": sorted(tuple(cell) for cell in entry["cells"])}
        for entry in json.loads(ran.stdout)
    ]
    for seed, js, swift in zip(SEEDS, browser, native):
        assert swift["cells"] == js["cells"], f"cells differ for {seed!r}"
        if js["cells"]:
            assert swift["hue"] == js["hue"], f"hue differs for {seed!r}"


def test_everybody_who_speaks_has_a_face():
    """Two have none on purpose: a counter, and whoever writes in pencil."""
    faces = {path.stem for path in (MACOS / "Resources" / "portraits").glob("*.jpg")}
    voices = (MACOS / "Bridge" / "voices.js").read_text(encoding="utf-8")
    people = set(re.findall(r"^  ([a-z]+): \{$", voices.split("export const PEOPLE")[1], re.M))
    assert {"olmos", "nora", "yamila"} <= people
    play = (MACOS / "Bridge" / "play.js").read_text(encoding="utf-8")
    assert "id: 'doorman'" in play
    assert (people | {"doorman", "trainee"}) - faces == {"mesa", "aleph"}
