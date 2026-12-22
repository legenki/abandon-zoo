import SwiftUI

@MainActor
final class ExplorerModel: ObservableObject {
    @Published var query = ""
    @Published var tip: BlockView?
    @Published var pool: PoolView?
    @Published var pow: PowView?
    @Published var lookup: LookupResult?
    @Published var failure: Notice?
    @Published var working = false
    private var loadedHeight: Int?
    private var loadedLang: String?

    /// The overview: the tip, then the pool, then proof of work, each as it lands.
    func overview(lang: String, height: Int?) async {
        if lookup != nil { return }
        // The cards are localised by the core, so a new language is a reload too.
        if tip != nil && height != nil && height == loadedHeight && lang == loadedLang { return }
        working = true
        failure = nil
        do {
            tip = try await Engine.explorerTip(lang)
            loadedHeight = tip?.height
            loadedLang = lang
            pool = try? await Engine.explorerPool(lang)
            pow = try? await Engine.explorerPow(lang)
        } catch {
            failure = Notice(kind: "danger", title: "", lines: [error.localizedDescription])
        }
        working = false
    }

    func run(lang: String) async {
        let text = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty else {
            lookup = nil
            await overview(lang: lang, height: nil)
            return
        }
        working = true
        let answer = try? await Engine.explorerLookup(text, lang)
        working = false
        if case .empty = answer {
            lookup = nil
        } else {
            lookup = answer
        }
    }

    func reset(lang: String) async {
        query = ""
        lookup = nil
        loadedHeight = nil
        loadedLang = nil
        await overview(lang: lang, height: nil)
    }
}

/// The live chain from mempool.space: a height, a hash, a txid or an address.
struct ExplorerView: View {
    @ObservedObject var model: ExplorerModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        PanelPage {
            PanelHeader(panel: .explorer, title: app.t("explorerTitle"), subtitle: app.t("sourceIsLive"))
        } content: {
            VStack(alignment: .leading, spacing: Metrics.row) {
                HStack {
                    TextField(app.t("explorerPlaceholder"), text: $model.query)
                        .modifier(FieldStyle())
                        .font(.body.monospaced())
                        .onSubmit(run)
                    Button(app.t("lookUp"), action: run)
                        .buttonStyle(PillStyle(prominent: true))
                    if model.lookup != nil {
                        Button {
                            Task { await model.reset(lang: app.lang) }
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                        }
                        .buttonStyle(.borderless)
                        .foregroundStyle(.secondary)
                    }
                }
                HelpText(text: app.t("explorerHelp"))
            }

            if model.working { WorkingLine(text: app.t("lookingUp")) }
            if let failure = model.failure { NoticeView(notice: failure) }

            if let lookup = model.lookup {
                switch lookup {
                case .invalid(let notice): NoticeView(notice: notice)
                case .block(let block): blockCard(block)
                case .tx(let tx): txCard(tx)
                case .address(let address): addressCard(address)
                case .empty: EmptyView()
                }
            } else {
                PulseCard(clock: app.clock, pool: model.pool)
                BlockStrip(clock: app.clock) { height in
                    model.query = "\(height)"
                    run()
                }
                if let tip = model.tip { blockCard(tip) }
                if let pool = model.pool { poolCard(pool) }
                if let pow = model.pow { powCard(pow) }
            }
        }
        .task(id: "\(app.lang)·\(app.clock.height ?? 0)") {
            await model.overview(lang: app.lang, height: app.clock.height)
        }
    }

    private func run() {
        Task { await model.run(lang: app.lang) }
    }

    private func blockCard(_ block: BlockView) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: block.title, meta: block.heightLabel)
            Card {
                HStack(spacing: 12) {
                    SigilView(seed: block.sigil, size: 34)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(block.heightLabel).font(.title3.monospaced().weight(.semibold))
                        Text(block.id)
                            .font(.caption.monospaced())
                            .foregroundStyle(.secondary)
                            .textSelection(.enabled)
                            .lineLimit(1)
                            .truncationMode(.middle)
                    }
                }
                Divider().overlay(palette.line)
                PairsView(rows: block.rows)
            }
            if let verified = block.verified { NoticeView(notice: verified) }
        }
    }

    private func poolCard(_ pool: PoolView) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: pool.title, meta: pool.meta)
            Card {
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(pool.rate).font(.system(size: 28, weight: .semibold, design: .monospaced))
                    Text("s/vByte").foregroundStyle(.secondary)
                    Spacer()
                    Text(pool.feesLine).font(.caption.monospaced()).foregroundStyle(.secondary)
                }
                PairsView(rows: pool.rows)
                if !pool.bars.isEmpty {
                    Text(pool.spreadTitle).font(.caption).foregroundStyle(.secondary).padding(.top, 4)
                    Bars(values: pool.bars.map(\.share), labels: pool.bars.map(\.label))
                    if let scale = pool.scale, scale.count == 2 {
                        HStack {
                            Text(scale[0])
                            Spacer()
                            Text(scale[1])
                        }
                        .font(.caption2.monospaced())
                        .foregroundStyle(.secondary)
                    }
                }
            }
        }
    }

    private func powCard(_ pow: PowView) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: pow.title, meta: pow.meta)
            Card {
                Text(pow.headline).font(.system(size: 24, weight: .semibold, design: .monospaced))
                PairsView(rows: pow.rows)
                if !pow.pools.isEmpty {
                    Text(pow.poolsTitle).font(.caption).foregroundStyle(.secondary).padding(.top, 4)
                    Grid(alignment: .leading, horizontalSpacing: 10, verticalSpacing: 5) {
                        ForEach(pow.pools, id: \.name) { pool in
                            GridRow {
                                Text(pool.name).font(.callout).lineLimit(1)
                                MeterBar(share: pool.share * 3, height: 6)
                                    .frame(minWidth: 120)
                                Text(pool.label).font(.callout.monospacedDigit()).foregroundStyle(.secondary)
                            }
                        }
                    }
                }
            }
        }
    }

    private func txCard(_ tx: TxView) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: tx.title, meta: tx.meta)
            Card {
                HStack(spacing: 12) {
                    SigilView(seed: tx.sigil, size: 34)
                    Text(tx.id)
                        .font(.callout.monospaced())
                        .textSelection(.enabled)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                Divider().overlay(palette.line)
                PairsView(rows: tx.rows)
            }
            HStack(alignment: .top, spacing: Metrics.row) {
                flowSide(tx.inputsTitle, tx.inputs, more: tx.moreInputs)
                Image(systemName: "arrow.right")
                    .foregroundStyle(.secondary)
                    .padding(.top, 34)
                flowSide(tx.outputsTitle, tx.outputs, more: tx.moreOutputs)
            }
        }
    }

    private func flowSide(_ title: String, _ entries: [FlowEntry], more: Int) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title).font(.caption).foregroundStyle(.secondary)
            Card(padding: 10) {
                ForEach(Array(entries.enumerated()), id: \.offset) { _, entry in
                    HStack(spacing: 8) {
                        if let sigil = entry.sigil { SigilView(seed: sigil, size: 18) }
                        Button(entry.label) {
                            if let address = entry.address {
                                model.query = address
                                run()
                            }
                        }
                        .buttonStyle(.link)
                        .font(.caption.monospaced())
                        .lineLimit(1)
                        .truncationMode(.middle)
                        .disabled(entry.address == nil)
                        Spacer(minLength: 6)
                        Text(entry.amount).font(.caption.monospaced())
                    }
                }
                if more > 0 { Text("+\(more)").font(.caption).foregroundStyle(.secondary) }
            }
        }
        .frame(maxWidth: .infinity)
    }

    private func addressCard(_ view: AddressView) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: view.title)
            Card {
                HStack(spacing: 12) {
                    SigilView(seed: view.sigil, size: 34)
                    Text(view.address)
                        .font(.callout.monospaced())
                        .textSelection(.enabled)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
                HStack(alignment: .firstTextBaseline, spacing: 6) {
                    Text(view.btc).font(.system(size: 28, weight: .semibold, design: .monospaced))
                    Text("BTC").foregroundStyle(.secondary)
                }
                PairsView(rows: view.rows)
            }
            HStack {
                Button(app.t("syncOne")) { app.queryBalance(view.address) }
                if let url = URL(string: view.url) {
                    Link(destination: url) { Label(app.t("openInExplorer"), systemImage: "arrow.up.right.square") }
                }
            }
        }
    }
}

