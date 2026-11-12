import SwiftUI

@MainActor
final class RandomModel: ObservableObject {
    @Published var count = 12
    @Published var result: RandomResult?
    @Published var working = false

    func generate(lang: String) async {
        working = true
        result = try? await Engine.random(count, lang)
        working = false
    }
}

/// A fresh phrase from the system's secure randomness, and everything it opens.
struct RandomizerView: View {
    @ObservedObject var model: RandomModel
    @EnvironmentObject private var app: AppState

    var body: some View {
        PanelPage {
            PanelHeader(panel: .random, subtitle: app.t("randomTitle"))
        } content: {
            VStack(alignment: .leading, spacing: Metrics.row) {
                HStack(spacing: 16) {
                    OptionRow(label: app.t("words")) {
                        Picker(app.t("words"), selection: $model.count) {
                            ForEach([12, 15, 18, 21, 24], id: \.self) { Text(verbatim: "\($0)").tag($0) }
                        }
                    }
                    Button(app.t("generate")) { Task { await model.generate(lang: app.lang) } }
                        .buttonStyle(.borderedProminent)
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.working)
                    if model.working { WorkingLine(text: app.t("deriving")) }
                }
                HelpText(text: app.t("randomHelp"))
            }

            if let result = model.result {
                VStack(alignment: .leading, spacing: Metrics.row) {
                    HStack {
                        SectionTitle(text: "\(result.words.count) \(app.t("words").lowercased()) · \(result.bits) bits")
                        Spacer()
                        CopyButton(value: result.mnemonic).controlSize(.small)
                    }
                    WordGrid(words: result.words)
                    Card { PairsView(rows: [["ENTROPY", result.entropy]]) }
                }
                WalletView(wallet: result.wallet)
                NoticeView(notice: Notice(kind: "warn", title: app.t("realWalletTitle"), lines: [app.t("realWalletBody")]))
            }
        }
    }
}
