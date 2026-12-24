import AppKit
import SwiftUI

// One vocabulary for every page. Spacing runs on a 4-point grid (8 between
// rows, 14 inside a card, 20 between sections, 24 around a page); cards are
// 14-point continuous rounded rectangles on the palette's surface with a
// hairline; text uses the system styles, and anything a person may want to
// copy — phrases, keys, addresses, hashes — is monospaced and selectable.

enum Metrics {
    static let page: CGFloat = 24
    static let section: CGFloat = 20
    static let card: CGFloat = 14
    static let row: CGFloat = 8
    static let radius: CGFloat = 14
    static let readable: CGFloat = 980
}

// MARK: - Page furniture

/// The top of every page: title, a line of state, and its actions.
struct PanelHeader<Trailing: View>: View {
    let panel: Panel
    var title: String? = nil
    var subtitle: String? = nil
    @ViewBuilder var trailing: () -> Trailing
    @EnvironmentObject private var app: AppState

    var body: some View {
        HStack(alignment: .center, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(title ?? panel.label(app.lang))
                    .font(.title.weight(.bold))
                    .lineLimit(1)
                if let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: 12)
            trailing()
        }
    }
}

extension PanelHeader where Trailing == EmptyView {
    init(panel: Panel, title: String? = nil, subtitle: String? = nil) {
        self.init(panel: panel, title: title, subtitle: subtitle, trailing: { EmptyView() })
    }
}

/// A scrolling page: header, then sections, at a readable width.
struct PanelPage<Header: View, Content: View>: View {
    @ViewBuilder var header: () -> Header
    @ViewBuilder var content: () -> Content
    @Environment(\.palette) private var palette

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Metrics.section) {
                header()
                content()
            }
            .frame(maxWidth: Metrics.readable, alignment: .leading)
            .padding(Metrics.page)
            .frame(maxWidth: .infinity, alignment: .center)
        }
        .scrollContentBackground(.hidden)
        .buttonStyle(PillStyle())
        .background(palette.bg)
    }
}

/// A section heading with an optional figure on the right — the web's `section()`.
struct SectionTitle: View {
    let text: String
    var meta: String? = nil

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(text)
                .font(.headline)
            Spacer()
            if let meta, !meta.isEmpty {
                Text(meta)
                    .font(.callout.monospacedDigit())
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.bottom, -4)
    }
}

/// A raised surface.
struct Card<Content: View>: View {
    var padding: CGFloat = Metrics.card
    @ViewBuilder var content: () -> Content
    @Environment(\.palette) private var palette

    var body: some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            content()
        }
        .padding(padding)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .strokeBorder(palette.line, lineWidth: 1)
        )
    }
}

/// Explanatory copy under a control.
struct HelpText: View {
    let text: String

    var body: some View {
        Text(text)
            .font(.callout)
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}

/// Nothing to show yet.
struct EmptyNote: View {
    var symbol: String? = nil
    var panel: Panel? = nil
    let text: String

    var body: some View {
        VStack(spacing: 8) {
            if let panel {
                PanelIcon(panel: panel, size: 36).opacity(0.7)
            } else if let symbol {
                Image(systemName: symbol)
                    .font(.system(size: 28, weight: .light))
                    .foregroundStyle(.tertiary)
            }
            Text(text)
                .font(.callout)
                .foregroundStyle(.secondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 28)
    }
}

/// A line of progress while the core works.
struct WorkingLine: View {
    let text: String

    var body: some View {
        HStack(spacing: 8) {
            ProgressView().controlSize(.small)
            Text(text).font(.callout).foregroundStyle(.secondary)
        }
    }
}

// MARK: - Notices

/// A callout: ok, info, warn or danger, with a title and lines.
struct NoticeView: View {
    let notice: Notice
    @Environment(\.palette) private var palette

