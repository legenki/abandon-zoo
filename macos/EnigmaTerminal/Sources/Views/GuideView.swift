import SwiftUI

/// The way in, in one sheet: the film, and the training folder after it.
///
/// What is said and what a move does is docs/js/onboarding.js's. This draws it,
/// as docs/js/gui/guide.js does for the browser.
struct GuideView: View {
    @EnvironmentObject private var app: AppState
    /// Kept while the sheet goes away, when the state has already let go of it.
    @State private var page = GuidePage.film

    var body: some View {
        Group {
            switch page {
            case .film: FilmPage()
            case .training: TrainingPage().padding(24)
            }
        }
        .frame(width: 800, height: 560)
        .background(app.palette.bg)
        .tint(app.palette.accent)
        // Esc leaves from anywhere in it.
        .background { Shortcut(key: .cancelAction) { app.leaveGuide() } }
        .buttonStyle(PillStyle())
        .environment(\.palette, app.palette)
        #if SNAPSHOTS
        .environment(\._accessibilityReduceMotion, ProcessInfo.processInfo.environment["ENIGMA_SNAPSHOT_STILL"] != nil)
        #endif
        .onChange(of: app.guide, initial: true) { _, now in if let now { page = now } }
    }
}

/// A key with no button of its own on screen.
private struct Shortcut: View {
    let key: KeyboardShortcut
    let action: () -> Void

    var body: some View {
        Button("", action: action)
            .keyboardShortcut(key)
            .buttonStyle(.plain)
            .opacity(0)
            .frame(width: 0, height: 0)
            .accessibilityHidden(true)
    }
}

/// How far in: a bar for each frame or step.
private struct Steps: View {
    let total: Int
    /// Whole steps behind, and how much of the present one.
    let done: Double
    @Environment(\.palette) private var palette

    var body: some View {
        HStack(spacing: 5) {
            ForEach(0..<max(1, total), id: \.self) { index in
                Capsule()
                    .fill(palette.siltSoft)
                    .overlay(alignment: .leading) {
                        GeometryReader { proxy in
                            Capsule().fill(palette.accent)
                                .frame(width: proxy.size.width * min(1, max(0, done - Double(index))))
                        }
                    }
                    .clipShape(Capsule())
                    .frame(height: 4)
            }
        }
        .accessibilityHidden(true)
    }
}

/// The sheet covers the toolbar's language menu, so it carries one.
private struct LanguagePicker: View {
    @EnvironmentObject private var app: AppState

    var body: some View {
        Picker(app.chrome("language"), selection: $app.lang) {
            ForEach(Panel.languages, id: \.self) { code in
                Text(code.uppercased()).tag(code).help(app.meta?.endonyms[code] ?? code)
            }
        }
        .pickerStyle(.menu)
        .buttonStyle(.borderless)
        .tint(app.palette.ink)
        .labelsHidden()
        .fixedSize()
    }
}

// MARK: - The film

