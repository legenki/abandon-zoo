import SwiftUI

/// The archive drawer: eight campaign folders, each as open as its owner has
/// made it, and every contract taken off the board.
struct CaseListView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var list: CaseList?

    var body: some View {
        PanelPage {
            PanelHeader(
                panel: .cases,
                title: app.t("campaign"),
                subtitle: app.chrome("closedOf", ["a": "\(list?.campaignSolved ?? app.desk.campaignClosed)", "b": "\(app.desk.campaignTotal)"])
            )
        } content: {
            if let list {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12), count: 4), spacing: 12) {
                    ForEach(list.campaign) { folder($0) }
                }
                VStack(alignment: .leading, spacing: Metrics.row) {
                    SectionTitle(
                        text: app.t("taken"),
                        meta: list.taken.isEmpty ? nil : "\(list.takenSolved)/\(list.taken.count)"
                    )
                    if list.taken.isEmpty {
                        Card {
                            EmptyNote(panel: .board, text: app.t("takenNone"))
                            Button(app.t("openBoard")) { app.open(.board) }
                                .buttonStyle(PillStyle())
                                .frame(maxWidth: .infinity)
                        }
                    } else {
                        ForEach(list.taken) { row in
                            CaseRowView(row: row) {
                                Task {
                                    await Engine.dropCase(row.id)
                                    await reload()
                                }
                            }
                        }
                    }
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") { await reload() }
    }

    private func reload() async {
        list = try? await Engine.caseList(app.lang)
    }

    private func folder(_ row: CaseRow) -> some View {
        let active = row.folder == .started || row.folder == .almost
        return Button {
            app.openCase(row.id)
        } label: {
            VStack(spacing: 4) {
                FolderView(state: row.folder, width: 82).padding(.bottom, 6)
                Text(row.number).font(.caption.monospacedDigit()).foregroundStyle(.secondary)
                Text(row.codename).font(.body.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                Text(CaseStatus.text(row, app))
                    .font(.caption)
                    .foregroundStyle(active ? palette.accent : palette.muted)
            }
            .padding(.vertical, 16)
            .padding(.horizontal, 8)
            .frame(maxWidth: .infinity)
            .background(active ? palette.surface : palette.sunken, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .strokeBorder(active ? palette.accent : palette.line, lineWidth: 1)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(FolderPress())
        .disabled(row.state == "locked")
        .opacity(row.state == "locked" ? 0.7 : 1)
    }
}

/// A folder lifts a little under the pointer.
private struct FolderPress: ButtonStyle {
    @State private var hovering = false
    @Environment(\.accessibilityReduceMotion) private var still

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .offset(y: hovering && !still ? -3 : 0)
            .opacity(configuration.isPressed ? 0.8 : 1)
            .animation(.easeOut(duration: 0.18), value: hovering)
            .onHover { hovering = $0 }
    }
}

@MainActor
enum CaseStatus {
    static func text(_ row: CaseRow, _ app: AppState) -> String {
        switch row.folder {
        case .locked: return app.t("locked")
        case .closed: return app.t("solved")
        case .new: return app.t("open")
        case .started, .almost: return app.chrome("slotsOf", ["a": "\(row.filled)", "b": "\(row.slots)"])
        }
    }
}

/// One case file: the brief, the evidence, and twelve places for words.
/// Reading a contract takes it, as in the web.
struct CaseDetailView: View {
    let caseID: Int
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var detail: CaseDetail?
    @State private var hints: Hints?
    /// The stops of a case that is walked on the map, and the map to name them by.
    @State private var trail: Trail?
    @State private var map: CityMap?
    @State private var words = Array(repeating: "", count: 12)
    @State private var known: [Bool] = []
    @State private var shown = false
    @State private var result: SubmitResult?
    @State private var working = false
    @State private var failure: String?
    @FocusState private var slot: Int?

    private var filled: Int { zip(words, known).filter { !$0.0.isEmpty && $0.1 }.count }
    private var phrase: String { words.joined(separator: " ").trimmingCharacters(in: .whitespaces) }

    /// Closed before today: nothing left to type, only to reread.
    private var finished: Bool { state == "solved" && result == nil && phrase.isEmpty }

    private var folder: FolderState {
        if state == "solved" { return .closed }
        if state == "locked" { return .locked }
        return filled == 0 ? .new : filled < 8 ? .started : .almost
    }

    var body: some View {
        PanelPage {
            if let detail { header(detail) } else { PanelHeader(panel: .cases) }
        } content: {
            if let failure {
                NoticeView(notice: Notice(kind: "danger", title: "ERROR", lines: [failure]))
            } else if let detail {
                if let missing = detail.locked {
                    NoticeView(notice: Notice(
                        kind: "warn",
                        title: app.t("lockedMsg"),
                        lines: [missing.map { String(format: "%02d", $0) }.joined(separator: ", ")]
                    ))
                } else {
                    content(detail)
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(caseID)·\(app.lang)") { await load() }
        .task(id: words) { await keep() }
        .onChange(of: counted, initial: true) { _, now in app.found = now }
        .onDisappear { app.found = nil }
    }

    /// Words found, while there are any left to find.
    private var counted: Int? { state == "open" && detail != nil ? filled : nil }

    private var state: String { result?.state ?? detail?.state ?? "open" }

    private func header(_ detail: CaseDetail) -> some View {
        HStack(spacing: 16) {
            FolderView(state: folder, width: 74)
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: 6) {
                    Text([detail.client, detail.number].compactMap { $0 }.joined(separator: " · "))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    Stars(count: detail.difficulty)
                }
                Text(detail.codename).font(.title.weight(.bold)).lineLimit(1).minimumScaleFactor(0.7)
                if detail.locked == nil && state != "solved" {
                    SlotBar(filled: filled, total: words.count).frame(maxWidth: 300)
                }
            }
            Spacer(minLength: 12)
            if state == "solved" { StateBadge(state: state, text: app.t(state)) }
            if detail.locked == nil && !finished {
                Button(app.chrome(shown ? "hideWords" : "showWords")) { shown.toggle() }
                    .buttonStyle(PillStyle())
                Button(app.t("derive")) { submit() }
                    .buttonStyle(PillStyle(prominent: true))
                    .keyboardShortcut(.return, modifiers: .command)
                    .disabled(working || phrase.isEmpty)
            }
        }
    }

    @ViewBuilder
    private func content(_ detail: CaseDetail) -> some View {
        let clues = numbered(detail.clues)

        // The verdict comes first: it is what the button was pressed for.
        if working { WorkingLine(text: app.t("deriving")) }
        if let result {
            if !result.lit.isEmpty { LightsPanel(places: result.lit) }
            NoticeStack(notices: result.notices)
            CommandLinks(notices: result.notices, address: result.wallet?.primary)
        }

        VStack(alignment: .leading, spacing: 8) { StoryLines(lines: detail.brief) }
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.paper, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            .marked("case", .top, only: ["paper"], caseID: caseID, filled: filled)

        if !detail.evidence.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("evidence"))
                monoBlock(detail.evidence)
            }
            .marked("case", only: ["clue"], caseID: caseID, filled: filled)
        }

        if clues == nil && !detail.clues.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("clues"))
                monoBlock(detail.clues)
            }
        }

        if detail.trail && state != "solved" {
            WaterStrip {
                Image(systemName: "map").foregroundStyle(.secondary)
            } text: {
                Text(app.chrome("trailTitle")).font(.callout.weight(.semibold))
                Text(app.chrome("trailHelp")).font(.callout).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
            } action: {
                Button(app.chrome("trailOpen")) {
                    Task {
                        // What was typed here a moment ago goes along.
                        _ = await Engine.caseDraft(caseID, words)
                        app.walk(caseID)
                    }
                }
                .buttonStyle(PillStyle(prominent: true))
            }
        }

        if !finished {
        VStack(alignment: .leading, spacing: 10) {
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 10, alignment: .top), count: 4), spacing: 10) {
                ForEach(words.indices, id: \.self) { index in
                    slotCard(index, clue: clues?.clues[index] ?? step(index))
                }
            }
            ForEach(clues?.notes ?? [], id: \.self) { HelpText(text: $0) }
            HelpText(text: app.chrome("slotsHelp"))
        }
        .marked("case", .top, only: ["list"], caseID: caseID, filled: filled)
        // The button is at the top of the page, so the pencil brings it along.
        .marked("case", only: ["derive"], caseID: caseID, filled: filled, press: (app.t("derive"), submit))

        if detail.kind == "entropy" {
            BytesField { mnemonic in
                spread(mnemonic, from: 0)
                slot = nil
            }
        } else {
            WaterStrip {
                Image(systemName: "character.book.closed").foregroundStyle(.secondary)
            } text: {
                Text((CommandLinks.dictionary(in: detail.clues + detail.evidence) + [app.t("wordlistTitle")]).joined(separator: " · "))
                    .font(.callout.weight(.semibold))
                Text(app.t("wordlistHelp")).font(.callout).foregroundStyle(.secondary)
            } action: {
                Button(app.chrome("openIt")) {
                    app.showRail = true
                    app.rail.recall(tab: .words, value: slot.map { words[$0] } ?? "", lang: app.lang)
                }
                .buttonStyle(PillStyle())
            }
        }
        }

        // A closed case keeps the hints it was given and sells no more.
        if let hints, hints.total > 0, state != "solved" || !hints.shown.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("hints"), meta: "\(hints.shown.count)/\(hints.total)")
                NoticeStack(notices: hints.shown)
                if state == "solved" {
                    EmptyView()
                } else if hints.more {
                    Button(app.t("spendHint")) {
                        Task { self.hints = try? await Engine.useHint(caseID, app.lang) }
                    }
                    .buttonStyle(PillStyle())
                } else {
                    HelpText(text: app.t("noHints"))
                }
            }
        }

        if let wallet = result?.wallet { WalletView(wallet: wallet) }
    }

    /// A clue for one word: what it starts with, when the file says so, and
    /// the riddle itself.
    private struct Clue {
        let shape: String
        let text: String
    }

    /// Twelve numbered lines, one a word, become twelve cards; what stands
    /// before or after them is kept as notes. Anything else stays a block:
    /// splitting it wrongly would misplace a clue.
    private func numbered(_ lines: [String]) -> (clues: [Clue], notes: [String])? {
        var clues: [Clue] = []
        var notes: [String] = []
        for line in lines where !line.trimmingCharacters(in: .whitespaces).isEmpty {
            if let match = line.firstMatch(of: #/^\s*(\d+)[.)]\s+(?:([a-z]_+)\s+)?(.+)$/#), Int(match.1) == clues.count + 1 {
                clues.append(Clue(shape: match.2.map(String.init) ?? "", text: String(match.3)))
            } else {
                // A line between two clues may belong to either.
                if !clues.isEmpty && clues.count < 12 { return nil }
                notes.append(line.trimmingCharacters(in: .whitespaces))
            }
        }
        return clues.count == 12 ? (clues, notes) : nil
    }

    /// The same, for a stop on the map.
    private func step(_ index: Int) -> Clue? {
        guard let map, let trail, trail.stops.indices.contains(index) else { return nil }
        let stop = trail.stops[index]
        return Clue(shape: "", text: "\(stop.address(map, app))\n\(stop.text)")
    }

    private func slotCard(_ index: Int, clue: Clue?) -> some View {
        let focused = slot == index
        let word = words[index]
        let hidden = !shown && !focused && !word.isEmpty
        let unknown = !word.isEmpty && !focused && index < known.count && !known[index]
        return VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 7) {
                Text(verbatim: "\(index + 1)")
                    .font(.caption.monospacedDigit())
                    .foregroundStyle(.secondary)
                TextField("", text: $words[index], prompt: Text(clue?.shape ?? ""))
                    .textFieldStyle(.plain)
                    .font(.body.monospaced())
                    .foregroundStyle(hidden ? Color.clear : unknown ? palette.danger : palette.ink)
                    .autocorrectionDisabled()
                    .focused($slot, equals: index)
                    .accessibilityLabel("\(index + 1)")
                    .onChange(of: words[index]) { _, value in spread(value, from: index) }
                    .onSubmit { slot = index + 1 < words.count ? index + 1 : nil }
                    .overlay(alignment: .leading) {
                        // Always six dots: the length of a word is a clue too.
                        if hidden { Text("••••••").font(.body.monospaced()).allowsHitTesting(false) }
                    }
                if !word.isEmpty && !unknown && !focused {
                    Image(systemName: "checkmark").font(.caption2).foregroundStyle(.secondary)
                        .help(app.t("wordlistTitle"))
                }
            }
            if let clue {
                Text(clue.text)
                    .font(.system(.callout, design: .serif))
                    .foregroundStyle(palette.soft)
                    .fixedSize(horizontal: false, vertical: true)
                    .textSelection(.enabled)
            }
            if unknown {
                Text(app.chrome("notInList")).font(.caption).foregroundStyle(palette.danger)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, minHeight: clue == nil ? 0 : 96, alignment: .topLeading)
        .background(word.isEmpty && !focused ? palette.sunken : palette.surface, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 11, style: .continuous)
                .strokeBorder(focused ? palette.accent : palette.line, lineWidth: 1)
        )
        .contentShape(Rectangle())
        .onTapGesture { slot = index }
    }

    /// A pasted phrase takes as many places as it has words; a space moves on.
    private func spread(_ value: String, from index: Int) {
        guard value.contains(where: \.isWhitespace) else { return }
        let parts = value.split(whereSeparator: \.isWhitespace).map { $0.lowercased() }
        let start = parts.count >= words.count ? 0 : index
        var next = words
        next[index] = parts.first ?? ""
        for (offset, part) in parts.enumerated() where start + offset < next.count { next[start + offset] = part }
        words = next
        if parts.count == 1 && value.last?.isWhitespace == true { slot = min(index + 1, words.count - 1) }
    }

    private func monoBlock(_ lines: [String]) -> some View {
        Text(lines.joined(separator: "\n"))
            .font(.callout.monospaced())
            .textSelection(.enabled)
            .fixedSize(horizontal: false, vertical: true)
            .padding(Metrics.card)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.sunken, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func load() async {
        do {
            let next = try await Engine.openCase(caseID, app.lang)
            // A change of language reloads the text, not what was typed.
            if detail == nil && next.draft.count == words.count { words = next.draft }
            detail = next
            hints = next.hints
            failure = nil
            if next.trail {
                map = await CityMap.shared.value
                trail = try? await Engine.trail(caseID, app.lang)
            }
        } catch {
            failure = error.localizedDescription
        }
    }

    /// Keep the draft a moment after the last key.
    private func keep() async {
        guard detail != nil, detail?.locked == nil else { return }
        known = await Engine.inWordlist(words)
        try? await Task.sleep(for: .milliseconds(300))
        guard !Task.isCancelled, state != "solved" else { return }
        _ = await Engine.caseDraft(caseID, words)
    }

    private func submit() {
        working = true
        let text = words.filter { !$0.isEmpty }.joined(separator: " ")
        Task {
            _ = await Engine.caseDraft(caseID, words)
            result = try? await Engine.submitCase(caseID, text, app.lang)
            working = false
        }
    }
}