    private var symbol: String {
        switch notice.kind {
        case "ok": return "checkmark.seal.fill"
        case "warn": return "exclamationmark.triangle.fill"
        case "danger": return "xmark.octagon.fill"
        default: return "info.circle.fill"
        }
    }

    var body: some View {
        let tone = palette.tone(notice.kind)
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: symbol)
                .font(.body)
                .foregroundStyle(tone)
                .frame(width: 18)
            VStack(alignment: .leading, spacing: 4) {
                if !notice.title.isEmpty {
                    Text(notice.title)
                        .font(.body.weight(.semibold))
                        .foregroundStyle(tone)
                }
                ForEach(Array(notice.lines.enumerated()), id: \.offset) { _, line in
                    Text(line)
                        .font(.callout)
                        .foregroundStyle(.primary)
                        .textSelection(.enabled)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(tone.opacity(palette.isDark ? 0.14 : 0.08), in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 8, style: .continuous)
                .strokeBorder(tone.opacity(0.35), lineWidth: 1)
        )
    }
}

struct NoticeStack: View {
    let notices: [Notice]

    var body: some View {
        if !notices.isEmpty {
            VStack(alignment: .leading, spacing: Metrics.row) {
                ForEach(Array(notices.enumerated()), id: \.offset) { _, notice in
                    NoticeView(notice: notice)
                }
            }
        }
    }
}

/// The story names the terminal's commands, and here each of them has a page.
/// Under a text that names one, a button to where it is done.
struct CommandLinks: View {
    let lines: [String]
    /// The wallet the text is about, for the ledger.
    var address: String?
    /// Before leaving: a sheet has to go first.
    var leave: () -> Void = {}
    @EnvironmentObject private var app: AppState

    private static let homes: [(command: String, panel: Panel)] = [
        ("SYNC_LEDGER", .ledger), ("SWEEP", .ledger),
        ("PAPERS", .acta), ("BOOK", .acta), ("ACTA", .acta),
        ("SEND", .line), ("ASK", .line), ("CITE", .line),
    ]
    private static let words = ["WORD", "SEARCH", "INDEX"]

    init(lines: [String], address: String? = nil, leave: @escaping () -> Void = {}) {
        self.lines = lines
        self.address = address
        self.leave = leave
    }

    init(notices: [Notice], address: String? = nil) {
        self.init(lines: notices.flatMap { [$0.title] + $0.lines }, address: address)
    }

    /// Commands the word list beside the page answers.
    static func dictionary(in lines: [String]) -> [String] { words.filter { names($0, in: lines) } }

    private static func names(_ command: String, in lines: [String]) -> Bool {
        lines.contains { $0.range(of: "\\b\(command)\\b", options: .regularExpression) != nil }
    }

    /// One button a page, however many of its commands were named, and none for
    /// the page the text is on.
    private var pages: [(panel: Panel, commands: [String])] {
        var out: [(panel: Panel, commands: [String])] = []
        for home in Self.homes where Self.names(home.command, in: lines) && (home.panel != app.panel || !app.path.isEmpty) {
            if let index = out.firstIndex(where: { $0.panel == home.panel }) {
                out[index].commands.append(home.command)
            } else {
                out.append((home.panel, [home.command]))
            }
        }
        return out
    }

    var body: some View {
        if !pages.isEmpty {
            Flow(spacing: 8) {
                ForEach(pages, id: \.panel) { page in
                    Button { open(page.panel) } label: {
                        HStack(spacing: 6) {
                            PanelIcon(panel: page.panel, size: 14)
                            Text(verbatim: "\(page.commands.joined(separator: ", ")): \(page.panel.label(app.lang))")
                        }
                    }
                    .buttonStyle(PillStyle())
                }
            }
        }
    }

    private func open(_ panel: Panel) {
        leave()
        if panel == .ledger, let address { app.queryBalance(address) } else { app.open(panel) }
    }
}

// MARK: - Data

/// Label and value rows — the web's `kv()`.
struct PairsView: View {
    let rows: Pairs
    var monoValues = true

