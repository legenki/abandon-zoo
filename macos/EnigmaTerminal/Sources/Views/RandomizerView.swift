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
    @Environment(\.palette) private var palette
    @State private var shown = false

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
                        .buttonStyle(PillStyle(prominent: true))
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.working)
                    if model.working { WorkingLine(text: app.t("deriving")) }
                }
                HelpText(text: app.t("randomHelp"))
            }

            if let result = model.result {
                HStack(alignment: .top, spacing: 14) {
                    Card {
                        SectionTitle(text: app.chrome("bitsTitle", ["n": "\(result.bits)"]), meta: app.chrome("bitsHelp"))
                            .padding(.bottom, 4)
                        BitGrid(hex: result.entropy)
                    }
                    VStack(alignment: .leading, spacing: 8) {
                        Text(app.chrome("bitsStory")).font(.system(size: 21, weight: .medium, design: .serif))
                        HelpText(text: app.chrome("bitsStoryHelp"))
                    }
                    .padding(18)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                    .background(palette.siltSoft, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
                }
                .fixedSize(horizontal: false, vertical: true)
                VStack(alignment: .leading, spacing: Metrics.row) {
                    HStack {
                        SectionTitle(text: "\(result.words.count) \(app.t("words").lowercased()) · \(result.bits) bits")
                        Spacer()
                        Button(app.chrome(shown ? "hideWords" : "showWords")) { shown.toggle() }.buttonStyle(PillStyle())
                        CopyButton(value: result.mnemonic).buttonStyle(PillStyle())
                    }
                    WordGrid(words: result.words, hidden: !shown)
                    Card { PairsView(rows: [["ENTROPY", result.entropy]]) }
                }
                WalletView(wallet: result.wallet)
                NoticeView(notice: Notice(kind: "warn", title: app.t("realWalletTitle"), lines: [app.t("realWalletBody")]))
            }
        }
    }
}

/// The entropy itself, a square a bit, in rows of sixteen.
private struct BitGrid: View {
    let hex: String
    @Environment(\.palette) private var palette

    private var bits: [Bool] {
        hex.compactMap(\.hexDigitValue).flatMap { nibble in (0..<4).map { nibble >> (3 - $0) & 1 == 1 } }
    }

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 16), spacing: 4) {
            ForEach(Array(bits.enumerated()), id: \.offset) { _, on in
                RoundedRectangle(cornerRadius: 3.5, style: .continuous)
                    .fill(on ? palette.glyph : palette.siltSoft)
                    .aspectRatio(1, contentMode: .fit)
            }
        }
        .accessibilityHidden(true)
    }
}