/// Where a case made of bytes takes them: thirty-two hex characters, counted
/// as they are typed, turned into the twelve words they stand for.
private struct BytesField: View {
    let fill: (String) -> Void
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var text = ""
    @State private var failure: String?
    @FocusState private var typing: Bool

    private static let length = 32

    /// The clue writes a byte as 0x48, and people copy what they see.
    private var hex: String {
        text.lowercased()
            .replacingOccurrences(of: "0x", with: "")
            .filter { !$0.isWhitespace && $0 != "," }
    }

    private var clean: Bool { hex.allSatisfy { $0.isASCII && $0.isHexDigit } }
    private var ready: Bool { clean && hex.count == Self.length }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(verbatim: "ENTROPY").font(.callout.weight(.semibold))
            Text(app.chrome("bytesHelp"))
                .font(.callout)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 10) {
                TextField("", text: $text)
                    .modifier(FieldStyle())
                    .font(.body.monospaced())
                    .autocorrectionDisabled()
                    .accessibilityLabel(app.t("entropyPrompt"))
                    .focused($typing)
                    .onSubmit(use)
                Text(verbatim: "\(hex.count)/\(Self.length)")
                    .font(.callout.monospacedDigit())
                    .foregroundStyle(clean && hex.count <= Self.length ? palette.muted : palette.danger)
                Button(app.chrome("bytesFill"), action: use)
                    .buttonStyle(PillStyle())
                    .disabled(!ready)
            }
            if let problem = clean ? failure : app.chrome("bytesBad") {
                Text(problem).font(.caption).foregroundStyle(palette.danger)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.waterSoft, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .onChange(of: text) { failure = nil }
        .task {
            // The window hands the first word the focus; here it belongs to the bytes.
            try? await Task.sleep(for: .milliseconds(60))
            typing = true
        }
    }

    private func use() {
        guard ready else { return }
        let bytes = hex
        Task {
            do { fill(try await Engine.fromEntropy(bytes).mnemonic) } catch { failure = error.localizedDescription }
        }
    }
}