    var body: some View {
        Grid(alignment: .leadingFirstTextBaseline, horizontalSpacing: 16, verticalSpacing: 6) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                GridRow {
                    Text(row.first ?? "")
                        .font(.callout)
                        .foregroundStyle(.secondary)
                        .gridColumnAlignment(.leading)
                    Text(row.count > 1 ? row[1] : "")
                        .font(monoValues ? .callout.monospaced() : .callout)
                        .textSelection(.enabled)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
        }
    }
}

/// Numbered words, the web's `.word-grid`.
struct WordGrid: View {
    let words: [String]
    var hidden = false
    var startAt = 1
    var onTap: ((Int) -> Void)? = nil
    @Environment(\.palette) private var palette

    var body: some View {
        LazyVGrid(columns: [GridItem(.adaptive(minimum: 128), spacing: 8)], spacing: 8) {
            ForEach(Array(words.enumerated()), id: \.offset) { index, word in
                HStack(spacing: 8) {
                    Text(verbatim: "\(index + startAt)")
                        .font(.caption.monospacedDigit())
                        .foregroundStyle(.secondary)
                        .frame(minWidth: 22, alignment: .trailing)
                    Text(hidden ? "••••••" : word)
                        .font(.body.monospaced())
                        .textSelection(.enabled)
                    Spacer(minLength: 0)
                }
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(palette.sunken, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            }
        }
    }
}

/// Closed / Open / Locked, coloured by the palette.
struct StateBadge: View {
    let state: String
    let text: String
    @Environment(\.palette) private var palette

    var body: some View {
        let tone = palette.tone(state)
        Text(text)
            .font(.caption.weight(.semibold))
            .padding(.horizontal, 8)
            .padding(.vertical, 2)
            .foregroundStyle(tone)
            .background(tone.opacity(0.12), in: Capsule())
            .overlay(Capsule().strokeBorder(tone.opacity(0.3), lineWidth: 1))
            .fixedSize()
    }
}

struct Stars: View {
    let count: Int
    @Environment(\.palette) private var palette

    var body: some View {
        HStack(spacing: 1) {
            ForEach(0..<max(0, count), id: \.self) { _ in
                Image(systemName: "star.fill")
            }
        }
        .font(.system(size: 9))
        .foregroundStyle(palette.warn)
        .accessibilityLabel("\(count)")
    }
}

/// A thin bar, the web's `.meter` and `.client__bar`.
struct MeterBar: View {
    let share: Double
    var height: CGFloat = 4
    @Environment(\.palette) private var palette

    var body: some View {
        GeometryReader { proxy in
            ZStack(alignment: .leading) {
                Capsule().fill(palette.line)
                Capsule().fill(palette.accent)
                    .frame(width: max(0, min(1, share)) * proxy.size.width)
            }
        }
        .frame(height: height)
    }
}

// MARK: - Actions

/// Copy, then say so for a moment.
struct CopyButton: View {
    let value: String
    var label: String? = nil
    @EnvironmentObject private var app: AppState
    @State private var copied = false

    var body: some View {
        Button {
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(value, forType: .string)
            copied = true
            Task {
                try? await Task.sleep(for: .seconds(1.2))
                copied = false
            }
        } label: {
            Label(copied ? app.t("copied") : (label ?? app.t("copy")), systemImage: copied ? "checkmark" : "doc.on.doc")
        }
        .help(app.t("copy"))
    }
}

/// A key worth hiding until asked for — dotted out, revealed on request.
struct SecretRow: View {
    let label: String
    let value: String
    @EnvironmentObject private var app: AppState
    @State private var shown = false

