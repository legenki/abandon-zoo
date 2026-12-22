import AppKit
import SwiftUI

/// The web build's daylight palette, ported token for token.
///
/// docs/js/daylight.js walks fourteen colour tokens along a curve through the
/// day — ivory at noon, warm by late afternoon, charcoal at night — and holds
/// the far side of each cut (5:20–7:20 and 17:20–20:00) so the change happens
/// once, not by the minute. LIVE follows the clock; DAY and NIGHT pin it to
/// noon and to ten at night, exactly as the browser does.
struct Palette: Equatable {
    var bg: Color
    var surface: Color
    var sunken: Color
    var line: Color
    var ink: Color
    var soft: Color
    var accent: Color
    var btn: Color
    var info: Color
    var warn: Color
    var danger: Color
    var ok: Color
    var muted: Color
    var tint: Color
    // The Mac's own: silt, water and paper.
    var sidebar: Color
    var silt: Color
    var siltSoft: Color
    var siltDeep: Color
    var water: Color
    var waterSoft: Color
    var paper: Color
    var glyph: Color
    /// The chosen row. By night siltSoft is too close to the ground.
    var selection: Color { isDark ? silt.opacity(0.32) : siltSoft }
    /// Whether the ground is dark, which decides the system appearance.
    var isDark: Bool

    func tone(_ kind: String) -> Color {
        switch kind {
        case "ok", "solved": return ok
        case "warn", "locked": return warn
        case "danger": return danger
        case "info", "open": return info
        default: return muted
        }
    }

    static let noon = Palette.at(hour: 12)
    static let night = Palette.at(hour: 22)
}

enum DaylightMode: String, CaseIterable, Identifiable {
    case live
    case light
    case dark

    var id: String { rawValue }

    var symbol: String {
        switch self {
        case .live: return "clock"
        case .light: return "sun.max"
        case .dark: return "moon"
        }
    }
}

extension Palette {
    private struct Key {
        let h: Double
        let tokens: [String]
    }

    // bg, surface, sunken, line, ink, soft, accent, btn, info, warn, danger, ok, muted, tint
    // White text on the night's button needs the day's deeper terracotta, so
    // `btn` holds at night here where the web lightens it.
    private static let curve: [Key] = [
        Key(h: 0, tokens: ["#141413", "#1f1e1d", "#1a1918", "#2f2e2b", "#faf9f5", "#a4a29a", "#e08a6a", "#b85736", "#85b0d8", "#e0b060", "#ef8880", "#9fb37e", "#8a8880", "#2a2320"]),
        Key(h: 5.3333, tokens: ["#16161a", "#212126", "#1c1c20", "#31313a", "#f7f6f2", "#a2a1ac", "#e08a6a", "#b85736", "#85b0d8", "#e0b060", "#ef8880", "#9fb37e", "#8a8880", "#2b2429"]),
        Key(h: 7.3333, tokens: ["#faf8f2", "#ffffff", "#f2efe6", "#e6e2d6", "#141413", "#6d6b63", "#d97757", "#b85736", "#3d6a94", "#8a5a12", "#a32b2b", "#4f6136", "#6e6a61", "#fbf0eb"]),
        Key(h: 12, tokens: ["#faf9f5", "#ffffff", "#f3f1ea", "#e8e6dc", "#141413", "#6d6b63", "#d97757", "#b85736", "#3d6a94", "#8a5a12", "#a32b2b", "#4f6136", "#6e6a61", "#fbf0eb"]),
        Key(h: 15.5, tokens: ["#f9f5ec", "#fffdf8", "#f2ece0", "#e7e0d0", "#161513", "#6f6a5e", "#d06a48", "#ad4f30", "#3d6a94", "#8a5a12", "#a32b2b", "#4f6136", "#6e6a61", "#fbeee6"]),
        Key(h: 17.3333, tokens: ["#f7f1e5", "#fffcf6", "#efe8d9", "#e4dcc9", "#181613", "#6f695b", "#c96343", "#a54a2c", "#3d6a94", "#8a5a12", "#a32b2b", "#4f6136", "#6e6a61", "#fbebe1"]),
        Key(h: 20, tokens: ["#1a1918", "#242322", "#1f1e1d", "#35332f", "#faf9f5", "#a6a49b", "#e08a6a", "#b85736", "#85b0d8", "#e0b060", "#ef8880", "#9fb37e", "#8a8880", "#2d2521"]),
        Key(h: 22, tokens: ["#161615", "#211f1e", "#1b1a19", "#312f2c", "#faf9f5", "#a4a29a", "#e08a6a", "#b85736", "#85b0d8", "#e0b060", "#ef8880", "#9fb37e", "#8a8880", "#2b2320"]),
        Key(h: 24, tokens: ["#141413", "#1f1e1d", "#1a1918", "#2f2e2b", "#faf9f5", "#a4a29a", "#e08a6a", "#b85736", "#85b0d8", "#e0b060", "#ef8880", "#9fb37e", "#8a8880", "#2a2320"]),
    ]