/// A spread: what is said on the left, what it is about on the right. The
/// player turns the pages; a drawing plays once and waits.
private struct FilmPage: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var reduced
    @Environment(\.accessibilityVoiceOverEnabled) private var spoken
    @State private var film: Film?
    @State private var index = 0
    /// When the drawing began; nothing once it is done.
    @State private var since: Date?

    /// Nothing moves by itself, nor while a caption is being read out.
    private var still: Bool { reduced || spoken }
    private var last: Bool { index == (film?.frames.count ?? 1) - 1 }

    var body: some View {
        HStack(spacing: 0) {
            if let film {
                let frame = film.frames[index]
                words(frame, of: film.frames.count)
                    .padding(EdgeInsets(top: 24, leading: 24, bottom: 14, trailing: 32))
                    .frame(width: 332)
                TimelineView(.animation(paused: since == nil)) { context in
                    FilmStage(film: film, frame: frame, second: at(context.date, of: frame))
                }
                .background(palette.siltSoft.opacity(0.7))
                .clipShape(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
                .overlay(alignment: .topTrailing) { LanguagePicker().padding(12) }
            } else {
                WorkingLine(text: app.t("working")).frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .padding(12)
        .background {
            Shortcut(key: .init(.leftArrow, modifiers: [])) { step(-1) }
            Shortcut(key: .init(.rightArrow, modifiers: [])) { step(1) }
        }
        .task(id: app.lang) {
            let first = film == nil
            film = try? await Engine.film(app.lang)
            if first && !still { since = .now }
        }
        .task(id: since) {
            guard let film, since != nil else { return }
            try? await Task.sleep(for: .seconds(film.frames[index].seconds))
            if !Task.isCancelled { since = nil }
        }
    }

    private func words(_ frame: Film.Frame, of total: Int) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 12) {
                Steps(total: total, done: Double(index + 1)).frame(width: 138)
                Text("\(index + 1) \(app.say(guide: "of")) \(total)")
                    .font(.system(size: 13, weight: .medium))
                    .foregroundStyle(palette.soft)
            }
            .frame(height: 20)
            // The words start at one height whether the title takes a line or two.
            VStack(alignment: .leading, spacing: 12) {
                Text(frame.title)
                    .font(.system(size: 34, design: .serif))
                    .foregroundStyle(palette.ink)
                    .accessibilityAddTraits(.isHeader)
                Text(frame.caption)
                    .font(.system(size: 15.5))
                    .lineSpacing(4)
                    .foregroundStyle(palette.soft)
            }
            .fixedSize(horizontal: false, vertical: true)
            .padding(.top, 96)
            Spacer(minLength: 12)
            buttons
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var buttons: some View {
        VStack(spacing: 4) {
            Button(app.say(guide: last ? "tryIt" : "next")) {
                guard last else { return step(1) }
                Task { await Engine.filmDone() }
                app.guide = .training
            }
            .buttonStyle(PillStyle(prominent: true, wide: true))
            .keyboardShortcut(.defaultAction)
            HStack {
                if index > 0 { Button(app.say(guide: "back")) { step(-1) } }
                Spacer()
                Button(app.say(guide: !last ? "skip" : app.firstOpen ? "toCase" : "close")) {
                    app.leaveGuide(toCase: last && app.firstOpen)
                }
            }
            .buttonStyle(QuietStyle())
            .frame(height: 44)
        }
    }

    private func at(_ now: Date, of frame: Film.Frame) -> Double {
        since.map { max(0, min(frame.seconds, now.timeIntervalSince($0))) } ?? frame.seconds
    }

    private func step(_ by: Int) {
        guard let film, film.frames.indices.contains(index + by) else { return }
        index += by
        since = still ? nil : .now
        let frame = film.frames[index]
        AccessibilityNotification.Announcement("\(frame.title). \(frame.caption)").post()
    }
}

/// A second choice: only its words, with room around them to press.
private struct QuietStyle: ButtonStyle {
    @Environment(\.palette) private var palette

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 13.5, weight: .medium))
            .lineLimit(1)
            .foregroundStyle(palette.soft)
            .opacity(configuration.isPressed ? 0.6 : 1)
            .frame(maxHeight: .infinity)
            .contentShape(Rectangle())
    }
}

// MARK: - The training folder

private struct TrainingPage: View {
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @State private var lesson: Lesson?
    @State private var text = ""
    @FocusState private var typing: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(spacing: 14) {
                Text(app.say(guide: "training")).font(.headline).lineLimit(1).fixedSize()
                Steps(total: lesson?.total ?? 5, done: Double(lesson?.index ?? 0))
                LanguagePicker()
                Button { app.leaveGuide() } label: { Image(systemName: "xmark").font(.callout.weight(.semibold)) }
                    .buttonStyle(.plain)
                    .foregroundStyle(palette.soft)
                    .help(app.say(guide: "close"))
                    .accessibilityLabel(app.say(guide: "close"))
            }
            if let lesson {
                HStack(alignment: .top, spacing: 20) {
                    ScrollView {
                        VStack(alignment: .leading, spacing: 12) {
                            ForEach(lesson.wallets) { folder($0, lesson) }
                            if let paper = lesson.paper { sheet(paper) }
                        }
                    }
                    .scrollBounceBehavior(.basedOnSize)
                    VStack(alignment: .leading, spacing: 14) {
                        PencilNote(text: lesson.pencil).id(lesson.pencil)
                        hand(lesson)
                        if let reply = lesson.reply {
                            Text(reply.text)
                                .font(.callout)
                                .foregroundStyle(palette.tone(reply.kind))
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                    .frame(width: 272, alignment: .leading)
                }
            } else {
                WorkingLine(text: app.t("working")).frame(maxWidth: .infinity, maxHeight: .infinity)
            }
            Spacer(minLength: 0)
        }
        .task(id: app.lang) {
            lesson = try? await Engine.training(afresh: lesson == nil, app.lang)
            typing = true
        }
        #if SNAPSHOTS
        .onReceive(NotificationCenter.default.publisher(for: .init("snapshot.train"))) { note in
            let move = (note.object as? String ?? "").split(separator: "|", omittingEmptySubsequences: false).map(String.init)
            if move.count == 2 { act(move[0], move[1]) }
        }
        #endif
    }

