import Foundation

// The shapes Bridge/bridge.js hands back. Field names follow the JSON exactly;
// each struct is one function's answer, so a view decodes what it draws and
// nothing else.

/// A callout: the `notice(kind, title, ...lines)` every web panel uses.
struct Notice: Codable, Hashable, Identifiable {
    let kind: String
    let title: String
    let lines: [String]
    var id: String { kind + title + lines.joined(separator: "\n") }
}

/// `[label, value]` pairs, the web's `kv()` rows.
typealias Pairs = [[String]]

// MARK: - Chrome

struct Lexicon: Codable {
    let lang: String
    let gui: [String: String]
    let story: [String: String]
    let tools: [String: ToolLabel]
    let about: [String]
    /// The words on the film's and the training folder's buttons.
    let guide: [String: String]

    static let empty = Lexicon(lang: "en", gui: [:], story: [:], tools: [:], about: [], guide: [:])
}

struct ToolLabel: Codable, Hashable {
    let glyph: String
    let label: String
}

struct EngineMeta: Codable {
    let version: String
    let `operator`: String
    let client: String
    let seal: String
    let langs: [String]
    let endonyms: [String: String]
    let names: [String: String]
}

struct Desk: Codable, Equatable {
    let closed: Int
    let total: Int
    let percent: Int
    let campaignClosed: Int
    let campaignTotal: Int
    let log: Int
    let node: String
    let `operator`: String
    let contractsLoaded: Bool
    let tip: Int?
    let unread: Int
    let papers: Int
    let water: Water
    let score: Score
    let ahead: Ahead
    /// The pages to go by until a first case is closed; none once it is.
    let leading: [String]

    /// Whether a page is dimmed for now. It opens all the same.
    func quiet(_ panel: Panel) -> Bool { !leading.isEmpty && !leading.contains(panel.rawValue) }

    static let empty = Desk(closed: 0, total: 8, percent: 0, campaignClosed: 0, campaignTotal: 8,
                            log: 0, node: "—", operator: "—", contractsLoaded: false, tip: nil,
                            unread: 0, papers: 0, water: Water(cm: 0, share: 0), score: .empty, ahead: Ahead(courier: nil, sinking: nil), leading: [])
}

// MARK: - The way in

/// Six pages, each with one thing on a small stage, the same the web build has.
struct Film: Codable {
    let width: Double
    let height: Double
    let frames: [Frame]

    struct Frame: Codable, Identifiable {
        let id: String
        let seconds: Double
        let title: String
        let caption: String
        let shapes: [Shape]
    }

    /// What docs/js/onboarding.js says a shape may be; most have half of it.
    struct Shape: Codable {
        let k: String
        let fx: String?
        let x: Double?
        let y: Double?
        let w: Double?
        let h: Double?
        let r: Double?
        let at: Double?
        let dur: Double?
        let out: Double?
        let pen: Double?
        let size: Double?
        let text: String?
        let font: String?
        let align: String?
        let color: String?
        let fill: String?
        let line: String?
        let bold: Bool?
        let lift: Bool?
        let alpha: Double?
        let curve: [[Double]]?
    }
}

/// The training folder at one step: what is on the table and what was replied.
struct Lesson: Codable {
    struct Word: Codable, Hashable {
        let word: String
        let hit: Bool
    }
    struct Folder: Codable, Identifiable {
        let id: String
        let name: String
        let words: [Word]
    }
    struct Line: Codable, Identifiable {
        let id: String
        let text: String
        let pen: Bool
    }
    struct Sheet: Codable {
        let title: String
        let lines: [Line]
    }
    struct Form: Codable, Identifiable {
        let id: String
        let label: String
    }
    struct Payment: Codable, Identifiable {
        let year: String
        let day: String
        let amount: String
        var id: String { year }
    }
    struct Reply: Codable, Equatable {
        let kind: String
        let text: String
    }

