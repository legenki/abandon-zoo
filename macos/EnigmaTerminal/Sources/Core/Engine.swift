import Foundation

/// Typed calls into the game core.
///
/// Each method is one `EnigmaBridge` function. Arguments cross as JSON and the
/// answer comes back decoded; nothing here decides anything about the game.
@MainActor
enum Engine {
    private static let host = EngineHost.shared
    private static let decoder = JSONDecoder()

    static func get<T: Decodable>(_ name: String, _ args: Any...) async throws -> T {
        let data = try await host.call(name, args)
        return try decoder.decode(T.self, from: data)
    }

    static func run(_ name: String, _ args: Any...) async {
        _ = try? await host.call(name, args)
    }

    // MARK: Chrome

    static func meta() async throws -> EngineMeta { try await get("meta") }
    static func lexicon(_ lang: String) async throws -> Lexicon { try await get("dictionary", lang) }
    static func desk(_ lang: String) async throws -> Desk { try await get("desk", lang) }
    static func city(_ lang: String) async throws -> CityState { try await get("city", lang) }
    /// How many the board holds; none when its file is missing.
    @discardableResult
    static func loadContracts() async -> Int { (try? await get("contracts")) ?? 0 }
    static func startClock() async { await run("startClock") }

    // MARK: The way in

    static func filmWanted() async -> Bool { (try? await get("filmWanted")) ?? false }
    static func film(_ lang: String) async throws -> Film { try await get("film", lang) }
    static func filmDone() async { await run("filmDone") }
    static func training(afresh: Bool, _ lang: String) async throws -> Lesson { try await get("training", afresh, lang) }
    static func trainingDo(_ action: String, _ value: String, _ lang: String) async throws -> Lesson {
        try await get("trainingDo", action, value, lang)
    }
    static func mark(_ place: String, _ page: [String: Any], _ lang: String) async -> Mark? {
        try? await get("mark", place, page, lang)
    }
    static func markSeen(_ id: String) async { await run("markSeen", id) }
    static func marksAgain() async { await run("marksAgain") }

    // MARK: The desk and the line

    static func today(_ lang: String) async throws -> Today { try await get("today", lang) }
    static func line(_ who: String?, _ lang: String) async throws -> LineModel {
        try await get("line", who ?? "", lang)
    }
    static func paper(_ id: String, _ lang: String) async throws -> PaperView? { try await get("paper", id, lang) }
    static func beats(_ ids: [Int], _ lang: String) async throws -> [Beat] { try await get("beats", ids, lang) }
    static func readBeats() async { await run("readBeats") }
    static func inWordlist(_ words: [String]) async -> [Bool] { (try? await get("inWordlist", words)) ?? [] }
    static func caseDraft(_ id: Int, _ words: [String]) async -> Int? { try? await get("caseDraft", id, words) }

    // MARK: The puzzles

    static func games(_ lang: String) async throws -> GameLobby { try await get("games", lang) }
    static func gameStart(_ slot: String, count: Int = 12, again: Bool = false, lang: String) async throws -> GameView? {
        try await get("gameStart", slot, count, again, lang)
    }
    static func gamePlay(_ slot: String, _ action: String, _ value: Any?, _ lang: String) async throws -> GameView? {
        try await get("gamePlay", slot, action, value ?? NSNull(), lang)
    }
    static func favour(_ what: String, _ lang: String) async throws -> GameLobby { try await get("favour", what, lang) }

    // MARK: Cases

    static func caseList(_ lang: String) async throws -> CaseList { try await get("caseList", lang) }
    static func dropCase(_ id: Int) async { await run("dropCase", id) }
    static func board(_ lang: String) async throws -> Board { try await get("board", lang) }
    static func clientBoard(_ slug: String, _ lang: String) async throws -> ClientBoard {
        try await get("clientBoard", slug, lang)
    }
    static func openCase(_ id: Int, _ lang: String) async throws -> CaseDetail { try await get("openCase", id, lang) }
    static func useHint(_ id: Int, _ lang: String) async throws -> Hints { try await get("useHint", id, lang) }
    static func submitCase(_ id: Int, _ phrase: String, _ lang: String) async throws -> SubmitResult {
        try await get("submitCase", id, phrase, lang)
    }

