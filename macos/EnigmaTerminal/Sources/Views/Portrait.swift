import AppKit
import SwiftUI

/// Whoever is speaking. A drawn portrait when the bundle carries one under
/// `portraits/<id>.jpg`; otherwise initials on silt. Window 3 and the unsigned
/// correspondent never have a face: a counter, and a pencil.
struct Portrait: View {
    let who: String
    var name = ""
    var size: CGFloat = 40
    @Environment(\.palette) private var palette

    var body: some View {
        Group {
            if let image = PortraitStore.image(who) {
                Image(nsImage: image).resizable().scaledToFill()
            } else {
                ZStack {
                    palette.siltSoft
                    PortraitMark(who: who, name: name)
                        .frame(width: size, height: size)
                }
            }
        }
        .frame(width: size, height: size)
        .clipShape(RoundedRectangle(cornerRadius: size * 0.26, style: .continuous))
        .accessibilityHidden(true)
    }
}

/// The same person, as wide as a card.
struct PortraitBanner: View {
    let who: String
    var name = ""
    var height: CGFloat = 104
    @Environment(\.palette) private var palette

    var body: some View {
        ZStack {
            if let image = PortraitStore.image(who) {
                Color.clear.overlay(alignment: .top) {
                    Image(nsImage: image).resizable().scaledToFill()
                }
            } else {
                who == "aleph" ? palette.paper : palette.siltSoft
                PortraitMark(who: who, name: name).frame(width: 72, height: 72)
            }
        }
        .frame(maxWidth: .infinity)
        .frame(height: height)
        .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))
        .accessibilityHidden(true)
    }
}

private struct PortraitMark: View {
    let who: String
    let name: String
    @Environment(\.palette) private var palette

    var body: some View {
        GeometryReader { proxy in
            let side = min(proxy.size.width, proxy.size.height)
            Group {
                switch who {
                case "aleph": pencil(side)
                case "mesa": counter(side)
                case "folder": FolderView(state: .new, width: side * 0.7)
                default:
                    Text(initials)
                        .font(.system(size: side * 0.36, weight: .medium, design: .serif))
                        .foregroundStyle(palette.glyph)
                }
            }
            .frame(width: proxy.size.width, height: proxy.size.height)
        }
    }

    private var initials: String {
        name.split(separator: " ").prefix(2).compactMap { $0.first.map(String.init) }.joined().uppercased()
    }

    private func pencil(_ side: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: side * 0.09) {
            ForEach([0.56, 0.44, 0.22], id: \.self) { share in
                HStack(spacing: side * 0.06) {
                    Squiggle()
                        .stroke(palette.siltDeep, style: StrokeStyle(lineWidth: max(1, side * 0.035), lineCap: .round))
                        .frame(width: side * share, height: side * 0.07)
                    if share < 0.3 {
                        Circle().fill(palette.accent).frame(width: side * 0.08, height: side * 0.08)
                    }
                }
            }
        }
    }

    private func counter(_ side: CGFloat) -> some View {
        VStack(spacing: side * 0.05) {
            RoundedRectangle(cornerRadius: side * 0.06)
                .fill(palette.glyph)
                .overlay(alignment: .bottom) {
                    UnevenRoundedRectangle(topLeadingRadius: side * 0.1, topTrailingRadius: side * 0.1)
                        .fill(palette.paper)
                        .frame(width: side * 0.2, height: side * 0.12)
                }
                .overlay(RoundedRectangle(cornerRadius: side * 0.06).strokeBorder(palette.silt, lineWidth: side * 0.04))
                .frame(width: side * 0.48, height: side * 0.42)
            Capsule().fill(palette.glyph).frame(width: side * 0.62, height: side * 0.07)
        }
    }
}

private struct Squiggle: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.midY))
        let steps = 24
        for step in 1...steps {
            let t = CGFloat(step) / CGFloat(steps)
            path.addLine(to: CGPoint(
                x: rect.minX + rect.width * t,
                y: rect.midY + sin(t * rect.width / rect.height * 1.4) * rect.height / 2
            ))
        }
        return path
    }
}

@MainActor
enum PortraitStore {
    private static var cache: [String: NSImage?] = [:]

    static func image(_ who: String) -> NSImage? {
        if let known = cache[who] { return known }
        let image = Bundle.main.url(forResource: who, withExtension: "jpg", subdirectory: "portraits")
            .flatMap { NSImage(contentsOf: $0) }
        cache[who] = image
        return image
    }
}