    let step: String
    let index: Int
    let total: Int
    let pencil: String
    let reply: Reply?
    let shape: String
    let clue: String
    let wallets: [Folder]
    let paper: Sheet?
    let forms: [Form]
    let form: String
    let payments: [Payment]
    let year: String
}

/// A pencil note in the margin; `go` names the place it speaks of.
struct Mark: Codable, Identifiable, Equatable {
    let id: String
    let go: String
    let text: String
}

/// The windows a closed case has lit: one for each word of the BIP-39 list.
struct Score: Codable, Equatable {
    let windows: Int
    let of: Int
    let closed: Int
    /// Closed without a hint.
    let clean: Int
    /// Closed, but the journal no longer has the words.
    let dark: Int
    let favours: Int
    let pocket: Int

    static let empty = Score(windows: 0, of: 2048, closed: 0, clean: 0, dark: 0, favours: 0, pocket: 3)
}

/// What the coming blocks are known to bring.
struct Ahead: Codable, Equatable {
    struct Courier: Codable, Equatable {
        let inBlocks: String
        let hurry: Bool
    }

    struct Sinking: Codable, Equatable {
        let district: String
        let blocks: Int
        let inBlocks: String
        /// Close enough to say so without being asked.
        let near: Bool
    }

    let courier: Courier?
    let sinking: Sinking?
}

/// What the map shows: the lit windows, and whoever keeps each district.
struct CityState: Codable, Equatable {
    /// A window's place on the word list, which is its address.
    struct Window: Codable, Equatable {
        let place: Int
        let word: String
    }

    struct District: Codable, Equatable {
        let slug: String
        let client: String
        let who: String
        let person: String
        let quote: String
        let lit: Int
        let solved: Int
        let total: Int
        let onLine: Bool
        /// Nobody picks up here any more.
        let silent: Bool
        let courier: Ahead.Courier?
        let sinking: Ahead.Sinking?
    }

    /// Somewhere past the eight districts, while the courier is there.
    struct Outside: Codable, Equatable {
        let name: String
        let courier: Ahead.Courier
    }

    /// A case that can be walked on the map, and the client it is for.
    struct Offer: Codable, Equatable, Identifiable {
        let id: Int
        let codename: String
        let client: String
        /// The last line of its brief.
        let brief: String
    }

    /// The case being walked.
    let trail: Int?
    let offers: [Offer]
    let outside: Outside?
    let windows: [Window]
    let districts: [District]
}

/// A phrase as twelve stops across the city.
struct Trail: Codable, Equatable {
    struct Stop: Codable, Equatable {
        /// What the clue gives away: always the district, perhaps no more.
        let district: Int
        let street: Int?
        let house: Int?
        let text: String
        let last: Bool
        /// The window the player settled on.
        var place: Int?
        let crossed: [Int]
        /// Streets Lalo has asked, by their place among the 128.
        let asked: [Int]
        let wrong: [Int]
    }

    struct Scout: Codable, Equatable {
        /// Out for this trail, not for another one.
        let here: Bool
        let stop: Int
        let street: Int
        let inBlocks: String
    }

    let id: Int
    let codename: String
    let state: String
    /// How it began: the case file's opening, for whoever starts on the map.
    let brief: [String]
    /// Eleven words stand, and the last street can be tried.
    let ready: Bool
    var stops: [Stop]
    /// Windows that have been knocked on, with their words.
    let doors: [CityState.Window]
    let dark: [Int]
    let free: Bool
    let scout: Scout?
    let hurry: Bool
}

struct Knock: Codable {
    /// What came of it: word, set, early, dark, wrong or lit.
    let answer: String
    let word: String
    let place: Int
    let result: SubmitResult?
    /// What the way led to, once it is walked.
    let ending: [String]
    let trail: Trail
}

struct StreetAsked: Codable {
    let line: String
    let trail: Trail
}

/// How far the water has come up in the basements.
struct Water: Codable, Equatable {
    let cm: Int
    let share: Double
}

// MARK: - The desk and the line

