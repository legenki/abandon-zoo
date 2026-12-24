import SwiftUI

/// Kept while the player is on another page: where they look, and the case they
/// are walking, if any.
@MainActor
final class CityModel: ObservableObject {
    /// What the last knock came to.
    struct Reply: Equatable {
        let place: Int
        let word: String
        let answer: String
    }

    @Published var look = CityLook()
    var opened = false

    @Published private(set) var trail: Trail?
    /// The stop whose clue is being read, from nought.
    @Published private(set) var stop = 0
    @Published private(set) var reply: Reply?
    /// Lalo's own words, when he sets off or cannot.
    @Published private(set) var said: String?
    /// Windows the case has lit and the map has not shown yet.
    @Published private(set) var waiting: [Int] = []
    /// What the case said when it closed; the trail stays up until it is read.
    @Published private(set) var verdict: SubmitResult?
    /// And what the way led to.
    @Published private(set) var ending: [String] = []
    private var knocking = false
    /// Lit before this case.
    private var lit: Set<Int> = []

    var current: Trail.Stop? { trail.map { $0.stops[stop] } }

    // MARK: Walking

    func walk(_ id: Int, _ lang: String) async {
        guard let next = try? await Engine.trailWalk(id, lang) else { return }
        verdict = nil
        waiting = []
        trail = next
        // Not the best-lit district: the stop is where the page opens.
        opened = true
        turn(to: next.stops.firstIndex { $0.place == nil } ?? 0)
    }

    /// The core changed, or the language did.
    func refresh(_ city: CityState, _ lang: String) async {
        let on = city.trail
        lit = city.shining()
        guard verdict == nil, !knocking else { return }
        guard let on else {
            if trail != nil { put(away: false) }
            return
        }
        if trail == nil { return await walk(on, lang) }
        if let next = try? await Engine.trail(on, lang), !knocking { trail = next }
    }

    /// Read a stop's clue, and look where it points.
    func turn(to index: Int) {
        guard let trail, trail.stops.indices.contains(index) else { return }
        stop = index
        reply = nil
        said = nil
        let next = trail.stops[index]
        look = CityLook(district: next.district, close: true, street: next.place.map { ($0 >> 4) & 15 } ?? next.street)
        if let place = next.place, place >> 8 != next.district { look.district = place >> 8 }
        if let place = next.place, let word = trail.doors.first(where: { $0.place == place })?.word {
            reply = Reply(place: place, word: word, answer: "word")
        }
    }

    func knock(_ place: Int, _ app: AppState, still: Bool) async {
        guard let before = trail, verdict == nil, !knocking else { return }
        knocking = true
        defer { knocking = false }
        said = nil
        let last = before.stops[stop].last
        // Should this be the one, its windows must not light before they are shown.
        if last && before.ready { waiting = (before.stops.compactMap(\.place) + [place]).filter { !lit.contains($0) } }
        guard let knock = try? await Engine.trailKnock(before.id, stop, place, app.lang) else {
            waiting = []
            return
        }
        reply = Reply(place: place, word: knock.word, answer: knock.answer)
        guard knock.answer == "lit", let result = knock.result else {
            waiting = []
            trail = knock.trail
            if knock.answer == "set" { await onward(still) }
            return
        }
        var walked = before
        walked.stops[stop].place = place
        trail = walked
        waiting = result.lit
        ending = knock.ending
        verdict = result
        look = CityLook(district: place >> 8)
        if app.soundOn { Chime.shared.play() }
        await light(still)
    }

    /// The window just knocked on is this stop.
    func take(_ lang: String, still: Bool) async {
        guard let trail, let reply else { return }
        guard let next = try? await Engine.trailPut(trail.id, stop, reply.place, lang) else { return }
        self.trail = next
        await onward(still)
    }

    func drop(_ lang: String) async {
        guard let trail, let next = try? await Engine.trailPut(trail.id, stop, nil, lang) else { return }
        self.trail = next
    }

    func ask(_ lang: String) async {
        guard let trail, let street = look.street else { return }
        guard let asked = try? await Engine.trailAsk(trail.id, stop, look.district << 4 | street, lang) else { return }
        self.trail = asked.trail
        said = asked.line
    }

    /// Take the sheet off the map; `tell` the core unless it knows.
    func put(away tell: Bool = true) {
        trail = nil
        verdict = nil
        reply = nil
        said = nil
        waiting = []
        look = CityLook(district: look.district)
        if tell { Task { await Engine.trailLeave() } }
    }