/// The pulse: height, the time since the last block, and what is waiting.
struct PulseCard: View {
    @ObservedObject var clock: ChainClock
    let pool: PoolView?
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        HeroPanel(art: "chain") {
            Text(app.t("lastBlock")).font(.caption).foregroundStyle(.secondary)
            Text(clock.heightText).font(.system(size: 32, weight: .semibold)).monospacedDigit()
            HStack(spacing: 14) {
                ForEach(Array(split.enumerated()), id: \.offset) { _, field in
                    HStack(alignment: .firstTextBaseline, spacing: 3) {
                        Text(field.0).font(.title3.weight(.semibold)).monospacedDigit().foregroundStyle(palette.accent)
                        Text(field.1).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
            .help(app.t("sinceLastBlock"))
            Text("\(app.t("poolTransactions")): \(pool?.count ?? "—") · \(app.t("bestFee")): \(pool?.rate ?? "—") s/vByte")
                .font(.system(.callout, design: .serif))
                .foregroundStyle(palette.soft)
        }
    }

    private var split: [(String, String)] {
        let age = clock.age ?? 0
        return [
            (String(format: "%02d", age / 3600), app.t("hours")),
            (String(format: "%02d", (age % 3600) / 60), app.t("minutes")),
            (String(format: "%02d", age % 60), app.t("seconds")),
        ]
    }
}

/// A row of bars, tallest at full height — the web's fee spread.
struct Bars: View {
    let values: [Double]
    let labels: [String]
    @Environment(\.palette) private var palette

    var body: some View {
        GeometryReader { proxy in
            HStack(alignment: .bottom, spacing: 2) {
                ForEach(Array(values.enumerated()), id: \.offset) { index, value in
                    RoundedRectangle(cornerRadius: 1.5)
                        .fill(palette.accent.opacity(0.85))
                        .frame(height: max(2, value * proxy.size.height))
                        .help(index < labels.count ? labels[index] : "")
                }
            }
        }
        .frame(height: 64)
    }
}

/// The last five blocks, and who wrote on each.
private struct BlockStrip: View {
    @ObservedObject var clock: ChainClock
    let open: (Int) -> Void
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var names: [Int: String] = [:]

    var body: some View {
        if let tip = clock.height {
            HStack(spacing: 10) {
                ForEach((tip - 4)...tip, id: \.self) { height in
                    Button { open(height) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            Text(ChainClock.group(height)).font(.callout.weight(.semibold)).monospacedDigit()
                            Text(names[height] ?? "—").font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                        .padding(11)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(height == tip ? palette.surface : palette.sunken, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .strokeBorder(height == tip ? palette.accent : palette.line, lineWidth: 1)
                        )
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .task(id: "\(app.lang)·\(app.revision)·\(tip)") {
                guard let feed = try? await Engine.today(app.lang).feed else { return }
                names = Dictionary(feed.compactMap { beat in beat.height.map { ($0, beat.name) } }, uniquingKeysWith: { first, _ in first })
            }
        }
    }
}
