import SwiftUI

/// The window: sidebar, the page, and the tools rail.
struct ContentView: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        NavigationSplitView {
            SidebarView()
                .navigationSplitViewColumnWidth(min: 210, ideal: 232, max: 300)
        } detail: {
            NavigationStack(path: $app.path) {
                PanelHost(panel: app.panel)
                    .navigationDestination(for: Route.self) { route in
                        switch route {
                        case .caseFile(let id): CaseDetailView(caseID: id)
                        case .client(let slug): ClientBoardView(slug: slug)
                        }
                    }
            }
            .frame(minWidth: 560, minHeight: 480)
        }
        .inspector(isPresented: $app.showRail) {
            RailView()
                .inspectorColumnWidth(min: 260, ideal: 300, max: 420)
        }
        .toolbar { AppToolbar() }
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
