import SwiftUI

/// The one message a block brought: a name, a line, a way to answer. It fades
/// on its own; the message itself stays on the line.
struct BeatBanner: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.accessibilityReduceMotion) private var still

    var body: some View {
        ZStack {
            if let beat = app.banner {
                HStack(alignment: .top, spacing: 12) {
                    Portrait(who: beat.who, name: beat.name, size: 40)
                    VStack(alignment: .leading, spacing: 3) {
                        Text(beat.name).font(.callout.weight(.semibold))
                        Text(beat.lines.first ?? "")
                            .font(.callout)
                            .foregroundStyle(.secondary)
                            .lineLimit(3)
                            .fixedSize(horizontal: false, vertical: true)
                        HStack(spacing: 8) {
                            if let paper = beat.papers.first {
                                Button(app.chrome("kindRead")) {
                                    app.banner = nil
                                    app.read(paper.id)
                                }
                                .buttonStyle(PillStyle(prominent: true))
                            }
                            if beat.game == "open" {
                                Button(app.chrome("gamePlay")) {
                                    app.banner = nil
                                    app.openGame("offer")
                                }
                                .buttonStyle(PillStyle(prominent: true))
                            }
                            Button(app.chrome("openIt")) { app.answer(beat) }
                                .buttonStyle(PillStyle())
                        }
                        .padding(.top, 5)
                    }
                    Spacer(minLength: 0)
                    Button { app.banner = nil } label: { Image(systemName: "xmark") }
                        .buttonStyle(.borderless)
                        .foregroundStyle(.secondary)
                        .accessibilityLabel(app.chrome("close"))
                }
                .padding(14)
                .frame(width: 360)
                .glassEffect(.regular, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                .padding(18)
                .transition(still ? .opacity : .move(edge: .bottom).combined(with: .opacity))
                .task(id: beat.id) {
                    try? await Task.sleep(for: .seconds(9))
                    if !Task.isCancelled, app.banner?.id == beat.id { app.banner = nil }
                }
            }
        }
        .animation(.spring(duration: 0.4), value: app.banner?.id)
    }
}

/// "While you were away": three cards at the most, and no homework.
struct DigestView: View {
    let digest: Digest
    @EnvironmentObject private var app: AppState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.palette) private var palette

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 3) {
                Text(app.chrome("away")).font(.system(size: 24, weight: .medium, design: .serif))
                Text(app.chrome("blocksPassed", ["n": "\(digest.missed)"]))
                    .font(.callout)
                    .foregroundStyle(.secondary)
            }
            ForEach(digest.beats) { beat in
                Button {
                    dismiss()
                    if beat.letter.isEmpty { app.answer(beat) } else { app.sheet = .letter(beat) }
                } label: {
                    Card {
                        HStack(alignment: .top, spacing: 12) {
                            Portrait(who: beat.who, name: beat.name, size: 40)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(beat.name).font(.callout.weight(.semibold))
                                Text((beat.letter.first { !$0.isEmpty }) ?? beat.lines.first ?? "")
                                    .font(.callout)
                                    .foregroundStyle(.secondary)
                                    .fixedSize(horizontal: false, vertical: true)
                                if !beat.papers.isEmpty {
                                    Label(beat.papers.map(\.title).joined(separator: ", "), systemImage: "doc.text")
                                        .font(.caption)
                                        .foregroundStyle(palette.accent)
                                }
                            }
                            Spacer(minLength: 0)
                        }
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
            HStack {
                Spacer()
                Button(app.chrome("later")) { dismiss() }
                    .buttonStyle(PillStyle())
                    .keyboardShortcut(.cancelAction)
            }
        }
        .padding(24)
        .frame(width: 460)
        .background(palette.bg)
        .environment(\.palette, app.palette)
    }
}

/// A sheet out of the folder, or news: serif on paper, the whole of it.
struct ReadingView: View {
    let sheet: ReadingSheet
    @EnvironmentObject private var app: AppState
    @Environment(\.dismiss) private var dismiss

    private var title: String {
        switch sheet {
        case .paper(let view): return view.title
        case .letter(let beat): return beat.name
        }
    }

    private var lines: [String] {
        switch sheet {
        case .paper(let view): return view.lines
        case .letter(let beat): return beat.lines + [""] + beat.letter
        }
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 9) {
                    Text(title)
                        .font(.system(size: 20, weight: .semibold, design: .serif))
                        .padding(.bottom, 6)
                    StoryLines(lines: lines)
                    CommandLinks(lines: lines) { dismiss() }
                }
                .padding(32)
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .background(app.palette.paper)
            HStack {
                Spacer()
                Button(app.chrome("close")) { dismiss() }
                    .buttonStyle(PillStyle())
                    .keyboardShortcut(.cancelAction)
            }
            .padding(14)
            .background(app.palette.bg)
        }
        .frame(width: 560, height: 520)
        .environment(\.palette, app.palette)
    }
}

/// Story text: New York, selectable, line by line as it was written.
struct StoryLines: View {
    let lines: [String]
    var size: CGFloat = 15

    var body: some View {
        ForEach(Array(lines.enumerated()), id: \.offset) { _, line in
            Text(line.isEmpty ? " " : line)
                .font(.system(size: size, design: .serif))
                .lineSpacing(3)
                .textSelection(.enabled)
                .fixedSize(horizontal: false, vertical: true)
        }
    }
}

/// The capsule the design uses for every action on a card.
struct PillStyle: ButtonStyle {
    var prominent = false
    /// As wide as its column, and taller: the one thing to press on a page.
    var wide = false
    @Environment(\.palette) private var palette
    @Environment(\.isEnabled) private var enabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(wide ? .system(size: 14, weight: .semibold) : .callout.weight(.medium))
            .lineLimit(1)
            .padding(.horizontal, wide ? 12 : 14)
            .padding(.vertical, wide ? 0 : 6)
            .frame(maxWidth: wide ? .infinity : nil, minHeight: wide ? 46 : nil)
            .foregroundStyle(prominent ? Color.white : palette.ink)
            .background(prominent ? palette.btn : palette.surface, in: Capsule())
            .overlay(Capsule().strokeBorder(prominent ? Color.clear : palette.line, lineWidth: 1))
            .opacity(enabled ? (configuration.isPressed ? 0.75 : 1) : 0.45)
            .contentShape(Capsule())
    }
}

/// Opt-in, and honest about a refusal.
struct NotifyToggle: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        Toggle(app.chrome("notify"), isOn: $app.notifyOn).toggleStyle(.switch)
        Text(app.chrome(app.notifyDenied ? "notifyDenied" : "notifyHelp"))
            .font(.callout)
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
    }
}
