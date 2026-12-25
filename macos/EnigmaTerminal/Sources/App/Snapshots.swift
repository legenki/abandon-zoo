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
            if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "guide" {
                await runGuide(app, dir)
                exit(0)
            }
            // The film would stand in front of every other page.
            app.guide = nil
            try? await Task.sleep(for: .seconds(5))
            if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "games" {
                await runGames(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "bytes" {
                await runBytes(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "top" {
                await runTop(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "city" {
                await runCity(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "seeded" {
                await runSeeded(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "trail" {
                await runTrail(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "scenes" {
                await runScenes(app, dir)
            } else if ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_SCENARIO"] == "store" {
                await runStore(app, dir)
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

    /// The way in, on an empty save: the film page by page, the training folder
    /// with a wrong answer at every step, and the marks on their pages.
    private static func runGuide(_ app: AppState, _ dir: String) async {
        let night = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_MODE"] == "dark"
        app.daylight = night ? .dark : .light
        app.lang = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_LANG"] ?? "en"
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.toolbar != nil }) else { return }
        if let width = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_WIDTH"].flatMap(Double.init) {
            window.setContentSize(NSSize(width: width, height: 820))
        }
        func wait(_ seconds: Double) async { try? await Task.sleep(for: .seconds(seconds)) }
        func sheet(_ name: String) {
            guard let sheet = window.attachedSheet else { return print("no sheet for", name) }
            capture("\(dir)/\(name).png", window: sheet)
        }
        func key(_ code: UInt16, _ text: String) {
            guard let sheet = window.attachedSheet else { return print("no sheet to press", text.debugDescription) }
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                if let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                                windowNumber: sheet.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text,
                                                isARepeat: false, keyCode: code) { NSApp.sendEvent(event) }
            }
        }
        let still = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_STILL"] != nil
        await wait(1)
        print("film offered", app.guide == .film)
        for page in 0..<6 {
            if !still {
                await wait(1.2)
                sheet("film-\(page)-moving")
                await wait(2.6)
            }
            sheet("film-\(page)")
            if page < 5 { key(page == 2 ? 124 : 36, page == 2 ? "\u{F703}" : "\r") }
            await wait(0.4)
        }
        // Return takes the button that is offered: the training folder.
        key(36, "\r")
        await wait(1)
        print("training by the keyboard", app.guide == .training, "film owed", await Engine.filmWanted())
        for letter in "river" { key(0, String(letter)) }
        await wait(0.4)
        sheet("train-typed")
        key(36, "\r")
        await wait(0.8)
        sheet("train-entered")
        NotificationCenter.default.post(name: .init("snapshot.train"), object: "again|")
        await wait(0.5)
        for (index, move) in ["", "word|bread", "word|qwerty", "word|river", "book|1:1", "book|69:2", "owner|first", "owner|second",
                              "file|", "form|order", "year|2021", "file|", "file|", "form|receipt", "file|", "year|2019", "file|"].enumerated() {
            if !move.isEmpty { NotificationCenter.default.post(name: .init("snapshot.train"), object: move) }
            await wait(0.7)
            sheet(String(format: "train-%02d", index))
        }
        key(53, "\u{1B}")
        await wait(1)
        print("closed by Esc", app.guide == nil, "film owed", await Engine.filmWanted())
        // The folder teaches what the marks would say; ask for them again.
        app.markAgain()
        func shot(_ name: String, after seconds: Double = 1.2) async {
            await wait(seconds)
            app.digest = nil
            app.banner = nil
            app.sheet = nil
            capture("\(dir)/\(name).png")
        }
        app.open(.desk)
        await shot("mark-1-desk", after: 2)
        await capturePanes(app, "\(dir)/mark-1-panes.png")
        app.openCase(1)
        await shot("mark-2-clue", after: 2)
        app.putAway(Mark(id: "clue", go: "", text: ""))
        await shot("mark-3-list", after: 1)
        _ = await Engine.caseDraft(1, vector.split(separator: " ").map(String.init))
        app.open(.cases)
        await wait(0.5)
        app.openCase(1)
        await shot("mark-4-derive", after: 2)
        _ = try? await Engine.submitCase(1, vector, app.lang)
        app.open(.cases)
        await wait(0.5)
        app.openCase(1)
        await shot("mark-5-paper", after: 2)
        for (index, panel) in [Panel.acta, .ledger, .city, .line, .about].enumerated() {
            app.open(panel)
            await shot("mark-\(index + 6)-\(panel.rawValue)", after: 2.5)
        }
        app.rail.recall(tab: .complete, value: "river stone lamp", lang: app.lang)
        await wait(1)
        await capturePanes(app, "\(dir)/mark-panes.png", pattern: "river stone lamp")
    }

    /// The screens of the App Store page, at twice the size, in one language.
    private static func runStore(_ app: AppState, _ dir: String) async {
        app.lang = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_LANG"] ?? "en"
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.toolbar != nil }) else { return }
        window.setContentSize(NSSize(width: 1280, height: 800))
        await Engine.loadContracts()
        _ = try? await Engine.gameStart("free:crossword", count: 24, again: true, lang: app.lang)
        if let board = try? await Engine.gameStart("free:crossword", lang: app.lang)?.crossword {
            for entry in board.entries.prefix(4) {
                for cell in entry.cells { _ = try? await Engine.gamePlay("free:crossword", "hint", ["cell": cell], app.lang) }
            }
        }
        let shots: [(name: String, mode: DaylightMode, open: () -> Void)] = [
            ("desk", .light, { app.open(.desk) }),
            ("clients", .light, { app.open(.board) }),
            ("clue", .light, { app.openCase(41) }),
            ("city", .dark, {
                app.city.look = CityLook(district: 1)
                app.open(.city)
            }),
            ("puzzle", .dark, {
                app.open(.games)
                app.openGame("free:crossword")
            }),
        ]
        for shot in shots {
            app.daylight = shot.mode
            shot.open()
            try? await Task.sleep(for: .seconds(2.5))
            app.digest = nil
            app.banner = nil
            app.sheet = nil
            try? await Task.sleep(for: .seconds(0.6))
            await captureWhole(app, "\(dir)/\(shot.name).png", window)
        }
    }

    /// The window at twice the size, with its glass sidebar drawn back in.
    private static func captureWhole(_ app: AppState, _ path: String, _ window: NSWindow) async {
        guard let frame = window.contentView?.superview, let page = render(frame),
              let column = leading(in: frame).filter({ $0 > 50 }).min() else { return }
        let height = frame.bounds.height
        print("sidebar", column, "of", window.frame.width)
        let inset = 8.0
        let pane = NSSize(width: column - inset, height: height - inset * 2)
        let host = NSHostingView(rootView: SidebarView()
            .scrollContentBackground(.hidden)
            .safeAreaPadding(.top, 44)
            .frame(width: pane.width, height: pane.height)
            .background(app.palette.sidebar)
            .environmentObject(app)
            .environment(\.palette, app.palette)
            .tint(app.palette.accent)
            .preferredColorScheme(app.palette.isDark ? .dark : .light))
        host.frame = NSRect(origin: .zero, size: pane)
        let plain = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
        plain.appearance = NSAppearance(named: app.palette.isDark ? .darkAqua : .aqua)
        plain.contentView = host
        plain.orderFront(nil)
        try? await Task.sleep(for: .seconds(1.2))
        let drawn = render(host)
        plain.orderOut(nil)
        guard let drawn, let context = NSGraphicsContext(bitmapImageRep: page) else { return }
        NSGraphicsContext.saveGraphicsState()
        NSGraphicsContext.current = context
        NSColor(app.palette.bg).setFill()
        NSRect(x: 0, y: 0, width: column + 1, height: height).fill()
        let glass = NSBezierPath(roundedRect: NSRect(x: inset, y: inset, width: pane.width, height: pane.height), xRadius: 18, yRadius: 18)
        NSGraphicsContext.saveGraphicsState()
        glass.addClip()
        drawn.draw(in: NSRect(x: inset, y: inset, width: pane.width, height: pane.height))
        NSGraphicsContext.restoreGraphicsState()
        NSColor(app.palette.ink).withAlphaComponent(0.12).setStroke()
        glass.stroke()
        for (index, light) in [NSColor.systemRed, .systemYellow, .systemGreen].enumerated() {
            light.setFill()
            NSBezierPath(ovalIn: NSRect(x: 21 + Double(index) * 23, y: height - 35, width: 14, height: 14)).fill()
        }
        NSGraphicsContext.restoreGraphicsState()
        try? page.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: path))
    }

    /// How wide the first pane of every split view is; the sidebar's is the least.
    private static func leading(in view: NSView) -> [Double] {
        let own = (view as? NSSplitView)?.arrangedSubviews.first.map { [Double($0.frame.width)] } ?? []
        return own + view.subviews.flatMap(leading)
    }

    /// A view drawn at two pixels to the point, whatever screen it is on.
    private static func render(_ view: NSView) -> NSBitmapImageRep? {
        let size = view.bounds.size
        guard let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size.width * 2), pixelsHigh: Int(size.height * 2),
                                         bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                                         colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0) else { return nil }
        rep.size = size
        view.cacheDisplay(in: view.bounds, to: rep)
        return rep
    }

    /// The toolbar: quiet, with something to wait for, in a case, and pressed.
    /// The city, whole and close up, by night and by day; and a click on it.
    private static func runCity(_ app: AppState, _ dir: String) async {
        app.digest = nil
        app.sheet = nil
        app.banner = nil
        await Engine.loadContracts()
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.toolbar != nil }) else { return }
        func shot(_ name: String, _ look: CityLook) async {
            app.city.look = look
            try? await Task.sleep(for: .seconds(1.4))
            app.digest = nil
            app.banner = nil
            capture("\(dir)/\(name).png")
        }
        for (mode, lang, width) in [(DaylightMode.dark, "en", 1280.0), (.light, "es", 1500.0), (.light, "it", 860.0)] {
            app.daylight = mode
            app.lang = lang
            window.setContentSize(NSSize(width: width, height: 820))
            app.open(.city)
            try? await Task.sleep(for: .seconds(2))
            await shot("city-\(lang)", CityLook(district: 2))
            await shot("city-\(lang)-close", CityLook(district: 6, close: true))
            await shot("city-\(lang)-street", CityLook(district: 6, close: true, street: 13, window: 6 << 8 | 13 << 4 | 5))
        }
        app.city.look = CityLook(district: 2)
        window.setContentSize(NSSize(width: 1280, height: 820))
        try? await Task.sleep(for: .seconds(1))
        NSApp.activate(ignoringOtherApps: true)
        window.makeKeyAndOrderFront(nil)
        try? await Task.sleep(for: .seconds(0.5))
        for clicks in [1, 2] {
            for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                if let event = NSEvent.mouseEvent(with: type, location: NSPoint(x: 520, y: 400), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                                  windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: clicks, pressure: 1) {
                    window.sendEvent(event)
                }
            }
            try? await Task.sleep(for: .seconds(0.15))
        }
        try? await Task.sleep(for: .seconds(1.5))
        print("after a double click", window.isKeyWindow, app.city.look)
    }

    /// The city of a save written by hand: every client's card, and a case
    /// walked while some of its windows are lit already.
    private static func runSeeded(_ app: AppState, _ dir: String) async {
        app.daylight = .light
        app.lang = "en"
        await Engine.loadContracts()
        app.open(.city)
        try? await Task.sleep(for: .seconds(2))
        guard let slugs = (try? await Engine.city(app.lang))?.districts.map(\.slug) else { return }
        for (index, slug) in slugs.enumerated() {
            app.city.look = CityLook(district: index)
            try? await Task.sleep(for: .seconds(1))
            app.digest = nil
            app.banner = nil
            app.sheet = nil
            capture("\(dir)/city-\(index)-\(slug).png")
        }
        print("city seen", slugs)
    }

    /// A case walked from its first stop to its last window, with a wrong turn.
    private static func runTrail(_ app: AppState, _ dir: String) async {
        let words = "demand actor oil list hen pupil roast reopen faint square globe forward".split(separator: " ").map(String.init)
        let stops = [465, 21, 1230, 1043, 857, 1391, 1496, 1459, 655, 1691, 794, 734]
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.toolbar != nil }) else { return }
        let night = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_MODE"] == "dark"
        app.daylight = night ? .dark : .light
        app.lang = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_LANG"] ?? "en"
        await Engine.loadContracts()
        if let width = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_WIDTH"].flatMap(Double.init) {
            window.setContentSize(NSSize(width: width, height: 820))
        }
        func shot(_ name: String, after wait: Double = 1.3) async {
            try? await Task.sleep(for: .seconds(wait))
            app.digest = nil
            app.banner = nil
            app.sheet = nil
            capture("\(dir)/\(name).png")
        }
        app.open(.city)
        await shot("trail-01-offer", after: 2.5)
        app.openCase(73)
        await shot("trail-02-case", after: 2)
        app.walk(73)
        await shot("trail-03-first", after: 2)
        await app.city.knock(stops[0], app, still: false)
        await shot("trail-04-second")
        await app.city.knock(stops[1], app, still: false)
        await app.city.knock(stops[2] & ~15, app, still: false)
        await app.city.knock((stops[2] & ~15) + 8, app, still: false)
        await app.city.knock(stops[2], app, still: false)
        await shot("trail-05-riddle")
        await app.city.take(app.lang, still: false)
        app.city.turn(to: 4)
        await shot("trail-06-which-street")
        app.city.look.street = 4
        await shot("trail-07-ask", after: 1)
        // A real press: a house on the map, then a line on the sheet.
        if window.frame.width == 1280 {
            NSApp.activate(ignoringOtherApps: true)
            window.makeKeyAndOrderFront(nil)
            try? await Task.sleep(for: .seconds(0.5))
            for at in [NSPoint(x: 594, y: 350), NSPoint(x: 1050, y: 411)] {
                for type in [NSEvent.EventType.leftMouseDown, .leftMouseUp] {
                    if let event = NSEvent.mouseEvent(with: type, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                                      windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1) {
                        window.sendEvent(event)
                    }
                }
                try? await Task.sleep(for: .seconds(0.8))
                print("pressed", app.city.look.street ?? -1, app.city.reply.map { "\($0.place & 15) \($0.word) \($0.answer)" } ?? "nothing")
            }
        }
        await app.city.ask(app.lang)
        await shot("trail-08-lalo")
        app.city.look.close = false
        await shot("trail-09-lalo-from-afar")
        _ = await Engine.caseDraft(73, Array(words.prefix(6)) + ["robot"] + words[7...10] + [""])
        await app.city.walk(73, app.lang)
        await shot("trail-10-last")
        for door in [0, 8] { await app.city.knock((stops[11] & ~15) + door, app, still: false) }
        await shot("trail-11-dark")
        for door in 0..<16 {
            await app.city.knock((stops[11] & ~15) + door, app, still: false)
            if app.city.reply?.answer == "wrong" { break }
        }
        await shot("trail-12-not-ours")
        _ = await Engine.caseDraft(73, Array(words.prefix(11)) + [""])
        await app.city.walk(73, app.lang)
        let end = stops[11]
        Task { await app.city.knock(end, app, still: false) }
        await shot("trail-13-lighting", after: 3)
        await shot("trail-14-closed", after: 5)
        app.city.put()
        await shot("trail-15-after", after: 2)
        // The same moment on a case page.
        app.openCase(1)
        try? await Task.sleep(for: .seconds(1.5))
        _ = await Engine.caseDraft(1, vector.split(separator: " ").map(String.init))
        app.open(.cases)
        try? await Task.sleep(for: .seconds(0.5))
        app.openCase(1)
        try? await Task.sleep(for: .seconds(1.5))
        if let enter = NSEvent.keyEvent(with: .keyDown, location: .zero, modifierFlags: .command, timestamp: ProcessInfo.processInfo.systemUptime,
                                        windowNumber: window.windowNumber, context: nil, characters: "\r", charactersIgnoringModifiers: "\r", isARepeat: false, keyCode: 36) {
            print("case page submits", window.performKeyEquivalent(with: enter))
        }
        for _ in 0..<60 where app.desk.score.windows < 14 { try? await Task.sleep(for: .seconds(0.25)) }
        await shot("trail-16-case-page", after: 1.6)
        print("trail walked", app.desk.score.windows)
    }

    private static func runTop(_ app: AppState, _ dir: String) async {
        func clear() async {
            app.digest = nil
            app.sheet = nil
            app.banner = nil
            try? await Task.sleep(for: .seconds(0.8))
        }
        await clear()
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.toolbar != nil }) else { return }
        NSApp.activate()
        window.makeKeyAndOrderFront(nil)
        await Engine.loadContracts()
        func press(_ x: CGFloat, _ name: String) async {
            let point = NSPoint(x: x, y: window.frame.height - 26)
            func event(_ type: NSEvent.EventType) -> NSEvent? {
                NSEvent.mouseEvent(with: type, location: point, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                   windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)
            }
            NSApp.activate(ignoringOtherApps: true)
            window.makeKeyAndOrderFront(nil)
            try? await Task.sleep(for: .seconds(0.4))
            print(name, "active", NSApp.isActive, "key", window.isKeyWindow)
            if let down = event(.leftMouseDown), let up = event(.leftMouseUp) {
                window.sendEvent(down)
                try? await Task.sleep(for: .seconds(0.05))
                window.sendEvent(up)
            }
            try? await Task.sleep(for: .seconds(1))
            let popover = NSApp.windows.first { $0.isVisible && $0 !== window && String(describing: Swift.type(of: $0)).contains("Popover") }
            print(name, window.isKeyWindow || popover != nil ? "key" : "not key", popover == nil ? "did not open" : "opened")
            popover?.close()
            try? await Task.sleep(for: .seconds(0.5))
        }
        func card(_ view: some View, _ name: String) {
            let host = NSHostingView(rootView: view
                .background(app.palette.sidebar)
                .environmentObject(app)
                .environment(\.palette, app.palette)
                .tint(app.palette.accent)
                .preferredColorScheme(app.palette.isDark ? .dark : .light))
            host.frame = NSRect(origin: .zero, size: host.fittingSize)
            let plain = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
            plain.appearance = NSAppearance(named: app.palette.isDark ? .darkAqua : .aqua)
            plain.contentView = host
            host.layoutSubtreeIfNeeded()
            if let rep = host.bitmapImageRepForCachingDisplay(in: host.bounds) {
                host.cacheDisplay(in: host.bounds, to: rep)
                try? rep.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: "\(dir)/\(name).png"))
            }
        }
        for (mode, lang) in [(DaylightMode.dark, "en"), (.light, "es"), (.light, "it")] {
            app.daylight = mode
            app.lang = lang
            app.open(.desk)
            try? await Task.sleep(for: .seconds(2))
            capture("\(dir)/\(lang)-top.png")
            app.show(.cases, [.caseFile(5)])
            try? await Task.sleep(for: .seconds(2))
            capture("\(dir)/\(lang)-top-case.png")
            app.open(.desk)
            if lang == "en" {
                let phrase = Array(repeating: "abandon", count: 11).joined(separator: " ") + " about"
                await Engine.run("decrypt", phrase, lang)
                try? await Task.sleep(for: .seconds(1.2))
                capture("\(dir)/\(lang)-top-gained.png")
                await Engine.run("actaSend", "page-128", lang)
                await app.refreshDesk()
                try? await Task.sleep(for: .seconds(4))
                capture("\(dir)/\(lang)-top-courier.png")
            }
            card(AheadCard(clock: app.clock) {}, "\(lang)-ahead")
            card(ScoreCard {}, "\(lang)-score")
            await clear()
            await press(window.frame.width / 2 + 116, "\(lang)-ahead")
            await press(window.frame.width - 135, "\(lang)-score")
        }
    }

    /// A case made of bytes, typed into its field with real key events.
    private static func runBytes(_ app: AppState, _ dir: String) async {
        app.digest = nil
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.attachedSheet == nil }) else { return }
        NSApp.activate()
        window.makeKeyAndOrderFront(nil)
        await Engine.loadContracts()
        func key(_ text: String, _ code: UInt16) async {
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                if let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                                windowNumber: window.windowNumber, context: nil, characters: text,
                                                charactersIgnoringModifiers: text, isARepeat: false, keyCode: code) { window.sendEvent(event) }
            }
            try? await Task.sleep(for: .seconds(0.08))
        }
        for (mode, lang) in [(DaylightMode.dark, "en"), (.light, "es"), (.light, "it")] {
            app.daylight = mode
            app.lang = lang
            app.show(.cases, [.caseFile(9)])
            _ = try? await Engine.useHint(9, lang)
            try? await Task.sleep(for: .seconds(2.5))
            capture("\(dir)/\(lang)-bytes.png")
            guard lang == "en" else { continue }
            for _ in 0..<16 {
                await key("4", 21)
                await key("8", 28)
            }
            capture("\(dir)/\(lang)-bytes-typed.png")
            await key("\r", 36)
            try? await Task.sleep(for: .seconds(1.5))
            capture("\(dir)/\(lang)-bytes-filled.png")
            print("bytes", (try? await Engine.openCase(9, lang))?.draft.filter { !$0.isEmpty }.count ?? 0, "words kept")
        }
    }

    /// The puzzles: the page, each board part way, and one brought to its end.
    private static func runGames(_ app: AppState, _ dir: String) async {
        let only = ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_ONLY"]
        app.digest = nil
        try? await Task.sleep(for: .seconds(1))
        await playByHand(app, dir)
        if only == "hand" { return }
        for (mode, lang) in [(DaylightMode.light, "en"), (.dark, "es"), (.light, "it")] {
            app.daylight = mode
            app.lang = lang
            for panel in [Panel.desk, .games] {
                app.open(panel)
                try? await Task.sleep(for: .seconds(1.5))
                capture("\(dir)/\(lang)-\(panel.rawValue).png")
            }
            app.openLine((try? await Engine.games(lang))?.offer?.who ?? "ines")
            try? await Task.sleep(for: .seconds(1.5))
            capture("\(dir)/\(lang)-line.png")
            for (kind, count) in [("crossword", 24), ("search", 24), ("anagram", 12), ("cipher", 18), ("boat", 24)] {
                let slot = "free:\(kind)"
                guard let game = try? await Engine.gameStart(slot, count: count, again: true, lang: lang) else { continue }
                if let board = game.crossword {
                    for cell in board.entries[0].cells + board.entries[1].cells { _ = try? await Engine.gamePlay(slot, "hint", ["cell": cell], lang) }
                } else if let board = game.cipher {
                    for code in board.codes.filter({ !$0.fixed }).prefix(5) { _ = try? await Engine.gamePlay(slot, "hint", ["code": code.code], lang) }
                } else if game.anagram != nil {
                    for _ in 0..<2 { _ = try? await Engine.gamePlay(slot, "hint", nil, lang) }
                } else if game.boat != nil {
                    for _ in 0..<6 { await sail(slot, lang) }
                } else if let board = game.search {
                    // Any straight run of the right start and length, tried as a hand would.
                    for clue in 0..<min(4, board.clues.count) { await find(slot, board, clue, lang) }
                }
                app.openGame(slot)
                try? await Task.sleep(for: .seconds(1.6))
                capture("\(dir)/\(lang)-\(kind).png")
            }
            for _ in 0..<60 { await sail("free:boat", lang) }
            app.open(.games)
            app.openGame("free:boat")
            try? await Task.sleep(for: .seconds(1.6))
            capture("\(dir)/\(lang)-solved.png")
        }
    }

    /// Real key events through the window, then what the core heard.
    private static func playByHand(_ app: AppState, _ dir: String) async {
        guard let window = NSApp.windows.first(where: { $0.isVisible && $0.attachedSheet == nil }) else { return }
        NSApp.activate()
        window.makeKeyAndOrderFront(nil)
        try? await Task.sleep(for: .seconds(1))
        func key(_ text: String, _ code: UInt16) async {
            for type in [NSEvent.EventType.keyDown, .keyUp] {
                if let event = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
                                                windowNumber: window.windowNumber, context: nil, characters: text,
                                                charactersIgnoringModifiers: text, isARepeat: false, keyCode: code) { NSApp.postEvent(event, atStart: false) }
            }
            try? await Task.sleep(for: .seconds(0.25))
        }
        let right = String(UnicodeScalar(NSRightArrowFunctionKey)!), down = String(UnicodeScalar(NSDownArrowFunctionKey)!)
        // The same four keys under a Latin and under a Russian layout.
        let latin: [(String, UInt16)] = [("a", 0), ("i", 34), ("e", 14), ("o", 31)]
        let russian: [(String, UInt16)] = [("ф", 0), ("ш", 34), ("у", 14), ("щ", 31)]
        for (kind, keys) in [("crossword", latin), ("crossword", russian), ("cipher", latin), ("cipher", russian),
                             ("anagram", latin), ("anagram", russian), ("boat", latin)] {
            _ = try? await Engine.gameStart("free:\(kind)", again: true, lang: "en")
            app.open(.games)
            app.openGame("free:\(kind)")
            try? await Task.sleep(for: .seconds(1.5))
            if kind == "boat" {
                await key(right, 124)
                await key(down, 125)
            } else {
                for (letter, code) in keys { await key(letter, code) }
            }
            capture("\(dir)/hand-\(kind).png")
            guard let after = try? await Engine.gameStart("free:\(kind)", lang: "en") else { continue }
            print("hand", kind, keys[0].0, after.crossword.map { $0.cells.compactMap(\.letter).joined() } ?? "",
                  after.cipher.map { $0.codes.filter { !$0.fixed }.compactMap(\.letter).joined() } ?? "",
                  after.anagram.map { "\($0.placed)" } ?? "", after.boat.map { "\($0.moves) moves" } ?? "")
        }
    }

    private static func sail(_ slot: String, _ lang: String) async {
        guard let hint = try? await Engine.gamePlay(slot, "hint", nil, lang), let heading = hint.boat?.heading else { return }
        _ = try? await Engine.gamePlay(slot, "go", heading, lang)
    }

    private static func find(_ slot: String, _ board: SearchBoard, _ clue: Int, _ lang: String) async {
        let length = board.clues[clue].length
        for at in board.letters.indices where board.letters[at] == board.clues[clue].first {
            for dr in -1...1 {
                for dc in -1...1 where (dr, dc) != (0, 0) {
                    let (r, c) = (at / board.side + dr * (length - 1), at % board.side + dc * (length - 1))
                    guard (0..<board.side).contains(r), (0..<board.side).contains(c) else { continue }
                    let said = try? await Engine.gamePlay(slot, "pick", ["from": at, "to": r * board.side + c], lang)
                    if said?.words[clue] != nil { return }
                }
            }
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
    private static func capturePanes(
        _ app: AppState, _ path: String,
        pattern: String = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon ?"
    ) async {
        app.rail.recall(tab: .words, value: "sun", lang: app.lang)
        app.rail.recall(tab: .complete, value: pattern, lang: app.lang)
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
