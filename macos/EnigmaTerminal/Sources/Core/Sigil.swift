import SwiftUI

/// The generative sigils the web build draws for cases, phrases, addresses,
/// clients and journal entries — minidenticons (MIT, Laurent Payot), ported.
///
/// The hash reproduces JavaScript's arithmetic exactly: `^` on int32, a
/// multiply that stays a double, then ToInt32 on the next round and an
/// unsigned shift at the end. The same seed string therefore gives the same
/// five-by-five picture and the same hue in both builds, so an address looks
/// the same in the browser and in the app.
struct Sigil: Hashable {
    let hue: Double
    let cells: [CGPoint]

    private static let colours = 9
    private static let magic: Int64 = 5

    init(seed: String) {
        var hash = Self.magic
        for unit in seed.utf16 {
            let mixed = Int32(truncatingIfNeeded: hash) ^ Int32(unit)
            hash = Int64(mixed) * -Self.magic
        }
        let value = UInt32(truncatingIfNeeded: hash) >> 2
        hue = Double(Int(value) % Self.colours) * (360.0 / Double(Self.colours))
        var cells: [CGPoint] = []
        if !seed.isEmpty {
            for index in 0..<25 where value & (1 << UInt32(index % 15)) != 0 {
                let x = index > 14 ? 7 - index / 5 : index / 5
                cells.append(CGPoint(x: x, y: index % 5))
            }
        }
        self.cells = cells
    }

    /// `hsl(hue saturation% lightness%)`, as the SVG fill states it.
    func colour(saturation: Double = 0.92, lightness: Double = 0.62) -> Color {
        let chroma = (1 - abs(2 * lightness - 1)) * saturation
        let sector = hue / 60
        let second = chroma * (1 - abs(sector.truncatingRemainder(dividingBy: 2) - 1))
        let (r, g, b): (Double, Double, Double)
        switch sector {
        case ..<1: (r, g, b) = (chroma, second, 0)
        case ..<2: (r, g, b) = (second, chroma, 0)
        case ..<3: (r, g, b) = (0, chroma, second)
        case ..<4: (r, g, b) = (0, second, chroma)
        case ..<5: (r, g, b) = (second, 0, chroma)
        default: (r, g, b) = (chroma, 0, second)
        }
        let m = lightness - chroma / 2
        return Color(red: r + m, green: g + m, blue: b + m)
    }
}

/// A sigil in its well: the web's `.sigil` — hairline frame, sunken ground.
struct SigilView: View {
    let seed: String
    var size: CGFloat = 20
    @Environment(\.palette) private var palette

    var body: some View {
        let sigil = Sigil(seed: seed)
        Canvas { context, canvas in
            // viewBox="-1.5 -1.5 8 8": a five-cell grid with a margin of 1.5.
            let unit = canvas.width / 8
            let fill = sigil.colour()
            for cell in sigil.cells {
                let rect = CGRect(
                    x: (cell.x + 1.5) * unit,
                    y: (cell.y + 1.5) * unit,
                    width: unit + 0.25,
                    height: unit + 0.25
                )
                context.fill(Path(rect), with: .color(fill))
            }
        }
        .frame(width: size - 2, height: size - 2)
        .padding(1)
        .background(palette.sunken, in: RoundedRectangle(cornerRadius: max(2, size * 0.14), style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: max(2, size * 0.14), style: .continuous)
                .strokeBorder(palette.line, lineWidth: 1)
        )
        .accessibilityHidden(true)
    }
}
