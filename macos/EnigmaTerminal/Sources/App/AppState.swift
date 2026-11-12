import Combine
import SwiftUI

/// A page pushed on top of a panel: a case file, or one employer's contracts.
enum Route: Hashable {
    case caseFile(Int)
    case client(String)
}

/// Something another page asked a panel to do on arrival — RECALL from the
/// journal, "Query balance" from a derivation table, a candidate from the rail.
struct Handoff: Equatable {
    let panel: Panel
    let value: String
    var masked = false
    let stamp = UUID()
}

/// The shell's state: where the player is, the language and light they chose,
/// the chain's clock, and the per-panel models that keep a half-typed phrase
/// alive across a trip to another page — as the web build caches its panels.
@MainActor
final class AppState: ObservableObject {
    // Same storage keys as the web build, so the two read one another's habits.
    private static let langKey = "enigma-terminal/lang/v1"
    private static let lightKey = "enigma-terminal/light/v1"
    private static let soundKey = "enigma-terminal/sound/v1"
    private static let railKey = "enigma-terminal/mac/rail"

    @Published var panel: Panel = .terminal
    @Published var path: [Route] = []
    @Published var showRail: Bool {
        didSet { UserDefaults.standard.set(showRail, forKey: Self.railKey) }
    }
    @Published var lang: String {
        didSet {
            guard lang != oldValue else { return }
            UserDefaults.standard.set(lang, forKey: Self.langKey)
            Task { await loadLexicon() }
        }
    }
    @Published var daylight: DaylightMode {
        didSet {
            UserDefaults.standard.set(daylight.rawValue, forKey: Self.lightKey)
            repaint(animated: true)
        }
    }
    @Published var soundOn: Bool {
        didSet {
            UserDefaults.standard.set(soundOn ? "on" : "off", forKey: Self.soundKey)
            if soundOn { Chime.shared.play() }
        }
    }
    @Published private(set) var palette: Palette
    @Published private(set) var lexicon: Lexicon = .empty
    @Published private(set) var meta: EngineMeta?
    @Published private(set) var desk: Desk = .empty
    /// Bumped whenever the core says progress or the journal changed.
    @Published private(set) var revision = 0
    @Published var handoff: Handoff?
    @Published private(set) var engineFailure: String?

    let clock = ChainClock()
    let terminal = TerminalModel()
    let decrypt = DecryptModel()
    let ledger = LedgerModel()
    let explorer = ExplorerModel()
    let archive = ArchiveModel()
    let random = RandomModel()
    let forge = ForgeModel()
    let rail = RailModel()

    private var ticker: AnyCancellable?
    private var started = false

    init() {
        let defaults = UserDefaults.standard
        let preferred = Locale.preferredLanguages
            .map { String($0.prefix(2)).lowercased() }
            .first { ["en", "ru", "es", "pt"].contains($0) } ?? "en"
        let lang = defaults.string(forKey: Self.langKey) ?? preferred
        self.lang = ["en", "ru", "es", "pt"].contains(lang) ? lang : "en"
        let mode = DaylightMode(rawValue: defaults.string(forKey: Self.lightKey) ?? "live") ?? .live
        self.daylight = mode
        self.soundOn = defaults.string(forKey: Self.soundKey) != "off"
        self.showRail = defaults.object(forKey: Self.railKey) as? Bool ?? true
        self.palette = Palette.current(mode)
    }

    // MARK: - Start-up

    func start() async {
        guard !started else { return }
        started = true
        EngineHost.shared.setListener { [weak self] channel, data in
            self?.receive(channel, data)
        }
        if let failure = EngineHost.shared.failure {
            engineFailure = failure
            return
        }
        meta = try? await Engine.meta()
        await loadLexicon()
        await refreshDesk()
        await Engine.startClock()
        await Engine.loadContracts()
        await refreshDesk()
        // LIVE walks the palette along the hour, as the web build does.
        ticker = Timer.publish(every: 30, on: .main, in: .common)
            .autoconnect()
            .sink { [weak self] _ in self?.repaint(animated: true) }
    }

    private func loadLexicon() async {
        do {
            lexicon = try await Engine.lexicon(lang)
            revision += 1
        } catch {
            engineFailure = error.localizedDescription
        }
    }

    func refreshDesk() async {
        if let next = try? await Engine.desk(), next != desk { desk = next }
    }

    private func repaint(animated: Bool) {
        let next = Palette.current(daylight)
        guard next != palette else { return }
        if animated {
            withAnimation(.easeInOut(duration: 1.2)) { palette = next }
        } else {
            palette = next
        }
    }

    // MARK: - Engine events