    var body: some View {
        GridRow(alignment: .firstTextBaseline) {
            Text(label)
                .font(.callout)
                .foregroundStyle(.secondary)
            VStack(alignment: .leading, spacing: 4) {
                Text(shown ? value : String(repeating: "•", count: 32))
                    .font(.callout.monospaced())
                    .textSelection(.enabled)
                    .fixedSize(horizontal: false, vertical: true)
                HStack(spacing: 6) {
                    Button(shown ? app.t("hideKey") : app.t("revealKey")) { shown.toggle() }
                    if shown { CopyButton(value: value) }
                }
                .controlSize(.small)
            }
        }
    }
}

// MARK: - Inputs

/// The seed-phrase box used by every page that takes one.
struct PhraseEditor: View {
    @Binding var text: String
    var placeholder: String
    var minHeight: CGFloat = 64
    @Environment(\.palette) private var palette

    var body: some View {
        ZStack(alignment: .topLeading) {
            TextEditor(text: $text)
                .font(.body.monospaced())
                .scrollContentBackground(.hidden)
                .autocorrectionDisabled()
                .padding(6)
            if text.isEmpty {
                Text(placeholder)
                    .font(.body.monospaced())
                    .foregroundStyle(.tertiary)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 6)
                    .allowsHitTesting(false)
            }
        }
        .frame(minHeight: minHeight)
        .background(palette.sunken, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }
}

// MARK: - Case rows

/// One case on a list: folder, number, name, employer, difficulty, state.
struct CaseRowView: View {
    let row: CaseRow
    var showArchetype = false
    var onDrop: (() -> Void)? = nil
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    var body: some View {
        HStack(spacing: 10) {
            Button {
                if row.state != "locked" { app.openCase(row.id) }
            } label: {
                HStack(spacing: 10) {
                    FolderView(state: row.folder, width: 34)
                    Text(row.number)
                        .font(.callout.monospacedDigit())
                        .foregroundStyle(.secondary)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(row.codename)
                            .font(.body.weight(.medium))
                            .lineLimit(1)
                        if let client = row.client, !showArchetype {
                            Text(client).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                        }
                    }
                    Spacer(minLength: 8)
                    if showArchetype, let archetype = row.archetype {
                        Text(archetype)
                            .font(.caption.monospaced())
                            .foregroundStyle(.secondary)
                    }
                    Stars(count: row.difficulty)
                    if row.folder == .started || row.folder == .almost {
                        Text(CaseStatus.text(row, app)).font(.callout).foregroundStyle(palette.accent)
                    } else {
                        StateBadge(state: row.state, text: app.t(row.state))
                    }
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(.tertiary)
                        .opacity(row.state == "locked" ? 0 : 1)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .disabled(row.state == "locked")
            if let onDrop, row.droppable {
                Button(role: .destructive, action: onDrop) {
                    Image(systemName: "xmark.circle.fill")
                }
                .buttonStyle(.borderless)
                .foregroundStyle(.secondary)
                .help(app.t("drop"))
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        .opacity(row.state == "locked" ? 0.6 : 1)
    }
}

/// A labelled choice — every segmented control on every page is laid out the
/// same way: a quiet label, then the segments at their natural width.
struct OptionRow<Control: View>: View {
    let label: String
    @ViewBuilder var control: () -> Control

    var body: some View {
        HStack(spacing: 10) {
            Text(label)
                .font(.callout)
                .foregroundStyle(.secondary)
            control()
                .labelsHidden()
                .pickerStyle(.segmented)
                .fixedSize()
        }
    }
}

/// Answers a handoff meant for this page — on arrival, or while it is open.
private struct HandoffReceiver: ViewModifier {
    let panel: Panel
    let perform: (Handoff) -> Void
    @EnvironmentObject private var app: AppState

    func body(content: Content) -> some View {
        content
            .onAppear(perform: receive)
            .onChange(of: app.handoff) { _, _ in receive() }
    }

    private func receive() {
        if let handoff = app.take(panel) { perform(handoff) }
    }
}

extension View {
    func onHandoff(_ panel: Panel, perform: @escaping (Handoff) -> Void) -> some View {
        modifier(HandoffReceiver(panel: panel, perform: perform))
    }
}
