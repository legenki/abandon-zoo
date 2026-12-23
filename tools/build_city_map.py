"""Builds the Mac app's map of Buenos Aires from OpenStreetMap data.

    python tools/build_city_map.py ground.json buildings.json

The inputs are the answers to QUERY and BUILDINGS from an Overpass server. They
are not kept in the repository; the small file made from them is, under the Open
Database License (see macos/EnigmaTerminal/Resources/city/README.md).

The 2048 words of the BIP-39 list are 8 districts of 16 streets of 16 houses, so
a word's number is an address: district `i >> 8`, street `(i >> 4) & 15`, house
`i & 15`. That makes the order of the streets part of the game. Once the map
exists its streets are read back from it and kept, whatever OpenStreetMap says
that day; `--choose` picks them afresh, which moves every word to a new address.

Every house is a real building, drawn as its own footprint. A street takes the
sixteen that look squarest from above and stand most evenly along it, never one
that touches a park, water, a road or a railway line. OpenStreetMap has drawn
only parts of some districts, so the streets are chosen where the houses are.
"""

from __future__ import annotations

import collections
import itertools
import json
import math
import sys
from dataclasses import dataclass
from pathlib import Path

QUERY = """
[out:json][timeout:90][bbox:-34.665,-58.425,-34.565,-58.300];
(
 way[highway~"^(motorway|trunk|primary|secondary|tertiary|residential|pedestrian|living_street|unclassified)$"];
 way[natural=water]; relation[natural=water];
 way[natural=coastline]; way[waterway~"^(river|riverbank|canal|dock)$"];
 way[leisure=park];
 way[railway=rail][!service];
 relation[boundary=administrative][admin_level~"^(9|10|11)$"];
);
out geom(-34.675,-58.435,-34.555,-58.285);
"""

BUILDINGS = """
[out:json][timeout:90][bbox:-34.643,-58.417,-34.579,-58.340];
way[building];
out tags geom;
"""

OUT = Path(__file__).resolve().parent.parent / "macos/EnigmaTerminal/Resources/city/buenos-aires.json"

# The game's districts in the order of the word list, and the barrio each is
# drawn on. Recoleta is two of them, either side of French and Juncal.
DISTRICTS = [
    ("Microcentro", "San Nicolás", 0),
    ("Recoleta", "Recoleta", -1),
    ("Dársena Sur", "La Boca", 0),
    ("Paseo Colón", "Monserrat", 0),
    ("Barrio Norte", "Recoleta", 1),
    ("Balvanera", "Balvanera", 0),
    ("Catalinas Norte", "Retiro", 0),
    ("San Telmo", "San Telmo", 0),
]
DIVIDE = ("French", "Juncal")
# One street mapped under two spellings.
ALIASES = {"José A. Pacheco de Melo": "José Andrés Pacheco de Melo"}

# Map units: 998 × 690 covers the eight districts; x runs east, y south.
LON0, LAT0 = -58.4185, -34.5775
SCALE = 690 / (0.0655 * 110.9)
VIEW = (-150.0, -140.0, 1120.0, 930.0)
SIDE = 16
UNIT = 10  # the file's whole numbers to one map unit
HOUSE_UNIT = 100  # the same for footprints, which are small

# Seen whole, the city is about one point to the unit and most houses are not
# much more, so the app draws none smaller than this. They are kept apart, and
# out of the parks, at that size. CityMap.swift has the same number.
SMALLEST = 2.2
APART = 0.2
# How far a house keeps from the middle of a line, by the width it is drawn at.
CLEAR = {"streets": 0.2, "avenues": 0.4, "motorways": 0.6, "rail": 0.2}

NOT_HOUSES = {
    "abandoned", "carport", "construction", "garage", "garages", "grandstand", "greenhouse",
    "guardhouse", "hut", "kiosk", "no", "obelisk", "roof", "ruins", "service", "shed", "ship", "toilets",
}  # fmt: skip

