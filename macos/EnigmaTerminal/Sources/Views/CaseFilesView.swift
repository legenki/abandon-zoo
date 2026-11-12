import SwiftUI

/// The desk: the eight campaign cases and every contract taken off the board.
struct CaseListView: View {
    @EnvironmentObject private var app: AppState
    @State private var list: CaseList?

    var body: some View {
        PanelPage {
            PanelHeader(panel: .cases, subtitle: "\(app.desk.closed)/\(app.desk.total) \(app.t("closedCount"))")
        } content: {
            if let list {
                VStack(alignment: .leading, spacing: Metrics.row) {
                    SectionTitle(text: app.t("campaign"), meta: "\(list.campaignSolved)/\(list.campaign.count)")
                    ForEach(list.campaign) { row in CaseRowView(row: row) }
                }
                VStack(alignment: .leading, spacing: Metrics.row) {
                    SectionTitle(
                        text: app.t("taken"),
                        meta: list.taken.isEmpty ? nil : "\(list.takenSolved)/\(list.taken.count)"
                    )
                    if list.taken.isEmpty {
                        Card {
                            EmptyNote(symbol: Panel.board.symbol, text: app.t("takenNone"))
                            HStack {
                                Spacer()
                                Button(app.t("openBoard")) { app.open(.board) }
                                Spacer()
                            }
                        }
                    } else {
                        ForEach(list.taken) { row in
                            CaseRowView(row: row) {
                                Task {
                                    await Engine.dropCase(row.id)
                                    await reload()
                                }
                            }
                        }
                    }
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") { await reload() }
    }

    private func reload() async {
        list = try? await Engine.caseList(app.lang)
    }
}

/// One case file: the brief, the evidence, the decoding table, the hints, and
/// the box the answer goes in. Reading a contract takes it, as in the web.
struct CaseDetailView: View {
    let caseID: Int
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var detail: CaseDetail?
    @State private var hints: Hints?
    @State private var phrase = ""
    @State private var result: SubmitResult?
    @State private var working = false
    @State private var failure: String?

    var body: some View {
        PanelPage {
            if let detail {
                PanelHeader(panel: detail.client == nil ? .cases : .board, title: detail.title, subtitle: detail.client) {
                    HStack(spacing: 10) {
                        Stars(count: detail.difficulty)
                        StateBadge(state: state, text: app.t(state))
                        SigilView(seed: detail.sigil, size: 34)
                    }
                }
            } else {
                PanelHeader(panel: .cases)
            }
        } content: {
            if let failure {
                NoticeView(notice: Notice(kind: "danger", title: "ERROR", lines: [failure]))
            } else if let detail {
                if let missing = detail.locked {
                    NoticeView(notice: Notice(
                        kind: "warn",
                        title: app.t("lockedMsg"),
                        lines: [missing.map { String(format: "%02d", $0) }.joined(separator: ", ")]
                    ))
                } else {
                    content(detail)
                }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(caseID)·\(app.lang)") { await load() }
    }

    private var state: String { result?.state ?? detail?.state ?? "open" }

    @ViewBuilder
    private func content(_ detail: CaseDetail) -> some View {
        Card {
            ForEach(Array(detail.brief.enumerated()), id: \.offset) { _, line in
                Text(line)
                    .font(.body)
                    .fixedSize(horizontal: false, vertical: true)
                    .textSelection(.enabled)
            }
        }

        if !detail.evidence.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("evidence"))
                monoBlock(detail.evidence)
            }
        }

        if !detail.clues.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("clues"))
                monoBlock(detail.clues)
            }
        }

