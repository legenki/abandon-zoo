import SwiftUI

/// The puzzles: the day's, a client's, and as many of one's own as one likes.
struct GamesView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var lobby: GameLobby?
    @State private var count = 12

    var body: some View {
        PanelPage {
            PanelHeader(panel: .games, subtitle: app.chrome("gamesLead"))
        } content: {
            if let lobby {
                VStack(alignment: .leading, spacing: 10) {
                    if let offer = lobby.offer, !offer.done { featured(offer, label: offer.person) }
                    featured(lobby.daily, label: app.chrome("gameDaily"))
                }
                favours(lobby)
                VStack(alignment: .leading, spacing: 10) {
                    HStack(spacing: 12) {
                        SectionTitle(text: app.chrome("gamesOwn"))
                        Spacer()
                        Text(app.chrome("gameLength")).font(.callout).foregroundStyle(.secondary)
                        Picker(app.chrome("gameLength"), selection: $count) {
                            ForEach([12, 15, 18, 21, 24], id: \.self) { Text(verbatim: "\($0)").tag($0) }
                        }
                        .pickerStyle(.segmented)
                        .labelsHidden()
                        .fixedSize()
                    }
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 270), spacing: 12, alignment: .top)], spacing: 12) {
                        ForEach(lobby.kinds) { own($0) }
                    }
                }
                WaterNote(symbol: "exclamationmark.triangle", text: app.chrome("gameWarn"))
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") { lobby = try? await Engine.games(app.lang) }
    }

    private func featured(_ card: GameCard, label: String) -> some View {
        Card {
            HStack(spacing: 14) {
                if let who = card.who, card.slot == "offer" {
                    Portrait(who: who, name: card.person, size: 52)
                } else {
                    GameMark(kind: card.kind, size: 52)
                }
                VStack(alignment: .leading, spacing: 2) {
                    Text(label).font(.caption).foregroundStyle(.secondary)
                    Text("\(card.name) · \(app.chrome("gameWords", ["n": "\(card.count)"]))").font(.body.weight(.semibold))
                    Text(card.done ? app.chrome("gameDoneToday") : card.line ?? app.chrome("gameEarns"))
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 8)
                Button(app.chrome(card.done ? "gameLook" : card.started ? "continueCase" : "gamePlay")) { app.openGame(card.slot) }
                    .buttonStyle(PillStyle(prominent: !card.done))
            }
        }
    }

    /// What has been earned, and the two things it is good for.
    private func favours(_ lobby: GameLobby) -> some View {
        WaterStrip {
            HStack(spacing: 5) {
                ForEach(0..<lobby.pocket, id: \.self) { index in
                    Circle()
                        .fill(index < lobby.favours ? palette.accent : Color.clear)
                        .overlay(Circle().strokeBorder(index < lobby.favours ? Color.clear : palette.water, lineWidth: 1.5))
                        .frame(width: 13, height: 13)
                }
            }
            .accessibilityElement()
            .accessibilityLabel("\(lobby.favours)/\(lobby.pocket)")
        } text: {
            Text(app.chrome("favours")).font(.body.weight(.semibold))
            Text(app.chrome("favoursHelp", ["n": "\(lobby.sooner ?? 0)"]))
                .font(.callout)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
        } action: {
            VStack(alignment: .trailing, spacing: 6) {
                if let owed = lobby.owed, owed > 0 {
                    Button(app.chrome("favourDebt", ["n": "\(owed)"])) { spend("debt") }
                }
                if lobby.courier == true {
                    Button(app.chrome("favourLalo", ["n": "\(lobby.sooner ?? 0)"])) { spend("lalo") }
                }
            }
            .buttonStyle(PillStyle())
            .disabled(lobby.favours == 0)
        }
    }

    private func spend(_ what: String) {
        Task { lobby = (try? await Engine.favour(what, app.lang)) ?? lobby }
    }

    private func own(_ kind: GameKind) -> some View {
        Card {
            HStack(alignment: .top, spacing: 12) {
                GameMark(kind: kind.kind, size: 40)
                VStack(alignment: .leading, spacing: 3) {
                    HStack {
                        Text(kind.name).font(.body.weight(.semibold))
                        Spacer(minLength: 4)
                        if kind.solved > 0 {
                            Label("\(kind.solved)", systemImage: "checkmark").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                        }
                    }
                    HelpText(text: kind.about).frame(minHeight: 54, alignment: .top)
                    HStack(spacing: 8) {
                        if let open = kind.open {
                            Button("\(app.chrome("continueCase")) · \(open)") { app.openGame("free:\(kind.kind)") }
                                .buttonStyle(PillStyle(prominent: true))
                        }
                        Button(app.chrome("gameNew")) { app.openGame("free:\(kind.kind)", new: count) }
                            .buttonStyle(PillStyle())
                    }
                    .padding(.top, 4)
                }
            }
        }
    }
}

