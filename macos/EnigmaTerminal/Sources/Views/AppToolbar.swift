import SwiftUI

/// The window's toolbar: the way back out of a case and how many of its words are
/// found on the left; the block and what it is known to bring in the middle; the
/// lit windows, unread messages and the tools rail on the right. The light and the
/// language are set once and left alone, so they live in Settings and the View menu.
/// Hiding the sidebar is in View too.
struct AppToolbar: ToolbarContent {
    @EnvironmentObject private var app: AppState

    var body: some ToolbarContent {
        if !app.path.isEmpty {
            ToolbarItem(placement: .navigation) {
                Button(action: app.back) {
                    if let found = app.found {
                        Label("\(found)/12", systemImage: "chevron.left")
                            .labelStyle(.titleAndIcon)
                            .monospacedDigit()
                    } else {
                        Label(app.chrome("back"), systemImage: "chevron.left")
                    }
                }
                .accessibilityLabel(app.chrome("back"))
                .accessibilityValue(app.found.map { app.chrome("wordsFound", ["a": "\($0)", "b": "12"]) } ?? "")
                .keyboardShortcut("[", modifiers: .command)
                .help("\(app.chrome("back")) — ⌘[")
            }
        }

        ToolbarItem(placement: .principal) {
            BlockPulse(clock: app.clock)
        }

        ToolbarItem(placement: .primaryAction) {
            WindowsPill()
        }
        ToolbarSpacer(.fixed, placement: .primaryAction)

        ToolbarItemGroup(placement: .primaryAction) {
            Button {
                app.openLine(nil)
            } label: {
                if app.desk.unread > 0 {
                    Label("\(app.desk.unread)", systemImage: "bell.badge").labelStyle(.titleAndIcon)
                } else {
                    Label(Panel.line.label(app.lang), systemImage: "bell")
                }
            }
            .help(Panel.line.label(app.lang))

            Button {
                app.showRail.toggle()
            } label: {
                Label(app.chrome("tools"), systemImage: "sidebar.trailing")
            }
            .help(app.chrome("toggleTools"))
        }
    }
}

/// `#964 238 · 4:12 · back in 2 blocks` — the last block, how long the chain
/// has been quiet, and the one thing worth waiting for. Pressed, it says the rest.
struct BlockPulse: View {
    @ObservedObject var clock: ChainClock
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var open = false

    var body: some View {
        Button {
            open.toggle()
        } label: {
            HStack(spacing: 7) {
                Circle()
                    .fill(clock.height == nil ? palette.muted : palette.ok)
                    .frame(width: 7, height: 7)
                    .scaleEffect(fresh ? 1.6 : 1)
                    .animation(.easeOut(duration: 0.6), value: fresh)
                if clock.height == nil {
                    Text(app.chrome("waitingChain"))
                        .foregroundStyle(.secondary)
                } else {
                    Text("#\(clock.heightText)")
                        .fontWeight(.semibold)
                    Text(clock.ageText)
                        .foregroundStyle(.secondary)
                }
                news
            }
            .font(.callout.monospacedDigit())
            .padding(.horizontal, 10)
            .padding(.vertical, 3)
        }
        .buttonStyle(.plain)
        .help("\(app.chrome("lastBlock")) · \(app.desk.node)")
        .popover(isPresented: $open, arrowEdge: .bottom) { AheadCard(clock: clock) { open = false } }
    }

    /// Water about to take a street comes before a courier who will be back anyway.
    @ViewBuilder private var news: some View {
        if let street = app.desk.ahead.sinking, street.near {
            Divider().frame(height: 14)
            Circle().fill(palette.info).frame(width: 7, height: 7)
            Text("\(street.district): \(street.inBlocks)").lineLimit(1)
        } else if let courier = app.desk.ahead.courier {
            Divider().frame(height: 14)
            Portrait(who: "lalo", name: "Lalo", size: 18)
            Text(app.chrome("laloIn", ["n": courier.inBlocks])).lineLimit(1)
        }
    }

    private var fresh: Bool { clock.now.timeIntervalSince(clock.landed) < 2 }
}

