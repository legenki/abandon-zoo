import AppKit
import SwiftUI
import UniformTypeIdentifiers

/// Every move, newest first, each one a way back to the tool that made it.
struct JournalView: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var filter = ""
    @State private var model: JournalModel?
    @State private var confirmPurgeAll = false

    var body: some View {
        PanelPage {
            PanelHeader(panel: .journal, subtitle: "\(model?.total ?? app.desk.log) \(app.chrome("entries"))") {
                HStack(spacing: 6) {
                    Button {
                        export()
                    } label: {
                        Label(app.t("exportTxt"), systemImage: "square.and.arrow.up")
                    }
                    Menu {
                        Button("\(app.t("purge")) · \(app.t("keepPinned"))") {
                            Task {
                                await Engine.journalClear(keepPinned: true)
                                await reload()
                            }
                        }
                        Button("\(app.t("purge")) · \(app.t("all"))", role: .destructive) {
                            confirmPurgeAll = true
                        }
                    } label: {
                        Label(app.t("purge"), systemImage: "trash")
                    }
                    .fixedSize()
                }
                .controlSize(.small)
            }
        } content: {
            HelpText(text: app.t("journalHelp"))
            filters
            if let model {
                if model.entries.isEmpty {
                    EmptyNote(panel: .journal, text: app.t("emptyJournal"))
                } else {
                    LazyVStack(alignment: .leading, spacing: 6) {
                        ForEach(days(model.entries), id: \.0) { day, entries in
                            SectionTitle(text: title(day), meta: "\(entries.count)").padding(.top, 8)
                            ForEach(entries) { entry in row(entry) }
                        }
                    }
                }
                if let before = model.before { older(before) }
            } else {
                WorkingLine(text: app.t("working"))
            }
        }
        .task(id: "\(filter)·\(app.lang)·\(app.revision)") { await reload() }
        .confirmationDialog("\(app.t("purge")) · \(app.t("all"))", isPresented: $confirmPurgeAll) {
            Button("\(app.t("purge")) · \(app.t("all"))", role: .destructive) {
                Task {
                    await Engine.journalClear(keepPinned: false)
                    await reload()
                }
            }
        }
    }

    /// The journal under the journal: to be read, not pinned, purged or counted.
    private func older(_ entries: [OldEntry]) -> some View {
        VStack(alignment: .leading, spacing: Metrics.row) {
            SectionTitle(text: app.say("logTitle")).padding(.top, 16)
            Card {
                ForEach(entries) { entry in
                    HStack(alignment: .firstTextBaseline, spacing: 14) {
                        Text(verbatim: entry.height ?? "—")
                            .font(.caption.monospaced())
                            .foregroundStyle(.secondary)
                            .frame(width: 54, alignment: .trailing)
                        Text(entry.text)
                            .font(.callout)
                            .fixedSize(horizontal: false, vertical: true)
                            .textSelection(.enabled)
                        Spacer(minLength: 0)
                    }
                }
            }
        }
    }

    private func reload() async {
        model = try? await Engine.journal(filter, app.lang)
    }

    /// Entries come newest first (pinned ones may lead); a day keeps that order.
    private func days(_ entries: [JournalEntry]) -> [(Date, [JournalEntry])] {
        Dictionary(grouping: entries) { Calendar.current.startOfDay(for: Date(timeIntervalSince1970: $0.at / 1000)) }
            .sorted { $0.key > $1.key }
            .map { ($0.key, $0.value) }
    }

    private func title(_ day: Date) -> String {
        if Calendar.current.isDateInToday(day) { return app.chrome("today") }
        if Calendar.current.isDateInYesterday(day) { return app.chrome("yesterday") }
        return day.formatted(.dateTime.day().month(.wide).year().locale(Locale(identifier: app.lang)))
    }

    private var filters: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                chip(id: "", text: app.t("all"), count: model?.total)
                ForEach(model?.filters ?? []) { item in
                    chip(id: item.tool, text: "\(item.glyph) \(item.label)", count: item.count)
                }
            }
        }
    }

    private func chip(id: String, text: String, count: Int?) -> some View {
        let selected = filter == id
        return Button {
            filter = id
        } label: {
            HStack(spacing: 4) {
                Text(text)
                if let count { Text(verbatim: "\(count)").foregroundStyle(selected ? Color.white.opacity(0.8) : Color.secondary) }
            }
            .font(.callout)
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .foregroundStyle(selected ? Color.white : Color.primary)
            .background(selected ? palette.accent : palette.surface, in: Capsule())
            .overlay(Capsule().strokeBorder(selected ? Color.clear : palette.line, lineWidth: 1))
        }
        .buttonStyle(.plain)
    }

    private func row(_ entry: JournalEntry) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Text(verbatim: "\(entry.n)")
                .font(.caption.monospacedDigit())
                .foregroundStyle(.tertiary)
                .frame(minWidth: 22, alignment: .trailing)
                .padding(.top, 4)
            SigilView(seed: entry.sigil, size: 24)
            Text(entry.glyph)
                .font(.callout.monospaced())
                .foregroundStyle(palette.tone(entry.status))
                .frame(width: 14)
                .padding(.top, 3)
            VStack(alignment: .leading, spacing: 2) {
                Text(entry.title)
                    .font(.callout.weight(.medium))
                    .textSelection(.enabled)
                    .lineLimit(2)
                if !entry.detail.isEmpty {
                    Text(entry.detail)
                        .font(.caption.monospaced())
                        .foregroundStyle(.secondary)
                        .textSelection(.enabled)
                        .lineLimit(3)
                }
                Text(entry.meta)
                    .font(.caption2)
                    .foregroundStyle(.tertiary)
            }
            Spacer(minLength: 8)
            HStack(spacing: 4) {
                if let target = entry.recall {
                    Button(app.t("recall")) { app.recall(target) }
                }
                Button {
                    Task {
                        await Engine.journalPin(entry.id)
                        await reload()
                    }
                } label: {
                    Image(systemName: entry.pinned ? "star.fill" : "star")
                        .foregroundStyle(entry.pinned ? palette.warn : Color.secondary)
                }
                .help(app.t("pin"))
                Button {
                    Task {
                        await Engine.journalRemove(entry.id)
                        await reload()
                    }
                } label: {
                    Image(systemName: "xmark")
                }
            }
            .buttonStyle(.borderless)
            .controlSize(.small)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 9)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous)
                .strokeBorder(entry.pinned ? palette.warn.opacity(0.5) : palette.line, lineWidth: 1)
        )
    }

    /// Copy the journal and offer to save it, as the web's Export does.
    private func export() {
        Task {
            guard let text = try? await Engine.journalText(app.lang) else { return }
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
            let panel = NSSavePanel()
            panel.nameFieldStringValue = "abandon-zoo-journal.txt"
            panel.allowedContentTypes = [.plainText]
            if panel.runModal() == .OK, let url = panel.url {
                try? text.write(to: url, atomically: true, encoding: .utf8)
            }
        }
    }
}