struct Hero: Codable, Equatable {
    let kind: String
    let kicker: String
    let title: String
    let detail: String
    let caseId: Int?
    let filled: Int
    let slots: Int
}

struct Move: Codable, Hashable, Identifiable {
    let kind: String
    let who: String
    let name: String
    let title: String
    let detail: String
    let target: String
    var id: String { kind + who + target }
}

struct Courier: Codable, Equatable {
    let title: String
    let detail: String
    /// A favour in hand could bring him home sooner.
    let hurry: Bool
}

struct DailyCase: Codable, Equatable {
    let caseId: Int
    let codename: String
    let client: String
    let folder: FolderState
    let taken: Bool
}

struct PaperRef: Codable, Hashable, Identifiable {
    let id: String
    let title: String
}

/// One thing a block brought.
struct Beat: Codable, Hashable, Identifiable {
    let id: Int
    let kind: String
    let who: String
    let name: String
    let lines: [String]
    let letter: [String]
    let papers: [PaperRef]
    let height: Int?
    let read: Bool
    /// The puzzle it brought: open, done or gone.
    let game: String?
}

struct Today: Codable {
    let hero: Hero
    let moves: [Move]
    let courier: Courier?
    let daily: DailyCase?
    let games: GameLobby
    let feed: [Beat]
    let act: Int?
    /// What the radio says tonight; nothing by day.
    let radio: String?
}

/// Something that happened before a break, retold.
struct PastEvent: Codable, Hashable, Identifiable {
    let id: Int
    let text: String
}

struct LinePerson: Codable, Hashable, Identifiable {
    let id: String
    let name: String
    let client: String?
    let place: String?
    let preview: String
    let askable: Bool
    /// The doorman: talked to, never questioned.
    let door: Bool
    /// A client: written to about work, never questioned.
    let chat: Bool
    let silent: Bool
    let unread: Int
    let height: Int?
}

struct LineMessage: Codable, Hashable, Identifiable {
    let id: String
    let me: Bool
    let ask: String?
    /// The word a sentence was taken for.
    let heard: String?
    /// Said in the player's own words.
    let own: Bool
    let cite: String?
    let lines: [String]
    let papers: [PaperRef]
    let word: String?
    let height: Int?
    var note: String? = nil
    var game: String? = nil
}

struct LineWord: Codable, Hashable {
    let word: String
    let asked: Bool
}

struct LinePaper: Codable, Hashable, Identifiable {
    let id: String
    let title: String
    let unread: Bool
    let shown: Bool
}

/// A way to talk to the doorman. `label` is nil for "none of these".
struct LineTactic: Codable, Hashable, Identifiable {
    let id: String
    let about: String
    let label: String?
}

/// What a sentence could be about, and what spelling alone makes of it.
struct Heard: Codable {
    struct Choice: Codable { let word: String; let about: String }
    let kind: String
    let word: String?
    let choices: [Choice]
}

struct LineModel: Codable {
    let open: Bool
    let people: [LinePerson]
    let who: String?
    let messages: [LineMessage]
    let tactics: [LineTactic]
    let words: [LineWord]
    let papers: [LinePaper]
    /// What to show somebody who will not talk yet, or nil.
    let alibi: String?
}

struct PaperView: Codable, Identifiable {
    let id: String
    let title: String
    let lines: [String]
}

struct BeatEvent: Codable {
    let missed: Int
    let ids: [Int]
}

// MARK: - Cases and the board

struct CaseRow: Codable, Hashable, Identifiable {
    let id: Int
    let number: String
    let codename: String
    let client: String?
    let archetype: String?
    let difficulty: Int
    let state: String
    let sigil: String
    let droppable: Bool
    let folder: FolderState
    let filled: Int
    let slots: Int
}

struct CaseList: Codable {
    let campaign: [CaseRow]
    let campaignSolved: Int
    let taken: [CaseRow]
    let takenSolved: Int
}

