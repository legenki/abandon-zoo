import SwiftUI

/// Buenos Aires as `tools/build_city_map.py` wrote it down: the ground, and the
/// 2048 windows — eight districts of sixteen streets of sixteen, in the order of
/// the word list. Map units; 998 × 690 of them cover the eight districts.
struct CityMap {
    struct Street {
        let name: String
        let line: Path
        let bounds: CGRect
        let windows: [House]
    }

    /// A window: a real house, by its own outline.
    struct House {
        let middle: CGPoint
        /// Of a square with the same area.
        let side: CGFloat
        let outline: Path

        /// The outline, no smaller than `least` across, about its own middle.
        func shown(least: CGFloat) -> Path {
            guard side < least else { return outline }
            let by = least / side
            return outline.applying(CGAffineTransform(translationX: middle.x, y: middle.y)
                .scaledBy(x: by, y: by).translatedBy(x: -middle.x, y: -middle.y))
        }
    }

    struct District {
        let name: String
        let outline: Path
        let bounds: CGRect
        let streets: [Street]
    }

    /// The part of the map the eight districts take up.
    static let core = CGRect(x: 8, y: 10, width: 640, height: 672)
    /// The smallest a house may be drawn without touching the next one: the map
    /// keeps them apart at this size (SMALLEST in the script).
    static let smallest: CGFloat = 2.2

    let districts: [District]
    let parks: Path
    let water: Path
    let rail: Path
    let streets: Path
    let avenues: Path
    let motorways: Path
    /// Every window, by its place on the list.
    let houses: [House]

    func point(_ place: Int) -> CGPoint {
        houses[place].middle
    }

    /// The window nearest a point in one district, if any is close enough.
    func window(near point: CGPoint, in district: Int, within reach: CGFloat) -> Int? {
        var best: (place: Int, far: CGFloat)?
        for place in (district << 8)..<((district + 1) << 8) {
            let house = houses[place]
            let far = max(0, hypot(house.middle.x - point.x, house.middle.y - point.y) - house.side / 2)
            if far <= min(reach, best?.far ?? reach) { best = (place, far) }
        }
        return best?.place
    }

    // MARK: - Reading it

    private struct File: Decodable {
        struct District: Decodable {
            let name: String
            let outline: [Int]
            let streets: [Street]
        }

        struct Street: Decodable {
            let name: String
            let line: [Int]
            let houses: [[Int]]
        }

        let unit: Int
        let houseUnit: Int
        let districts: [District]
        let layers: [String: [[Int]]]
    }

    /// Read once, away from the main thread.
    static let shared = Task.detached(priority: .userInitiated) { load() }

    private static func load() -> CityMap? {
        guard let url = EngineHost.resource("city/buenos-aires", "json"),
              let data = try? Data(contentsOf: url),
              let file = try? JSONDecoder().decode(File.self, from: data) else { return nil }
        let unit = CGFloat(file.unit)

        func points(_ flat: [Int], _ unit: CGFloat) -> [CGPoint] {
            stride(from: 0, to: flat.count - 1, by: 2).map { CGPoint(x: CGFloat(flat[$0]) / unit, y: CGFloat(flat[$0 + 1]) / unit) }
        }
        func layer(_ name: String, closed: Bool = false) -> Path {
            Path { path in
                for line in file.layers[name] ?? [] {
                    path.addLines(points(line, unit))
                    if closed { path.closeSubpath() }
                }
            }
        }

        func house(_ flat: [Int]) -> House {
            let ring = points(flat, CGFloat(file.houseUnit))
            let outline = Path { path in
                path.addLines(ring)
                path.closeSubpath()
            }
            let twice = zip(ring, ring.dropFirst() + ring.prefix(1)).reduce(0) { $0 + $1.0.x * $1.1.y - $1.1.x * $1.0.y }
            let box = outline.boundingRect
            return House(middle: CGPoint(x: box.midX, y: box.midY), side: (abs(twice) / 2).squareRoot(), outline: outline)
        }
        func around(_ windows: [House]) -> CGRect {
            windows.dropFirst().reduce(windows[0].outline.boundingRect) { $0.union($1.outline.boundingRect) }
        }

        let districts = file.districts.map { district in
            let ring = points(district.outline, unit)
            let outline = Path { path in
                path.addLines(ring)
                path.closeSubpath()
            }
            let streets = district.streets.map { street in
                let windows = street.houses.map(house)
                let line = points(street.line, unit)
                return Street(name: street.name, line: Path { $0.addLines(line) }, bounds: around(windows), windows: windows)
            }
            return District(name: district.name, outline: outline, bounds: around(streets.flatMap(\.windows)), streets: streets)
        }
        return CityMap(
            districts: districts, parks: layer("parks", closed: true), water: layer("water", closed: true),
            rail: layer("rail"), streets: layer("streets"), avenues: layer("avenues"), motorways: layer("motorways"),
            houses: districts.flatMap { $0.streets.flatMap(\.windows) }
        )
    }
}
