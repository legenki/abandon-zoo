import SwiftUI

/// The desk: the case in hand, three things to do without waiting, and what
/// the last blocks brought.
struct TodayView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var today: Today?

    var body: some View {
        PanelPage {
            EmptyView()
        } content: {
            if let today {
                if !app.recap.isEmpty { PreviouslyCard(events: app.recap) }
                HeroCard(hero: today.hero).marked("desk")
                if let radio = today.radio {
                    WaterStrip {
                        Image(systemName: "radio").font(.title3).foregroundStyle(.secondary)
                    } text: {
                        Text(app.chrome("radio")).font(.caption).foregroundStyle(.secondary)
                        Text(radio).font(.callout).fixedSize(horizontal: false, vertical: true)
                    } action: {
                        EmptyView()
                    }
                }
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .top, spacing: 16) {
                        moves(today).frame(minWidth: 420)
                        FeedCard(feed: today.feed, clock: app.clock).frame(width: 290)
                    }
                    VStack(alignment: .leading, spacing: 16) {
                        moves(today)
                        FeedCard(feed: today.feed, clock: app.clock)
                    }
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)·\(app.desk.contractsLoaded)") {
            today = try? await Engine.today(app.lang)
        }
    }

    /// A client's puzzle while it waits, otherwise the day's.
    private func puzzle(_ games: GameLobby) -> some View {
        let offered = games.offer.flatMap { $0.done ? nil : $0 }
        let card = offered ?? games.daily
        return Card {
            HStack(spacing: 12) {
                if let offered, let who = offered.who {
                    Portrait(who: who, name: offered.person, size: 44)
                } else {
                    GameMark(kind: card.kind, size: 44)
                }
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 5) {
                        PanelIcon(panel: .games, size: 14)
                        Text(offered?.person ?? app.chrome("gameDaily")).font(.caption).foregroundStyle(.secondary)
                    }
                    Text("\(card.name) · \(app.chrome("gameWords", ["n": "\(card.count)"]))").font(.body.weight(.semibold))
                    Text(card.done ? app.chrome("gameDoneToday") : card.line ?? app.chrome("gameEarns"))
                        .font(.callout).foregroundStyle(.secondary).lineLimit(2)
                }
                Spacer(minLength: 8)
                Button(app.chrome(card.done ? "gameAll" : card.started ? "continueCase" : "gamePlay")) {
                    if card.done { app.open(.games) } else { app.openGame(card.slot) }
                }
                .buttonStyle(PillStyle())
            }
        }
    }

    private func moves(_ today: Today) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionTitle(text: app.chrome("canDo"), meta: app.chrome("noWaiting"))
            ForEach(today.moves) { MoveCard(move: $0) }
            if let courier = today.courier {
                Card {
                    HStack(spacing: 12) {
                        Portrait(who: "lalo", name: "Lalo", size: 44)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(courier.title).font(.body.weight(.semibold))
                            Text(courier.detail).font(.callout).foregroundStyle(.secondary)
                        }
                        Spacer(minLength: 8)
                        if courier.hurry {
                            Button(app.chrome("kindSooner")) { Task { _ = try? await Engine.favour("lalo", app.lang) } }
                                .buttonStyle(PillStyle())
                                .help(app.chrome("favours"))
                        }
                    }
                }
            }
            puzzle(today.games)
            if let daily = today.daily {
                WaterStrip {
                    FolderView(state: daily.folder, width: 40)
                } text: {
                    Text(app.chrome("daily")).font(.caption).foregroundStyle(.secondary)
                    Text(daily.codename).font(.body.weight(.semibold))
                    Text("\(daily.client). \(app.chrome("dailyHelp"))").font(.callout).foregroundStyle(.secondary)
                } action: {
                    Button(app.chrome(daily.taken ? "openIt" : "take")) { app.openCase(daily.caseId) }
                        .buttonStyle(PillStyle())
                }
            }
        }
    }
}

/// What happened before a break: three lines, once.
private struct PreviouslyCard: View {
    let events: [PastEvent]
    @EnvironmentObject private var app: AppState

    var body: some View {
        Card {
            HStack(alignment: .top, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    SectionTitle(text: app.chrome("previously"))
                    ForEach(events) { event in
                        Text(event.text).font(.callout).fixedSize(horizontal: false, vertical: true)
                    }
                }
                Spacer(minLength: 8)
                Button(app.chrome("gotIt")) { withAnimation { app.recap = [] } }.buttonStyle(PillStyle())
            }
        }
    }
}