struct ClientCard: Codable, Identifiable {
    let slug: String
    let name: String
    let kind: String
    let district: String
    let solved: Int
    let total: Int
    let percent: Int
    let sigil: String
    let who: String
    let person: String
    let quote: String
    let acts: [FolderState]
    var id: String { slug }
}

struct Board: Codable {
    let loaded: Bool
    let clients: [ClientCard]
}

struct ClientAct: Codable, Identifiable {
    let act: Int
    let title: String
    let solved: Int
    let total: Int
    let folder: FolderState
    let cases: [CaseRow]
    var id: Int { act }
}

struct ClientBoard: Codable {
    let slug: String
    let name: String
    let kind: String
    let district: String
    let creed: [String]
    let dialect: String
    let sigil: String
    let who: String
    let person: String
    let quote: String
    let onLine: Bool
    let acts: [ClientAct]
}

struct Hints: Codable {
    let shown: [Notice]
    let total: Int
    let more: Bool
}

struct CaseDetail: Codable {
    let id: Int
    let number: String
    let codename: String
    let client: String?
    let difficulty: Int
    let state: String
    let sigil: String
    let title: String
    let kind: String
    let locked: [Int]?
    let brief: [String]
    let evidence: [String]
    let clues: [String]
    let hints: Hints
    let folder: FolderState
    let draft: [String]
    /// Walked on the map: its clues are stops, and trail() has them.
    let trail: Bool
}

// MARK: - Wallets

struct WalletAddress: Codable, Hashable, Identifiable {
    let path: String
    let label: String
    let address: String
    let purpose: Int
    let publicKey: String
    let sigil: String
    var id: String { path }
}

struct Wallet: Codable {
    let mnemonic: String
    let words: [String]
    let sigil: String
    let seed: String
    let fingerprint: String
    let masterXprv: String
    let primary: String
    let wif: String
    let addresses: [WalletAddress]
}

struct SubmitResult: Codable {
    let notices: [Notice]
    let wallet: Wallet?
    let state: String
    /// Windows this very case lit, in the order of its phrase.
    let lit: [Int]
}

struct DecryptResult: Codable {
    let notices: [Notice]
    let entropy: String?
    let wallet: Wallet?
    /// Whether somebody in the story has asked for a word on top of a phrase.
    let passphrase: Bool
}

struct PassphraseResult: Codable {
    let notices: [Notice]
    let wallet: Wallet
}

struct RandomResult: Codable {
    let mnemonic: String
    let words: [String]
    let bits: Int
    let entropy: String
    let wallet: Wallet
}

struct EntropyResult: Codable {
    let mnemonic: String
}

// MARK: - Ledger

struct ChainProvider: Codable, Identifiable {
    let key: String
    let name: String
    let active: Bool
    var id: String { key }
}

struct LedgerCard: Codable {
    let address: String
    let sigil: String
    let btc: String
    let fiat: String
    let pending: String?
    let rows: Pairs
}

struct LedgerPath: Codable, Identifiable {
    let path: String
    /// Legacy, Nested or Native: what the papers call it.
    let label: String
    let address: String
    let sigil: String
    let balance: String
    let txs: String
    let used: Bool
    var id: String { path }
}

struct LedgerResult: Codable {
    let notices: [Notice]
    let card: LedgerCard?
    let paths: [LedgerPath]?
}

struct TxRow: Codable, Identifiable {
    let txid: String
    let short: String
    let incoming: Bool
    let amount: String
    let height: String
    let when: String
    let fee: String
    let flow: String
    let url: String
    var id: String { txid }
}

struct LedgerPage: Codable {
    let txs: [TxRow]
    let more: Bool
    let label: String
    let notice: Notice?
}

// MARK: - Explorer

struct BlockView: Codable {
    let title: String
    let height: Int
    let heightLabel: String
    let id: String
    let sigil: String
    let rows: Pairs
    let verified: Notice?
    let timestamp: Int
}

struct PoolBar: Codable, Hashable {
    let share: Double
    let label: String
}

