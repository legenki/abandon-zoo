#if SNAPSHOTS
import AppKit
import SwiftUI

/// Review tooling, compiled only with `-D SNAPSHOTS`: drives the app through
/// every page and a few real actions, in day and in night, and writes the
/// window to PNG — so the interface can be checked without screen-recording
/// rights. Never part of the shipped app.
@MainActor
enum Snapshots {
    private static let vector = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about"

    static func runIfRequested(_ app: AppState) {
        guard let dir = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_DIR"] else { return }
        let only = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_ONLY"]
        let scenario = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] != nil
        Task {
            try? await Task.sleep(for: .seconds(5))
            if scenario {
                await runScenario(app, dir)
            } else {
                for mode in [DaylightMode.light, .dark] {
                    app.daylight = mode
                    for panel in Panel.allCases where only == nil || only == panel.rawValue {
                        app.open(panel)
                        try? await Task.sleep(for: .seconds(panel == .explorer || panel == .terminal ? 7 : 2.5))
                        capture("\(dir)/\(mode.rawValue)-\(panel.rawValue).png")
                    }
                    await capturePanes(app, "\(dir)/\(mode.rawValue)-panes.png")
                }
            }
            NSApp.terminate(nil)
        }
    }

    /// Real work through the real core: commands, a closed case, a forge
    /// search on the worker threads, a ledger read and a recall.
    private static func runScenario(_ app: AppState, _ dir: String) async {
        app.daylight = .light
        app.open(.terminal)
        try? await Task.sleep(for: .seconds(6))
        for command in ["CASES", "OPEN 1", "HINT"] {
            app.terminal.input = command
            await app.terminal.submit(lang: app.lang)
        }
        try? await Task.sleep(for: .seconds(1))
        capture("\(dir)/s1-terminal.png")

        app.open(.decrypt)
        app.decrypt.phrase = vector
        await app.decrypt.run(lang: app.lang)
        try? await Task.sleep(for: .seconds(2))
        capture("\(dir)/s2-decrypt-closes-case.png")

        app.recall(RecallTarget(panel: "cases", caseId: 1, value: nil, masked: nil))
        try? await Task.sleep(for: .seconds(2.5))
        capture("\(dir)/s3-recall-case.png")

        app.show(.board, [.client("martillero")])
        try? await Task.sleep(for: .seconds(2.5))
        capture("\(dir)/s4-client.png")

        app.open(.forge)
        app.forge.name = "Ab"
        await app.forge.price(lang: app.lang)
        await app.forge.start(lang: app.lang)
        for _ in 0..<60 where app.forge.running { try? await Task.sleep(for: .seconds(1)) }
        try? await Task.sleep(for: .seconds(1))
        capture("\(dir)/s5-forge.png")

        app.queryBalance("1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA")
        try? await Task.sleep(for: .seconds(10))
        capture("\(dir)/s6-ledger.png")

        app.daylight = .dark
        app.open(.journal)
        try? await Task.sleep(for: .seconds(2.5))
        capture("\(dir)/s7-journal.png")
    }

    private static func capture(_ path: String) {
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.contentView != nil }),
              let frame = window.contentView?.superview ?? window.contentView,
              let rep = frame.bitmapImageRepForCachingDisplay(in: frame.bounds) else { return }
        frame.cacheDisplay(in: frame.bounds, to: rep)
        try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
    }

    /// Glass panes are composited by the window server and come out blank,
    /// so the sidebar and the rail are drawn once more in a plain window.
    private static func capturePanes(_ app: AppState, _ path: String) async {
        app.rail.recall(tab: .words, value: "sun", lang: app.lang)
        app.rail.recall(tab: .complete, value: "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon ?", lang: app.lang)
        try? await Task.sleep(for: .seconds(2))
        let root = HStack(spacing: 0) {
            SidebarView().frame(width: 232)
            Divider()
            RailView().frame(width: 300)
        }
        .frame(height: 820)
        .environmentObject(app)
        .environment(\.palette, app.palette)
        .tint(app.palette.accent)
        .preferredColorScheme(app.palette.isDark ? .dark : .light)
        let host = NSHostingView(rootView: root)
        host.frame = NSRect(x: 0, y: 0, width: 533, height: 820)
        let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        window.contentView = host
        window.appearance = NSAppearance(named: app.palette.isDark ? .darkAqua : .aqua)
        window.orderFront(nil)
        try? await Task.sleep(for: .seconds(1.5))
        if let rep = host.bitmapImageRepForCachingDisplay(in: host.bounds) {
            host.cacheDisplay(in: host.bounds, to: rep)
            try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
        }
        window.orderOut(nil)
    }
}
#endif
