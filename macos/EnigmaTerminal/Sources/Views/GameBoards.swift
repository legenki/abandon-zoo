import SwiftUI

// The five boards. Each draws what it is given and says what was touched.

/// A board and its clues: side by side, or one under the other.
private struct BoardLayout<Board: View, Side: View>: View {
    @ViewBuilder var board: () -> Board
    @ViewBuilder var side: () -> Side

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .top, spacing: 22) {
                board()
                side().frame(minWidth: 250, maxWidth: .infinity, alignment: .topLeading)
            }
            VStack(alignment: .leading, spacing: 18) {
                board()
                side()
            }
        }
    }
}

struct CrosswordView: View {
    let board: CrosswordBoard
    @Binding var cursor: Int?
    @Binding var down: Bool
    let touched: () -> Void
    @Environment(\.palette) private var palette
    @EnvironmentObject private var app: AppState

    private var cell: CGFloat { max(board.width, board.height) <= 14 ? 34 : max(board.width, board.height) <= 17 ? 29 : 26 }
    private var entry: CrosswordBoard.Entry? { board.entry(at: cursor, down: down) }

    var body: some View {
        BoardLayout {
            ZStack(alignment: .topLeading) {
                ForEach(board.cells) { square($0) }
            }
            .frame(width: CGFloat(board.width) * cell, height: CGFloat(board.height) * cell, alignment: .topLeading)
        } side: {
            VStack(alignment: .leading, spacing: 14) {
                clues(app.chrome("gameAcross"), board.entries.filter { !$0.down })
                clues(app.chrome("gameDown"), board.entries.filter(\.down))
            }
        }
    }

    private func square(_ item: CrosswordBoard.Cell) -> some View {
        let here = item.at == cursor
        let inWord = entry?.cells.contains(item.at) == true
        return ZStack(alignment: .topLeading) {
            RoundedRectangle(cornerRadius: 5, style: .continuous)
                .fill(item.wrong ? palette.danger.opacity(0.18) : here ? palette.accent.opacity(0.28) : inWord ? palette.siltSoft : palette.surface)
            RoundedRectangle(cornerRadius: 5, style: .continuous)
                .strokeBorder(item.wrong ? palette.danger : here ? palette.accent : palette.line, lineWidth: here ? 1.8 : 1)
            if let number = item.number {
                Text(verbatim: number).font(.system(size: number.count > 3 ? 7 : 8, weight: .semibold)).fixedSize().foregroundStyle(.secondary).padding(.leading, 3).padding(.top, 1.5)
            }
            Text(verbatim: item.letter?.uppercased() ?? "")
                .font(.system(size: cell * 0.48, weight: .semibold))
                .foregroundStyle(item.shown ? palette.info : palette.ink)
                .frame(width: cell - 2, height: cell - 2)
                .offset(y: 2)
        }
        .frame(width: cell - 2, height: cell - 2)
        .contentShape(Rectangle())
        .onTapGesture {
            if here { down.toggle() }
            cursor = item.at
            if let found = board.entry(at: item.at, down: down) { down = found.down }
            touched()
        }
        .offset(x: CGFloat(item.at % board.width) * cell, y: CGFloat(item.at / board.width) * cell)
    }