/// The roster: eight employers, thirty-two contracts each.
struct BoardView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var board: Board?

    private var solved: Int { board?.clients.reduce(0) { $0 + $1.solved } ?? 0 }
    private var total: Int { board?.clients.reduce(0) { $0 + $1.total } ?? 0 }

    var body: some View {
        PanelPage {
            PanelHeader(
                panel: .board,
                title: app.chrome("eightClients"),
                subtitle: total > 0 ? app.chrome("closedOf", ["a": "\(solved)", "b": "\(total)"]) : nil
            )
        } content: {
            if let board, board.loaded {
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 12, alignment: .top), count: 4), spacing: 12) {
                    ForEach(board.clients) { client in card(client) }
                }
                HelpText(text: app.t("clientsHelp"))
            } else {
                WorkingLine(text: app.t("loadingBoard"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") {
            board = try? await Engine.board(app.lang)
            if board?.loaded == false {
                await Engine.loadContracts()
                board = try? await Engine.board(app.lang)
            }
        }
    }

    private func card(_ client: ClientCard) -> some View {
        Button {
            app.path.append(.client(client.slug))
        } label: {
            VStack(alignment: .leading, spacing: 4) {
                PortraitBanner(who: client.who, name: client.person, height: 132).padding(.bottom, 4)
                HStack {
                    Text(client.name).lineLimit(1)
                    Spacer(minLength: 4)
                    Text(verbatim: "\(client.solved)/\(client.total)").monospacedDigit()
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                Text(client.person).font(.body.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.8)
                Text(client.quote)
                    .font(.system(.callout, design: .serif))
                    .foregroundStyle(palette.soft)
                    .lineLimit(2, reservesSpace: true)
                HStack(spacing: 8) {
                    ForEach(Array(client.acts.enumerated()), id: \.offset) { _, state in
                        FolderView(state: state, width: 26)
                    }
                }
                .padding(.top, 4)
            }
            .padding(10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(FolderPress())
    }
}

/// One employer: a face, a creed, four acts of eight, and how they hide words.
struct ClientBoardView: View {
    let slug: String
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var client: ClientBoard?
    @State private var chosen: Int?

    private func act(_ client: ClientBoard) -> ClientAct? {
        client.acts.first { $0.act == chosen }
            ?? client.acts.first { act in act.cases.contains { $0.state == "open" } }
            ?? client.acts.first
    }

    var body: some View {
        PanelPage {
            if let client { hero(client) } else { PanelHeader(panel: .board) }
        } content: {
            if let client {
                let current = act(client)
                HStack(spacing: 12) {
                    ForEach(client.acts) { act in folder(act, active: act.act == current?.act) }
                }
                if let current {
                    VStack(alignment: .leading, spacing: Metrics.row) {
                        SectionTitle(text: current.title, meta: "\(current.solved)/\(current.total)")
                        ForEach(current.cases) { row in CaseRowView(row: row, showArchetype: true) }
                    }
                }
                WaterStrip {
                    Image(systemName: "text.magnifyingglass").foregroundStyle(.secondary)
                } text: {
                    Text(app.t("dialect")).font(.callout.weight(.semibold))
                    Text(client.dialect).font(.callout).fixedSize(horizontal: false, vertical: true)
                } action: {
                    EmptyView()
                }
            } else {
                WorkingLine(text: app.t("loadingBoard"))
            }
        }
        .task(id: "\(slug)·\(app.lang)·\(app.revision)") {
            client = try? await Engine.clientBoard(slug, app.lang)
        }
    }

    private func hero(_ client: ClientBoard) -> some View {
        HStack(alignment: .top, spacing: 18) {
            PortraitBanner(who: client.who, name: client.person, height: 170).frame(width: 220)
            VStack(alignment: .leading, spacing: 7) {
                Text("\(client.name) · \(client.district) · \(client.kind)")
                    .font(.caption)
                    .foregroundStyle(.secondary)
                Text(client.person).font(.system(size: 26, weight: .medium, design: .serif))
                StoryLines(lines: client.creed)
                if client.onLine {
                    Button(app.chrome("call")) { app.openLine(client.who) }
                        .buttonStyle(PillStyle(prominent: true))
                        .padding(.top, 4)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .background(palette.siltSoft, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    private func folder(_ act: ClientAct, active: Bool) -> some View {
        Button { chosen = act.act } label: {
            VStack(spacing: 4) {
                FolderView(state: act.folder, width: 50)
                Text(act.title).font(.callout.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.7)
                Text(verbatim: "\(act.solved)/\(act.total)").font(.caption.monospacedDigit()).foregroundStyle(.secondary)
            }
            .padding(12)
            .frame(maxWidth: .infinity)
            .background(active ? palette.surface : palette.sunken, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                    .strokeBorder(active ? palette.accent : palette.line, lineWidth: 1)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(FolderPress())
    }
}
