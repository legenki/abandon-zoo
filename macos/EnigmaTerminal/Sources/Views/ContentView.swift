import SwiftUI

/// The window: sidebar, the page, and the tools rail.
struct ContentView: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        NavigationSplitView {
            SidebarView()
                .toolbar(removing: .sidebarToggle)
                // Last, or the column takes its width from the system: 144.
                .navigationSplitViewColumnWidth(min: 210, ideal: 232, max: 300)
        } detail: {
            // The page, or the last thing pushed onto it — drawn from state,
            // the way the web build swaps a panel for its drill-down. A
            // NavigationStack in the split view's detail ignored a path set
            // together with a page switch, so the stack is the app's own.
            Group {
                if let route = app.path.last {
                    switch route {
                    case .caseFile(let id): CaseDetailView(caseID: id)
                    case .client(let slug): ClientBoardView(slug: slug)
                    case .game(let slot): GamePage(slot: slot)
                    }
                } else {
                    PanelHost(panel: app.panel)
                }
            }
            .id(app.path.last.map { "\(app.panel)·\($0)" } ?? app.panel.rawValue)
            .frame(minWidth: 560, minHeight: 480)
        }
        .inspector(isPresented: $app.showRail) {
            RailView()
                .inspectorColumnWidth(min: 260, ideal: 300, max: 420)
        }
        .toolbar { AppToolbar() }
        .overlay(alignment: .bottomTrailing) { BeatBanner() }
        .toolbar(removing: .title)
        .navigationTitle(app.panel.label(app.lang))
        .environment(\.palette, app.palette)
        .tint(app.palette.accent)
        .preferredColorScheme(app.palette.isDark ? .dark : .light)
        .overlay {
            if let failure = app.engineFailure {
                ContentUnavailableView(app.chrome("engineDown"), systemImage: "exclamationmark.triangle", description: Text(failure))
                    .background(.background)
            }
        }
        .sheet(item: $app.sheet) { ReadingView(sheet: $0) }
        .sheet(item: $app.digest) { DigestView(digest: $0) }
        .sheet(isPresented: Binding(get: { app.guide != nil }, set: { if !$0 { app.leaveGuide() } })) { GuideView() }
        .task {
            await app.start()
            #if SNAPSHOTS
            Snapshots.runIfRequested(app)
            #endif
        }
    }
}

/// The page for a sidebar row.
struct PanelHost: View {
    let panel: Panel
    @EnvironmentObject private var app: AppState

    var body: some View {
        Group {
            switch panel {
            case .desk: TodayView()
            case .line: LineView()
            case .city: CityView(model: app.city)
            case .games: GamesView()
            case .terminal: TerminalView(model: app.terminal)
            case .cases: CaseListView()
            case .board: BoardView()
            case .acta: ActaView()
            case .decrypt: DecryptView(model: app.decrypt)
            case .ledger: LedgerView(model: app.ledger)
            case .explorer: ExplorerView(model: app.explorer)
            case .archive: ArchiveView(model: app.archive)
            case .random: RandomizerView(model: app.random)
            case .forge: NameforgeView(model: app.forge)
            case .journal: JournalView()
            case .about: AboutView()
            }
        }
        .id(panel)
    }
}
