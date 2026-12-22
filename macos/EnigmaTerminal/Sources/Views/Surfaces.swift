import SwiftUI

// The design's larger surfaces: the hero, the strip of water, the word slots.

/// A wide sunken card: words on the left, one object on the right.
struct HeroPanel<Content: View>: View {
    let art: String
    var folder: FolderState? = nil
    @ViewBuilder var content: () -> Content
    @Environment(\.palette) private var palette

    private var render: NSImage? { HeroArt.render(art, night: palette.isDark) }

    var body: some View {
        HStack(spacing: 20) {
            VStack(alignment: .leading, spacing: 8) { content() }
                .frame(maxWidth: 440, alignment: .leading)
                .layoutPriority(1)
            Spacer(minLength: 0)
            if render == nil {
                HeroArt(name: art, folder: folder).frame(minWidth: 0, maxWidth: 240)
            } else {
                Color.clear.frame(minWidth: 0, maxWidth: 170)
            }
        }
        .padding(24)
        .frame(maxWidth: .infinity, minHeight: render == nil ? 190 : 220, alignment: .leading)
        // A render brings its own ground, so the card takes that colour and the
        // picture runs off the edge instead of sitting in a box.
        .background(alignment: .trailing) {
            if let render {
                Image(nsImage: render)
                    .resizable()
                    .scaledToFit()
                    .mask(LinearGradient(
                        stops: [.init(color: .clear, location: 0), .init(color: .black, location: 0.2)],
                        startPoint: .leading, endPoint: .trailing
                    ))
                    .accessibilityHidden(true)
            }
        }
        .background(ground, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private var ground: Color {
        guard render != nil else { return palette.siltSoft.opacity(0.55) }
        return palette.isDark
            ? Color(red: 23 / 255, green: 21 / 255, blue: 19 / 255)
            : Color(red: 240 / 255, green: 236 / 255, blue: 225 / 255)
    }
}

/// The hero's object, drawn: a folder, a key or a chain in shallow water. Used
/// when the bundle has no render of it.
struct HeroArt: View {
    let name: String
    var folder: FolderState? = nil
    @Environment(\.palette) private var palette

    var body: some View {
        ZStack(alignment: .bottom) {
            Ellipse().fill(palette.waterSoft).frame(width: 190, height: 40)
            Ellipse().strokeBorder(palette.water.opacity(0.5), lineWidth: 1).frame(width: 150, height: 28).offset(y: -6)
            Group {
                if let folder {
                    FolderView(state: folder, width: 130)
                } else {
                    PanelIcon(panel: name == "key" ? .decrypt : .explorer, size: 104)
                }
            }
            .padding(.bottom, 16)
        }
        .frame(width: 200, height: 142)
    }

    static func render(_ name: String, night: Bool) -> NSImage? {
        PortraitStore.image("hero-\(name)\(night ? "-night" : "")")
    }
}

/// Something quiet and useful, on water.
struct WaterStrip<Icon: View, Label: View, Action: View>: View {
    @ViewBuilder var icon: () -> Icon
    @ViewBuilder var text: () -> Label
    @ViewBuilder var action: () -> Action
    @Environment(\.palette) private var palette

    var body: some View {
        HStack(spacing: 12) {
            icon()
            VStack(alignment: .leading, spacing: 2) { text() }
            Spacer(minLength: 8)
            action()
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.waterSoft, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
    }
}

/// One line on water, with a symbol.
struct WaterNote: View {
    let symbol: String
    let text: String

    var body: some View {
        WaterStrip {
            Image(systemName: symbol).foregroundStyle(.secondary)
        } text: {
            Text(text).font(.callout).fixedSize(horizontal: false, vertical: true)
        } action: {
            EmptyView()
        }
    }
}

/// Twelve dashes, as many lit as there are words in place.
struct SlotBar: View {
    let filled: Int
    let total: Int
    @Environment(\.palette) private var palette

    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<max(1, total), id: \.self) { index in
                Capsule()
                    .fill(index < filled ? palette.accent : palette.siltSoft)
                    .frame(height: 5)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("\(filled)/\(total)")
    }
}

/// A figure and what it counts.
struct Tile: View {
    let value: String
    let label: String
    var paper = false
    @Environment(\.palette) private var palette

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(value)
                .font(paper ? .system(size: 22, weight: .medium, design: .serif) : .title3.weight(.semibold))
                .monospacedDigit()
                .textSelection(.enabled)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            Text(label).font(.caption).foregroundStyle(.secondary).lineLimit(2)
        }
        .padding(14)
        .frame(maxWidth: .infinity, minHeight: 68, alignment: .topLeading)
        .background(paper ? palette.paper : palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }
}

/// Every one-line field in the app.
struct FieldStyle: ViewModifier {
    @Environment(\.palette) private var palette

    func body(content: Content) -> some View {
        content
            .textFieldStyle(.plain)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(palette.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }
}

/// Chips that wrap like words on a line.
struct Flow: Layout {
    var spacing: CGFloat = 6

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        place(subviews, width: proposal.width ?? .infinity).size
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        for (index, point) in place(subviews, width: bounds.width).points.enumerated() {
            subviews[index].place(at: CGPoint(x: bounds.minX + point.x, y: bounds.minY + point.y), proposal: .unspecified)
        }
    }

    private func place(_ subviews: Subviews, width: CGFloat) -> (points: [CGPoint], size: CGSize) {
        var points: [CGPoint] = []
        var at = CGPoint.zero
        var line: CGFloat = 0
        var widest: CGFloat = 0
        for view in subviews {
            let size = view.sizeThatFits(.unspecified)
            if at.x > 0 && at.x + size.width > width {
                at = CGPoint(x: 0, y: at.y + line + spacing)
                line = 0
            }
            points.append(at)
            at.x += size.width + spacing
            line = max(line, size.height)
            widest = max(widest, at.x - spacing)
        }
        return (points, CGSize(width: widest, height: at.y + line))
    }
}
