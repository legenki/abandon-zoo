import SwiftUI

struct TermLine: Identifiable {
    let id: Int
    let segments: [TermSegment]
}

/// The terminal's scrollback and input, kept across page switches.
@MainActor
final class TerminalModel: ObservableObject {
    static let prompt = "nullsec@enigma:~$ "

    @Published private(set) var lines: [TermLine] = []
    @Published var input = ""
    @Published private(set) var busy = 0
    private var history: [String] = []
    private var historyIndex: Int?
    private var nextID = 0
    private var booted = false

    func apply(_ event: TermEvent) {
        switch event.op {
        case "clear":
            lines.removeAll()
        case "line":
            append(event.segments ?? [])
        default:
            break
        }
    }

    private func append(_ segments: [TermSegment]) {
        lines.append(TermLine(id: nextID, segments: segments))
        nextID += 1
        if lines.count > 2000 { lines.removeFirst(lines.count - 2000) }
    }

    func boot(lang: String) async {
        guard !booted else { return }
        booted = true
        busy += 1
        await Engine.termBoot(lang)
        busy -= 1
    }

    func submit(lang: String) async {
        let command = input
        input = ""
        historyIndex = nil
        append([TermSegment(text: Self.prompt, style: "prompt"), TermSegment(text: command, style: "command")])
        let trimmed = command.trimmingCharacters(in: .whitespaces)
        guard !trimmed.isEmpty else { return }
        history.append(trimmed)
        if history.count > 200 { history.removeFirst() }
        await run(trimmed, lang: lang)
    }

    func run(_ command: String, lang: String) async {
        busy += 1
        await Engine.termRun(command, lang)
        busy -= 1
    }

    func clear() { lines.removeAll() }

    func historyUp() {
        guard !history.isEmpty else { return }
        let index = historyIndex.map { max(0, $0 - 1) } ?? history.count - 1
        historyIndex = index
        input = history[index]
    }

    func historyDown() {
        guard let index = historyIndex else { return }
        if index + 1 >= history.count {
            historyIndex = nil
            input = ""
        } else {
            historyIndex = index + 1
            input = history[index + 1]
        }
    }
}

/// The command line — the web Engine, every command of it, drawn natively.
struct TerminalView: View {
    @ObservedObject var model: TerminalModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @FocusState private var focused: Bool

    var body: some View {
        VStack(spacing: 0) {
            PanelHeader(panel: .terminal, subtitle: app.desk.node) {
                HStack(spacing: 6) {
                    ForEach(["HELP", "CASES", "STATUS", "JOURNAL"], id: \.self) { command in
                        Button(command) { quick(command) }
                    }
                    Button {
                        model.clear()
                    } label: {
                        Label(app.chrome("clear"), systemImage: "trash")
                    }
                    .keyboardShortcut("l", modifiers: .command)
                    .help("\(app.chrome("clear")) — ⌘L")
                }
                .controlSize(.small)
            }
            .padding(.horizontal, Metrics.page)
            .padding(.vertical, 14)
            .background(palette.bg)

            Divider()

            ScrollViewReader { proxy in
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 2) {
                        ForEach(model.lines) { line in
                            Text(attributed(line))
                                .font(.system(size: 13, design: .monospaced))
                                .textSelection(.enabled)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .id(line.id)
                        }
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 14)
                }
                .defaultScrollAnchor(.bottom)
                .background(palette.sunken)
                .onChange(of: model.lines.last?.id) { _, last in
                    if let last { proxy.scrollTo(last, anchor: .bottom) }
                }
                .contentShape(Rectangle())
                .onTapGesture { focused = true }
            }

            Divider()

            HStack(spacing: 8) {
                Text(TerminalModel.prompt)
                    .font(.system(size: 13, weight: .semibold, design: .monospaced))
                    .foregroundStyle(palette.accent)
                TextField("", text: $model.input, prompt: Text("HELP"))
                    .textFieldStyle(.plain)
                    .font(.system(size: 13, design: .monospaced))
                    .autocorrectionDisabled()
                    .focused($focused)
                    .onSubmit { Task { await model.submit(lang: app.lang) } }
                    .onKeyPress(.upArrow) {
                        model.historyUp()
                        return .handled
                    }
                    .onKeyPress(.downArrow) {
                        model.historyDown()
                        return .handled
                    }
                if model.busy > 0 {
                    ProgressView().controlSize(.small)
                }
                Button(app.chrome("run")) {
                    Task { await model.submit(lang: app.lang) }
                }
                .buttonStyle(.borderedProminent)
                .controlSize(.small)
                .disabled(model.input.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            .padding(.horizontal, 18)
            .padding(.vertical, 10)
            .background(palette.surface)
        }
        .background(palette.bg)
        .task {
            focused = true
            await model.boot(lang: app.lang)
        }
    }

    private func quick(_ command: String) {
        model.input = command
        Task { await model.submit(lang: app.lang) }
    }

    /// The web terminal's styles, read off the daylight palette so the screen
    /// follows the hour with everything else.
    private func colour(_ style: String) -> Color {
        switch style {
        case "green": return palette.ok
        case "cyan": return palette.info
        case "amber": return palette.warn
        case "red": return palette.danger
        case "grey": return palette.soft
        case "dim": return palette.muted
        case "prompt", "dark", "magenta": return palette.accent
        default: return palette.ink
        }
    }

    private func attributed(_ line: TermLine) -> AttributedString {
        var text = AttributedString()
        for segment in line.segments {
            var run = AttributedString(segment.text)
            run.foregroundColor = colour(segment.style)
            if segment.style == "command" || segment.style == "white" {
                run.font = .system(size: 13, weight: .semibold, design: .monospaced)
            }
            text += run
        }
        return text.characters.isEmpty ? AttributedString(" ") : text
    }
}