    // sidebar, silt, siltSoft, siltDeep, water, waterSoft, paper, glyph. These
    // turn once, at the cuts, instead of walking the hours.
    private static let dayTokens = ["#f1eee6", "#b7ab97", "#e6dfd0", "#7b7060", "#8ea6a3", "#dde6e3", "#fffdf6", "#3a3732"]
    private static let nightTokens = ["#1c1b1a", "#80766a", "#2e2a26", "#b5a994", "#4a6562", "#22302f", "#38332b", "#ddd5c6"]

    private static let dawn = (5 + 20.0 / 60, 7 + 20.0 / 60)
    private static let dusk = (17 + 20.0 / 60, 20.0)

    /// `paletteAt(hour)`: inside a cut, the far end is held.
    static func at(hour: Double) -> Palette {
        let h = (hour.truncatingRemainder(dividingBy: 24) + 24).truncatingRemainder(dividingBy: 24)
        if h >= dawn.0 && h < dawn.1 { return walk(dawn.1) }
        if h >= dusk.0 && h < dusk.1 { return walk(dusk.1) }
        return walk(h)
    }

    static func hourNow(_ date: Date = Date()) -> Double {
        let parts = Calendar.current.dateComponents([.hour, .minute, .second], from: date)
        return Double(parts.hour ?? 12) + Double(parts.minute ?? 0) / 60 + Double(parts.second ?? 0) / 3600
    }

    static func current(_ mode: DaylightMode, at date: Date = Date()) -> Palette {
        switch mode {
        case .live: return at(hour: hourNow(date))
        case .light: return noon
        case .dark: return night
        }
    }

    private static func walk(_ hour: Double) -> Palette {
        var index = 0
        while index < curve.count - 2 && curve[index + 1].h <= hour { index += 1 }
        let a = curve[index]
        let b = curve[index + 1]
        let t = b.h == a.h ? 0 : (hour - a.h) / (b.h - a.h)
        let rgb = zip(a.tokens, b.tokens).map { blend($0, $1, t) }
        let colours = rgb.map { Color(red: $0[0] / 255, green: $0[1] / 255, blue: $0[2] / 255) }
        let dark = luminance(rgb[0]) < 0.4
        let own = (dark ? nightTokens : dayTokens).map { hex -> Color in
            let c = components(hex)
            return Color(red: c[0] / 255, green: c[1] / 255, blue: c[2] / 255)
        }
        return Palette(
            bg: colours[0], surface: colours[1], sunken: colours[2], line: colours[3],
            ink: colours[4], soft: colours[5], accent: colours[6], btn: colours[7],
            info: colours[8], warn: colours[9], danger: colours[10], ok: colours[11],
            muted: colours[12], tint: colours[13],
            sidebar: own[0], silt: own[1], siltSoft: own[2], siltDeep: own[3],
            water: own[4], waterSoft: own[5], paper: own[6], glyph: own[7],
            isDark: dark
        )
    }

    private static func components(_ hex: String) -> [Double] {
        let value = Int(hex.dropFirst(), radix: 16) ?? 0
        return [Double((value >> 16) & 0xff), Double((value >> 8) & 0xff), Double(value & 0xff)]
    }

    private static func blend(_ a: String, _ b: String, _ t: Double) -> [Double] {
        let from = components(a)
        let to = components(b)
        return (0..<3).map { (from[$0] + (to[$0] - from[$0]) * t).rounded() }
    }

    private static func luminance(_ rgb: [Double]) -> Double {
        let c = rgb.map { $0 / 255 }.map { $0 <= 0.03928 ? $0 / 12.92 : pow(($0 + 0.055) / 1.055, 2.4) }
        return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    }
}

private struct PaletteKey: EnvironmentKey {
    static let defaultValue = Palette.noon
}

extension EnvironmentValues {
    var palette: Palette {
        get { self[PaletteKey.self] }
        set { self[PaletteKey.self] = newValue }
    }
}
