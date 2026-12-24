import SwiftUI

/// The pages, in four groups, each with its glyph — and under them the water:
/// how far it has come up, who is signed in, and how much is closed.
struct SidebarView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        List {
            ForEach(Panel.Section.allCases, id: \.self) { section in
                Section(section.title(app.lang)) {
                    ForEach(section.panels) { panel in
                        row(panel)
                    }
                }
            }
        }
        .listStyle(.sidebar)
        .focusable()
        .focusEffectDisabled()
        .onKeyPress(.upArrow) { step(-1) }
        .onKeyPress(.downArrow) { step(1) }
        .safeAreaInset(edge: .bottom, spacing: 0) { WaterFooter() }
    }

    /// The selection is silt, not the system accent, so the row draws its own.
    private func row(_ panel: Panel) -> some View {
        let selected = app.panel == panel
        return Button { app.open(panel) } label: {
            HStack(spacing: 9) {
                PanelIcon(panel: panel, size: 18)
                Text(panel.label(app.lang)).foregroundStyle(palette.ink).lineLimit(1)
                Spacer(minLength: 4)
                badge(for: panel)
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(.secondary)
            }
            .padding(.horizontal, 8)
            .frame(height: 28)
            .background(selected ? palette.selection : Color.clear, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            .contentShape(Rectangle())
            .opacity(!selected && app.desk.quiet(panel) ? 0.5 : 1)
        }
        .buttonStyle(.plain)
        .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
        .listRowSeparator(.hidden)
        .accessibilityAddTraits(selected ? .isSelected : [])
        .help("\(panel.label(app.lang)) — \(shortcut(panel))")
    }

    private func step(_ by: Int) -> KeyPress.Result {
        let all = Panel.Section.allCases.flatMap(\.panels)
        guard let at = all.firstIndex(of: app.panel), all.indices.contains(at + by) else { return .ignored }
        app.open(all[at + by])
        return .handled
    }

    private func badge(for panel: Panel) -> Text? {
        switch panel {
        case .line: return app.desk.unread > 0 ? Text(verbatim: "\(app.desk.unread)") : nil
        case .city: return app.desk.score.windows > 0 ? Text(verbatim: "\(app.desk.score.windows)") : nil
        case .cases: return Text(verbatim: "\(app.desk.campaignClosed)/\(app.desk.campaignTotal)")
        case .acta: return app.desk.papers > 0 ? Text(verbatim: "\(app.desk.papers)") : nil
        case .journal: return app.desk.log > 0 ? Text(verbatim: "\(app.desk.log)") : nil
        default: return nil
        }
    }

    private func shortcut(_ panel: Panel) -> String {
        (panel.modifiers.contains(.option) ? "⌥⌘" : "⌘") + String(panel.key).uppercased()
    }
}

/// The basements. The level is the game's own: a centimetre a block once the
/// second act has begun, more for every sluice opened in a hurry.
private struct WaterFooter: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack {
                Text(app.chrome("water")).foregroundStyle(.secondary)
                Spacer()
                Text(app.desk.water.cm > 0 ? "+\(app.desk.water.cm) \(app.chrome("cm"))" : app.chrome("dry"))
                    .monospacedDigit()
            }
            .font(.caption)
            .padding(.horizontal, 14)

            ZStack(alignment: .bottom) {
                TimelineView(.animation(minimumInterval: 1 / 20, paused: still)) { context in
                    let time = still ? 0 : context.date.timeIntervalSinceReferenceDate
                    ZStack {
                        Wave(phase: time * 0.35, length: 150)
                            .fill(palette.waterSoft)
                            .padding(.top, 0)
                        Wave(phase: -time * 0.5 + 1.8, length: 118)
                            .fill(palette.water)
                            .padding(.top, 9)
                    }
                }
                HStack {
                    Text("\(app.chrome("operator")) \(app.desk.operator)")
                    Spacer()
                    Text(verbatim: "\(app.desk.closed)/\(app.desk.total)")
                        .monospacedDigit()
                        .help(app.chrome("closedOf", ["a": "\(app.desk.closed)", "b": "\(app.desk.total)"]))
                }
                .font(.caption.weight(.medium))
                .foregroundStyle(palette.ink)
                .padding(.horizontal, 14)
                .padding(.bottom, 9)
            }
            .frame(height: 40 + 34 * app.desk.water.share)
            .animation(.easeInOut(duration: 1.5), value: app.desk.water.share)
        }
    }
}

/// The surface of the water, filled down to the bottom.
struct Wave: Shape {
    var phase: Double
    var length: CGFloat

    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.maxY))
        var x = rect.minX
        while x <= rect.maxX + 4 {
            let y = rect.minY + 5 + CGFloat(sin(Double(x / length) * 2 * .pi + phase)) * 4
            path.addLine(to: CGPoint(x: min(x, rect.maxX), y: y))
            x += 4
        }
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}