    private func receive(_ channel: String, _ data: Data) {
        let decoder = JSONDecoder()
        switch channel {
        case "term":
            if let event = try? decoder.decode(TermEvent.self, from: data) { terminal.apply(event) }
        case "block":
            guard let event = try? decoder.decode(BlockEvent.self, from: data) else { return }
            clock.update(height: event.height, timestamp: event.timestamp)
            if event.changed {
                if soundOn { Chime.shared.play() }
                revision += 1
            }
            Task { await refreshDesk() }
        case "changed":
            if let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let next = object["lang"] as? String, next != lang, ["en", "ru", "es", "pt"].contains(next) {
                lang = next
            }
            revision += 1
            Task { await refreshDesk() }
        case "forge":
            Task { await forge.poll(lang: lang) }
        default:
            break
        }
    }

    // MARK: - Strings

    /// GUI copy from the web dictionary, with the Mac's own wording where the
    /// web's mentions a browser.
    func t(_ key: String) -> String {
        Chrome.override(key, lang) ?? lexicon.gui[key] ?? key
    }

    func tf(_ key: String, _ fields: [String: String]) -> String {
        fields.reduce(t(key)) { text, field in text.replacingOccurrences(of: "{\(field.key)}", with: field.value) }
    }

    /// Story copy (the Acta's labels and replies).
    func say(_ key: String, _ fields: [String: String] = [:]) -> String {
        let base = lexicon.story[key] ?? key
        return fields.reduce(base) { text, field in text.replacingOccurrences(of: "{\(field.key)}", with: field.value) }
    }

    func chrome(_ key: String) -> String { Chrome.text(key, lang) }

    // MARK: - Navigation

    func open(_ panel: Panel) {
        path = []
        self.panel = panel
    }

    /// Switch page and push onto it. The push waits a beat: a stack whose
    /// root is being replaced in the same transaction drops the new path.
    func show(_ panel: Panel, _ routes: [Route]) {
        guard panel != self.panel else {
            path = routes
            return
        }
        open(panel)
        guard !routes.isEmpty else { return }
        Task { @MainActor in
            try? await Task.sleep(for: .milliseconds(40))
            self.path = routes
        }
    }

    /// A case file, pushed on the page that asked for it.
    func openCase(_ id: Int) {
        if [.cases, .board, .archive].contains(panel) {
            path.append(.caseFile(id))
        } else {
            show(.cases, [.caseFile(id)])
        }
    }

    /// Where RECALL lands — the routing app.js's `recall` does.
    func recall(_ target: RecallTarget) {
        switch target.panel {
        case "cases":
            show(.cases, target.caseId.map { [.caseFile($0)] } ?? [])
        case "acta":
            open(.acta)
        case "decrypt":
            open(.decrypt)
            handoff = Handoff(panel: .decrypt, value: target.value ?? "", masked: target.masked == true)
        case "ledger":
            open(.ledger)
            handoff = Handoff(panel: .ledger, value: target.value ?? "")
        case "archive":
            open(.archive)
            handoff = Handoff(panel: .archive, value: target.value ?? "")
        case "forge":
            open(.forge)
            handoff = Handoff(panel: .forge, value: target.value ?? "")
        case "words", "complete":
            showRail = true
            rail.recall(tab: target.panel == "words" ? .words : .complete, value: target.value ?? "", lang: lang)
        default:
            break
        }
    }

    /// "Query balance" beside a derived address.
    func queryBalance(_ address: String) {
        open(.ledger)
        handoff = Handoff(panel: .ledger, value: address)
    }

    /// Answer a handoff meant for `panel`, once.
    func take(_ panel: Panel) -> Handoff? {
        guard let handoff, handoff.panel == panel else { return nil }
        self.handoff = nil
        return handoff
    }
}

/// The chain's clock: the last block and how long the chain has been quiet.
@MainActor
final class ChainClock: ObservableObject {
    @Published private(set) var height: Int?
    @Published private(set) var timestamp: Int?
    @Published private(set) var now = Date()
    @Published private(set) var landed = Date.distantPast
    private var ticker: AnyCancellable?

    init() {
        ticker = Timer.publish(every: 1, on: .main, in: .common)
            .autoconnect()
            .sink { [weak self] date in self?.now = date }
    }

    func update(height: Int, timestamp: Int) {
        if self.height != nil && self.height != height { landed = Date() }
        self.height = height
        self.timestamp = timestamp
    }

    /// Seconds since the block was mined.
    var age: Int? {
        guard let timestamp else { return nil }
        return max(0, Int(now.timeIntervalSince1970) - timestamp)
    }

    var ageText: String {
        guard let age else { return "—" }
        let hours = age / 3600
        let minutes = (age % 3600) / 60
        let seconds = age % 60
        return hours > 0
            ? String(format: "%d:%02d:%02d", hours, minutes, seconds)
            : String(format: "%d:%02d", minutes, seconds)
    }

    var heightText: String {
        guard let height else { return "—" }
        return Self.group(height)
    }

    static func group(_ value: Int) -> String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.groupingSeparator = " "
        formatter.usesGroupingSeparator = true
        return formatter.string(from: NSNumber(value: value)) ?? String(value)
    }
}