struct PoolView: Codable {
    let title: String
    let meta: String
    let count: String
    let rate: String
    let feesLine: String
    let rows: Pairs
    let spreadTitle: String
    let bars: [PoolBar]
    let scale: [String]?
}

struct PoolShare: Codable, Hashable {
    let name: String
    let share: Double
    let label: String
}

struct PowView: Codable {
    let title: String
    let meta: String
    let headline: String
    let rows: Pairs
    let poolsTitle: String
    let pools: [PoolShare]
}

struct FlowEntry: Codable, Hashable {
    let address: String?
    let label: String
    let sigil: String?
    let amount: String
}

struct TxView: Codable {
    let title: String
    let meta: String
    let id: String
    let sigil: String
    let rows: Pairs
    let inputsTitle: String
    let outputsTitle: String
    let inputs: [FlowEntry]
    let outputs: [FlowEntry]
    let moreInputs: Int
    let moreOutputs: Int
}

struct AddressView: Codable {
    let title: String
    let address: String
    let sigil: String
    let btc: String
    let rows: Pairs
    let url: String
}

/// What the explorer's one search box found.
enum LookupResult: Decodable {
    case empty
    case invalid(Notice)
    case block(BlockView)
    case tx(TxView)
    case address(AddressView)

    private enum Keys: String, CodingKey { case kind, notice }

    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: Keys.self)
        switch try container.decode(String.self, forKey: .kind) {
        case "block": self = .block(try BlockView(from: decoder))
        case "tx": self = .tx(try TxView(from: decoder))
        case "address": self = .address(try AddressView(from: decoder))
        case "invalid": self = .invalid(try container.decode(Notice.self, forKey: .notice))
        default: self = .empty
        }
    }
}

// MARK: - Archive and the rail

struct ArchiveHit: Codable, Identifiable {
    let folder: FolderState
    let id: Int
    let number: String
    let codename: String
    let state: String
    let sigil: String
    let count: Int
    let hits: [String]
}

struct ArchiveResults: Codable {
    let results: [ArchiveHit]
}

struct WordItem: Codable, Identifiable, Hashable {
    let index: Int
    let word: String
    var id: Int { index }
}

struct WordsResult: Codable {
    let items: [WordItem]
    let label: String
}

struct Candidate: Codable, Identifiable, Hashable {
    let word: String
    let index: Int
    let mnemonic: String
    let caseId: Int?
    var id: String { word }
}

struct CompleteResult: Codable {
    let notices: [Notice]
    let candidates: [Candidate]
}

// MARK: - Nameforge

struct ForgeEstimate: Codable {
    let stamp: String?
    let hint: String?
    let maxLength: Int?
    let notice: Notice?
    let rows: Pairs?
    let tier: String?
    let cheaper: String?
}

struct StampResult: Codable {
    let notice: Notice
    let caseNote: String?
    let rows: Pairs
    let address: String
    let sigil: String
    let wif: String
    let mnemonic: String
    let words: [String]
}

struct ForgeStatus: Codable {
    let status: String
    let workers: String
    let share: Double
    let line: String
    let result: StampResult?
}

// MARK: - Journal

struct JournalFilter: Codable, Identifiable, Hashable {
    let tool: String
    let glyph: String
    let label: String
    let count: Int
    var id: String { tool }
}

struct RecallTarget: Codable, Hashable {
    let panel: String
    let caseId: Int?
    let value: String?
    let masked: Bool?
}

struct JournalEntry: Codable, Identifiable, Hashable {
    let id: Int
    let n: Int
    let tool: String
    let glyph: String
    let title: String
    let detail: String
    let status: String
    let meta: String
    let at: Double
    let pinned: Bool
    let sigil: String
    let recall: RecallTarget?
}

/// A line left by whoever had this number before.
struct OldEntry: Codable, Identifiable {
    let id: Int
    let height: String?
    let text: String
}

struct JournalModel: Codable {
    let total: Int
    let before: [OldEntry]?
    let filters: [JournalFilter]
    let entries: [JournalEntry]
}

