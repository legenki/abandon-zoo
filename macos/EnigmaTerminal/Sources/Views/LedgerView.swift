import SwiftUI

@MainActor
final class LedgerModel: ObservableObject {
    @Published var address = ""
    @Published var providers: [ChainProvider] = []
    @Published var result: LedgerResult?
    @Published var txs: [TxRow] = []
    @Published var more = false
    @Published var label = ""
    @Published var pageNotice: Notice?
    @Published var working = false
    @Published var paging = false

    func load() async {
        if providers.isEmpty { providers = (try? await Engine.providers()) ?? [] }
        if address.isEmpty, let wallet = await Engine.currentWallet() { address = wallet.primary }
    }

    func choose(_ key: String) async {
        providers = (try? await Engine.setProvider(key)) ?? providers
    }

    func read(lang: String) async {
        working = true
        txs = []
        more = false
        label = ""
        pageNotice = nil
        result = try? await Engine.ledgerRead(address, lang)
        working = false
        if result?.card != nil { await loadMore(lang: lang) }
    }

    func loadMore(lang: String) async {
        paging = true
        if let page = try? await Engine.ledgerMore(lang) {
            txs += page.txs
            more = page.more
            label = page.label
            pageNotice = page.notice
        }
        paging = false
    }
}

/// One address: the balance, the three paths of a loaded phrase, the history.
struct LedgerView: View {
    @ObservedObject var model: LedgerModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        PanelPage {
            PanelHeader(panel: .ledger, subtitle: model.providers.first(where: \.active)?.name)
        } content: {
            VStack(alignment: .leading, spacing: Metrics.row) {
                HStack {
                    TextField("1… / 3… / bc1…", text: $model.address)
                        .textFieldStyle(.roundedBorder)
                        .font(.body.monospaced())
                        .onSubmit(read)
                    Button(app.t("read"), action: read)
                        .buttonStyle(.borderedProminent)
                        .disabled(model.working)
                }
                if !model.providers.isEmpty {
                    OptionRow(label: app.t("source")) {
                        Picker(app.t("source"), selection: Binding(
                            get: { model.providers.first(where: \.active)?.key ?? "" },
                            set: { key in Task { await model.choose(key) } }
                        )) {
                            ForEach(model.providers) { Text($0.name).tag($0.key) }
                        }
                    }
                }
                HelpText(text: app.t("ledgerHelp"))
            }

            if model.working { WorkingLine(text: app.t("working")) }

            if let result = model.result {
                NoticeStack(notices: result.notices)
                if let card = result.card { balance(card) }
                if let paths = result.paths, !paths.isEmpty { pathTable(paths) }
                if result.card != nil { history }
            }
        }
        .task { await model.load() }
        .onAppear(perform: takeHandoff)
        .onChange(of: app.handoff) { _, _ in takeHandoff() }
    }

    private func read() {
        Task { await model.read(lang: app.lang) }
    }

    private func takeHandoff() {
        guard let handoff = app.take(.ledger) else { return }
        if !handoff.value.isEmpty { model.address = handoff.value }
        read()
    }

    private func balance(_ card: LedgerCard) -> some View {
        Card {
            HStack(spacing: 12) {
                SigilView(seed: card.sigil, size: 34)
                Text(card.address)
                    .font(.callout.monospaced())
                    .textSelection(.enabled)
                    .lineLimit(1)
                    .truncationMode(.middle)
                Spacer()
                CopyButton(value: card.address).labelStyle(.iconOnly).controlSize(.small)
            }
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                Text(card.btc)
                    .font(.system(size: 30, weight: .semibold, design: .monospaced))
                    .textSelection(.enabled)
                Text("BTC").font(.title3).foregroundStyle(.secondary)
                Spacer()
                if !card.fiat.isEmpty {
                    Text(card.fiat).font(.callout).foregroundStyle(.secondary)
                }
            }
            if let pending = card.pending {
                NoticeView(notice: Notice(kind: "info", title: app.t("pending"), lines: [pending]))
            }
            Divider().overlay(palette.line)
            PairsView(rows: card.rows)
        }
    }

    private func pathTable(_ paths: [LedgerPath]) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.t("threePaths"))
            Card(padding: 0) {
                ForEach(Array(paths.enumerated()), id: \.element.id) { index, path in
                    if index > 0 { Divider().overlay(palette.line) }
                    HStack(spacing: 10) {
                        SigilView(seed: path.sigil, size: 24)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(path.path).font(.caption.monospaced()).foregroundStyle(.secondary)
                            Text(path.address)
                                .font(.callout.monospaced())
                                .lineLimit(1)
                                .truncationMode(.middle)
                                .textSelection(.enabled)
                        }
                        Spacer(minLength: 8)
                        VStack(alignment: .trailing, spacing: 2) {
                            Text(path.balance).font(.callout.monospaced())
                            Text("\(path.txs) TX").font(.caption.monospaced()).foregroundStyle(.secondary)
                        }
                        StateBadge(state: path.used ? "warn" : "muted", text: app.t(path.used ? "used" : "unused"))
                    }
                    .padding(.horizontal, 12)
                    .padding(.vertical, 9)
                }
            }
        }
    }

    private var history: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.t("history"), meta: model.label)
            if !model.txs.isEmpty {
                Card(padding: 0) {
                    ForEach(Array(model.txs.enumerated()), id: \.element.id) { index, tx in
                        if index > 0 { Divider().overlay(palette.line) }
                        txRow(tx)
                    }
                }
            }
            if let notice = model.pageNotice { NoticeView(notice: notice) }
            HStack {
                if model.paging { WorkingLine(text: app.t("working")) }
                if model.more && !model.paging {
                    Button(app.t("loadMore")) { Task { await model.loadMore(lang: app.lang) } }
                }
            }
        }
    }

    private func txRow(_ tx: TxRow) -> some View {
        HStack(spacing: 10) {
            Image(systemName: tx.incoming ? "arrow.down.left" : "arrow.up.right")
                .font(.callout.weight(.semibold))
                .foregroundStyle(tx.incoming ? palette.ok : palette.danger)
                .frame(width: 18)
                .help(tx.incoming ? app.t("received") : app.t("sent"))
            Text(tx.amount)
                .font(.callout.monospaced().weight(.medium))
                .frame(minWidth: 130, alignment: .leading)
            VStack(alignment: .leading, spacing: 1) {
                Text("\(tx.height) · \(tx.when)")
                Text("\(tx.fee) · \(tx.flow)")
            }
            .font(.caption.monospaced())
            .foregroundStyle(.secondary)
            Spacer(minLength: 8)
            if let url = URL(string: tx.url) {
                Link(tx.short, destination: url)
                    .font(.caption.monospaced())
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 8)
    }
}