    /// To the next stop without a word, after a look at the pin just set.
    private func onward(_ still: Bool) async {
        let from = stop
        if !still { try? await Task.sleep(for: .seconds(0.7)) }
        guard let trail, stop == from else { return }
        let order = trail.stops.indices.map { ($0 + from + 1) % trail.stops.count }
        if let next = order.first(where: { trail.stops[$0].place == nil }) { turn(to: next) }
    }

    /// One window after another, in the order the phrase was walked.
    private func light(_ still: Bool) async {
        await Lamps.light(count: waiting.count, still: still) { self.waiting.removeFirst(min(1, self.waiting.count)) }
        waiting = []
    }
}

/// The pace at which a closed case lights its windows.
enum Lamps {
    @MainActor
    static func light(count: Int, still: Bool, _ next: () -> Void) async {
        guard !still else { return }
        // The camera first steps back to where all of them can be seen.
        try? await Task.sleep(for: .seconds(0.9))
        for _ in 0..<count {
            guard !Task.isCancelled else { return }
            next()
            try? await Task.sleep(for: .seconds(0.32))
        }
    }
}

// MARK: - The sheet

/// The delivery sheet beside the map: the stops, the clue being read, and the
/// street it led to.
struct TrailCard: View {
    let map: CityMap
    let trail: Trail
    /// Under the map rather than on it: more to a row.
    let wide: Bool
    @ObservedObject var model: CityModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still
    /// The opening, asked for again.
    @State private var opening = false

    /// Nobody starts a story in the middle: it is told until a stop is set.
    private var begins: Bool { trail.stops.allSatisfy { $0.place == nil } }
    private var stop: Trail.Stop { trail.stops[model.stop] }
    private var district: CityMap.District { map.districts[model.look.district] }
    /// The street on screen, by its place among the 128.
    private var street: Int? { model.look.close ? model.look.street.map { model.look.district << 4 | $0 } : nil }

