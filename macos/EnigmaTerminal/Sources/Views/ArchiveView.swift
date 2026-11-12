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
                    .textFieldStyle(.roundedBorder)
                    .onChange(of: model.query) { _, _ in search() }
                HelpText(text: app.t("archiveHelp"))
            }
            if !model.searched {
                EmptyNote(symbol: Panel.archive.symbol, text: app.t("typeQuery"))
            } else if model.results.isEmpty {
                EmptyNote(symbol: "doc.questionmark", text: app.t("nothingInArchive"))
            } else {
                VStack(spacing: Metrics.row) {
                    ForEach(model.results) { hit in result(hit) }
                }
            }
        }
        .onAppear {
            if let handoff = app.take(.archive) {
                model.query = handoff.value
                search()
            }
        }
        .onChange(of: app.handoff) { _, _ in
            if let handoff = app.take(.archive) {
                model.query = handoff.value
                search()
            }
        }
        .task(id: app.lang) { if model.searched { await model.run(lang: app.lang) } }
    }

    private func search() {
        Task { await model.run(lang: app.lang) }
    }

    private func result(_ hit: ArchiveHit) -> some View {
        Button {
            app.openCase(hit.id)
        } label: {
            Card {
                HStack(spacing: 10) {
                    SigilView(seed: hit.sigil, size: 24)
                    Text(hit.number).font(.callout.monospacedDigit()).foregroundStyle(.secondary)
                    Text(hit.codename).font(.body.weight(.medium))
                    Spacer()
                    StateBadge(state: "open", text: "\(hit.count)")
                    Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.tertiary)
                }
                ForEach(Array(hit.hits.enumerated()), id: \.offset) { _, line in
                    Text(line)
                        .font(.callout.monospaced())
                        .foregroundStyle(.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(palette.sunken, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