/// A puzzle's sign: a symbol on silt.
struct GameMark: View {
    let kind: String
    var size: CGFloat = 40
    @Environment(\.palette) private var palette

    static func symbol(_ kind: String) -> String {
        switch kind {
        case "crossword": return "squareshape.split.3x3"
        case "search": return "text.magnifyingglass"
        case "anagram": return "shuffle"
        case "cipher": return "envelope.open"
        default: return "sailboat"
        }
    }

    var body: some View {
        Image(systemName: Self.symbol(kind))
            .font(.system(size: size * 0.42, weight: .medium))
            .foregroundStyle(palette.glyph)
            .frame(width: size, height: size)
            .background(palette.siltSoft, in: RoundedRectangle(cornerRadius: size * 0.26, style: .continuous))
            .accessibilityHidden(true)
    }
}

/// One puzzle, whichever it is: the board, the keys, and the phrase it hides.
struct GamePage: View {
    let slot: String
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var game: GameView?
    /// The square or the number being written into.
    @State private var cursor: Int?
    @State private var down = false
    @FocusState private var focused: Bool

    var body: some View {
        PanelPage {
            if let game {
                PanelHeader(panel: .games, title: game.name, subtitle: "\(source(game)) · \(app.chrome("gameWords", ["n": "\(game.count)"]))") {
                    if !game.done { tools(game) }
                }
            }
        } content: {
            if let game {
                HelpText(text: "\(game.about) \(game.how)")
                board(game)
                    .disabled(game.done)
                    .focusable()
                    .focusEffectDisabled()
                    .focused($focused)
                    .onKeyPress(phases: [.down, .repeat]) { press($0, game) }
                    // Only a board already on screen can take the keys.
                    .task {
                        try? await Task.sleep(for: .milliseconds(60))
                        focused = true
                    }
                if game.done { ending(game) }
                // The cipher and the grid already list the phrase beside the board.
                if game.done || (game.cipher == nil && game.search == nil) {
                    VStack(alignment: .leading, spacing: 10) {
                        SectionTitle(text: app.chrome("gamePhrase"), meta: game.done ? nil : "\(game.words.count { $0 != nil })/\(game.count)")
                        PhraseStrip(words: game.words)
                    }
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: app.lang) {
            game = try? await Engine.gameStart(slot, lang: app.lang)
            if cursor == nil { cursor = first(game) }
        }
    }

    private func source(_ game: GameView) -> String {
        if slot == "daily" { return app.chrome("gameDaily") }
        return game.person ?? app.chrome("gamesOwn")
    }

    @ViewBuilder
    private func tools(_ game: GameView) -> some View {
        HStack(spacing: 8) {
            switch game.kind {
            case "crossword":
                Button(app.chrome("gameList")) { app.showRail = true }
                Button(app.chrome("gameCheck")) { act("check") }
            case "cipher":
                Button(app.chrome("gameCheck")) { act("check") }
            case "boat":
                Button(app.chrome("gameUndo")) { act("back") }
                Button(app.chrome("gameReset")) { act("clear") }
            case "anagram":
                Button(app.chrome("gameReset")) { act("clear") }
            default:
                EmptyView()
            }
            Button(game.hints > 0 ? "\(app.chrome("gameHint")) · \(game.hints)" : app.chrome("gameHint")) { hint(game) }
        }
        .buttonStyle(PillStyle())
    }

    @ViewBuilder
    private func board(_ game: GameView) -> some View {
        if let board = game.crossword {
            CrosswordView(board: board, cursor: $cursor, down: $down) { focused = true }
        } else if let board = game.search {
            SearchView(board: board, words: game.words) { from, to in act("pick", ["from": from, "to": to]) }
        } else if let board = game.anagram {
            AnagramView(board: board, act: act)
        } else if let board = game.cipher {
            CipherView(board: board, cursor: $cursor) { focused = true }
        } else if let board = game.boat {
            BoatView(board: board, act: act)
        }
    }

    private func ending(_ game: GameView) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            NoticeView(notice: Notice(kind: "ok", title: app.chrome("gameSolved"), lines: [
                app.chrome("gameChecksum", ["n": "\(game.count)"]),
                game.earns ? app.chrome("gameEarned") : "",
                app.chrome("gameWarn"),
            ].filter { !$0.isEmpty }))
            HStack(spacing: 8) {
                if !game.earns {
                    Button(app.chrome("gameAgain")) { again(game.count) }.buttonStyle(PillStyle(prominent: true))
                }
                Button(app.chrome("gameAll")) { app.open(.games) }.buttonStyle(PillStyle())
            }
        }
    }

    // MARK: Moves

    private func again(_ count: Int) {
        Task {
            game = try? await Engine.gameStart(slot, count: count, again: true, lang: app.lang)
            cursor = first(game)
            down = false
            focused = true
        }
    }