    var body: some View {
        ViewThatFits(in: .vertical) {
            content
            ScrollView { content }
        }
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(trail.codename).font(.headline).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 6)
                if model.verdict == nil {
                    if !begins {
                        Button { opening.toggle() } label: { Image(systemName: "doc.text").font(.caption.weight(.semibold)) }
                            .buttonStyle(.plain)
                            .foregroundStyle(opening ? palette.accent : palette.soft)
                            .help(app.chrome("trailSheet"))
                            .accessibilityLabel(app.chrome("trailSheet"))
                    }
                    Button { model.put() } label: { Image(systemName: "xmark").font(.caption.weight(.semibold)) }
                        .buttonStyle(.plain)
                        .foregroundStyle(.secondary)
                        .help(app.chrome("trailLeave"))
                        .accessibilityLabel(app.chrome("trailLeave"))
                }
            }
            if model.verdict == nil && (begins || opening) {
                VStack(alignment: .leading, spacing: 5) { StoryLines(lines: trail.brief, size: 13) }
                    .foregroundStyle(palette.soft)
            }
            sheet
            if let verdict = model.verdict { closed(verdict) } else { clue }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    /// Twelve stops; a filled one has a word.
    private var sheet: some View {
        grid(wide ? 12 : 6) {
            ForEach(trail.stops.indices, id: \.self) { index in
                let here = index == model.stop && model.verdict == nil
                let place = trail.stops[index].place
                let set = place != nil
                let lit = model.verdict != nil && !model.waiting.contains(place ?? -1)
                Button { model.turn(to: index) } label: {
                    Text(verbatim: "\(index + 1)")
                        .font(.caption.weight(.semibold).monospacedDigit())
                        .foregroundStyle(set ? palette.bg : palette.ink)
                        .frame(maxWidth: .infinity, minHeight: 24)
                        .background(lit ? palette.warn : set ? palette.accent : palette.sunken, in: Capsule())
                        .overlay(Capsule().strokeBorder(here ? palette.ink : palette.line, lineWidth: here ? 1.5 : 1))
                        .contentShape(Capsule())
                }
                .buttonStyle(.plain)
                .allowsHitTesting(model.verdict == nil)
                .accessibilityLabel(app.chrome("trailStop", ["n": "\(index + 1)"]))
                .accessibilityAddTraits(here ? .isSelected : [])
            }
        }
    }

    @ViewBuilder private var clue: some View {
        VStack(alignment: .leading, spacing: 5) {
            Text(stop.address(map, app)).font(.caption.weight(.medium)).foregroundStyle(palette.accent)
                .fixedSize(horizontal: false, vertical: true)
            Text(stop.text)
                .font(.system(size: 15, design: .serif))
                .fixedSize(horizontal: false, vertical: true)
                .textSelection(.enabled)
        }
        Divider()
        if let street {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                Button { model.look.back() } label: { Image(systemName: "chevron.left").font(.callout.weight(.semibold)).contentShape(Rectangle()) }
                    .buttonStyle(.plain)
                    .foregroundStyle(palette.accent)
                    .help(app.chrome("cityStreets"))
                    .accessibilityLabel(app.chrome("cityStreets"))
                Text(district.streets[street & 15].name).font(.headline).fixedSize(horizontal: false, vertical: true)
            }
            grid(wide ? 4 : 2) {
                ForEach(0..<16, id: \.self) { door(street << 4 | $0) }
            }
            word(street)
            lalo(street)
        } else {
            HelpText(text: app.chrome("trailPick"))
            grid(wide ? 3 : 1, spacing: 0) {
                ForEach(district.streets.indices, id: \.self) { index in
                    let wrong = stop.wrong.contains(model.look.district << 4 | index)
                    Button {
                        model.look.close = true
                        model.look.street = index
                    } label: {
                        HStack(spacing: 8) {
                            Text(district.streets[index].name).lineLimit(1).truncationMode(.middle).strikethrough(wrong)
                            Spacer(minLength: 0)
                        }
                        .foregroundStyle(wrong ? palette.muted : palette.ink)
                        .font(.callout)
                        .padding(.vertical, 4)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .onHover { model.look.point(at: index, $0) }
                    .help(district.streets[index].name)
                }
            }
        }
    }

    private func grid(_ columns: Int, spacing: CGFloat = 6, @ViewBuilder _ cells: () -> some View) -> some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: columns), spacing: spacing, content: cells)
    }

    /// One window of the street: press it to knock.
    private func door(_ place: Int) -> some View {
        let word = trail.word(place)
        let mine = stop.place == place
        let out = stop.isOut(place, in: trail)
        let heard = model.reply?.place == place
        return Button { Task { await model.knock(place, app, still: still) } } label: {
            HStack(spacing: 6) {
                Text(verbatim: "\((place & 15) + 1)").foregroundStyle(.secondary).monospacedDigit().frame(width: 16, alignment: .trailing)
                Text(word ?? "·")
                    .font(.callout.monospaced())
                    .foregroundStyle(word == nil || out ? palette.muted : palette.ink)
                    .strikethrough(out && word != nil)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Spacer(minLength: 0)
                if out && word == nil { Image(systemName: "xmark").font(.caption2).foregroundStyle(palette.muted) }
            }
            .font(.caption)
            .padding(.horizontal, 6)
            .frame(height: 26)
            .background(mine ? palette.accent.opacity(0.18) : word == nil ? Color.clear : palette.sunken, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(mine || heard ? palette.accent : palette.line, lineWidth: 1))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(app.chrome("cityHouse", ["n": "\((place & 15) + 1)"]))
        .accessibilityValue([word, out ? app.chrome("trailMarked") : nil].compactMap { $0 }.joined(separator: ", "))
    }

    /// What the window came to, and the one thing to do about it.
    @ViewBuilder private func word(_ street: Int) -> some View {
        let reply = model.reply.flatMap { $0.place >> 4 == street ? $0 : nil }
        if stop.last {
            let key = switch reply?.answer {
            case "dark": "trailDark"
            case "wrong": "trailNotOurs"
            default: trail.ready ? "trailReady" : "trailEarly"
            }
            Text(app.chrome(key))
                .font(.callout)
                .foregroundStyle(reply?.answer == "wrong" ? palette.danger : palette.soft)
                .fixedSize(horizontal: false, vertical: true)
        } else if let reply {
            if stop.place == reply.place {
                Button(app.chrome("trailDrop")) { Task { await model.drop(app.lang) } }
            } else {
                Button(app.chrome("trailTake", ["n": "\(model.stop + 1)"])) { Task { await model.take(app.lang, still: still) } }
                    .buttonStyle(PillStyle(prominent: true))
                    .keyboardShortcut(.defaultAction)
            }
        } else if model.said == nil {
            HelpText(text: app.chrome("trailKnock"))
        }
    }

    /// He asks one street a block, and half of its windows are out.
    @ViewBuilder private func lalo(_ street: Int) -> some View {
        if let said = model.said {
            HStack(alignment: .top, spacing: 8) {
                Portrait(who: "lalo", name: "Lalo", size: 28)
                Text(said).font(.callout).fixedSize(horizontal: false, vertical: true)
            }
        }
        if let scout = trail.scout {
            HStack(spacing: 8) {
                FactRow(name: "Lalo", value: app.chrome("laloIn", ["n": scout.inBlocks]))
                if trail.hurry {
                    Button(app.chrome("kindSooner")) { Task { _ = try? await Engine.favour("lalo", app.lang) } }
                        .help(app.chrome("favours"))
                }
            }
        } else if stop.wrong.contains(street) {
            HelpText(text: app.chrome("trailWrong"))
        } else if stop.asked.contains(street) {
            HelpText(text: app.chrome("trailCrossed"))
        } else if trail.free {
            Button(app.chrome("trailAsk")) { Task { await model.ask(app.lang) } }
        }
    }

    @ViewBuilder private func closed(_ verdict: SubmitResult) -> some View {
        Text(app.chrome("litNow", ["n": "\(verdict.lit.count - model.waiting.count)"]))
            .font(.title3.weight(.semibold).monospacedDigit())
            .foregroundStyle(palette.warn)
        // The last word would otherwise go by with the street it was on.
        if let reply = model.reply {
            Text(verbatim: "\(trail.stops.count) · \(reply.word)")
                .font(.title3.monospaced().weight(.semibold))
                .textSelection(.enabled)
        }
        VStack(alignment: .leading, spacing: 5) { StoryLines(lines: model.ending) }
        if model.waiting.isEmpty {
            NoticeStack(notices: verdict.notices)
            CommandLinks(notices: verdict.notices, address: verdict.wallet?.primary)
            Flow(spacing: 8) {
                Button(app.chrome("trailDone")) { model.put() }.buttonStyle(PillStyle(prominent: true))
                Button(app.chrome("trailFile")) {
                    let id = trail.id
                    model.put()
                    app.openCase(id)
                }
            }
        }
    }
}

