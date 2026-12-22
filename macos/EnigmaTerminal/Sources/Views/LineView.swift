import SwiftUI

/// The line: everybody who has written, the conversation, and beside it the
/// words and sheets that can be put to a witness.
struct LineView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var model: LineModel?
    @State private var word = ""
    @State private var busy = false
    @FocusState private var typing: Bool

    private var person: LinePerson? { model?.people.first { $0.id == model?.who } }
    private var canAsk: Bool { person?.askable == true && !busy }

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
                                evidence(model).frame(width: 196)
                            }
                        }
                        .padding(16)
                    }
                }
            } else {
                WorkingLine(text: app.t("working")).frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .background(palette.bg)
        .task(id: "\(app.lineWho ?? "")·\(app.lang)·\(app.revision)") { await load() }
    }

    private func load() async {
        let unread = app.desk.unread
        guard let next = try? await Engine.line(app.lineWho, app.lang) else { return }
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
                                Text(entry.preview).font(.caption).foregroundStyle(.secondary).lineLimit(1)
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
                        ForEach(model.messages) { message in
                            bubble(message).id(message.id)
                        }
                    }
                    .padding(14)
                    .frame(maxWidth: .infinity)
                }
                .defaultScrollAnchor(.bottom)
                .onChange(of: model.messages.last?.id) { _, last in
                    if let last { withAnimation { proxy.scrollTo(last, anchor: .bottom) } }
                }
            }
            if let person {
                if person.askable {
                    composer
                } else {
                    HelpText(text: app.chrome("writesOnlyHelp")).padding(14)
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
            Text(app.chrome(person.silent ? "noAnswer" : person.askable ? "onLine" : "writesOnly"))
                .font(.caption)
                .padding(.horizontal, 9)
                .padding(.vertical, 3)
                .background(palette.surface, in: Capsule())
                .fixedSize()
        }
        .padding(14)
    }

    @ViewBuilder
    private func bubble(_ message: LineMessage) -> some View {
        if message.me {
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

    private var composer: some View {
        HStack(spacing: 8) {
            TextField(app.chrome("wordField"), text: $word)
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
            .disabled(!canAsk || word.trimmingCharacters(in: .whitespaces).isEmpty)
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
        guard let who = model?.who, canAsk, !clean.isEmpty else { return }
        busy = true
        word = ""
        Task {
            _ = try? await Engine.actaAsk(who, clean, app.lang)
            await load()
            busy = false
        }
    }

    private func cite(_ paper: String) {
        guard let who = model?.who, canAsk else { return }
        busy = true
        Task {
            _ = try? await Engine.actaCite(who, paper, app.lang)
            await load()
            busy = false
        }
    }
}