    private func act(_ action: String, _ value: Any? = nil) {
        focused = true
        Task {
            guard let next = try? await Engine.gamePlay(slot, action, value, app.lang) else { return }
            withAnimation(still ? nil : .easeOut(duration: 0.22)) { game = next }
        }
    }

    private func hint(_ game: GameView) {
        switch game.kind {
        case "crossword": if let cursor { act("hint", ["cell": cursor]) }
        case "cipher": if let cursor { act("hint", ["code": cursor]) }
        default: act("hint")
        }
    }

    /// Where writing starts: the first word, or the first unknown number.
    private func first(_ game: GameView?) -> Int? {
        if let board = game?.crossword {
            down = board.entries.first?.down ?? false
            return board.entries.first?.cells.first
        }
        if let board = game?.cipher { return next(board, after: nil) }
        return nil
    }

    private func press(_ press: KeyPress, _ game: GameView) -> KeyPress.Result {
        guard !game.done, press.modifiers.isDisjoint(with: [.command, .control, .option]) else { return .ignored }
        let letter = press.characters.lowercased()
        let typed = letter.count == 1 && letter.allSatisfy { $0.isASCII && $0.isLetter }
        let erase = press.key == .delete || press.key == .deleteForward
        let headings: [KeyEquivalent: String] = [.upArrow: "up", .downArrow: "down", .leftArrow: "left", .rightArrow: "right"]
        if game.boat != nil {
            guard let heading = headings[press.key] else { return .ignored }
            act("go", heading)
            return .handled
        }
        if game.anagram != nil {
            if erase { act("back") } else if typed { act("type", letter) } else { return .ignored }
            return .handled
        }
        if let board = game.cipher, let code = cursor {
            if typed {
                // A letter that is given already stands for another number.
                guard !board.codes.contains(where: { $0.fixed && $0.letter == letter }) else { return .handled }
                act("put", ["code": code, "letter": letter])
                cursor = next(board, after: code)
            } else if erase {
                act("put", ["code": code, "letter": ""])
            } else if press.key == .rightArrow || press.key == .tab {
                cursor = next(board, after: code)
            } else {
                return .ignored
            }
            return .handled
        }
        if let board = game.crossword, let cell = cursor {
            return write(board, cell, typed ? letter : nil, erase, headings[press.key], tab: press.key == .tab)
        }
        return .ignored
    }

    private func write(_ board: CrosswordBoard, _ cell: Int, _ letter: String?, _ erase: Bool, _ heading: String?, tab: Bool) -> KeyPress.Result {
        guard let entry = board.entry(at: cell, down: down), let place = entry.cells.firstIndex(of: cell) else { return .ignored }
        if let letter {
            act("put", ["cell": cell, "letter": letter])
            if place + 1 < entry.cells.count { cursor = entry.cells[place + 1] }
        } else if erase {
            let empty = board.cells.first { $0.at == cell }?.letter == nil
            let target = empty && place > 0 ? entry.cells[place - 1] : cell
            cursor = target
            act("put", ["cell": target, "letter": ""])
        } else if tab {
            let at = board.entries.firstIndex(of: entry) ?? 0
            let next = board.entries[(at + 1) % board.entries.count]
            cursor = next.cells.first
            down = next.down
        } else if let heading {
            let step = ["up": -board.width, "down": board.width, "left": -1, "right": 1][heading] ?? 0
            let target = cell + step
            let sameRow = target / board.width == cell / board.width
            if board.cells.contains(where: { $0.at == target }), abs(step) > 1 || sameRow { cursor = target }
            down = heading == "up" || heading == "down"
        } else {
            return .ignored
        }
        return .handled
    }

    /// The next number, in reading order, that nobody has read yet.
    private func next(_ board: CipherBoard, after code: Int?) -> Int? {
        var order: [Int] = []
        for code in (board.note + board.phrase).joined() where !order.contains(code) { order.append(code) }
        let open = Set(board.codes.filter { $0.letter == nil }.map(\.code))
        let start = code.flatMap(order.firstIndex(of:)).map { $0 + 1 } ?? 0
        return (order[start...] + order[..<start]).first { open.contains($0) && $0 != code } ?? code
    }
}

/// The phrase in its order, with the words not found yet left blank.
private struct PhraseStrip: View {
    let words: [String?]
    @Environment(\.palette) private var palette

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 118), spacing: 8)], spacing: 8) {
            ForEach(Array(words.enumerated()), id: \.offset) { index, word in
                HStack(spacing: 8) {
                    Text(verbatim: "\(index + 1)").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                    Text(verbatim: word ?? "—").font(.callout.monospaced()).foregroundStyle(word == nil ? .tertiary : .primary)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(word == nil ? Color.clear : palette.surface, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            }
        }
    }
}