        if let hints, hints.total > 0 {
            VStack(alignment: .leading, spacing: Metrics.row) {
                SectionTitle(text: app.t("hints"), meta: "\(hints.shown.count)/\(hints.total)")
                NoticeStack(notices: hints.shown)
                if hints.more {
                    Button(app.t("spendHint")) {
                        Task { self.hints = try? await Engine.useHint(caseID, app.lang) }
                    }
                } else {
                    HelpText(text: app.t("noHints"))
                }
            }
        }

        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.t("submit"))
            PhraseEditor(text: $phrase, placeholder: app.t("seedPlaceholder"))
            HStack {
                Button(app.t("derive")) { submit() }
                    .buttonStyle(.borderedProminent)
                    .keyboardShortcut(.return, modifiers: .command)
                    .disabled(working || phrase.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
                if working { WorkingLine(text: app.t("deriving")) }
            }
            if let result {
                NoticeStack(notices: result.notices)
                if let wallet = result.wallet {
                    WalletView(wallet: wallet).padding(.top, 8)
                }
            }
        }
    }

    private func monoBlock(_ lines: [String]) -> some View {
        Text(lines.joined(separator: "\n"))
            .font(.callout.monospaced())
            .textSelection(.enabled)
            .fixedSize(horizontal: false, vertical: true)
            .padding(Metrics.card)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.sunken, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func load() async {
        do {
            let next = try await Engine.openCase(caseID, app.lang)
            detail = next
            hints = next.hints
            failure = nil
        } catch {
            failure = error.localizedDescription
        }
    }

    private func submit() {
        working = true
        let text = phrase
        Task {
            result = try? await Engine.submitCase(caseID, text, app.lang)
            working = false
        }
    }
}

/// The roster: eight employers, thirty-two contracts each.
struct BoardView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var board: Board?

    var body: some View {
        PanelPage {
            PanelHeader(panel: .board, title: app.t("board"), subtitle: "8 × 32 = 256 \(app.chrome("contracts"))")
        } content: {
            HelpText(text: app.t("clientsHelp"))
            if let board, board.loaded {
                VStack(spacing: Metrics.row) {
                    ForEach(board.clients) { client in clientRow(client) }
                }
            } else {
                WorkingLine(text: app.t("loadingBoard"))
            }
        }
        .task(id: "\(app.lang)·\(app.revision)") {
            board = try? await Engine.board(app.lang)
            if board?.loaded == false {
                await Engine.loadContracts()
                board = try? await Engine.board(app.lang)
            }
        }
    }

    private func clientRow(_ client: ClientCard) -> some View {
        Button {
            app.path.append(.client(client.slug))
        } label: {
            VStack(spacing: 10) {
                HStack(spacing: 12) {
                    SigilView(seed: client.sigil, size: 32)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(client.name).font(.body.weight(.semibold))
                        Text(client.kind).font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer(minLength: 8)
                    Label(client.district, systemImage: "mappin")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                    StateBadge(
                        state: client.solved == client.total && client.total > 0 ? "solved" : "open",
                        text: "\(client.solved)/\(client.total)"
                    )
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.tertiary)
                }
                MeterBar(share: Double(client.percent) / 100, height: 3)
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 10)
            .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// One employer: their creed, their puzzle dialect, and four acts of eight.
struct ClientBoardView: View {
    let slug: String
    @EnvironmentObject private var app: AppState
    @State private var client: ClientBoard?

    var body: some View {
        PanelPage {
            PanelHeader(panel: .board, title: client?.name, subtitle: client?.kind) {
                if let client {
                    HStack(spacing: 10) {
                        Label(client.district, systemImage: "mappin")
                            .font(.callout)
                            .foregroundStyle(.secondary)
                        SigilView(seed: client.sigil, size: 34)
                    }
                }
            }
        } content: {
            if let client {
                Card {
                    ForEach(Array(client.creed.enumerated()), id: \.offset) { _, line in
                        Text(line).fixedSize(horizontal: false, vertical: true)
                    }
                }
                NoticeView(notice: Notice(kind: "info", title: app.t("dialect"), lines: [client.dialect]))
                ForEach(client.acts) { act in
                    VStack(alignment: .leading, spacing: Metrics.row) {
                        SectionTitle(text: act.title, meta: "\(act.solved)/\(act.total)")
                        ForEach(act.cases) { row in CaseRowView(row: row, showArchetype: true) }
                    }
                }
            } else {
                WorkingLine(text: app.t("loadingBoard"))
            }
        }
        .task(id: "\(slug)·\(app.lang)·\(app.revision)") {
            client = try? await Engine.clientBoard(slug, app.lang)
        }
    }
}