    private func act(_ action: String, _ value: String = "") {
        Task {
            guard let next = try? await Engine.trainingDo(action, value, app.lang) else { return }
            if next.step != lesson?.step { text = "" }
            withAnimation(.easeOut(duration: 0.25)) { lesson = next }
            typing = true
            if let reply = next.reply { AccessibilityNotification.Announcement(reply.text).post() }
        }
    }

    private func folder(_ folder: Lesson.Folder, _ lesson: Lesson) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(folder.name).font(.callout.weight(.semibold))
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
                ForEach(Array(folder.words.enumerated()), id: \.offset) { _, slot in
                    let missing = slot.word.isEmpty
                    let shape = RoundedRectangle(cornerRadius: 6, style: .continuous)
                    Text(missing ? lesson.shape : slot.word)
                        .font(.callout.monospaced())
                        .foregroundStyle(missing || slot.hit ? palette.accent : palette.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.8)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 5)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(slot.hit ? palette.tint : palette.sunken, in: shape)
                        .overlay(shape.strokeBorder(
                            missing || slot.hit ? palette.accent : palette.line,
                            style: StrokeStyle(lineWidth: 1, dash: missing ? [4, 3] : [])
                        ))
                }
            }
            if lesson.step == "word" {
                Text(lesson.clue)
                    .font(.system(size: 15, design: .serif))
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(12)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(palette.paper, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .overlay(RoundedRectangle(cornerRadius: 8, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
            }
        }
        .padding(14)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private func sheet(_ paper: Lesson.Sheet) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Text(paper.title).font(.system(size: 15, weight: .semibold, design: .serif))
            ForEach(paper.lines) { line in
                Text(line.text)
                    .font(.system(size: 14, design: .serif))
                    .underline(line.pen, color: palette.accent)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.paper, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    /// What there is to do at this step.
    @ViewBuilder
    private func hand(_ lesson: Lesson) -> some View {
        switch lesson.step {
        case "word": ask("missing", "check", "word", lesson.shape)
        case "book": ask("book", "lookUp", "book", "1:1")
        case "owner":
            choice("whose", lesson.wallets.map { ($0.id, $0.name) }, chosen: "", "owner")
        case "row":
            choice("form", lesson.forms.map { ($0.id, $0.label) }, chosen: lesson.form, "form")
            choice("payments", lesson.payments.map { ($0.year, "\($0.day) · ₿\($0.amount)") }, chosen: lesson.year, "year")
            Button(app.say(guide: "file")) { act("file") }
                .buttonStyle(PillStyle(prominent: true))
                .keyboardShortcut(.defaultAction)
        default:
            HStack(spacing: 8) {
                Button(app.say(guide: app.firstOpen ? "begin" : "close")) { app.leaveGuide(toCase: app.firstOpen) }
                    .buttonStyle(PillStyle(prominent: true))
                    .keyboardShortcut(.defaultAction)
                Button(app.say(guide: "again")) { act("again") }
            }
        }
    }

    private func ask(_ label: String, _ button: String, _ action: String, _ prompt: String) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HelpText(text: app.say(guide: label))
            TextField(app.say(guide: label), text: $text, prompt: Text(prompt))
                .modifier(FieldStyle())
                .font(.body.monospaced())
                .autocorrectionDisabled()
                .focused($typing)
                .onSubmit { act(action, text) }
            Button(app.say(guide: button)) { act(action, text) }
                .buttonStyle(PillStyle(prominent: true))
        }
    }

    private func choice(_ label: String, _ options: [(id: String, text: String)], chosen: String, _ action: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HelpText(text: app.say(guide: label))
            Flow {
                ForEach(options, id: \.id) { option in
                    let on = option.id == chosen
                    Button(option.text) { act(action, option.id) }
                        .buttonStyle(PillStyle())
                        .overlay(Capsule().strokeBorder(on ? palette.accent : .clear, lineWidth: 1.5))
                        .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
        }
    }
}

// MARK: - The marks

/// The pencil in the margin: one voice, nobody's name.
struct PencilNote<Actions: View>: View {
    let text: String
    @ViewBuilder var actions: () -> Actions
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var drawn = false

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .center, spacing: 14) {
                words.frame(minWidth: 280, maxWidth: .infinity, alignment: .leading)
                HStack(spacing: 6) { actions() }
            }
            VStack(alignment: .leading, spacing: 10) {
                words
                HStack(spacing: 6) { actions() }
            }
        }
        .padding(.vertical, 10)
        .padding(.leading, 17)
        .padding(.trailing, 14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(palette.tint)
        .overlay(alignment: .leading) {
            Rectangle().fill(palette.accent).frame(width: 3).scaleEffect(y: drawn ? 1 : 0, anchor: .top)
        }
        .clipShape(RoundedRectangle(cornerRadius: 6, style: .continuous))
        .opacity(drawn ? 1 : 0)
        .offset(x: drawn ? 0 : -6)
        .onAppear { withAnimation(still ? nil : .easeOut(duration: 0.35)) { drawn = true } }
    }

    private var words: some View {
        Text(text)
            .font(.system(size: 14, design: .serif).italic())
            .lineSpacing(2)
            .foregroundStyle(palette.ink)
            .fixedSize(horizontal: false, vertical: true)
    }
}

