import SwiftUI

/// The folder, the book, the sheet, the witnesses, the errands and the notes —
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
    @State private var witness = ""
    @State private var word = ""
    @State private var paper = ""
    @State private var answer: [Notice] = []
    @State private var errands: ActaErrands?
    @State private var noteText = ""
    @State private var notes: [String] = []

    var body: some View {
        PanelPage {
            PanelHeader(panel: .acta)
        } content: {
            if let model {
                folder(model)
                book
                sheet(model)
                witnesses(model)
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
        if witness.isEmpty { witness = next.witnesses.people.first?.id ?? "" }
        if paper.isEmpty || !next.witnesses.papers.contains(where: { $0.id == paper }) {
            paper = next.witnesses.papers.first?.id ?? ""
        }
    }

    // MARK: Folder

    private func folder(_ model: ActaModel) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("papersTitle"), meta: "\(model.folder.count)")
            if model.folder.isEmpty {
                HelpText(text: app.say("papersEmpty"))
            } else {
                Card(padding: 4) {
                    ForEach(Array(model.folder.enumerated()), id: \.element.id) { index, item in
                        if index > 0 { Divider().overlay(palette.line) }
                        DisclosureGroup {
                            VStack(alignment: .leading, spacing: 6) {
                                ForEach(Array(item.lines.enumerated()), id: \.offset) { _, line in
                                    Text(line)
                                        .textSelection(.enabled)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                            }
                            .padding(.vertical, 6)
                        } label: {
                            Label(item.title, systemImage: "doc.text")
                                .font(.body.weight(.medium))
                        }
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                    }
                }
            }
        }
    }

    // MARK: Book

    private var book: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("bookLookupLabel"))
            HStack {
                TextField(app.say("bookPlaceholder"), text: $bookQuery)
                    .textFieldStyle(.roundedBorder)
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
                    HStack(alignment: .firstTextBaseline) {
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
                    .buttonStyle(.borderedProminent)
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
                .textFieldStyle(.roundedBorder)
                .frame(width: 110)
            TextField(app.say("actaYear"), text: binding(row.id, \.year))
                .textFieldStyle(.roundedBorder)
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

    // MARK: Witnesses

    private func witnesses(_ model: ActaModel) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("panelWitness"))
            if !model.witnesses.open {
                HelpText(text: app.say("askClosed"))
            } else {
                Card {
                    HStack {
                        Picker(app.say("panelWitness"), selection: $witness) {
                            ForEach(model.witnesses.people) { person in Text(person.name).tag(person.id) }
                        }
                        .labelsHidden()
                        .frame(maxWidth: 220)
                        TextField(app.say("panelWord"), text: $word)
                            .textFieldStyle(.roundedBorder)
                            .onSubmit(askNow)
                        Button(app.say("panelAsk"), action: askNow)
                    }
                    HStack {
                        Picker(app.say("panelCite"), selection: $paper) {
                            ForEach(model.witnesses.papers) { item in Text(item.title).tag(item.id) }
                        }
                        .labelsHidden()
                        Button(app.say("panelCite")) {
                            let who = witness
                            let reference = paper
                            Task {
                                answer = (try? await Engine.actaCite(who, reference, app.lang)) ?? []
                                await refreshAfterWitness()
                            }
                        }
                    }
                    NoticeStack(notices: answer)
                }
            }
        }
    }

    private func askNow() {
        let who = witness
        let text = word
        Task {
            answer = (try? await Engine.actaAsk(who, text, app.lang)) ?? []
            await refreshAfterWitness()
        }
    }

    /// A witness can hand over a paper or what an errand was for.
    private func refreshAfterWitness() async {
        guard let next = try? await Engine.acta(app.lang) else { return }
        model = next
        errands = next.errands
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
                    .textFieldStyle(.roundedBorder)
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
