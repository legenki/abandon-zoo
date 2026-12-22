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
            if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "scenes" {
                await runScenes(app, dir)
            } else if scenario {
                await runScenario(app, dir)
            } else {
                if app.digest != nil {
                    if let sheet = NSApp.windows.compactMap(\.attachedSheet).first { capture("\(dir)/digest.png", window: sheet) }
                    app.digest = nil
                }
                let light = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_MODE"]
                for mode in [DaylightMode.light, .dark] where light == nil || light == mode.rawValue {
                    app.daylight = mode
                    for panel in Panel.allCases where only == nil || only == panel.rawValue {
                        app.open(panel)
                        try? await Task.sleep(for: .seconds(panel == .explorer || panel == .terminal ? 5 : 1.6))
                        capture("\(dir)/\(mode.rawValue)-\(panel.rawValue).png")
                    }
                    if only == nil || only == "detail" { await captureDetails(app, "\(dir)/\(mode.rawValue)") }
                    await capturePanes(app, "\(dir)/\(mode.rawValue)-panes.png")
                }
            }
            // An open sheet would hold a polite quit back.
            exit(0)
        }
    }

    /// The pages behind the pages: a case, an employer, a banner, a sheet.
    private static func captureDetails(_ app: AppState, _ prefix: String) async {
        app.show(.cases, [.caseFile(5)])
        try? await Task.sleep(for: .seconds(2.5))
        capture("\(prefix)-case.png")
        app.show(.board, [.client("martillero")])
        try? await Task.sleep(for: .seconds(2.5))
        capture("\(prefix)-client.png")
        app.open(.random)
        await app.random.generate(lang: app.lang)
        try? await Task.sleep(for: .seconds(1))
        capture("\(prefix)-random-result.png")
        app.open(.archive)
        app.archive.query = "слов"
        await app.archive.run(lang: app.lang)
        try? await Task.sleep(for: .seconds(1))
        capture("\(prefix)-archive-result.png")
        app.open(.desk)
        try? await Task.sleep(for: .seconds(1.5))
        app.banner = (try? await Engine.today(app.lang))?.feed.first
        try? await Task.sleep(for: .seconds(1.5))
        capture("\(prefix)-banner.png")
        app.banner = nil
        if let view = try? await Engine.paper("statute", app.lang) {
            app.sheet = .paper(view)
            try? await Task.sleep(for: .seconds(2))
            if let sheet = NSApp.windows.compactMap(\.attachedSheet).first { capture("\(prefix)-paper.png", window: sheet) }
            app.sheet = nil
            try? await Task.sleep(for: .seconds(1))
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

    /// Sentences, in each of the Mac's languages, on a save that has filed an
    /// Acta: what the model makes of them goes through the app's own code.
    private static func runScenes(_ app: AppState, _ dir: String) async {
        let said: [String: (ask: String, door: String, prose: String)] = [
            "en": ("Where was all that wet paper found?", "Honestly, I just want to look at the city.",
                   "Wallet 4: the auction house had her sign that she takes ownership, p. 128:16, 2015"),
            "es": ("¿Dónde encontraron todo ese papel mojado?", "La verdad, solo quiero mirar la ciudad.",
                   "Billetera 4: la casa de subastas le hizo firmar que recibe la propiedad, p. 128:16, 2015"),
            "it": ("Dove è stata trovata tutta quella carta bagnata?", "Sinceramente, voglio solo guardare la città.",
                   "Wallet 4: la casa d'aste le ha fatto firmare che riceve la proprietà, p. 128:16, 2015"),
        ]
        app.daylight = .light
        for lang in Panel.languages {
            guard let lines = said[lang] else { continue }
            app.lang = lang
            try? await Task.sleep(for: .seconds(1.5))
            app.open(.desk)
            try? await Task.sleep(for: .seconds(1.5))
            capture("\(dir)/\(lang)-desk.png")
            if let writer = (try? await Engine.line(nil, lang))?.people.first(where: \.chat) {
                app.openLine(writer.id)
                try? await Task.sleep(for: .seconds(1))
                if let model = try? await Engine.line(writer.id, lang) {
                    await Scenes.chat(writer.id, ["en": "Hi! Any work for me?", "es": "¡Hola! ¿Hay trabajo?", "it": "Salve! C'è lavoro?"][lang] ?? "", model.tactics, lang)
                    await Engine.chatSay(writer.id, "you", "")
                }
                app.openLine("ines")
                try? await Task.sleep(for: .seconds(1))
                app.openLine(writer.id)
                try? await Task.sleep(for: .seconds(2))
                capture("\(dir)/\(lang)-chat.png")
                // The rhythm of an answer: said, being answered, answered.
                NotificationCenter.default.post(name: .init("snapshot.say"), object: "Tell me about the moon")
                for step in 1...9 {
                    try? await Task.sleep(for: .seconds(1))
                    capture("\(dir)/\(lang)-pace\(step).png")
                }
            }
            app.openLine("ines")
            await Scenes.ask("ines", lines.ask, lang)
            app.openLine("ines")
            try? await Task.sleep(for: .seconds(2))
            capture("\(dir)/\(lang)-line.png")
            if let model = try? await Engine.line("doorman", lang) { await Scenes.say(lines.door, model.tactics, lang) }
            app.openLine("doorman")
            try? await Task.sleep(for: .seconds(2))
            capture("\(dir)/\(lang)-door.png")
            let rows = await Scenes.finding(lines.prose, lang)
            print(lang, rows.map { "\($0.wallet ?? 0) \($0.employer) \($0.form) \($0.member) \($0.year)" })
            _ = try? await Engine.actaNote(["en": "wet socks", "es": "medias mojadas", "it": "calzini bagnati"][lang] ?? "", lang)
            if let desk = try? await Engine.trainee(lang), let next = await Scenes.misread(desk, lang) {
                print(lang, next.said?.note ?? "-", next.said?.lines ?? [])
            }
            app.open(.acta)
            try? await Task.sleep(for: .seconds(2))
            // The desk of notes and Nico are at the foot of a long page.
            let window = NSApp.windows.first { $0.isVisible && $0.contentView != nil }
            let frame = window?.frame
            window?.setContentSize(NSSize(width: 1240, height: 2200))
            try? await Task.sleep(for: .seconds(1))
            capture("\(dir)/\(lang)-acta.png")
            if let page = window?.contentView.flatMap(tallest) {
                page.documentView?.scroll(NSPoint(x: 0, y: page.documentView?.frame.height ?? 0))
                try? await Task.sleep(for: .seconds(1))
                capture("\(dir)/\(lang)-acta-foot.png")
            }
            if let frame { window?.setFrame(frame, display: true) }
        }
    }

    /// The scroll view with the most to scroll: the page itself.
    private static func tallest(in view: NSView) -> NSScrollView? {
        let inside = view.subviews.compactMap(tallest)
        let all = inside + [view as? NSScrollView].compactMap { $0 }
        return all.max { ($0.documentView?.frame.height ?? 0) < ($1.documentView?.frame.height ?? 0) }
    }

    private static func capture(_ path: String, window: NSWindow? = nil) {
        guard let window = window ?? NSApp.windows.first(where: { $0.isVisible && $0.contentView != nil }),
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