Point = tuple[float, float]
Line = list[Point]


def project(lon: float, lat: float) -> Point:
    return ((lon - LON0) * 91.65 * SCALE, (LAT0 - lat) * 110.9 * SCALE)


def runs(geometry: list) -> list[Line]:
    """A way's points, broken where the answer left some out."""
    out: list[Line] = [[]]
    for point in geometry or []:
        if point:
            out[-1].append(project(point["lon"], point["lat"]))
        elif out[-1]:
            out.append([])
    return [run for run in out if len(run) > 1]


def whole(way: dict) -> Line:
    return list(itertools.chain.from_iterable(runs(way["geometry"])))


def heading(a: Point, b: Point) -> Point:
    length = math.dist(a, b) or 1
    return ((b[0] - a[0]) / length, (b[1] - a[1]) / length)


def onward(before: Line, after: Line) -> bool:
    """Whether `after` carries on, instead of coming back on the other side."""
    p, q = heading(before[-2], before[-1]), heading(after[0], after[1])
    return p[0] * q[0] + p[1] * q[1] > 0.2


def join(pieces: list[Line], straight: bool = False, either_way: bool = False) -> list[Line]:
    """Pieces that meet end to end, as whole lines."""
    left = [piece for piece in pieces if len(piece) > 1]
    out = []
    while left:
        line = left.pop(0)
        grew = True
        while grew:
            grew = False
            for i, piece in enumerate(left):
                for part in (piece, piece[::-1]) if either_way else (piece,):
                    if math.dist(part[0], line[-1]) < 0.05 and (not straight or onward(line, part)):
                        line = line + part[1:]
                    elif math.dist(part[-1], line[0]) < 0.05 and (not straight or onward(part, line)):
                        line = part[:-1] + line
                    else:
                        continue
                    left.pop(i)
                    grew = True
                    break
                if grew:
                    break
        out.append(line)
    return out


def simplify(line: Line, by: float) -> Line:
    """Douglas–Peucker."""
    if len(line) < 3:
        return line
    a, b = line[0], line[-1]
    if a == b:
        far = max(range(len(line)), key=lambda i: math.dist(a, line[i]))
        return simplify(line[: far + 1], by)[:-1] + simplify(line[far:], by)
    length = math.dist(a, b)
    worst, at = 0.0, 0
    for i in range(1, len(line) - 1):
        x, y = line[i]
        off = abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length
        if off > worst:
            worst, at = off, i
    if worst <= by:
        return [a, b]
    return simplify(line[: at + 1], by)[:-1] + simplify(line[at:], by)


def inside(point: Point, ring: Line) -> bool:
    x, y = point
    hit = False
    for (ax, ay), (bx, by) in zip(ring, ring[-1:] + ring[:-1]):
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax:
            hit = not hit
    return hit


def cut(ring: Line, side) -> Line:
    """The part of a ring where `side` is positive."""
    out = []
    for p, q in zip(ring, ring[1:] + ring[:1]):
        a, b = side(p), side(q)
        if a >= 0:
            out.append(p)
        if (a >= 0) != (b >= 0):
            t = a / (a - b)
            out.append((p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])))
    return out


def split(ring: Line, path: Line) -> list[Line]:
    """The two parts of a ring either side of a path across it, the northern first."""
    a, b, y, z = *path[:2], *path[-2:]
    path = [reach_out(b, a), *path[1:-1], reach_out(y, z)]
    met = sorted(
        (j, math.dist(path[j], meeting(path[j], path[j + 1], ring[i - 1], ring[i])), i)
        for i in range(len(ring))
        for j in range(len(path) - 1)
        if crosses(path[j], path[j + 1], ring[i - 1], ring[i])
    )
    (j, _, i), (k, _, m) = met[0], met[-1]
    first = meeting(path[j], path[j + 1], ring[i - 1], ring[i])
    last = meeting(path[k], path[k + 1], ring[m - 1], ring[m])
    shared = [first, *path[j + 1 : k + 1], last]
    turned = ring[m:] + ring[:m]
    there = (i - m) % len(ring)
    halves = [shared + turned[:there], shared[::-1] + turned[there:]]
    return sorted(halves, key=lambda half: sum(p[1] for p in half) / len(half))


