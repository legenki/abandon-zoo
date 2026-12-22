"""What a translation can break without anyone who reads only English noticing."""

import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
PLACEHOLDER = re.compile(r"\{\w+\}")
#: The languages the Mac app offers besides English.
MAC_LANGS = ("es", "it")


def leaves(node, path=""):
    """Every per-language bundle, with where it sits."""
    if isinstance(node, dict):
        if "en" in node and "es" in node:
            yield path, node
            return
        for key, value in node.items():
            yield from leaves(value, f"{path}/{key}")
    elif isinstance(node, list):
        for index, value in enumerate(node):
            yield from leaves(value, f"{path}/{index}")


def text(value):
    return "\n".join(value) if isinstance(value, list) else value


@pytest.fixture(scope="module", params=["story", "cases", "clients", "openings"])
def bundles(request):
    data = json.loads((ROOT / "data" / f"{request.param}.json").read_text(encoding="utf-8"))
    return list(leaves(data))


@pytest.mark.parametrize("lang", MAC_LANGS)
def test_nothing_is_missing_or_loses_a_placeholder(bundles, lang):
    for path, bundle in bundles:
        assert text(bundle.get(lang, "")).strip(), f"{path} has no {lang}"
        assert sorted(PLACEHOLDER.findall(text(bundle["en"]))) == sorted(
            PLACEHOLDER.findall(text(bundle[lang]))), (path, lang)


@pytest.mark.parametrize("lang", MAC_LANGS)
def test_no_sentence_was_left_in_english(bundles, lang):
    """Case 7 showed one English line in Spanish for months."""
    for path, bundle in bundles:
        english = bundle["en"] if isinstance(bundle["en"], list) else [bundle["en"]]
        theirs = bundle[lang] if isinstance(bundle[lang], list) else [bundle[lang]]
        for line in set(english) & set(theirs):
            words = re.findall(r"\b[a-z]{2,}\b", line)
            assert len(words) < 4, (path, lang, line)


def test_spanish_speaks_to_the_player_in_one_voice(bundles):
    """The story says *vos*; the interface used to say *tú*."""
    tu = re.compile(r"\b(haz|pulsa|puedes|tienes|quieres|necesitas|has|compruébalo|cartera)\b", re.I)
    for path, bundle in bundles:
        assert not tu.search(text(bundle["es"])), (path, tu.search(text(bundle["es"]))[0])


def test_italian_codenames_agree_in_gender():
    clients = json.loads((ROOT / "data/clients.json").read_text(encoding="utf-8"))["clients"]
    forms = {}
    for client in clients:
        motifs = client["motifs"]
        for noun, gender in zip(motifs["noun"]["it"], motifs["noun"]["it_gender"]):
            for form in motifs["adjective"]["it_forms"]:
                forms[(client["slug"], f"{noun} {form[gender]}")] = True
    board = json.loads((ROOT / "data/contracts.json").read_text(encoding="utf-8"))["cases"]
    for case in board:
        assert (case["client"], case["codename"]["it"]) in forms, case["codename"]["it"]


def test_every_mac_string_is_written_in_every_mac_language():
    source = (ROOT / "macos/EnigmaTerminal/Sources/Core/Panels.swift").read_text(encoding="utf-8")
    entries = re.findall(r'\["en": .*?\]|\[\s*"en": .*?\n\s*\]', source, re.S)
    assert len(entries) > 90
    for entry in entries:
        for lang in ("en", *MAC_LANGS):
            assert re.search(rf'"{lang}": "[^"]+"', entry), (lang, entry[:80])