extension CityState {
    /// Windows with a light in them, but for those still to be shown.
    func shining(besides waiting: Set<Int> = []) -> Set<Int> { Set(windows.map(\.place)).subtracting(waiting) }
}

extension Trail {
    /// The word behind a window that has been knocked on.
    func word(_ place: Int) -> String? { doors.first { $0.place == place }?.word }
}

extension Trail.Stop {
    /// Crossed out by Lalo, or by the checksum on the last street.
    func isOut(_ place: Int, in trail: Trail) -> Bool {
        crossed.contains(place) || (last && trail.dark.contains(place))
    }

    /// As much of the address as the clue gives.
    @MainActor
    func address(_ map: CityMap, _ app: AppState) -> String {
        let ground = map.districts[district]
        return [
            ground.name,
            street.map { ground.streets[$0].name } ?? app.chrome("trailWhich"),
            house.map { app.chrome("cityHouse", ["n": "\($0 + 1)"]) },
        ].compactMap { $0 }.joined(separator: " · ")
    }
}

// MARK: - Lights on the case page

/// The city beside a verdict: the windows this case has just lit, one by one.
struct LightsPanel: View {
    /// In the order of the phrase.
    let places: [Int]
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var map: CityMap?
    @State private var city: CityState?
    @State private var shown = 0

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text(app.chrome("litNow", ["n": "\(shown)"]))
                    .font(.headline.monospacedDigit())
                    .foregroundStyle(palette.warn)
                Spacer()
                Button(app.chrome("cityOpen")) {
                    // Where the new light is, even on the first visit.
                    if let last = places.last {
                        app.city.look = CityLook(district: last >> 8)
                        app.city.opened = true
                    }
                    app.open(.city)
                }
                .buttonStyle(PillStyle())
            }
            if let map, let city {
                CityBoard(
                    map: map, city: city, look: .constant(CityLook(district: places.last.map { $0 >> 8 } ?? 0)), margin: 0,
                    waiting: Set(places.dropFirst(shown)), frame: around(map)
                )
                .frame(height: 260)
            }
        }
        .task {
            map = await CityMap.shared.value
            city = try? await Engine.city(app.lang)
            if still { shown = places.count }
            await Lamps.light(count: places.count, still: still) { shown += 1 }
        }
    }

    /// All of the new windows, and enough around them to know the city by.
    private func around(_ map: CityMap) -> CGRect {
        places.map { CGRect(origin: map.point($0), size: .zero) }
            .reduce(CGRect.null) { $0.union($1) }
            .insetBy(dx: -60, dy: -40)
    }
}
