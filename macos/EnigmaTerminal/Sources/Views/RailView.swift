import SwiftUI

@MainActor
final class RailModel: ObservableObject {
    enum Tab { case words, complete }

    private static let foldKey = "enigma-terminal/rail"

    @Published var wordsQuery = ""
    @Published var words: WordsResult?
    @Published var pattern = ""
    @Published var completion: CompleteResult?
    @Published var searching = false
    @Published var wordsOpen: Bool {
        didSet { UserDefaults.standard.set(wordsOpen ? "open" : "folded", forKey: "\(Self.foldKey)/words") }
    }
    @Published var completeOpen: Bool {
        didSet { UserDefaults.standard.set(completeOpen ? "open" : "folded", forKey: "\(Self.foldKey)/complete") }
    }

    init() {
        // The fold is remembered, under the web build's own keys.
        wordsOpen = UserDefaults.standard.string(forKey: "\(Self.foldKey)/words") != "folded"
        completeOpen = UserDefaults.standard.string(forKey: "\(Self.foldKey)/complete") != "folded"
    }

    func lookUp(lang: String) async {
        let text = wordsQuery.trimmingCharacters(in: .whitespaces)
        words = text.isEmpty ? nil : try? await Engine.words(text, lang)
    }

    func complete(lang: String) async {
        guard !pattern.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { return }
        searching = true
        completion = try? await Engine.complete(pattern, lang)
        searching = false
    }

    func recall(tab: Tab, value: String, lang: String) {
        switch tab {
        case .words:
            wordsOpen = true
            wordsQuery = value
            Task { await lookUp(lang: lang) }
        case .complete:
            completeOpen = true
            pattern = value
            Task { await complete(lang: lang) }
        }
    }
}

/// The two lookups a detective reaches for mid-thought, beside every page:
/// the BIP-39 wordlist, and the word a checksum can name.
struct RailView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        RailContent(model: app.rail)
    }
}

private struct RailContent: View {
    @ObservedObject var model: RailModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                DisclosureGroup(isExpanded: $model.wordsOpen) {
                    wordlist.padding(.top, 8)
                } label: {
                    Label(app.t("wordlistTitle"), systemImage: "character.book.closed.fill")
                        .font(.headline)
                }
                Divider()
                DisclosureGroup(isExpanded: $model.completeOpen) {
                    recovery.padding(.top, 8)
                } label: {
                    Label(app.t("completeTitle"), systemImage: "questionmark.square.dashed")
                        .font(.headline)
                }
            }
            .padding(16)
        }
        .scrollContentBackground(.hidden)
        .background(palette.bg)
    }

    private var wordlist: some View {
        VStack(alignment: .leading, spacing: 8) {
            TextField(app.t("wordPlaceholder"), text: $model.wordsQuery)
                .modifier(FieldStyle())
                .font(.body.monospaced())
                .onChange(of: model.wordsQuery) { _, _ in
                    Task { await model.lookUp(lang: app.lang) }
                }
            HelpText(text: app.t("wordlistHelp"))
            if let words = model.words {
                if words.items.isEmpty {
                    Text(app.t("nothingFound")).font(.callout).foregroundStyle(.secondary)
                } else {
                    if !words.label.isEmpty {
                        Text(words.label).font(.caption).foregroundStyle(.secondary)
                    }
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 6)], spacing: 6) {
                        ForEach(words.items) { item in
                            WordChip(index: item.index, word: item.word, hit: false) {
                                NSPasteboard.general.clearContents()
                                NSPasteboard.general.setString(item.word, forType: .string)
                            }
                            .help(app.t("copy"))
                        }
                    }
                }
            }
        }
    }

    private var recovery: some View {
        VStack(alignment: .leading, spacing: 8) {
            HelpText(text: app.t("completeHelp"))
            PhraseEditor(
                text: $model.pattern,
                // Nobody's phrase: a case's own would give the case away.
                placeholder: "river stone lamp window garden ? ticket pencil bridge cousin orange tunnel",
                minHeight: 72
            )
            HStack {
                Button(app.t("findCandidates")) { Task { await model.complete(lang: app.lang) } }
                    .buttonStyle(PillStyle(prominent: true))
                    .disabled(model.searching)
                if model.searching { ProgressView().controlSize(.small) }
            }
            if let result = model.completion {
                NoticeStack(notices: result.notices)
                    .marked("complete", refused: result.notices.contains { $0.kind == "danger" })
                LazyVGrid(columns: [GridItem(.adaptive(minimum: 104), spacing: 6)], spacing: 6) {
                    ForEach(result.candidates) { candidate in
                        WordChip(index: candidate.index, word: candidate.word, hit: candidate.caseId != nil) {
                            model.pattern = candidate.mnemonic
                        }
                        .help(candidate.mnemonic)
                    }
                }
            }
        }
    }
}

/// An index and a word; a candidate that opens a case is marked.
struct WordChip: View {
    let index: Int
    let word: String
    let hit: Bool
    let action: () -> Void
    @Environment(\.palette) private var palette

    var body: some View {
        Button(action: action) {
            HStack(spacing: 5) {
                Text(verbatim: "\(index)").font(.caption2.monospacedDigit()).foregroundStyle(.secondary)
                Text(word).font(.callout.monospaced())
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 5)
            .background(hit ? palette.ok.opacity(0.15) : palette.surface, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 6, style: .continuous)
                    .strokeBorder(hit ? palette.ok : palette.line, lineWidth: 1)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