/// Everything the coming blocks are known to bring.
struct AheadCard: View {
    @ObservedObject var clock: ChainClock
    let close: () -> Void
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    private var ahead: Ahead { app.desk.ahead }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text(app.chrome("blockAhead")).font(.headline)
                Spacer(minLength: 16)
                if let height = clock.height {
                    Text("#\(ChainClock.group(height + 1))").monospacedDigit()
                }
            }
            Text(app.chrome("everyTen")).font(.callout).foregroundStyle(.secondary)
            Divider()
            if let courier = ahead.courier {
                FactRow(name: "Lalo", value: app.chrome("laloIn", ["n": courier.inBlocks]))
            }
            if app.desk.water.cm > 0 {
                FactRow(name: app.chrome("water"), value: "+\(app.desk.water.cm) \(app.chrome("cm"))")
            }
            if let street = ahead.sinking {
                FactRow(name: street.district, value: app.chrome("streetShuts", ["n": street.inBlocks]),
                        tint: street.near ? palette.info : nil)
            }
            if ahead.courier == nil {
                Text(app.chrome("nobodyOut"))
                    .font(.callout)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            HStack(spacing: 8) {
                if ahead.courier?.hurry == true {
                    Button(app.chrome("kindSooner")) {
                        close()
                        Task { _ = try? await Engine.favour("lalo", app.lang) }
                    }
                    .buttonStyle(PillStyle(prominent: true))
                    .help(app.chrome("favours"))
                }
                Button(Panel.explorer.label(app.lang)) {
                    close()
                    app.open(.explorer)
                }
                .buttonStyle(PillStyle())
            }
        }
        .padding(16)
        .frame(width: 320)
    }
}

/// The lit windows: the one score the game keeps, and it only goes up.
struct WindowsPill: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var open = false

    var body: some View {
        Button {
            open.toggle()
        } label: {
            HStack(spacing: 6) {
                RoundedRectangle(cornerRadius: 2)
                    .fill(palette.warn)
                    .frame(width: 10, height: 9)
                Text(verbatim: "\(app.desk.score.windows)")
                    .contentTransition(.numericText())
                if let gained = app.gained {
                    Text("+\(gained)").foregroundStyle(palette.warn).transition(.opacity)
                }
            }
            .font(.callout.weight(.medium).monospacedDigit())
            .padding(.horizontal, 6)
            .animation(.easeOut(duration: 0.4), value: app.gained)
            .animation(.easeOut(duration: 0.4), value: app.desk.score.windows)
        }
        .help(app.chrome("windows"))
        .accessibilityLabel(app.chrome("windows"))
        .accessibilityValue("\(app.desk.score.windows)")
        .popover(isPresented: $open, arrowEdge: .bottom) { ScoreCard { open = false } }
    }
}

/// What the score is made of.
struct ScoreCard: View {
    let close: () -> Void
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    private var score: Score { app.desk.score }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text(app.chrome("windows")).font(.headline)
                Spacer(minLength: 16)
                Text(verbatim: "\(score.windows) / \(score.of)").foregroundStyle(palette.warn).monospacedDigit()
            }
            MeterBar(share: Double(score.windows) / Double(max(1, score.of)))
            Text(app.chrome("windowsHelp"))
                .font(.callout)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            Divider()
            FactRow(name: app.chrome("casesClosed"), value: "\(score.closed)")
            FactRow(name: app.chrome("casesClean"), value: "\(score.clean)")
            FactRow(name: app.chrome("favours"), value: "\(score.favours) / \(score.pocket)")
            if score.dark > 0 {
                Text(app.chrome("windowsDark", ["n": "\(score.dark)"]))
                    .font(.caption)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if app.panel != .city {
                Button(app.chrome("cityOpen")) {
                    close()
                    app.open(.city)
                }
                .buttonStyle(PillStyle())
            }
        }
        .padding(16)
        .frame(width: 320)
    }
}

struct FactRow: View {
    let name: String
    let value: String
    var tint: Color?

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(name).foregroundStyle(.secondary)
            Spacer(minLength: 8)
            Text(value).fontWeight(.medium).monospacedDigit().foregroundStyle(tint ?? .primary)
        }
        .font(.callout)
    }
}
