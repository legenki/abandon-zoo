import Foundation

// The puzzles, as Bridge/arcade.js describes them. The rules and the check
// stay there; a view here holds nothing but what is on the board.

struct GameCard: Codable, Equatable {
    let slot: String
    let kind: String
    let count: Int
    let name: String
    let who: String?
    let person: String
    let line: String?
    let started: Bool
    let done: Bool
}

struct GameKind: Codable, Equatable, Identifiable {
    let kind: String
    let name: String
    let about: String
    let solved: Int
    /// The length of one already under way.
    let open: Int?
    var id: String { kind }
}

struct GameLobby: Codable, Equatable {
    let daily: GameCard
    let offer: GameCard?
    let kinds: [GameKind]
    let favours: Int
    let pocket: Int
    // Only where a favour can be spent.
    let owed: Int?
    let courier: Bool?
    let sooner: Int?
}

struct GameView: Codable, Equatable {
    let slot: String
    let kind: String
    let count: Int
    let name: String
    let about: String
    let how: String
    let who: String?
    let person: String?
    let done: Bool
    let hints: Int
    let earns: Bool
    let words: [String?]
    let crossword: CrosswordBoard?
    let search: SearchBoard?
    let anagram: AnagramBoard?
    let cipher: CipherBoard?
    let boat: BoatBoard?
}

struct CrosswordBoard: Codable, Equatable {
    struct Cell: Codable, Equatable, Identifiable {
        let at: Int
        let number: String?
        let letter: String?
        let shown: Bool
        let wrong: Bool
        var id: Int { at }
    }
    struct Entry: Codable, Equatable, Identifiable {
        let number: Int
        let down: Bool
        let cells: [Int]
        let clue: String
        let full: Bool
        var id: Int { number }
    }
    let width: Int
    let height: Int
    let cells: [Cell]
    let entries: [Entry]

    func entry(at cell: Int?, down: Bool) -> Entry? {
        guard let cell else { return nil }
        let here = entries.filter { $0.cells.contains(cell) }
        return here.first { $0.down == down } ?? here.first
    }
}

struct SearchBoard: Codable, Equatable {
    struct Found: Codable, Equatable, Identifiable {
        let number: Int
        let cells: [Int]
        var id: Int { number }
    }
    struct Clue: Codable, Equatable {
        let first: String
        let length: Int
    }
    let side: Int
    let letters: [String]
    let found: [Found]
    let clues: [Clue]
    /// What a hint shows: a first letter, or both ends of a word.
    let lit: [Int]
}

struct AnagramBoard: Codable, Equatable {
    let bank: [String]
    let placed: [Int]
    let locked: Int
    let length: Int
    let fits: Int
    let wrong: Bool
}

struct CipherBoard: Codable, Equatable {
    struct Code: Codable, Equatable {
        let code: Int
        let letter: String?
        let fixed: Bool
        let wrong: Bool
    }
    let note: [[Int]]
    let phrase: [[Int]]
    let codes: [Code]
}

struct BoatBoard: Codable, Equatable {
    struct Stop: Codable, Equatable, Identifiable {
        let cell: Int
        let first: Int
        let done: Bool
        var id: Int { cell }
    }
    let side: Int
    let at: Int
    let roofs: [Int]
    let stops: [Stop]
    let moves: Int
    let par: Int
    let heading: String?
}