    // MARK: A case walked on the map

    static func trail(_ id: Int, _ lang: String) async throws -> Trail? { try await get("trail", id, lang) }
    static func trailWalk(_ id: Int, _ lang: String) async throws -> Trail? { try await get("trailWalk", id, lang) }
    static func trailLeave() async { await run("trailWalk", NSNull()) }
    static func trailKnock(_ id: Int, _ stop: Int, _ place: Int, _ lang: String) async throws -> Knock {
        try await get("trailKnock", id, stop, place, lang)
    }
    static func trailPut(_ id: Int, _ stop: Int, _ place: Int?, _ lang: String) async throws -> Trail? {
        try await get("trailPut", id, stop, place ?? NSNull(), lang)
    }
    static func trailAsk(_ id: Int, _ stop: Int, _ street: Int, _ lang: String) async throws -> StreetAsked {
        try await get("trailAsk", id, stop, street, lang)
    }

    // MARK: Keys

    static func decrypt(_ phrase: String, _ lang: String) async throws -> DecryptResult {
        try await get("decrypt", phrase, lang)
    }
    static func passphrase(_ phrase: String, _ word: String, _ lang: String) async throws -> PassphraseResult {
        try await get("passphrase", phrase, word, lang)
    }
    static func passphraseWanted() async -> Bool { (try? await get("passphraseWanted")) ?? false }
    static func fromEntropy(_ hex: String) async throws -> EntropyResult { try await get("fromEntropy", hex) }
    static func random(_ count: Int, _ lang: String) async throws -> RandomResult { try await get("random", count, lang) }
    static func currentWallet() async -> Wallet? { try? await get("currentWallet") }

    // MARK: Chain

    static func providers() async throws -> [ChainProvider] { try await get("providers") }
    static func setProvider(_ key: String) async throws -> [ChainProvider] { try await get("setProvider", key) }
    static func ledgerRead(_ address: String, _ lang: String) async throws -> LedgerResult {
        try await get("ledgerRead", address, lang)
    }
    static func ledgerMore(_ lang: String) async throws -> LedgerPage { try await get("ledgerMore", lang) }
    static func explorerTip(_ lang: String) async throws -> BlockView { try await get("explorerTip", lang) }
    static func explorerPool(_ lang: String) async throws -> PoolView { try await get("explorerPool", lang) }
    static func explorerPow(_ lang: String) async throws -> PowView { try await get("explorerPow", lang) }
    static func explorerLookup(_ query: String, _ lang: String) async throws -> LookupResult {
        try await get("explorerLookup", query, lang)
    }

    // MARK: Search

    static func archive(_ query: String, _ lang: String) async throws -> ArchiveResults {
        try await get("archive", query, lang)
    }
    static func words(_ query: String, _ lang: String) async throws -> WordsResult { try await get("words", query, lang) }
    static func complete(_ pattern: String, _ lang: String) async throws -> CompleteResult {
        try await get("complete", pattern, lang)
    }

    // MARK: Nameforge

    static func forgeEstimate(_ name: String, _ anyCase: Bool, _ lang: String) async throws -> ForgeEstimate {
        try await get("forgeEstimate", name, anyCase, lang)
    }
    static func forgeStart(_ name: String, _ anyCase: Bool, _ lang: String) async throws -> ForgeStatus {
        try await get("forgeStart", name, anyCase, lang)
    }
    static func forgeStop(_ lang: String) async throws -> ForgeStatus { try await get("forgeStop", lang) }
    static func forgeStatus(_ lang: String) async throws -> ForgeStatus { try await get("forgeStatus", lang) }

    // MARK: Journal

    static func journal(_ filter: String, _ lang: String) async throws -> JournalModel {
        try await get("journal", filter, lang)
    }
    static func journalPin(_ id: Int) async { await run("journalPin", id) }
    static func journalRemove(_ id: Int) async { await run("journalRemove", id) }
    static func journalClear(keepPinned: Bool) async { await run("journalClear", keepPinned) }
    static func journalText(_ lang: String) async throws -> String { try await get("journalText", lang) }

