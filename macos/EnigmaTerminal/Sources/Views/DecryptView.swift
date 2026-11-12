import SwiftUI

@MainActor
final class DecryptModel: ObservableObject {
    @Published var phrase = ""
    @Published var result: DecryptResult?
    @Published var warning: Notice?
    @Published var working = false

    func run(lang: String) async {
        let text = phrase.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        working = true
        warning = nil
        result = try? await Engine.decrypt(text, lang)
        working = false
    }
}

/// A phrase in, its keys and addresses out — and its case closed, if it has one.
struct DecryptView: View {
    @ObservedObject var model: DecryptModel
    @EnvironmentObject private var app: AppState
    @State private var askingEntropy = false
    @State private var entropy = ""

    var body: some View {
        PanelPage {
            PanelHeader(panel: .decrypt, subtitle: "BIP-39 · BIP-32 · BIP-44/49/84")
        } content: {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("seedLabel"))
                PhraseEditor(text: $model.phrase, placeholder: app.t("seedPlaceholder"))
                HStack {
                    Button(app.t("derive")) { Task { await model.run(lang: app.lang) } }
                        .buttonStyle(.borderedProminent)
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.working || model.phrase.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    Button(app.t("fromEntropy")) { askingEntropy = true }
                        .popover(isPresented: $askingEntropy, arrowEdge: .bottom) { entropyPrompt }
                    if model.working { WorkingLine(text: app.t("deriving")) }
                }
                HelpText(text: app.t("decryptHelp"))
            }

            if let warning = model.warning { NoticeView(notice: warning) }

            if let result = model.result {
                NoticeStack(notices: result.notices)
                if let hex = result.entropy {
                    Card { PairsView(rows: [["ENTROPY", hex]]) }
                }
                if let wallet = result.wallet { WalletView(wallet: wallet) }
            }
        }
        .onAppear(perform: takeHandoff)
        .onChange(of: app.handoff) { _, _ in takeHandoff() }
    }

    private var entropyPrompt: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(app.t("entropyPrompt")).font(.callout)
            TextField("00000000000000000000000000000000", text: $entropy)
                .textFieldStyle(.roundedBorder)
                .font(.body.monospaced())
                .frame(width: 320)
                .onSubmit(useEntropy)
            HStack {
                Spacer()
                Button(app.chrome("cancel")) { askingEntropy = false }
                Button(app.t("derive"), action: useEntropy)
                    .buttonStyle(.borderedProminent)
                    .keyboardShortcut(.defaultAction)
            }
        }
        .padding(16)
    }

    private func useEntropy() {
        let hex = entropy
        askingEntropy = false
        Task {
            do {
                let answer = try await Engine.fromEntropy(hex)
                model.phrase = answer.mnemonic
                await model.run(lang: app.lang)
            } catch {
                model.result = nil
                model.warning = Notice(kind: "danger", title: "ENTROPY REJECTED", lines: [error.localizedDescription])
            }
        }
    }

    private func takeHandoff() {
        guard let handoff = app.take(.decrypt) else { return }
        if handoff.masked {
            model.result = nil
            model.warning = Notice(kind: "warn", title: app.t("maskedNote"), lines: [])
        } else {
            model.phrase = handoff.value
            Task { await model.run(lang: app.lang) }
        }
    }
}
