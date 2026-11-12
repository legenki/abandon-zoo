import Combine
import SwiftUI

@MainActor
final class ForgeModel: ObservableObject {
    @Published var name = ""
    @Published var anyCase = false
    @Published var estimate: ForgeEstimate?
    @Published var status: ForgeStatus?
    private var ticker: AnyCancellable?
    private var lang = "en"

    var running: Bool { status?.status == "running" }

    func price(lang: String) async {
        self.lang = lang
        estimate = try? await Engine.forgeEstimate(name, anyCase, lang)
    }

    func start(lang: String) async {
        self.lang = lang
        status = try? await Engine.forgeStart(name, anyCase, lang)
        guard running else { return }
        ticker = Timer.publish(every: 0.4, on: .main, in: .common)
            .autoconnect()
            .sink { [weak self] _ in
                guard let self else { return }
                Task { await self.poll(lang: self.lang) }
            }
    }

    func stop(lang: String) async {
        status = try? await Engine.forgeStop(lang)
        ticker = nil
    }

    func poll(lang: String) async {
        status = try? await Engine.forgeStatus(lang)
        if !running { ticker = nil }
    }
}

/// Strike a named stamp: a real phrase whose first address carries a name.
/// The search runs the web's own worker on every spare core.
struct NameforgeView: View {
    @ObservedObject var model: ForgeModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var showWIF = false

    var body: some View {
        PanelPage {
            PanelHeader(panel: .forge, subtitle: model.estimate?.tier)
        } content: {
            Text(app.t("forgeIntro"))
                .fixedSize(horizontal: false, vertical: true)

            VStack(alignment: .leading, spacing: Metrics.row) {
                HStack(spacing: 12) {
                    // The stamp always follows a legacy address's leading 1.
                    HStack(spacing: 1) {
                        Text(verbatim: "1")
                            .foregroundStyle(.secondary)
                        TextField(app.t("forgePlaceholder"), text: $model.name)
                            .textFieldStyle(.plain)
                            .autocorrectionDisabled()
                            .onSubmit(start)
                            .onChange(of: model.name) { _, value in
                                let clean = String(value.filter { $0.isASCII && ($0.isLetter || $0.isNumber) }
                                    .prefix(model.estimate?.maxLength ?? 6))
                                if clean != value { model.name = clean }
                                reprice()
                            }
                    }
                    .font(.title3.monospaced())
                    .padding(.horizontal, 10)
                    .padding(.vertical, 6)
                    .frame(width: 220)
                    .background(palette.sunken, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
                    Button(app.t("forgeStart"), action: start)
                        .buttonStyle(.borderedProminent)
                        .disabled(model.estimate?.stamp == nil || model.running)
                }
                OptionRow(label: app.t("forgeCase")) {
                    Picker(app.t("forgeCase"), selection: $model.anyCase) {
                        Text(app.t("forgeCaseExact")).tag(false)
                        Text(app.t("forgeCaseAny")).tag(true)
                    }
                    .help(model.anyCase ? app.t("forgeCaseAnyHelp") : app.t("forgeCaseExactHelp"))
                }
                .onChange(of: model.anyCase) { _, _ in reprice() }
            }

            if let estimate = model.estimate { readout(estimate) }

            // While it runs, or once stopped; a struck stamp replaces it, as in the web.
            if let status = model.status, status.status == "running" || status.status == "stopped" {
                progress(status)
            }

            if let stamp = model.status?.result { struck(stamp) }

            HelpText(text: app.t("forgeHelp"))
        }
        .task(id: app.lang) { await model.price(lang: app.lang) }
        .onAppear(perform: takeHandoff)
        .onChange(of: app.handoff) { _, _ in takeHandoff() }
    }

    private func reprice() {
        Task { await model.price(lang: app.lang) }
    }

    private func start() {
        showWIF = false
        Task { await model.start(lang: app.lang) }
    }

    private func takeHandoff() {
        guard let handoff = app.take(.forge) else { return }
        model.name = handoff.value
        reprice()
    }

    @ViewBuilder
    private func readout(_ estimate: ForgeEstimate) -> some View {
        if let hint = estimate.hint {
            HelpText(text: hint)
        }
        if let rows = estimate.rows {
            Card { PairsView(rows: rows) }
        }
        if let cheaper = estimate.cheaper { HelpText(text: cheaper) }
        if let notice = estimate.notice { NoticeView(notice: notice) }
    }

    private func progress(_ status: ForgeStatus) -> some View {
        Card {
            HStack {
                Text(status.workers).font(.callout).foregroundStyle(.secondary)
                Spacer()
                if status.status == "running" {
                    Button(app.t("forgeStop")) { Task { await model.stop(lang: app.lang) } }
                        .controlSize(.small)
                }
            }
            ProgressView(value: status.status == "struck" ? 1 : status.share)
            if !status.line.isEmpty {
                Text(status.line).font(.callout.monospaced()).foregroundStyle(.secondary)
            }
        }
    }

    private func struck(_ stamp: StampResult) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            NoticeView(notice: stamp.notice)
            if let note = stamp.caseNote { HelpText(text: note) }
            Card {
                HStack(spacing: 12) {
                    SigilView(seed: stamp.sigil, size: 40)
                    Text(stamp.address).font(.title3.monospaced()).textSelection(.enabled)
                }
                PairsView(rows: stamp.rows)
            }
            Card {
                HStack {
                    Text("WIF").font(.callout.weight(.semibold))
                    Spacer()
                    Button(showWIF ? app.t("forgeHide") : app.t("forgeShow")) { showWIF.toggle() }
                    CopyButton(value: stamp.wif)
                }
                .controlSize(.small)
                Text(showWIF ? stamp.wif : String(repeating: "•", count: 24))
                    .font(.callout.monospaced())
                    .textSelection(.enabled)
            }
            HStack {
                SectionTitle(text: "\(stamp.words.count) \(app.t("words").lowercased())")
                Spacer()
                CopyButton(value: stamp.mnemonic).controlSize(.small)
            }
            WordGrid(words: stamp.words)
            NoticeView(notice: Notice(kind: "warn", title: app.t("realWalletTitle"), lines: [app.t("realWalletBody")]))
        }
    }
}