def reach_out(a: Point, b: Point) -> Point:
    """`b`, and ten units farther from `a`."""
    x, y = heading(a, b)
    return (b[0] + 10 * x, b[1] + 10 * y)


def meeting(a: Point, b: Point, c: Point, d: Point) -> Point:
    """Where two segments that cross do so."""
    p, q = turn(a, b, c), turn(a, b, d)
    t = p / (p - q)
    return (c[0] + t * (d[0] - c[0]), c[1] + t * (d[1] - c[1]))


def area(ring: Line) -> float:
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(ring, ring[1:] + ring[:1])) / 2)


class City:
    def __init__(self, elements: list[dict]):
        self.elements = elements
        self.roads = [e for e in elements if e["type"] == "way" and "highway" in e.get("tags", {})]
        self.barrios = {
            e["tags"]["name"]: self.ring(e) for e in elements if e.get("tags", {}).get("admin_level") == "9"
        }
        self.named: dict[str, list[Line]] = collections.defaultdict(list)
        for road in self.roads:
            name = road["tags"].get("name")
            if name and road["tags"]["highway"] != "motorway" and "Autopista" not in name:
                self.named[ALIASES.get(name, name)] += runs(road["geometry"])

    def ring(self, relation: dict) -> Line:
        pieces = [
            run
            for member in relation["members"]
            if member["type"] == "way" and member.get("role") in ("outer", "")
            for run in runs(member.get("geometry"))
        ]
        return max(join(pieces, either_way=True), key=len)

    def outline(self, barrio: str, side: int) -> Line:
        ring = self.barrios[barrio]
        if barrio == "Recoleta":
            path: Line = []
            for street in DIVIDE:
                east = path[-1][0] if path else -math.inf
                path += sorted(p for run in self.named[street] for p in run if inside(p, ring) and p[0] > east)
            ring = split(ring, simplify(path, 0.5))[side > 0]
        if barrio in ("Recoleta", "Retiro"):
            # The port and the railway yards lie beyond Libertador.
            a, b = project(-58.3990, -34.5790), project(-58.3700, -34.5935)
            ring = cut(ring, lambda p: p[1] - a[1] - (b[1] - a[1]) / (b[0] - a[0]) * (p[0] - a[0]))
        return ring


def hull(ring: Line) -> Line:
    def half(points) -> Line:
        out: Line = []
        for p in points:
            while len(out) > 1 and turn(out[-2], out[-1], p) <= 0:
                out.pop()
            out.append(p)
        return out[:-1]

    ordered = sorted(set(ring))
    return half(ordered) + half(reversed(ordered))


def turn(a: Point, b: Point, c: Point) -> float:
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def rectangle(ring: Line) -> tuple[float, float]:
    """The sides, short and long, of the smallest rectangle around a ring."""
    corners = hull(ring)
    best = (0.0, math.inf)
    for a, b in zip(corners, corners[1:] + corners[:1]):
        x, y = heading(a, b)
        along = [p[0] * x + p[1] * y for p in corners]
        over = [p[1] * x - p[0] * y for p in corners]
        sides = sorted((max(along) - min(along), max(over) - min(over)))
        if sides[0] * sides[1] < best[0] * best[1] or best[1] == math.inf:
            best = (sides[0], sides[1])
    return best


def edges(ring: Line):
    return zip(ring, ring[1:] + ring[:1])