private struct HeroCard: View {
    let hero: Hero
    @EnvironmentObject private var app: AppState

    var body: some View {
        HeroPanel(art: "folder", folder: hero.kind == "case" ? folder : .closed) {
            Text(hero.kicker).font(.caption).foregroundStyle(.secondary)
            Text(hero.title)
                .font(.system(size: 26, weight: .medium, design: .serif))
                .fixedSize(horizontal: false, vertical: true)
            Text(hero.detail)
                .font(.callout)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            if hero.kind == "case" {
                SlotBar(filled: hero.filled, total: hero.slots).frame(maxWidth: 270).padding(.vertical, 4)
            }
            HStack(spacing: 8) {
                switch hero.kind {
                case "acta":
                    Button(app.chrome("openActa")) { app.open(.acta) }.buttonStyle(PillStyle(prominent: true))
                case "done":
                    Button(app.t("openBoard")) { app.open(.board) }.buttonStyle(PillStyle(prominent: true))
                default:
                    Button(app.chrome(hero.filled > 0 ? "continueCase" : "openCase")) {
                        if let id = hero.caseId { app.openCase(id) }
                    }
                    .buttonStyle(PillStyle(prominent: true))
                    .keyboardShortcut(.defaultAction)
                    Button(app.chrome("openCases")) { app.open(.cases) }.buttonStyle(PillStyle())
                }
            }
            .padding(.top, 2)
        }
    }

    private var folder: FolderState {
        switch hero.filled {
        case 0: return .new
        case 1..<8: return .started
        default: return .almost
        }
    }
}

private struct MoveCard: View {
    let move: Move
    @EnvironmentObject private var app: AppState

    private var kicker: String {
        switch move.kind {
        case "ask": return "kindAsk"
        case "send": return "kindSend"
        case "read": return "kindRead"
        case "walk": return "kindWalk"
        default: return "kindCase"
        }
    }

    private var action: String {
        switch move.kind {
        case "ask": return "call"
        case "send": return "kindSend"
        default: return "openIt"
        }
    }

    private var panel: Panel {
        switch move.kind {
        case "ask", "send": return .line
        case "read": return .acta
        case "walk": return .city
        case "contract": return .board
        default: return .cases
        }
    }

    var body: some View {
        Card {
            HStack(spacing: 12) {
                Portrait(who: move.who, name: move.name, size: 44)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: 5) {
                        PanelIcon(panel: panel, size: 14)
                        Text(app.chrome(kicker)).font(.caption).foregroundStyle(.secondary)
                    }
                    Text(move.title).font(.body.weight(.semibold))
                    Text(move.detail).font(.callout).foregroundStyle(.secondary).lineLimit(2)
                }
                Spacer(minLength: 8)
                Button(app.chrome(action)) { app.perform(move) }
                    .buttonStyle(PillStyle())
            }
        }
    }
}

private struct FeedCard: View {
    let feed: [Beat]
    @ObservedObject var clock: ChainClock
    @EnvironmentObject private var app: AppState

    private var next: String {
        guard let age = clock.age else { return "" }
        let left = 10 - age / 60
        return left > 0 ? app.chrome("nextBlock", ["n": "\(left)"]) : app.chrome("anyMinute")
    }

    var body: some View {
        Card {
            SectionTitle(text: app.chrome("feed"), meta: next).padding(.bottom, 6)
            if feed.isEmpty {
                HelpText(text: app.chrome("feedEmpty"))
            }
            ForEach(feed) { beat in
                Button { app.answer(beat) } label: {
                    HStack(alignment: .top, spacing: 10) {
                        Portrait(who: beat.who, name: beat.name, size: 28)
                        VStack(alignment: .leading, spacing: 1) {
                            HStack(alignment: .firstTextBaseline) {
                                Text(beat.name).font(.callout.weight(.semibold)).lineLimit(1)
                                Spacer(minLength: 4)
                                if let height = beat.height {
                                    Text(ChainClock.group(height))
                                        .font(.caption.monospacedDigit())
                                        .foregroundStyle(.secondary)
                                }
                            }
                            Text(beat.lines.first ?? "")
                                .font(.callout)
                                .foregroundStyle(.secondary)
                                .lineLimit(3)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .padding(.vertical, 3)
            }
        }
    }
}
