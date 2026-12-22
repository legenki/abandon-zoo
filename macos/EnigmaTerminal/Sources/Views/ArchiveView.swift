import SwiftUI

@MainActor
final class ArchiveModel: ObservableObject {
    @Published var query = ""
    @Published var results: [ArchiveHit] = []
    @Published var searched = false

    func run(lang: String) async {
        let text = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            results = []
            searched = false
            return
        }
        results = (try? await Engine.archive(text, lang))?.results ?? []
        searched = true
    }
}

/// Full-text search across every case file, in the language being read.
struct ArchiveView: View {
    @ObservedObject var model: ArchiveModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        PanelPage {
            PanelHeader(panel: .archive, title: app.t("archiveTitle"), subtitle: model.searched ? "\(model.results.count) \(app.t("casesCount"))" : nil)
        } content: {
            VStack(alignment: .leading, spacing: Metrics.row) {
                TextField(app.t("archivePlaceholder"), text: $model.query)
                    .modifier(FieldStyle())
                    .onChange(of: model.query) { _, _ in search() }
                HelpText(text: app.t("archiveHelp"))
            }
            if !model.searched {
                EmptyNote(panel: .archive, text: app.t("typeQuery"))
            } else if model.results.isEmpty {
                EmptyNote(symbol: "doc.questionmark", text: app.t("nothingInArchive"))
            } else {
                VStack(spacing: Metrics.row) {
                    ForEach(model.results) { hit in result(hit) }
                }
            }
        }
        .onHandoff(.archive) { handoff in
            model.query = handoff.value
            search()
        }
        .task(id: app.lang) { if model.searched { await model.run(lang: app.lang) } }
    }

    private func search() {
        Task { await model.run(lang: app.lang) }
    }

    /// The line as it was written, with what was looked for in terracotta.
    private func marked(_ line: String) -> AttributedString {
        var text = AttributedString(line)
        let needle = model.query.trimmingCharacters(in: .whitespacesAndNewlines)
        var from = text.startIndex
        while !needle.isEmpty, let found = text[from...].range(of: needle, options: [.caseInsensitive, .diacriticInsensitive]) {
            text[found].foregroundColor = palette.accent
            from = found.upperBound
        }
        return text
    }

    private func result(_ hit: ArchiveHit) -> some View {
        Button {
            app.openCase(hit.id)
        } label: {
            Card {
                HStack(spacing: 10) {
                    FolderView(state: hit.folder, width: 38)
                    Text(hit.number).font(.callout.monospacedDigit()).foregroundStyle(.secondary)
                    Text(hit.codename).font(.body.weight(.medium))
                    Spacer()
                    StateBadge(state: "open", text: "\(hit.count)")
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
                }
                ForEach(Array(hit.hits.enumerated()), id: \.offset) { _, line in
                    Text(marked(line))
                        .font(.system(.body, design: .serif))
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
