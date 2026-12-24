import SwiftUI

@MainActor
final class DecryptModel: ObservableObject {
    @Published var phrase = ""
    @Published var result: DecryptResult?
    @Published var warning: Notice?
    @Published var working = false
    @Published var deeper: PassphraseResult?
    @Published var wanted = false

    func run(lang: String) async {
        let text = phrase.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else { return }
        working = true
        warning = nil
        deeper = nil
        result = try? await Engine.decrypt(text, lang)
        wanted = result?.passphrase ?? false
        working = false
    }

    /// One more word on top of the phrase that is open.
    func add(_ word: String, lang: String) async {
        guard let phrase = result?.wallet?.mnemonic, !word.isEmpty else { return }
        deeper = try? await Engine.passphrase(phrase, word, lang)
    }
}

/// A phrase in, its keys and addresses out — and its case closed, if it has one.
struct DecryptView: View {
    @ObservedObject var model: DecryptModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var askingEntropy = false
    @State private var entropy = ""
    @State private var word = ""

    var body: some View {
        PanelPage {
            EmptyView()
        } content: {
            HeroPanel(art: "key") {
                HStack {
                    Text("BIP-39 · BIP-32 · BIP-44/49/84")
                    Spacer()
                    if let meta = app.meta {
                        Text("\(meta.operator) // \(app.say("sealLabel")) \(meta.seal)").monospaced().textSelection(.enabled)
                    }
                }
                .font(.caption)
                .foregroundStyle(.secondary)
                Text(app.chrome("oneKey")).font(.system(size: 26, weight: .medium, design: .serif))
                PhraseEditor(text: $model.phrase, placeholder: app.t("seedPlaceholder"))
                HStack {
                    Button(app.t("derive")) { Task { await model.run(lang: app.lang) } }
                        .buttonStyle(PillStyle(prominent: true))
                        .keyboardShortcut(.return, modifiers: .command)
                        .disabled(model.working || model.phrase.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                    Button(app.t("fromEntropy")) { askingEntropy = true }
                        .popover(isPresented: $askingEntropy, arrowEdge: .bottom) { entropyPrompt }
                    if model.working { WorkingLine(text: app.t("deriving")) }
                }
            }
            HStack(spacing: 10) {
                step("pipeWords", "BIP-39")
                step("pipeSum", "SHA-256")
                step("pipeSeed", "PBKDF2 × 2048")
                step("pipeKey", "secp256k1")
                step("pipeAddress", "BIP-44/49/84")
            }
            HelpText(text: app.t("decryptHelp"))

            if let warning = model.warning { NoticeView(notice: warning) }

            if let result = model.result {
                NoticeStack(notices: result.notices)
                if let hex = result.entropy {
                    Card { PairsView(rows: [["ENTROPY", hex]]) }
                }
                if let wallet = result.wallet {
                    WalletView(wallet: wallet)
                    if model.wanted { passphrase }
                }
            }
            WaterNote(symbol: "lock", text: app.chrome("neverReal"))
        }
        .onHandoff(.decrypt, perform: receive)
        // It can be asked for after the phrase was opened.
        .task(id: app.revision) { model.wanted = await Engine.passphraseWanted() }
    }

    private var passphrase: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("passTitle"))
            HelpText(text: app.say("passWarning"))
            HStack {
                TextField(app.say("passField"), text: $word)
                    .modifier(FieldStyle())
                    .font(.body.monospaced())
                    .autocorrectionDisabled()
                    .onSubmit(addWord)
                Button(app.say("passButton"), action: addWord)
                    .buttonStyle(PillStyle(prominent: true))
                    .disabled(word.isEmpty)
            }
            if let deeper = model.deeper {
                NoticeStack(notices: deeper.notices)
                WalletView(wallet: deeper.wallet)
            }
        }
    }

    private func addWord() {
        let text = word
        Task { await model.add(text, lang: app.lang) }
    }

    /// The road from words to an address; it lights once a phrase has walked it.
    private func step(_ key: String, _ detail: String) -> some View {
        let done = model.result?.wallet != nil
        return VStack(alignment: .leading, spacing: 2) {
            Text(app.chrome(key)).font(.callout.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.7)
            Text(detail).font(.caption).foregroundStyle(.secondary).lineLimit(1).minimumScaleFactor(0.7)
        }
        .padding(11)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 11, style: .continuous).strokeBorder(done ? palette.accent : palette.line, lineWidth: 1))
    }

    private var entropyPrompt: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(app.t("entropyPrompt")).font(.callout)
            TextField("00000000000000000000000000000000", text: $entropy)
                .modifier(FieldStyle())
                .font(.body.monospaced())
                .frame(width: 320)
                .onSubmit(useEntropy)
            HStack {
                Spacer()
                Button(app.chrome("cancel")) { askingEntropy = false }
                Button(app.t("derive"), action: useEntropy)
                    .buttonStyle(PillStyle(prominent: true))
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

    private func receive(_ handoff: Handoff) {
        if handoff.masked {
            model.result = nil
            model.warning = Notice(kind: "warn", title: app.t("maskedNote"), lines: [])
        } else {
            model.phrase = handoff.value
            Task { await model.run(lang: app.lang) }
        }
    }
}
