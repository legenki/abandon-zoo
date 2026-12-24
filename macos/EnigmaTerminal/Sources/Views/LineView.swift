import SwiftUI

/// The line: everybody who has written, the conversation, and beside it the
/// words and sheets that can be put to a witness.
struct LineView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var model: LineModel?
    @State private var word = ""
    @State private var busy = false
    /// What was just said, on screen before the core has taken it in.
    @State private var pending: LineMessage?
    @State private var hold: Hold?
    @State private var pacing: Task<Void, Never>?
    @FocusState private var typing: Bool
    @Environment(\.accessibilityReduceMotion) private var still

    /// Answers that have come but are not shown yet.
    private struct Hold {
        let who: String
        /// The line as it was: a new word is not listed before it is spoken.
        let before: LineModel
        var left: Int
        var dots = false
    }

    private var answering: Bool { hold?.dots == true && person?.silent == false }

    private func shown(_ model: LineModel) -> [LineMessage] {
        Array(model.messages.dropLast(hold?.left ?? 0)) + (pending.map { [$0] } ?? [])
    }

    private var person: LinePerson? { model?.people.first { $0.id == model?.who } }
    private var canAsk: Bool { person?.askable == true && !busy }
    private var canSay: Bool { !busy && (person?.askable == true || person?.door == true || person?.chat == true) }
    /// Whether a sentence will be understood, or only a word.
    private var ownWords: Bool { Wits.ready(app.lang) }

    var body: some View {
        Group {
            if let model {
                if model.people.isEmpty {
                    EmptyNote(panel: .line, text: app.chrome("lineEmpty"))
                        .frame(maxWidth: 380)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                } else {
                    GeometryReader { proxy in
                        HStack(alignment: .top, spacing: 14) {
                            people(model).frame(width: proxy.size.width > 760 ? 210 : 176)
                            conversation(model)
                            if proxy.size.width > 700 && person?.askable == true {
                                evidence(hold?.before ?? model).frame(width: 196)
                            }
                        }
                        .padding(16)
                    }
                }
            } else {
                WorkingLine(text: app.t("working")).frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .marked("line", .top, inset: 16)
        .background(palette.bg)
        .task(id: "\(app.lineWho ?? "")·\(app.lang)·\(app.revision)") {
            // Whoever is speaking loads the line when they are done.
            if busy, app.lineWho == nil || app.lineWho == model?.who { return }
            await load()
        }
        #if SNAPSHOTS
        .onReceive(NotificationCenter.default.publisher(for: .init("snapshot.say"))) { note in
            ask(note.object as? String ?? "")
        }
        #endif
    }

    private func load() async {
        let unread = app.desk.unread
        guard let next = try? await Engine.line(app.lineWho, app.lang) else { return }
        if next.who != hold?.who { settle() }
        // What was said to one person does not follow the player to another.
        if next.who != model?.who { pending = nil }
        model = next
        // Opening a thread reads it; the counts in the sidebar follow.
        if unread > 0 { await app.refreshDesk() }
    }

    // MARK: People

    private func people(_ model: LineModel) -> some View {
        ScrollView {
            VStack(spacing: 4) {
                ForEach(model.people) { entry in
                    Button { app.lineWho = entry.id } label: {
                        HStack(spacing: 9) {
                            Portrait(who: entry.id, name: entry.name, size: 32)
                            VStack(alignment: .leading, spacing: 1) {
                                Text(entry.name).font(.callout.weight(.semibold)).lineLimit(1)
                                Text(entry.id == hold?.who ? app.chrome(answering ? "answering" : "onLine") : entry.preview).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                            }
                            Spacer(minLength: 0)
                            if entry.unread > 0 {
                                Circle().fill(palette.accent).frame(width: 7, height: 7)
                            }
                        }
                        .padding(7)
                        .background(
                            entry.id == model.who ? palette.selection : Color.clear,
                            in: RoundedRectangle(cornerRadius: 10, style: .continuous)
                        )
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    // MARK: Conversation

    private func conversation(_ model: LineModel) -> some View {
        VStack(spacing: 0) {
            if let person { header(person) }
            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: 10) {
                        ForEach(shown(model)) { message in
                            bubble(message).id(message.id)
                        }
                        if answering { dots.id("answering") }
                    }
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .defaultScrollAnchor(.bottom)
                .contentShape(Rectangle())
                .onTapGesture { settle() }
                .onChange(of: answering ? "answering" : shown(model).last?.id) { _, last in
                    guard let last else { return }
                    withAnimation { proxy.scrollTo(last, anchor: .bottom) }
                    // The footer can change height with the answer: settle again.
                    Task {
                        try? await Task.sleep(for: .milliseconds(400))
                        proxy.scrollTo(last, anchor: .bottom)
                    }
                }
            }
            if let person {
                if person.askable {
                    // She will not talk before she is shown it, so it is not left among the sheets.
                    if let alibi = model.alibi {
                        Button(alibi) { show(alibi) }
                            .buttonStyle(PillStyle(prominent: true))
                            .disabled(!canAsk)
                            .padding(.top, 10)
                    }
                    composer(app.chrome(ownWords ? "askOwn" : "wordField"))
                } else if person.door {
                    doorway(model.tactics)
                } else if person.chat {
                    correspondence(model.tactics)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(palette.sunken, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func header(_ person: LinePerson) -> some View {
        HStack(spacing: 12) {
            Portrait(who: person.id, name: person.name, size: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(person.name).font(.title3.weight(.semibold)).lineLimit(1)
                let line = [person.client, person.place].compactMap { $0 }.joined(separator: " · ")
                if !line.isEmpty {
                    Text(line).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
            }
            Spacer(minLength: 6)
            Text(app.chrome(person.silent ? "noAnswer" : answering ? "answering" : "onLine"))
                .font(.caption)
                .padding(.horizontal, 9)
                .padding(.vertical, 3)
                .background(palette.surface, in: Capsule())
                .fixedSize()
        }
        .padding(14)
    }

    /// Somebody is answering. A click brings the answer at once.
    private var dots: some View {
        Button { settle() } label: {
            Image(systemName: "ellipsis")
                .font(.title3.weight(.bold))
                .symbolEffect(.variableColor.iterative, options: .repeating, isActive: !still)
                .foregroundStyle(palette.muted)
                .padding(.horizontal, 14)
                .frame(height: 36)
                .background(palette.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .help(app.chrome("answerNow"))
        .accessibilityLabel(app.chrome("answering"))
        .accessibilityHint(app.chrome("answerNow"))
    }

    @ViewBuilder
    private func bubble(_ message: LineMessage) -> some View {
        if message.me && message.own {
            VStack(alignment: .trailing, spacing: 3) {
                Text(message.ask ?? "")
                    .font(.callout.weight(.medium))
                    .fixedSize(horizontal: false, vertical: true)
                    .foregroundStyle(palette.isDark ? palette.ink : palette.paper)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(
                        palette.isDark ? palette.waterSoft : palette.glyph,
                        in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                    )
                if let heard = message.heard {
                    Text(app.chrome("heardAs", ["w": heard])).font(.caption).foregroundStyle(.secondary)
                }
            }
            .frame(maxWidth: 420, alignment: .trailing)
            .frame(maxWidth: .infinity, alignment: .trailing)
        } else if message.me {
            HStack(spacing: 7) {
                Text(app.chrome(message.cite == nil ? "kindAsk" : "showSheet")).font(.caption).opacity(0.65)
                Text(message.cite ?? message.ask ?? "").font(.callout.weight(.medium))
            }
            .foregroundStyle(palette.isDark ? palette.ink : palette.paper)
            .padding(.horizontal, 12)
            .padding(.vertical, 7)
            .background(palette.isDark ? palette.waterSoft : palette.glyph, in: Capsule())
            .frame(maxWidth: .infinity, alignment: .trailing)
        } else {
            VStack(alignment: .leading, spacing: 7) {
                StoryLines(lines: message.lines)
                ForEach(message.papers) { paper in
                    Button { app.read(paper.id) } label: {
                        Label(paper.title, systemImage: "doc.text").font(.callout.weight(.medium))
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(palette.accent)
                }
                if message.game == "open" {
                    Button(app.chrome("gameOpen")) { app.openGame("offer") }.buttonStyle(PillStyle(prominent: true))
                } else if let game = message.game {
                    Text(app.chrome(game == "done" ? "gameSolved" : "gameGone")).font(.caption).foregroundStyle(.secondary)
                }
                if let note = message.note {
                    Text(note).font(.caption.weight(.medium)).foregroundStyle(palette.accent)
                        .fixedSize(horizontal: false, vertical: true)
                }
                if let word = message.word {
                    Text(app.chrome("newWordGot", ["w": word])).font(.caption.weight(.medium)).foregroundStyle(palette.accent)
                }
            }
            .padding(12)
            .background(palette.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            .frame(maxWidth: 460, alignment: .leading)
            .padding(.trailing, 24)
        }
    }

    /// The doorman: any words where they can be understood, five ways anywhere.
    private func doorway(_ tactics: [LineTactic]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if !tactics.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    if ownWords { Text(app.chrome("doorChips")).font(.caption).foregroundStyle(.secondary) }
                    chips(tactics) { knock($0) }
                }
                .disabled(busy)
                .padding(.horizontal, 14)
                .padding(.top, 10)
                .padding(.bottom, ownWords ? 0 : 14)
                if ownWords { composer(app.chrome("doorField")) }
            } else {
                Button(app.chrome("openIt")) { knock("honesty") }
                    .buttonStyle(PillStyle())
                    .disabled(busy)
                    .padding(14)
            }
        }
    }

    /// A client: any words, or one of the ready phrases.
    private func correspondence(_ topics: [LineTactic]) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            chips(topics) { write($0) }
                .disabled(busy)
                .padding(.horizontal, 14)
                .padding(.top, 10)
            composer(app.chrome("writeField"))
        }
    }

    private func chips(_ tactics: [LineTactic], _ action: @escaping (String) -> Void) -> some View {
        Flow {
            ForEach(tactics.filter { $0.label != nil }) { tactic in
                Button(tactic.label ?? "") { action(tactic.id) }
                    .buttonStyle(.plain)
                    .font(.callout)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(palette.surface, in: Capsule())
                    .overlay(Capsule().strokeBorder(palette.line, lineWidth: 1))
            }
        }
    }

    private func composer(_ hint: String) -> some View {
        HStack(spacing: 8) {
            TextField(hint, text: $word)
                .textFieldStyle(.plain)
                .focused($typing)
                .onSubmit { ask(word) }
            Button { ask(word) } label: {
                Image(systemName: "paperplane.fill")
                    .font(.system(size: 11))
                    .foregroundStyle(.white)
                    .frame(width: 26, height: 26)
                    .background(palette.btn, in: Circle())
            }
            .buttonStyle(.plain)
            .disabled(!canSay || word.trimmingCharacters(in: .whitespaces).isEmpty)
            .accessibilityLabel(app.chrome("kindAsk"))
        }
        .padding(.leading, 14)
        .padding(.trailing, 5)
        .padding(.vertical, 5)
        .background(palette.surface, in: Capsule())
        .overlay(Capsule().strokeBorder(palette.line, lineWidth: 1))
        .padding(14)
    }

    // MARK: Words and sheets

    private func evidence(_ model: LineModel) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 10) {
                SectionTitle(text: app.chrome("wordsSeen"))
                Flow {
                    ForEach(model.words, id: \.word) { item in
                        Button(item.word) { ask(item.word) }
                            .buttonStyle(.plain)
                            .font(.callout)
                            .padding(.horizontal, 10)
                            .padding(.vertical, 4)
                            .background(item.asked ? Color.clear : palette.surface, in: Capsule())
                            .overlay(Capsule().strokeBorder(palette.line, lineWidth: 1))
                            .foregroundStyle(item.asked ? palette.muted : palette.ink)
                    }
                }
                HelpText(text: app.chrome("wordsHelp"))
                if !model.papers.isEmpty {
                    SectionTitle(text: app.chrome("showSheet")).padding(.top, 8)
                    ForEach(model.papers) { paper in sheet(paper) }
                }
            }
            .disabled(!canAsk)
        }
    }

    private func sheet(_ paper: LinePaper) -> some View {
        Button {
            // An unread sheet is read first: nobody shows what they have not seen.
            if paper.unread { app.read(paper.id) } else { cite(paper.id) }
        } label: {
            HStack(spacing: 9) {
                Image(systemName: "doc.text").foregroundStyle(palette.siltDeep)
                VStack(alignment: .leading, spacing: 1) {
                    Text(paper.title).font(.callout.weight(.medium)).multilineTextAlignment(.leading)
                    if paper.unread || paper.shown {
                        Text(app.chrome(paper.unread ? "unreadSheet" : "shown"))
                            .font(.caption)
                            .foregroundStyle(paper.unread ? palette.accent : palette.muted)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(9)
            .background(palette.paper, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    private func ask(_ text: String) {
        let clean = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let model, let who = model.who, let person, canSay, !clean.isEmpty else { return }
        word = ""
        let sentence = person.door || person.chat || clean.contains(" ")
        speak(mine(ask: clean, own: sentence)) {
            if person.door {
                await Scenes.say(clean, model.tactics, app.lang)
            } else if person.chat {
                await Scenes.chat(who, clean, model.tactics, app.lang)
            } else {
                await Scenes.ask(who, clean, app.lang)
            }
        }
    }

    private func write(_ topic: String) {
        guard let model, let who = model.who else { return }
        let said = model.tactics.first { $0.id == topic }?.label
        speak(mine(ask: said, own: true)) { await Engine.chatSay(who, topic, "") }
    }

    private func knock(_ tactic: String) {
        speak(nil) { await Engine.doorSay(tactic, "") }
    }

    private func cite(_ paper: String) {
        guard let model, let who = model.who, canAsk else { return }
        speak(mine(cite: model.papers.first { $0.id == paper }?.title)) {
            _ = try? await Engine.actaCite(who, paper, app.lang)
        }
    }

    /// The player's own first filing, which is a number and not a sheet.
    private func show(_ alibi: String) {
        guard let who = model?.who, canAsk else { return }
        speak(mine(ask: alibi, own: true)) {
            _ = try? await Engine.actaCite(who, "filing", app.lang)
        }
    }

    private func mine(ask: String? = nil, own: Bool = false, cite: String? = nil) -> LineMessage {
        LineMessage(id: "pending", me: true, ask: ask, heard: nil, own: own, cite: cite, lines: [], papers: [], word: nil, height: nil)
    }

    // MARK: Pace

    /// Say something, then let the answer take its time.
    private func speak(_ message: LineMessage?, _ act: @escaping () async -> Void) {
        guard canSay, let before = model, let who = before.who else { return }
        // Speaking over somebody who is still answering: they finish first.
        settle()
        busy = true
        pending = message
        let started = Date.now
        Task {
            await act()
            guard app.lineWho == nil || app.lineWho == who,
                  let next = try? await Engine.line(who, app.lang),
                  app.lineWho == nil || app.lineWho == who
            else {
                pending = nil
                busy = false
                await load()
                return
            }
            let answers = next.messages == before.messages ? 0 : next.messages.reversed().prefix { !$0.me }.count
            // A door already open has nothing of the player's to answer.
            if answers > 0, answers < next.messages.count, message != nil || before.tactics.isEmpty == false {
                hold = Hold(who: who, before: before, left: answers)
                pacing = Task { await pace(who, Array(next.messages.suffix(answers)), since: started) }
            }
            pending = nil
            model = next
            busy = false
        }
    }

    private func pace(_ who: String, _ answers: [LineMessage], since started: Date) async {
        // Time the game spent understanding the sentence counts as reading it.
        var spent = Date.now.timeIntervalSince(started)
        for answer in answers {
            let time = Pace.of(who, answer)
            guard await rest(time.pause - spent) else { return }
            spent = 0
            hold?.dots = true
            guard await rest(time.answering) else { return }
            hold?.dots = false
            hold?.left -= 1
        }
        hold = nil
    }

    /// False when the wait was cut short.
    private func rest(_ seconds: Double) async -> Bool {
        if seconds > 0 { try? await Task.sleep(for: .seconds(seconds)) }
        return !Task.isCancelled
    }

    /// Show everything that has been answered.
    private func settle() {
        pacing?.cancel()
        pacing = nil
        hold = nil
    }
}