def off(p: Point, a: Point, b: Point) -> float:
    """How far a point is from a segment."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    long = dx * dx + dy * dy
    t = max(0.0, min(1.0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / long)) if long else 0.0
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)


def crosses(a: Point, b: Point, c: Point, d: Point) -> bool:
    return (turn(a, b, c) > 0) != (turn(a, b, d) > 0) and (turn(c, d, a) > 0) != (turn(c, d, b) > 0)


def between(a: Point, b: Point, c: Point, d: Point) -> float:
    """How far apart two segments are."""
    return 0.0 if crosses(a, b, c, d) else min(off(a, c, d), off(b, c, d), off(c, a, b), off(d, a, b))


def grown(ring: Line, least: float) -> Line:
    """A footprint no smaller than `least` across, about its own middle."""
    by = max(1.0, least / math.sqrt(area(ring)))
    x, y = middle(ring)
    return [(x + (px - x) * by, y + (py - y) * by) for px, py in ring]


def middle(ring: Line) -> Point:
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)


class Grid:
    """Segments by the squares they pass through, so that only near ones are measured."""

    CELL = 8.0

    def __init__(self):
        self.cells = collections.defaultdict(list)

    def add(self, a: Point, b: Point, what) -> None:
        for cell in self.under([a, b], 0):
            self.cells[cell].append((a, b, what))

    def under(self, ring: Line, reach: float):
        xs, ys = [p[0] for p in ring], [p[1] for p in ring]
        return itertools.product(
            range(math.floor((min(xs) - reach) / self.CELL), math.floor((max(xs) + reach) / self.CELL) + 1),
            range(math.floor((min(ys) - reach) / self.CELL), math.floor((max(ys) + reach) / self.CELL) + 1),
        )

    def around(self, ring: Line, reach: float) -> list:
        found = {id(s): s for cell in self.under(ring, reach) for s in self.cells.get(cell, ())}
        return list(found.values())


EDGE = 1.5  # a district ends in the middle of a street; that street is still its own


class Reach:
    """A district's ground."""

    def __init__(self, ring: Line):
        self.ring = ring
        self.edge = Grid()
        for a, b in edges(simplify([*ring, ring[0]], 0.2)[:-1]):
            self.edge.add(a, b, None)

    def past(self, point: Point, most: float) -> float:
        """How far outside a point is: 0 inside, and `most` for that far or farther."""
        if inside(point, self.ring):
            return 0.0
        return min((off(point, a, b) for a, b, _ in self.edge.around([point], most)), default=most)


def walk(line: Line) -> Line:
    """A line as steps of half a unit."""
    out = []
    for a, b in itertools.pairwise(line):
        steps = max(1, int(math.dist(a, b) / 0.5))
        out += [(a[0] + (b[0] - a[0]) * i / steps, a[1] + (b[1] - a[1]) * i / steps) for i in range(steps)]
    return out


def stretch(pieces: list[Line], reach: Reach) -> Line:
    """The longest unbroken stretch of a street inside a district or along its edge."""
    best: Line = []
    for line in join(pieces, straight=True):
        run: Line = []
        for step in [*walk(line), None]:
            if step and step[1] < 676 and reach.past(step, EDGE) < EDGE:
                run.append(step)
            else:
                best = max(best, run, key=len)
                run = []
    if not best:
        return best
    # Numbers rise away from the river, and away from Rivadavia.
    (ax, ay), (bx, by) = best[0], best[-1]
    backwards = bx > ax if abs(bx - ax) > abs(by - ay) else abs(by - 318) < abs(ay - 318)
    return best[::-1] if backwards else best