// MARK: - The Acta

struct ActaPaper: Codable, Identifiable {
    let id: String
    let title: String
    let lines: [String]
    let unread: Bool
}

struct ActaDraft: Codable, Hashable {
    var employer: String
    var form: String
    var member: String
    var year: String

    static let blank = ActaDraft(employer: "", form: "", member: "", year: "")
}

struct ActaRow: Codable, Identifiable {
    let id: Int
    let label: String
    let closed: Bool
    let note: String?
    let saved: ActaDraft
}

struct ActaOption: Codable, Identifiable, Hashable {
    let id: String
    let label: String
}

struct ActaClient: Codable, Identifiable, Hashable {
    let slug: String
    let name: String
    var id: String { slug }
}

struct ActaHints: Codable {
    let called: Notice?
    let lines: [String]
    let debt: String
    let more: Bool
}

struct ActaPerson: Codable, Identifiable, Hashable {
    let id: String
    let name: String
}

struct ActaPaperRef: Codable, Identifiable, Hashable {
    let id: String
    let title: String
}

struct ActaWitnesses: Codable {
    let open: Bool
    let people: [ActaPerson]
    let papers: [ActaPaperRef]
}

struct ActaErrand: Codable, Identifiable {
    let id: String
    let status: String
    let canSend: Bool
    let line: String
}

struct ActaErrands: Codable {
    let open: Bool
    let items: [ActaErrand]
    let out: Bool
    let notices: [Notice]
}

struct ActaModel: Codable {
    let folder: [ActaPaper]
    let rows: [ActaRow]
    let forms: [ActaOption]
    let clients: [ActaClient]
    let hints: ActaHints
    let witnesses: ActaWitnesses
    let errands: ActaErrands
    let notes: [String]
    let finale: ActaFinale
}

struct RetiroDraft: Codable, Hashable {
    var who: String
    var paper: String
    var movement: String

    static let blank = RetiroDraft(who: "", paper: "", movement: "")
}

struct RetiroRow: Codable, Identifiable {
    let id: String
    let label: String
    let saved: RetiroDraft
}

/// The end of the case. `stage` is shut, accuse, retiro, decide or done.
struct ActaFinale: Codable {
    struct Verdict: Codable, Identifiable { let id: String; let label: String; let detail: String }
    let stage: String
    let names: [ActaPerson]
    let rows: [RetiroRow]
    let movements: Int
    let unread: Bool
    let verdicts: [Verdict]
    let ending: Notice?
}

struct ActaAccusation: Codable {
    let status: String
    let notices: [Notice]
}

/// Prose, on its way to being rows. `open` fields are still to be understood.
struct Finding: Codable {
    struct Option: Codable { let id: String; let about: String }
    let rows: [FindingRow]
    let employers: [Option]
    let forms: [Option]
}

struct FindingRow: Codable {
    let wallet: Int?
    var employer: String
    var form: String
    let member: String
    let year: String
    let text: String
    let open: [String]

    var isEmpty: Bool { employer.isEmpty && form.isEmpty && member.isEmpty && year.isEmpty }
}

/// Nico, the notes left to misread, and the last thing he made of one.
struct Trainee: Codable {
    struct Note: Codable { let id: Int; let text: String }
    struct Kind: Codable { let id: String; let about: String }
    struct Said: Codable { let note: String; let lines: [String] }
    let name: String
    let intro: String
    let status: String?
    let notes: [Note]
    let kinds: [Kind]
    let said: Said?
}

struct ActaFileResult: Codable {
    let status: String
    let notices: [Notice]
    let canPay: Bool
}

// MARK: - Engine events

struct TermSegment: Codable, Hashable {
    let text: String
    let style: String
}

struct TermEvent: Codable {
    let op: String
    let segments: [TermSegment]?
}

struct BlockEvent: Codable {
    let height: Int
    let timestamp: Int
    let changed: Bool
}