    private func clues(_ title: String, _ entries: [CrosswordBoard.Entry]) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title).font(.callout.weight(.semibold)).foregroundStyle(.secondary).padding(.bottom, 2)
            ForEach(entries) { item in
                Button {
                    down = item.down
                    cursor = item.cells.first
                    touched()
                } label: {
                    HStack(alignment: .firstTextBaseline, spacing: 8) {
                        Text(verbatim: "\(item.number)").font(.callout.monospacedDigit().weight(.semibold)).frame(width: 20, alignment: .trailing)
                        Text(item.clue)
                            .font(.callout)
                            .foregroundStyle(item.full ? .secondary : .primary)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                    }
                    .padding(.vertical, 3)
                    .padding(.horizontal, 6)
                    .background(item == entry ? palette.selection : Color.clear, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }
}

struct SearchView: View {
    let board: SearchBoard
    let words: [String?]
    let pick: (Int, Int) -> Void
    @Environment(\.palette) private var palette
    @State private var from: Int?
    @State private var to: Int?
    /// The first letter clicked, when the word is not dragged over.
    @State private var anchor: Int?

    private let cell: CGFloat = 33
    private var size: CGFloat { CGFloat(board.side) * cell }

    var body: some View {
        BoardLayout {
            ZStack(alignment: .topLeading) {
                ForEach(board.found) { band($0.cells.first, $0.cells.last, tone($0.number)) }
                band(from ?? anchor, to ?? anchor, palette.accent.opacity(0.35))
                band(board.lit.first, board.lit.last, palette.warn.opacity(0.4))
                ForEach(Array(board.letters.enumerated()), id: \.offset) { at, letter in
                    Text(verbatim: letter.uppercased())
                        .font(.system(size: 15, weight: .medium))
                        .frame(width: cell, height: cell)
                        .offset(x: CGFloat(at % board.side) * cell, y: CGFloat(at / board.side) * cell)
                }
            }
            .frame(width: size, height: size, alignment: .topLeading)
            .contentShape(Rectangle())
            .gesture(drag)
            .padding(8)
            .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        } side: {
            LazyVGrid(columns: [GridItem(.adaptive(minimum: 124), spacing: 8, alignment: .leading)], alignment: .leading, spacing: 9) {
                ForEach(Array(board.clues.enumerated()), id: \.offset) { index, clue in
                    HStack(spacing: 7) {
                        Text(verbatim: "\(index + 1)").font(.caption.monospacedDigit()).foregroundStyle(.secondary).frame(width: 18, alignment: .trailing)
                        Text(verbatim: words[index]?.uppercased() ?? clue.first.uppercased() + String(repeating: "·", count: clue.length - 1))
                            .font(.callout.monospaced().weight(.medium))
                            .foregroundStyle(words[index] == nil ? .primary : .secondary)
                    }
                }
            }
        }
    }

    private func tone(_ number: Int) -> Color {
        [palette.silt, palette.water, palette.ok, palette.info][number % 4].opacity(0.38)
    }

    private func place(_ point: CGPoint) -> Int {
        let clamp = { (value: CGFloat) in min(board.side - 1, max(0, Int(value / cell))) }
        return clamp(point.y) * board.side + clamp(point.x)
    }

    /// The nearest straight line, so a shaky diagonal still counts.
    private func straight(_ start: Int, _ end: Int) -> Int {
        let side = board.side
        let (r, c) = (start / side, start % side)
        let (dr, dc) = (end / side - r, end % side - c)
        if dr == 0 || dc == 0 || abs(dr) == abs(dc) { return end }
        if abs(dr) > 2 * abs(dc) { return (r + dr) * side + c }
        if abs(dc) > 2 * abs(dr) { return r * side + c + dc }
        let steps = min(abs(dr), abs(dc))
        return (r + dr.signum() * steps) * side + c + dc.signum() * steps
    }

    private var drag: some Gesture {
        DragGesture(minimumDistance: 0)
            .onChanged { value in
                from = place(value.startLocation)
                to = straight(from ?? 0, place(value.location))
            }
            .onEnded { value in
                let start = place(value.startLocation)
                let end = straight(start, place(value.location))
                if start != end {
                    pick(start, end)
                    anchor = nil
                } else if let first = anchor {
                    if first != start { pick(first, start) }
                    anchor = nil
                } else {
                    anchor = start
                }
                from = nil
                to = nil
            }
    }

    @ViewBuilder
    private func band(_ start: Int?, _ end: Int?, _ colour: Color) -> some View {
        if let start, let end {
            Path { path in
                path.move(to: centre(start))
                // A line of no length has no cap to draw.
                let last = centre(end)
                path.addLine(to: start == end ? CGPoint(x: last.x + 0.1, y: last.y) : last)
            }
            .stroke(colour, style: StrokeStyle(lineWidth: cell * 0.78, lineCap: .round))
        }
    }

    private func centre(_ at: Int) -> CGPoint {
        CGPoint(x: (CGFloat(at % board.side) + 0.5) * cell, y: (CGFloat(at / board.side) + 0.5) * cell)
    }
}

struct AnagramView: View {
    let board: AnagramBoard
    let act: (String, Any?) -> Void
    @Environment(\.palette) private var palette
    @EnvironmentObject private var app: AppState

    var body: some View {
        VStack(spacing: 22) {
            HStack(spacing: 8) {
                ForEach(0..<board.length, id: \.self) { index in
                    let letter = index < board.placed.count ? board.bank[board.placed[index]] : nil
                    Button { act("take", index) } label: { tile(letter, fixed: index < board.locked) }
                        .buttonStyle(.plain)
                        .disabled(letter == nil || index < board.locked)
                }
            }
            HStack(spacing: 8) {
                ForEach(Array(board.bank.enumerated()), id: \.offset) { index, letter in
                    let used = board.placed.contains(index)
                    Button { act("put", index) } label: {
                        Text(verbatim: letter.uppercased())
                            .font(.system(size: 20, weight: .semibold))
                            .frame(width: 44, height: 44)
                            .background(palette.siltSoft, in: Circle())
                            .opacity(used ? 0.25 : 1)
                    }
                    .buttonStyle(.plain)
                    .disabled(used)
                }
            }
            Text(app.chrome(board.wrong ? "gameNotYet" : "gameFits", ["n": "\(board.fits)"]))
                .font(.callout)
                .foregroundStyle(board.wrong ? palette.danger : palette.soft)
                .multilineTextAlignment(.center)
        }
        .padding(26)
        .frame(maxWidth: .infinity)
        .background(palette.sunken, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func tile(_ letter: String?, fixed: Bool) -> some View {
        Text(verbatim: letter?.uppercased() ?? "")
            .font(.system(size: 26, weight: .medium, design: .serif))
            .foregroundStyle(fixed ? palette.info : palette.ink)
            .frame(width: 50, height: 58)
            .background(letter == nil ? Color.clear : palette.paper, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 9, style: .continuous)
                    .strokeBorder(board.wrong ? palette.danger : palette.silt, style: StrokeStyle(lineWidth: 1.2, dash: letter == nil ? [4, 4] : []))
            )
    }
}

struct CipherView: View {
    let board: CipherBoard
    @Binding var cursor: Int?
    let touched: () -> Void
    @Environment(\.palette) private var palette
    @EnvironmentObject private var app: AppState

    var body: some View {
        let known = Dictionary(uniqueKeysWithValues: board.codes.map { ($0.code, $0) })
        VStack(alignment: .leading, spacing: 18) {
            words(board.note, known, numbered: false)
            Divider()
            Text(app.chrome("gamePhrase")).font(.callout).foregroundStyle(.secondary)
            words(board.phrase, known, numbered: true)
        }
        .padding(22)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.paper, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func words(_ list: [[Int]], _ known: [Int: CipherBoard.Code], numbered: Bool) -> some View {
        Flow(spacing: 15) {
            ForEach(Array(list.enumerated()), id: \.offset) { index, word in
                HStack(spacing: 2) {
                    if numbered {
                        Text(verbatim: "\(index + 1)").font(.caption2.monospacedDigit()).foregroundStyle(.secondary).frame(width: 15, alignment: .trailing)
                    }
                    ForEach(Array(word.enumerated()), id: \.offset) { _, code in mark(code, known[code]) }
                }
            }
        }
    }

    private func mark(_ code: Int, _ item: CipherBoard.Code?) -> some View {
        let here = code == cursor
        return Button {
            if item?.fixed != true { cursor = code }
            touched()
        } label: {
            VStack(spacing: 1) {
                Text(verbatim: item?.letter?.uppercased() ?? " ")
                    .font(.system(size: 17, weight: .medium, design: .serif))
                    .foregroundStyle(item?.wrong == true ? palette.danger : item?.fixed == true ? palette.soft : palette.ink)
                    .frame(width: 22, height: 23)
                Rectangle().fill(item?.wrong == true ? palette.danger : palette.silt).frame(width: 18, height: 1)
                Text(verbatim: "\(code)").font(.system(size: 9).monospacedDigit()).foregroundStyle(.secondary)
            }
            .padding(.vertical, 2)
            .background(here ? palette.accent.opacity(0.25) : Color.clear, in: RoundedRectangle(cornerRadius: 5, style: .continuous))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(code) \(item?.letter ?? "")")
    }
}

struct BoatView: View {
    let board: BoatBoard
    let act: (String, Any?) -> Void
    @Environment(\.palette) private var palette
    @EnvironmentObject private var app: AppState

    private let cell: CGFloat = 46
    private var size: CGFloat { CGFloat(board.side) * cell }

    var body: some View {
        BoardLayout {
            ZStack(alignment: .topLeading) {
                Path { path in
                    for line in 1..<board.side {
                        let at = CGFloat(line) * cell
                        path.move(to: CGPoint(x: at, y: 0))
                        path.addLine(to: CGPoint(x: at, y: size))
                        path.move(to: CGPoint(x: 0, y: at))
                        path.addLine(to: CGPoint(x: size, y: at))
                    }
                }
                .stroke(palette.water.opacity(0.35), lineWidth: 1)
                ForEach(board.roofs, id: \.self) { roof in
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .fill(palette.siltDeep)
                        .overlay(Image(systemName: "house.fill").font(.system(size: 13)).foregroundStyle(palette.siltSoft.opacity(0.7)))
                        .padding(3)
                        .frame(width: cell, height: cell)
                        .offset(place(roof))
                }
                ForEach(board.stops) { stop in
                    Circle()
                        .fill(stop.done ? palette.water.opacity(0.5) : palette.paper)
                        .overlay(Circle().strokeBorder(stop.done ? Color.clear : palette.accent, lineWidth: 2))
                        .overlay {
                            if stop.done {
                                Image(systemName: "checkmark").font(.system(size: 13, weight: .bold))
                            } else {
                                Text(verbatim: "\(stop.first)–\(stop.first + 2)").font(.system(size: 10, weight: .semibold).monospacedDigit())
                            }
                        }
                        .padding(4)
                        .frame(width: cell, height: cell)
                        .offset(place(stop.cell))
                }
                Image(systemName: "sailboat.fill")
                    .font(.system(size: 19))
                    .foregroundStyle(.white)
                    .frame(width: 35, height: 35)
                    .background(palette.btn, in: Circle())
                    .frame(width: cell, height: cell)
                    .offset(place(board.at))
            }
            .frame(width: size, height: size, alignment: .topLeading)
            .background(palette.waterSoft)
            .clipShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.water, lineWidth: 1))
        } side: {
            VStack(alignment: .leading, spacing: 16) {
                HStack(spacing: 10) {
                    Tile(value: "\(board.moves)", label: app.chrome("gameMoves"))
                    Tile(value: "\(board.par)", label: app.chrome("gamePar"))
                }
                VStack(spacing: 6) {
                    steer("up", "arrow.up")
                    HStack(spacing: 6) {
                        steer("left", "arrow.left")
                        steer("down", "arrow.down")
                        steer("right", "arrow.right")
                    }
                }
                .frame(maxWidth: .infinity)
            }
        }
    }

    private func place(_ at: Int) -> CGSize {
        CGSize(width: CGFloat(at % board.side) * cell, height: CGFloat(at / board.side) * cell)
    }

    /// The hint lights the way to go.
    private func steer(_ heading: String, _ symbol: String) -> some View {
        Button { act("go", heading) } label: {
            Image(systemName: symbol)
                .font(.body.weight(.semibold))
                .foregroundStyle(board.heading == heading ? Color.white : palette.ink)
                .frame(width: 48, height: 40)
                .background(board.heading == heading ? palette.btn : palette.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 10, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(app.chrome("gameSteer_\(heading)"))
    }
}