class Ground:
    """What a house may not stand on, as the file draws it."""

    def __init__(self, drawn: dict[str, list[list[int]]]):
        self.open = [points(flat) for name in ("parks", "water") for flat in drawn[name]]
        self.shores, self.lines = Grid(), Grid()
        for ring in self.open:
            for a, b in edges(ring):
                self.shores.add(a, b, 0.0)
        for name, clear in CLEAR.items():
            for flat in drawn[name]:
                for a, b in itertools.pairwise(points(flat)):
                    self.lines.add(a, b, clear)

    def holds(self, ring: Line) -> bool:
        shown = grown(ring, SMALLEST)
        if any(crosses(p, q, a, b) for a, b, _ in self.shores.around(shown, 0) for p, q in edges(shown)):
            return False
        if any(inside(ring[0], other) for other in self.open):
            return False
        if any(inside(other[0], shown) for other in self.open):
            return False
        for a, b, clear in self.lines.around(ring, 1):
            if inside(a, ring) or any(between(p, q, a, b) < clear for p, q in edges(ring)):
                return False
        return True


@dataclass(eq=False)
class House:
    ring: Line
    middle: Point
    shown: Line
    reach: float  # from the middle to the farthest corner, as shown
    square: bool
    fault: float  # what it lacks as a plain square of a readable size
    streets: dict[str, float]  # how far each named street near it is


FRONT = 8.0  # the farthest a house may stand from its street
BEYOND = 6.0  # how much nearer another street may be
FAR_SIDE = 3.0  # what standing past the edge counts against a house
LEAST, SLIMMEST = 0.8, 0.25  # a smaller building is a shed, a narrower one a passage
ACROSS = 6.0  # how far past the edge the other side of an edge street may be


def houses(buildings: list[dict], city: City, ground: Ground, reaches: list[Reach]) -> list[House]:
    named = Grid()
    for name, pieces in city.named.items():
        for piece in pieces:
            for a, b in itertools.pairwise(piece):
                named.add(a, b, name)
    out = []
    for way in buildings:
        if way["tags"]["building"] in NOT_HOUSES or not all(way["geometry"]):
            continue
        ring = whole(way)[:-1]
        if len(ring) < 3:
            continue
        side = math.sqrt(area(ring))
        if not LEAST < side < 8 or not any(r.past(ring[0], ACROSS) < ACROSS for r in reaches):
            continue
        short, long = rectangle(ring)
        aspect, full = short / long, side * side / (short * long)
        if aspect < SLIMMEST or full < 0.5:
            continue
        ring = simplify([*ring, ring[0]], min(0.15, side * 0.08))[:-1]
        ring = points(flat_ints(ring, HOUSE_UNIT), HOUSE_UNIT)
        if len(ring) < 4 or not ground.holds(ring):
            continue
        streets: dict[str, float] = {}
        for a, b, name in named.around(ring, FRONT):
            far = min(between(p, q, a, b) for p, q in edges(ring))
            if far < min(FRONT, streets.get(name, FRONT)):
                streets[name] = far
        shown = grown(ring, SMALLEST)
        centre = middle(ring)
        fault = (
            (1 - aspect) * 0.6
            + (1 - full)
            + max(0, 0.62 - aspect) * 9
            + max(0, 0.82 - full) * 9
            + max(0, 1.9 - side) * 1.5
            + max(0, side - 4) * 0.8
        )
        square = aspect > 0.6 and full > 0.8 and side > 1
        out.append(House(ring, centre, shown, max(math.dist(centre, p) for p in shown), square, fault, streets))
    return out


def clear(a: House, b: House) -> bool:
    """Whether two houses are apart, at the size they are shown."""
    far = math.dist(a.middle, b.middle)
    if far > a.reach + b.reach + APART:
        return True
    if far < SMALLEST:
        return False
    if inside(a.middle, b.shown) or inside(b.middle, a.shown):
        return False
    return all(between(p, q, r, s) >= APART for p, q in edges(a.shown) for r, s in edges(b.shown))


