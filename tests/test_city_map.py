"""The Mac app's map: 2048 windows, one for each word, each a real house.

A word's address is its number on the list, so the order of the districts and
streets may never change once people have lit windows on them.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import math
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CITY = ROOT / "macos" / "EnigmaTerminal" / "Resources" / "city"


@pytest.fixture(scope="module")
def city():
    return json.loads((CITY / "buenos-aires.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def houses(city):
    """Every window's outline, in map units, by its address."""
    return {
        f"{d['name']}, {s['name']} {number}": points(flat, city["houseUnit"])
        for d in city["districts"]
        for s in d["streets"]
        for number, flat in enumerate(s["houses"], 1)
    }


def points(flat, unit):
    return [(x / unit, y / unit) for x, y in zip(flat[::2], flat[1::2], strict=True)]


def edges(ring):
    return list(zip(ring, ring[1:] + ring[:1], strict=True))


def turn(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def cross(p, q):
    (a, b), (c, d) = p, q
    return turn(a, b, c) * turn(a, b, d) < 0 and turn(c, d, a) * turn(c, d, b) < 0


def inside(point, ring):
    x, y = point
    hits = 0
    for (ax, ay), (bx, by) in edges(ring):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            hits += 1
    return hits % 2 == 1


def box(line):
    xs, ys = [p[0] for p in line], [p[1] for p in line]
    return min(xs), min(ys), max(xs), max(ys)


def meet(a, b):
    return a[0] <= b[2] and b[0] <= a[2] and a[1] <= b[3] and b[1] <= a[3]


def touching(houses, segments):
    """The houses that any of the segments runs through."""
    cells = {}
    for segment in segments:
        x0, y0, x1, y1 = box(segment)
        for cell in itertools.product(range(int(x0 // 20), int(x1 // 20) + 1), range(int(y0 // 20), int(y1 // 20) + 1)):
            cells.setdefault(cell, []).append(segment)
    found = set()
    for name, ring in houses.items():
        x0, y0, x1, y1 = box(ring)
        for cell in itertools.product(range(int(x0 // 20), int(x1 // 20) + 1), range(int(y0 // 20), int(y1 // 20) + 1)):
            for segment in cells.get(cell, ()):
                if meet(box(segment), (x0, y0, x1, y1)) and any(cross(edge, segment) for edge in edges(ring)):
                    found.add(name)
    return found


def test_the_list_fills_the_city_exactly(city):
    assert len(city["districts"]) == 8
    for district in city["districts"]:
        streets = district["streets"]
        assert len({street["name"] for street in streets}) == 16, district["name"]
        assert all(len(street["houses"]) == 16 for street in streets), district["name"]


def test_every_address_stays_where_it_was(city):
    """If this fails, words have moved house: restore the order, not the hash."""
    names = "\n".join(f"{d['name']}/{s['name']}" for d in city["districts"] for s in d["streets"])
    assert (
        hashlib.sha256(names.encode()).hexdigest()
        == "a3156ee232a5d1aaf66897128a2a723472fd81a451ed97edf5a78e3da8ba92c6"
    )


def test_each_district_belongs_to_its_client(city):
    clients = json.loads((ROOT / "data" / "clients.json").read_text(encoding="utf-8"))
    clients = clients["clients"] if isinstance(clients, dict) else clients
    for district, client in zip(city["districts"], clients, strict=True):
        assert client["district"]["en"].startswith(district["name"])


@pytest.mark.parametrize("ground", ["parks", "water"])
def test_no_window_is_in_a_park_or_on_the_water(city, houses, ground):
    rings = [points(flat, city["unit"]) for flat in city["layers"][ground]]
    boxes = [box(ring) for ring in rings]
    drowned = {
        name
        for name, house in houses.items()
        for ring, around in zip(rings, boxes, strict=True)
        if meet(around, box(house)) and (inside(house[0], ring) or inside(ring[0], house))
    }
    assert not drowned | touching(houses, [edge for ring in rings for edge in edges(ring)])


@pytest.mark.parametrize("road", ["streets", "avenues", "motorways", "rail"])
def test_no_window_stands_in_the_road(city, houses, road):
    lines = [points(flat, city["unit"]) for flat in city["layers"][road]]
    assert not touching(houses, [pair for line in lines for pair in itertools.pairwise(line)])


def test_every_window_is_a_house_of_its_own(houses):
    """2048 different outlines, none over another: not one square stamped again."""
    assert len(houses) == 2048
    assert len({tuple(ring) for ring in houses.values()}) == 2048
    ordered = sorted((box(ring), name) for name, ring in houses.items())
    for i, (around, name) in enumerate(ordered):
        for other, neighbour in ordered[i + 1 :]:
            if other[0] > around[2]:
                break
            if meet(around, other):
                a, b = houses[name], houses[neighbour]
                assert not any(cross(p, q) for p in edges(a) for q in edges(b)), f"{name} is over {neighbour}"
                assert not inside(a[0], b) and not inside(b[0], a), f"{name} is over {neighbour}"


def test_numbers_run_along_the_street(city):
    for district in city["districts"]:
        for street in district["streets"]:
            line = points(street["line"], city["unit"])
            before = -1.0
            for number, flat in enumerate(street["houses"], 1):
                x0, y0, x1, y1 = box(points(flat, city["houseUnit"]))
                far, along = nearest(((x0 + x1) / 2, (y0 + y1) / 2), line)
                where = f"{district['name']}, {street['name']} {number}"
                assert far < 10, f"{where} is not on its street"
                assert along > before, f"{where} comes before its neighbour"
                before = along


def nearest(point, line):
    """How far a point is from a line, and how far down the line that is."""
    best, gone = (math.inf, 0.0), 0.0
    for a, b in itertools.pairwise(line):
        length = math.dist(a, b)
        share = ((point[0] - a[0]) * (b[0] - a[0]) + (point[1] - a[1]) * (b[1] - a[1])) / length**2
        share = min(1.0, max(0.0, share))
        far = math.dist(point, (a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])))
        best = min(best, (far, gone + share * length))
        gone += length
    return best


def test_the_map_says_whose_data_it_is(city):
    assert city["credit"] == "© OpenStreetMap contributors"
    assert "ODbL" in city["licence"]
    assert "Open Database License" in (CITY / "README.md").read_text(encoding="utf-8")
    views = ROOT / "macos" / "EnigmaTerminal" / "Sources" / "Views"
    assert "openstreetmap.org/copyright" in (views / "CityView.swift").read_text(encoding="utf-8")
    assert "OpenStreetMap" in (views / "AboutView.swift").read_text(encoding="utf-8")
    assert re.search(r"OpenStreetMap.+ODbL", (ROOT / "README.md").read_text(encoding="utf-8"), re.DOTALL)
