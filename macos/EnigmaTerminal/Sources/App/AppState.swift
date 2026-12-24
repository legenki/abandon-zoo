import AppKit
import Combine
import SwiftUI

/// A page pushed on top of a panel: a case file, or one employer's contracts.
enum Route: Hashable {
    case caseFile(Int)
    case client(String)
    case game(String)
}

/// Something another page asked a panel to do on arrival — RECALL from the
/// journal, "Query balance" from a derivation table, a candidate from the rail.
struct Handoff: Equatable {
    let panel: Panel
    let value: String
    var masked = false
    let stamp = UUID()
}

/// What piled up while the app was closed.
struct Digest: Identifiable {
    let id = UUID()
    let missed: Int
    let beats: [Beat]
}

/// Something to read whole, on paper, over whatever page is open.
enum ReadingSheet: Identifiable {
    case paper(PaperView)
    case letter(Beat)

    var id: String {
        switch self {
        case .paper(let view): return "paper-\(view.id)"
        case .letter(let beat): return "letter-\(beat.id)"
        }
    }
}

/// The two things a newcomer is offered, one after the other in one sheet.
enum GuidePage {
    case film, training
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
    private static let notifyKey = "enigma-terminal/mac/notify"

    @Published var panel: Panel = .desk
    /// Each page's own navigation path. Kept apart so that a page's stack,
    /// torn down on a switch, can only ever reset its own entry.
    @Published var paths: [Panel: [Route]] = [:]

    /// The path of the page on screen.
    var path: [Route] {
        get { paths[panel] ?? [] }
        set { paths[panel] = newValue }
    }