def crowding(stock: list[House]):
    """Each house with those too close to be lit beside it, itself among them."""
    cells = collections.defaultdict(list)
    size = 2 * max(house.reach for house in stock) + APART
    for house in stock:
        cells[int(house.middle[0] // size), int(house.middle[1] // size)].append(house)
    for (x, y), homes in cells.items():
        around = [h for i in (-1, 0, 1) for j in (-1, 0, 1) for h in cells.get((x + i, y + j), ())]
        for house in homes:
            yield house, {other for other in around if other is house or not clear(house, other)}


def along(point: Point, line: Line) -> float:
    """How far down a line the nearest place to a point is."""
    best, at, gone = math.inf, 0.0, 0.0
    for a, b in itertools.pairwise(line):
        far, length = off(point, a, b), math.dist(a, b)
        if far < best - 1e-9:
            x, y = heading(a, b)
            best = far
            at = gone + max(0.0, min(length, (point[0] - a[0]) * x + (point[1] - a[1]) * y))
        gone += length
    return at


Stop = tuple[float, float, House]


def stops(street: str, line: Line, stock: list[tuple[House, float]]) -> list[Stop]:
    """The houses that stand on a street: how far down it, how unfit, and which."""
    out = []
    for house, past in stock:
        far = house.streets.get(street)
        if far is None or min(off(house.middle, a, b) for a, b in itertools.pairwise(line)) > FRONT + 2:
            continue
        # A corner house may take either street; one that faces another, only at need.
        beyond = far - min(house.streets.values())
        if beyond < BEYOND:
            out.append((along(house.middle, line), house.fault + beyond * 1.5 + (FAR_SIDE if past else 0), house))
    return sorted(out, key=lambda s: (s[0], s[2].middle))


STEP = 6.0  # houses closer than this along a street begin to crowd
TRIES = 20  # at getting a bend's houses apart
TRIED = 30  # streets looked at to find a district's sixteen


class Row:
    """A street and the houses that could stand on it, in order."""

    def __init__(self, district: str, name: str, line: Line, found: list[Stop], clash: dict[House, set[House]]):
        self.district, self.name, self.line = district, name, line
        self.cost, self.laid = 0.0, []
        self.houses = [house for _, _, house in found]
        self.faults = [fault for _, fault, _ in found]
        self.clash = clash
        self.steps: list[list[tuple[int, float]]] = []
        for i, (at, _, house) in enumerate(found):
            self.steps.append([])
            for j in range(i):
                gap = at - found[j][0]
                if gap > 0.5 and found[j][2] not in clash[house]:
                    gap = min(gap + 1, math.dist(house.middle, found[j][2].middle))
                    self.steps[i].append((j, 2 * STEP / gap + 0.05 * gap / STEP))

    def across(self) -> tuple:
        """The streets that run east and west first, each kind in order over the map."""
        (ax, ay), (bx, by) = self.line[0], self.line[-1]
        flat = abs(bx - ax) > abs(by - ay)
        return (not flat, (ay + by) / 2 if flat else (ax + bx) / 2)

    def best(self, extra: dict[House, float]) -> tuple[float, list[House]] | None:
        """The best sixteen houses, or None if the street has not got them."""
        faults = [f + extra.get(h, 0.0) for f, h in zip(self.faults, self.houses)]
        for _ in range(TRIES):
            # cost[j]: the cheapest way to have the houses so far end with the j-th.
            cost, back = faults, []
            for _ in range(SIDE - 1):
                came = [min(((cost[j] + c, j) for j, c in row), default=(math.inf, -1)) for row in self.steps]
                cost = [c + fault for (c, _), fault in zip(came, faults)]
                back.append([j for _, j in came])
            total = min(cost, default=math.inf)
            if total == math.inf:
                return None
            at = [cost.index(total)]
            for came in reversed(back):
                at.append(came[at[-1]])
            # Only neighbours were compared; a bend can bring others together.
            pairs = itertools.combinations(at, 2)
            both = next((p for p in pairs if self.houses[p[0]] in self.clash[self.houses[p[1]]]), None)
            if not both:
                return total, [self.houses[i] for i in reversed(at)]
            faults[max(both, key=lambda i: faults[i])] += 20
        return None


def settle(rows: list[Row]) -> list[Row]:
    """Gives every district sixteen streets, and every street its houses.

    Each street takes the houses it likes best; those wanted twice grow dearer
    round by round until the streets that have others leave them. Where a
    district has more than sixteen streets, the one that finds it hardest sits
    out every few rounds; it may come back if those left cannot agree.
    """
    rows, bench = list(rows), collections.defaultdict(collections.deque)
    busy: collections.Counter = collections.Counter()
    dear: collections.Counter = collections.Counter()
    since: collections.Counter = collections.Counter()

    def leave(row: Row) -> None:
        for house in row.laid:
            busy.subtract(row.clash[house])
        row.laid = []

    def take(row: Row, price: float) -> None:
        old = row.cost, row.laid
        leave(row)
        extra = {h: dear[h] + busy[h] * price for h in row.houses if dear[h] or busy[h]}
        row.cost, row.laid = row.best(extra) or (old if old[1] else row.best({}))
        for house in row.laid:
            busy.update(row.clash[house])

    for turns in range(1, 401):
        for row in rows:
            if not row.laid or any(busy[h] > 1 for h in row.laid):
                take(row, 0.3 * min(turns, 60))
        crowded = [row for row in rows if any(busy[h] > 1 for h in row.laid)]
        dear.update(h for row in crowded for h in row.laid if busy[h] > 1)
        many = collections.Counter(row.district for row in rows)
        over = {row.district for row in crowded}
        if not over and max(many.values()) == SIDE:
            break
        for district, count in sorted(many.items()):
            since[district] += 1
            if count > SIDE and (since[district] > 3 or district not in over):
                pass
            elif count == SIDE and bench[district] and district in over and since[district] > 25:
                back = bench[district].popleft()
                take(back, 0)
                rows.append(back)
            else:
                continue
            since[district] = 0
            worst = max((row for row in rows if row.district == district and row is not rows[-1]), key=lambda r: r.cost)
            rows.remove(worst)
            leave(worst)
            bench[district].append(worst)
    else:
        sys.exit("Too few houses: " + ", ".join(f"{row.district}/{row.name}" for row in crowded))
    # They agree; a few rounds more without the old quarrels.
    dear.clear()
    for _ in range(3):
        for row in rows:
            take(row, 100)
    return rows


def lay(city: City, stock: list[House], reaches: list[Reach], kept: dict[str, list[str]]) -> list[dict]:
    clash = dict(crowding(stock))
    rows = []
    for (name, _, _), reach in zip(DISTRICTS, reaches):
        # The far side of an edge street is a neighbour's ground: only at need.
        here = [(h, past) for h in stock if (past := reach.past(h.middle, ACROSS)) < ACROSS]
        able = []
        for street, pieces in sorted(city.named.items()):
            if name in kept and street not in kept[name]:
                continue
            line = stretch(pieces, reach)
            if len(line) > 40:
                line = points(flat_ints(simplify(line, 0.1)))
                row = Row(name, street, line, stops(street, line, here), clash)
                if best := row.best({}):
                    row.cost = best[0]
                    able.append(row)
        if len(able) < SIDE:
            sys.exit(f"{name}: only {[row.name for row in able]} have sixteen houses")
        rows += sorted(able, key=lambda row: row.cost)[:TRIED]

    settled = settle(rows)
    out = []
    for (name, barrio, _), reach in zip(DISTRICTS, reaches):
        mine = sorted((row for row in settled if row.district == name), key=Row.across)
        if name in kept:
            mine.sort(key=lambda row: kept[name].index(row.name))
        out.append(
            {
                "name": name,
                "barrio": barrio,
                "outline": flat_ints(simplify(reach.ring, 0.3)),
                "streets": [
                    {
                        "name": row.name,
                        "line": flat_ints(row.line),
                        "houses": [flat_ints(house.ring, HOUSE_UNIT) for house in row.laid],
                    }
                    for row in mine
                ],
            }
        )
        square = sum(house.square for row in mine for house in row.laid)
        print(f"{name}: {square} square of {SIDE * SIDE}; {', '.join(row.name for row in mine)}")
    return out


def flat_ints(line: Line, unit: int = UNIT) -> list[int]:
    return [round(v * unit) for point in line for v in point]


def points(flat: list[int], unit: int = UNIT) -> Line:
    return [(x / unit, y / unit) for x, y in zip(flat[::2], flat[1::2])]


def in_view(line: Line) -> bool:
    x0, y0, x1, y1 = VIEW
    xs, ys = [p[0] for p in line], [p[1] for p in line]
    return max(xs) > x0 and min(xs) < x1 and max(ys) > y0 and min(ys) < y1


def layers(city: City) -> dict[str, list[list[int]]]:
    def tagged(key: str, *values: str) -> list[dict]:
        return [e for e in city.elements if e.get("tags", {}).get(key) in values]

    def drawn(lines: list[Line], by: float) -> list[list[int]]:
        return [flat_ints(simplify(line, by)) for line in lines if len(line) > 1 and in_view(line)]

    def roads(*kinds: str) -> list[Line]:
        groups = collections.defaultdict(list)
        for road in city.roads:
            if road["tags"]["highway"] in kinds:
                groups[road["tags"].get("name") or road["id"]] += runs(road["geometry"])
        return [line for pieces in groups.values() for line in join(pieces)]

    shore = max(join([r for e in tagged("natural", "coastline") for r in runs(e["geometry"])]), key=len)
    sea = [*shore, (3000.0, shore[-1][1]), (3000.0, shore[0][1])]
    docks = []
    for e in tagged("natural", "water"):
        if e["tags"].get("name") == "Río de la Plata":
            continue
        docks.append(city.ring(e) if e["type"] == "relation" else whole(e))
    parks = [whole(e) for e in tagged("leisure", "park") if e["type"] == "way"]
    return {
        "parks": drawn([r for r in parks if len(r) > 3 and area(r) > 12], 0.3),
        "water": drawn([sea, *(r for r in docks if len(r) > 3 and area(r) > 4)], 0.2),
        "rail": drawn([r for e in tagged("railway", "rail") for r in runs(e["geometry"])], 0.4),
        "streets": drawn(roads("residential", "living_street", "unclassified", "tertiary", "pedestrian"), 0.25),
        "avenues": drawn(roads("primary", "secondary", "trunk"), 0.25),
        "motorways": drawn(roads("motorway"), 0.3),
    }


def order(districts: list[dict]) -> dict[str, list[str]]:
    return {d["name"]: [s["name"] for s in d["streets"]] for d in districts}


def main() -> None:
    files = [arg for arg in sys.argv[1:] if not arg.startswith("--")]
    if len(files) != 2:
        sys.exit(f"{__doc__}\nQUERY = {QUERY}\nBUILDINGS = {BUILDINGS}")
    answer, buildings = (json.loads(Path(file).read_text(encoding="utf-8")) for file in files)
    city = City(answer["elements"])
    drawn = layers(city)
    reaches = [Reach(city.outline(barrio, side)) for _, barrio, side in DISTRICTS]
    stock = houses(buildings["elements"], city, Ground(drawn), reaches)
    if OUT.exists() and "--choose" not in sys.argv:
        kept = order(json.loads(OUT.read_text(encoding="utf-8"))["districts"])
    else:
        # The houses are then laid as any later run will lay them.
        kept = order(lay(city, stock, reaches, {}))
    made = {
        "credit": "© OpenStreetMap contributors",
        "licence": "Open Database License (ODbL) 1.0",
        "taken": max(a["osm3s"]["timestamp_osm_base"] for a in (answer, buildings)),
        "unit": UNIT,
        "houseUnit": HOUSE_UNIT,
        "districts": lay(city, stock, reaches, kept),
        "layers": drawn,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(made, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{OUT.name}: {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