extension PencilNote where Actions == EmptyView {
    init(text: String) { self.init(text: text) { EmptyView() } }
}

/// The mark for a place, beside the thing it is about; nothing when there is
/// none. The core decides which one it is and whether its time has come.
private struct Marked: ViewModifier {
    let place: String
    let edge: VerticalEdge
    var only: [String] = []
    var caseID: Int?
    var filled = 0
    var refused = false
    var press: (title: String, action: () -> Void)?
    /// Room around it on a page that runs to its edges.
    var inset: CGFloat = 0
    @EnvironmentObject private var app: AppState
    @State private var mark: Mark?

    private var key: String {
        "\(app.lang)·\(app.revision)·\(app.marksRead)·\(caseID ?? 0)·\(filled)·\(refused)"
    }

    func body(content: Content) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            if edge == .top { note }
            content
            if edge == .bottom { note }
        }
        .task(id: key) {
            var page: [String: Any] = ["filled": filled, "refused": refused]
            if let caseID { page["caseId"] = caseID }
            let next = await Engine.mark(place, page, app.lang)
            guard !Task.isCancelled else { return }
            mark = next.flatMap { only.isEmpty || only.contains($0.id) ? $0 : nil }
        }
    }

    @ViewBuilder
    private var note: some View {
        if let mark {
            PencilNote(text: mark.text) {
                if let press {
                    Button(press.title, action: press.action).buttonStyle(PillStyle(prominent: true))
                } else if !mark.go.isEmpty {
                    Button(app.say(guide: "show")) { app.follow(mark) }
                }
                Button(app.say(guide: "gotIt")) { app.putAway(mark) }
            }
            .buttonStyle(PillStyle())
            .padding([.horizontal, .top], inset)
            .id(mark.id)
        }
    }
}

extension View {
    func marked(
        _ place: String, _ edge: VerticalEdge = .bottom, only: [String] = [], caseID: Int? = nil,
        filled: Int = 0, refused: Bool = false, press: (title: String, action: () -> Void)? = nil, inset: CGFloat = 0
    ) -> some View {
        modifier(Marked(
            place: place, edge: edge, only: only, caseID: caseID, filled: filled, refused: refused, press: press, inset: inset
        ))
    }
}
