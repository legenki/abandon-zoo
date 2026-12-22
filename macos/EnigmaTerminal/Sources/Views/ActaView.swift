import SwiftUI

/// The folder, the book, the sheet, the errands and the notes —
/// the web's Acta panel, one sheet.
struct ActaView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    @State private var model: ActaModel?
    @State private var drafts: [Int: ActaDraft] = [:]
    @State private var bookQuery = ""
    @State private var bookAnswer: Notice?
    @State private var filed: ActaFileResult?
    @State private var hints: ActaHints?
    @State private var errands: ActaErrands?
    @State private var noteText = ""
    @State private var notes: [String] = []

    var body: some View {
        PanelPage {
            PanelHeader(panel: .acta)
        } content: {
            if let model {
                sheet(model)
                folder(model)
                book
                lineStrip(model)
                errandsSection
                notesSection
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") { await load() }
    }

    private func load() async {
        guard let next = try? await Engine.acta(app.lang) else { return }
        model = next
        hints = next.hints
        errands = next.errands
        notes = next.notes
        for row in next.rows where drafts[row.id] == nil { drafts[row.id] = row.saved }
    }

    // MARK: Folder

    private func folder(_ model: ActaModel) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("papersTitle"), meta: "\(model.folder.count)")
            if model.folder.isEmpty {
                HelpText(text: app.say("papersEmpty"))
            } else {
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 230), spacing: 10)], spacing: 10) {
                    ForEach(model.folder) { item in paper(item) }
                }
            }
        }
    }

    private func paper(_ item: ActaPaper) -> some View {
        Button { app.read(item.id) } label: {
            HStack(spacing: 10) {
                Image(systemName: "doc.text").foregroundStyle(palette.siltDeep)
                VStack(alignment: .leading, spacing: 1) {
                    Text(item.title).font(.callout.weight(.medium)).multilineTextAlignment(.leading)
                    if item.unread {
                        Text(app.chrome("unreadSheet")).font(.caption).foregroundStyle(palette.accent)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(12)
            .frame(maxWidth: .infinity, minHeight: 50, alignment: .leading)
            .background(palette.paper, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 11, style: .continuous)
                    .strokeBorder(item.unread ? palette.accent : palette.line, lineWidth: 1)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    // MARK: Book

    private var book: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("bookLookupLabel"))
            HStack {
                TextField(app.say("bookPlaceholder"), text: $bookQuery)
                    .modifier(FieldStyle())
                    .font(.body.monospaced())
                    .onSubmit(lookUp)
                Button(app.say("bookLookupButton"), action: lookUp)
            }
            if let bookAnswer { NoticeView(notice: bookAnswer) }
        }
    }

    private func lookUp() {
        let query = bookQuery
        Task { bookAnswer = try? await Engine.actaBook(query, app.lang) }
    }

    // MARK: Sheet

    private func sheet(_ model: ActaModel) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("actaTitle"))
            HelpText(text: app.say("actaRule"))
            HelpText(text: app.say("actaLimit"))
            ForEach(model.rows) { row in
                Card {
                    HStack(spacing: 10) {
                        FolderView(state: row.closed ? .closed : .new, width: 34)
                        Text(row.label).font(.body.weight(.semibold))
                        Spacer()
                        if let note = row.note {
                            StateBadge(state: "locked", text: note)
                        } else {
                            StateBadge(state: "solved", text: app.t("solved"))
                        }
                    }
                    rowFields(row, model)
                        .disabled(!row.closed)
                }
            }
            HStack {
                Button(app.say("actaFile")) { file(payFavour: false) }
                    .buttonStyle(PillStyle(prominent: true))
                if filed?.canPay == true {
                    Button(app.say("actaPay")) { file(payFavour: true) }
                }
            }
            if let filed { NoticeStack(notices: filed.notices) }
            if let hints { hintBox(hints) }
        }
    }

    private func binding(_ id: Int, _ field: WritableKeyPath<ActaDraft, String>) -> Binding<String> {
        Binding(
            get: { drafts[id]?[keyPath: field] ?? "" },
            set: { value in
                var draft = drafts[id] ?? .blank
                draft[keyPath: field] = value
                drafts[id] = draft
            }
        )
    }

    private func rowFields(_ row: ActaRow, _ model: ActaModel) -> some View {
        HStack(spacing: 10) {
            Picker(app.say("actaClient"), selection: binding(row.id, \.employer)) {
                Text(app.say("actaClient")).tag("")
                ForEach(model.clients) { client in Text(client.name).tag(client.slug) }
            }
            .labelsHidden()
            Picker(app.say("actaForm"), selection: binding(row.id, \.form)) {
                Text(app.say("actaForm")).tag("")
                ForEach(model.forms) { form in Text(form.label).tag(form.id) }
            }
            .labelsHidden()
            TextField(app.say("actaMember"), text: binding(row.id, \.member))
                .modifier(FieldStyle())
                .frame(width: 110)
            TextField(app.say("actaYear"), text: binding(row.id, \.year))
                .modifier(FieldStyle())
                .frame(width: 90)
        }
    }

    private func file(payFavour: Bool) {
        let rows = drafts
        Task {
            filed = try? await Engine.actaFile(rows, payFavour: payFavour, app.lang)
            await load()
        }
    }

    private func hintBox(_ hints: ActaHints) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            if let called = hints.called { NoticeView(notice: called) }
            ForEach(Array(hints.lines.enumerated()), id: \.offset) { _, line in HelpText(text: line) }
            HelpText(text: hints.debt)
            if hints.more {
                Button(app.say("actaHintButton")) {
                    Task { self.hints = try? await Engine.actaHint(app.lang) }
                }
            }
        }
        .padding(.top, 4)
    }

    // MARK: The line

    /// Questions are asked where the answers are kept.
    private func lineStrip(_ model: ActaModel) -> some View {
        WaterStrip {
            PanelIcon(panel: .line, size: 22)
        } text: {
            Text(model.witnesses.open ? app.chrome("askOnLine") : app.say("askClosed"))
                .font(.callout)
                .fixedSize(horizontal: false, vertical: true)
        } action: {
            if model.witnesses.open {
                Button(app.chrome("call")) { app.openLine(nil) }.buttonStyle(PillStyle())
            }
        }
    }

    // MARK: Errands

    @ViewBuilder
    private var errandsSection: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("panelErrands"))
            if let errands, errands.open {
                Card {
                    ForEach(errands.items) { errand in
                        HStack(alignment: .firstTextBaseline, spacing: 10) {
                            if errand.canSend {
                                Button(app.say("panelSend")) {
                                    Task { self.errands = try? await Engine.actaSend(errand.id, app.lang) }
                                }
                                .controlSize(.small)
                            } else {
                                Image(systemName: errand.status == "done" ? "checkmark.circle.fill" : "circle.dotted")
                                    .foregroundStyle(errand.status == "done" ? palette.ok : palette.muted)
                            }
                            Text(errand.line)
                                .font(.callout)
                                .foregroundStyle(errand.status == "open" ? .primary : .secondary)
                        }
                    }
                    if errands.out {
                        HStack {
                            Button(app.say("panelCheck")) {
                                Task { self.errands = try? await Engine.actaCheck(app.lang) }
                            }
                            Button(app.say("panelPayNow")) {
                                Task {
                                    self.errands = try? await Engine.actaPayNow(app.lang)
                                    self.hints = (try? await Engine.acta(app.lang))?.hints
                                }
                            }
                        }
                        .controlSize(.small)
                    }
                    NoticeStack(notices: errands.notices)
                }
            } else {
                HelpText(text: app.say("askClosed"))
            }
        }
    }

    // MARK: Notes

    private var notesSection: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("panelNotes"), meta: notes.isEmpty ? nil : "\(notes.count)")
            HStack {
                TextField(app.say("panelNote"), text: $noteText)
                    .modifier(FieldStyle())
                    .onSubmit(keepNote)
                Button(app.say("panelSave"), action: keepNote)
            }
            if !notes.isEmpty {
                Card {
                    ForEach(Array(notes.enumerated()), id: \.offset) { _, line in
                        Label(line, systemImage: "pencil.line")
                            .font(.callout)
                            .textSelection(.enabled)
                    }
                }
            }
        }
    }

    private func keepNote() {
        let text = noteText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        noteText = ""
        Task { notes = (try? await Engine.actaNote(text, app.lang)) ?? notes }
    }
}