    // MARK: Acta

    static func acta(_ lang: String) async throws -> ActaModel { try await get("acta", lang) }
    static func actaBook(_ query: String, _ lang: String) async throws -> Notice? { try await get("actaBook", query, lang) }
    private static func payload(_ rows: [Int: ActaDraft]) -> [String: Any] {
        var payload: [String: Any] = [:]
        for (id, row) in rows {
            payload[String(id)] = ["employer": row.employer, "form": row.form, "member": row.member, "year": row.year]
        }
        return payload
    }
    private static func payload(_ rows: [String: RetiroDraft]) -> [String: Any] {
        rows.mapValues { ["who": $0.who, "paper": $0.paper, "movement": $0.movement] }
    }
    /// Keep what is written on a sheet, so that leaving the page loses nothing.
    static func actaKeep(_ rows: [Int: ActaDraft], _ retiro: [String: RetiroDraft]) async {
        await run("actaKeep", payload(rows), payload(retiro))
    }
    static func actaFile(_ rows: [Int: ActaDraft], payFavour: Bool, _ lang: String) async throws -> ActaFileResult {
        try await get("actaFile", payload(rows), payFavour, lang)
    }
    static func actaAccuse(_ who: String, _ paper: String, _ line: String, _ lang: String) async throws -> ActaAccusation {
        try await get("actaAccuse", who, paper, line, lang)
    }

    static func actaRetiro(_ rows: [String: RetiroDraft], payFavour: Bool, _ lang: String) async throws -> ActaFileResult {
        try await get("actaRetiro", payload(rows), payFavour, lang)
    }

    static func actaDecide(_ id: String, _ lang: String) async throws -> ActaFinale { try await get("actaDecide", id, lang) }

    static func actaHint(_ lang: String) async throws -> ActaHints { try await get("actaHint", lang) }
    /// `said` is the sentence `word` was taken from; a nil word finds nothing.
    static func actaAsk(_ who: String, _ word: String?, _ lang: String, said: String?) async throws -> [Notice] {
        try await get("actaAsk", who, word ?? "", lang, said ?? "")
    }
    static func hear(_ who: String, _ text: String, _ lang: String) async throws -> Heard {
        try await get("hear", who, text, lang)
    }
    static func lineAside(_ who: String, _ said: String, _ kind: String) async { await run("lineAside", who, said, kind) }
    /// The approach, when the words alone give it away.
    static func chatHear(_ said: String) async -> String? { try? await get("chatHear", said) }
    static func chatSay(_ who: String, _ topic: String, _ said: String) async { await run("chatSay", who, topic, said) }
    static func doorHear(_ said: String) async -> String? { try? await get("doorHear", said) }
    static func doorSay(_ tactic: String, _ said: String) async { await run("doorSay", tactic, said) }
    static func actaRead(_ text: String, _ lang: String) async throws -> Finding { try await get("actaRead", text, lang) }
    static func trainee(_ lang: String) async throws -> Trainee { try await get("trainee", lang) }
    static func traineeRead(_ note: Int, _ idea: String?, _ lang: String) async throws -> Trainee {
        try await get("traineeRead", note, idea ?? "", lang)
    }
    static func previously(_ lang: String) async throws -> [PastEvent] { try await get("previously", lang) }
    static func actaCite(_ who: String, _ paper: String, _ lang: String) async throws -> [Notice] {
        try await get("actaCite", who, paper, lang)
    }
    static func actaSend(_ id: String, _ lang: String) async throws -> ActaErrands { try await get("actaSend", id, lang) }
    static func actaPayNow(_ lang: String) async throws -> ActaErrands { try await get("actaPayNow", lang) }
    static func actaCheck(_ lang: String) async throws -> ActaErrands { try await get("actaCheck", lang) }
    static func actaNote(_ text: String, _ lang: String) async throws -> [String] { try await get("actaNote", text, lang) }

    // MARK: Terminal

    static func termBoot(_ lang: String) async { await run("termBoot", lang) }
    static func termRun(_ line: String, _ lang: String) async { await run("termRun", line, lang) }
}