    /// Back one level from a pushed case or client.
    func back() {
        guard !path.isEmpty else { return }
        path.removeLast()
    }
    @Published var showRail: Bool {
        didSet { UserDefaults.standard.set(showRail, forKey: Self.railKey) }
    }
    @Published var lang: String {
        didSet {
            guard lang != oldValue else { return }
            UserDefaults.standard.set(lang, forKey: Self.langKey)
            Task {
                await loadLexicon()
                await refreshDesk()
                await retellRecap()
            }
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
    /// Windows lit a moment ago, while the toolbar still says so.
    @Published private(set) var gained: Int?
    /// Words found in the case on screen, for the way back out of it.
    @Published var found: Int?
    private var deskRead = false
    private var gainedTask: Task<Void, Never>?
    /// Bumped whenever the core says progress or the journal changed.
    @Published private(set) var revision = 0
    @Published var handoff: Handoff?
    /// Who the line opens on.
    @Published var lineWho: String?
    /// The one message a block brought, until it is read or fades.
    @Published var banner: Beat?
    @Published var digest: Digest?
    @Published var sheet: ReadingSheet?
    /// The film or the training folder, while one of them is open.
    @Published var guide: GuidePage?
    /// Bumped when a mark is put away, so the next one can come.
    @Published private(set) var marksRead = 0
    @Published var notifyOn: Bool {
        didSet {
            guard notifyOn != oldValue else { return }
            UserDefaults.standard.set(notifyOn, forKey: Self.notifyKey)
            if notifyOn { Task { await askToNotify() } }
        }
    }
    @Published private(set) var notifyDenied = false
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
    let city = CityModel()

    private var ticker: AnyCancellable?
    /// Three things from before a break, until the player has read them.
    @Published var recap: [PastEvent] = []
    private var started = false

    init() {
        let defaults = UserDefaults.standard
        let preferred = Locale.preferredLanguages
            .map { String($0.prefix(2)).lowercased() }
            .first { Panel.languages.contains($0) } ?? "en"
        let lang = defaults.string(forKey: Self.langKey) ?? preferred
        self.lang = Panel.languages.contains(lang) ? lang : "en"
        let mode = DaylightMode(rawValue: defaults.string(forKey: Self.lightKey) ?? "live") ?? .live
        self.daylight = mode
        self.soundOn = defaults.string(forKey: Self.soundKey) != "off"
        self.showRail = defaults.object(forKey: Self.railKey) as? Bool ?? false
        self.notifyOn = defaults.bool(forKey: Self.notifyKey)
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
        if await Engine.filmWanted() { guide = .film }
        await Engine.startClock()
        let contracts = await Engine.loadContracts()
        // tools/check_macos_launch.sh waits for this line.
        NSLog("[app] core %@ up, %d contracts", meta?.version ?? "?", contracts)
        await refreshDesk()
        Wits.warm(lang)
        recap = await Scenes.previously(lang)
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

    /// The same three things, in the language just chosen.
    private func retellRecap() async {
        let kept = Set(recap.map(\.id))
        guard !kept.isEmpty, let events = try? await Engine.previously(lang) else { return }
        recap = events.filter { kept.contains($0.id) }.reversed()
    }

    func refreshDesk() async {
        guard let next = try? await Engine.desk(lang), next != desk else { return }
        // Old cases counted at launch are not news; a case closed just now is.
        let more = next.score.windows - desk.score.windows
        if deskRead && more > 0 && next.contractsLoaded == desk.contractsLoaded { celebrate(more) }
        desk = next
        deskRead = true
    }

    /// Say how many windows a case lit, for a moment.
    private func celebrate(_ windows: Int) {
        gained = windows
        gainedTask?.cancel()
        gainedTask = Task {
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { gained = nil }
        }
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
        case "beat":
            guard let event = try? decoder.decode(BeatEvent.self, from: data) else { return }
            Task { await arrive(event) }
        case "changed":
            if let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
               let next = object["lang"] as? String, next != lang, Panel.languages.contains(next) {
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

    // MARK: - What a block brings

    private func arrive(_ event: BeatEvent) async {
        guard let beats = try? await Engine.beats(event.ids, lang), let first = beats.first else { return }
        revision += 1
        await refreshDesk()
        // One sheet at a time: what a block brings waits in the corner.
        if guide != nil {
            banner = first
            return
        }
        if event.missed > 1 {
            digest = Digest(missed: event.missed, beats: beats)
            return
        }
        if !NSApp.isActive {
            if notifyOn { await Notifier.shared.post(first) }
        }
        // News too long for a banner is put on the desk whole, unless the
        // player is already reading something.
        if !first.letter.isEmpty && sheet == nil {
            sheet = .letter(first)
        } else {
            banner = first
        }
    }

    private func askToNotify() async {
        let granted = await Notifier.shared.ask()
        notifyDenied = !granted
        if !granted { notifyOn = false }
    }

    /// Open whoever a message is from.
    func answer(_ beat: Beat) {
        if banner?.id == beat.id { banner = nil }
        if beat.who == "folder" { open(.acta) } else { openLine(beat.who) }
    }

    func openLine(_ who: String?) {
        lineWho = who
        open(.line)
    }

    func read(_ paper: String) {
        Task {
            if let view = try? await Engine.paper(paper, lang) { sheet = .paper(view) }
        }
    }

    /// One of the desk's three moves.
    func perform(_ move: Move) {
        switch move.kind {
        case "read": read(move.target)
        case "ask": openLine(move.target)
        case "walk":
            if let id = Int(move.target) { walk(id) }
        case "send":
            Task {
                _ = try? await Engine.actaSend(move.target, lang)
                openLine("lalo")
            }
        default:
            if let id = Int(move.target) { openCase(id) }
        }
    }

    // MARK: - The way in

    /// A word on one of its buttons.
    func say(guide key: String) -> String { lexicon.guide[key] ?? key }

    /// Whether there is still a first case to send somebody to.
    var firstOpen: Bool { desk.campaignClosed == 0 }

    /// Close the film or the training folder, and open the first case if asked.
    func leaveGuide(toCase: Bool = false) {
        Task { await Engine.filmDone() }
        guide = nil
        if toCase { openCase(1) }
    }

    func putAway(_ mark: Mark) {
        Task {
            await Engine.markSeen(mark.id)
            marksRead += 1
        }
    }

    /// Where a mark points, when that is not where it stands.
    func follow(_ mark: Mark) {
        putAway(mark)
        switch mark.go {
        case "words":
            showRail = true
            rail.recall(tab: .words, value: "", lang: lang)
        case "acta":
            open(.acta)
        default:
            break
        }
    }

    func markAgain() {
        Task {
            await Engine.marksAgain()
            marksRead += 1
            await refreshDesk()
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
    func chrome(_ key: String, _ fields: [String: String]) -> String { Chrome.fill(key, lang, fields) }

    // MARK: - Navigation

    func open(_ panel: Panel) {
        paths[panel] = []
        self.panel = panel
    }

    /// Switch page and push onto it, in one step.
    func show(_ panel: Panel, _ routes: [Route]) {
        paths[panel] = routes
        self.panel = panel
    }

    /// A case file, pushed on the page that asked for it.
    func openCase(_ id: Int) {
        if [.cases, .board, .archive].contains(panel) {
            path.append(.caseFile(id))
        } else {
            show(.cases, [.caseFile(id)])
        }
    }

    /// Take a case out onto the map.
    func walk(_ id: Int) {
        Task {
            await city.walk(id, lang)
            open(.city)
        }
    }

    /// A puzzle, by where it is kept; `new` deals another of that many words.
    func openGame(_ slot: String, new count: Int? = nil) {
        Task {
            if let count { _ = try? await Engine.gameStart(slot, count: count, again: true, lang: lang) }
            show(.games, [.game(slot)])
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

    /// `964 238`, as the web sets a height. Built once: it is read every second.
    private static let grouping: NumberFormatter = {
        let formatter = NumberFormatter()
        formatter.numberStyle = .decimal
        formatter.groupingSeparator = " "
        formatter.usesGroupingSeparator = true
        return formatter
    }()

    static func group(_ value: Int) -> String {
        grouping.string(from: NSNumber(value: value)) ?? String(value)
    }
}
