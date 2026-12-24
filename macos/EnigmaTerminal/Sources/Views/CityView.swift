import SwiftUI

/// The city: every word on the list is a window on a real street, and a closed
/// case lights its own. The whole of it first, to choose a district; then one
/// district close up, to read its streets.
struct CityView: View {
    @ObservedObject var model: CityModel
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette
    @Environment(\.accessibilityReduceMotion) private var still
    @State private var map: CityMap?
    @State private var city: CityState?

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            PanelHeader(panel: .city, subtitle: app.chrome(model.trail == nil || model.verdict != nil ? "cityLead" : "trailHelp")) {
                Text(verbatim: "\(lit) / \(app.desk.score.of)")
                    .font(.title2.weight(.semibold).monospacedDigit())
                    .foregroundStyle(palette.warn)
                    .accessibilityLabel(app.chrome("windows"))
                    .accessibilityValue("\(lit)")
            }
            .marked("city")
            if let map, let city {
                GeometryReader { proxy in
                    // Too narrow for a card on the river: it goes under the map.
                    if proxy.size.width < 720 {
                        VStack(spacing: 12) {
                            board(map, city, margin: 0)
                            card(map, city, wide: true)
                                .frame(height: min(model.trail == nil ? 300 : 380, proxy.size.height * (model.trail == nil ? 0.45 : 0.55)), alignment: .top)
                        }
                    } else {
                        board(map, city, margin: 284)
                            .overlay(alignment: .topTrailing) {
                                card(map, city)
                                    .frame(width: 270)
                                    .frame(maxHeight: proxy.size.height - 28, alignment: .top)
                                    .padding(14)
                            }
                    }
                }
            } else {
                ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
            }
        }
        .padding(20)
        .background(palette.bg)
        .buttonStyle(PillStyle())
        .animation(still ? nil : .easeInOut(duration: 0.55), value: model.look.frame)
        .onExitCommand { model.look.back() }
        .task(id: "\(app.lang)·\(app.revision)·\(app.desk.score.windows)") {
            if map == nil { map = await CityMap.shared.value }
            guard let next = try? await Engine.city(app.lang) else { return }
            if !model.opened {
                // Open where something is happening, on somebody who has a walk
                // to offer, or where the most is lit.
                model.opened = true
                let offer = next.districts.firstIndex { district in next.offers.contains { $0.client == district.slug } }
                model.look.district = next.districts.firstIndex { $0.sinking?.near == true || $0.courier != nil }
                    ?? offer
                    ?? next.districts.indices.max { next.districts[$0].lit < next.districts[$1].lit } ?? 0
            }
            city = next
            await model.refresh(next, app.lang)
        }
    }

    private var lit: Int { city?.shining(besides: Set(model.waiting)).count ?? app.desk.score.windows }

    private func board(_ map: CityMap, _ city: CityState, margin: CGFloat) -> some View {
        CityBoard(map: map, city: city, look: $model.look, margin: margin, waiting: Set(model.waiting), trail: model.trail,
                  stop: model.verdict == nil ? model.stop : nil) { place in
            Task { await model.knock(place, app, still: still) }
        }
    }

    @ViewBuilder private func card(_ map: CityMap, _ city: CityState, wide: Bool = false) -> some View {
        if let trail = model.trail {
            TrailCard(map: map, trail: trail, wide: wide, model: model)
        } else {
            CityCard(map: map, city: city, look: $model.look)
        }
    }
}

/// Where the player is looking.
struct CityLook: Equatable {
    var district = 0
    /// One district close up, rather than the whole city.
    var close = false
    var street: Int?
    /// The window under the pointer, by its place on the list.
    var window: Int?
    /// The street under the pointer in the card's list, to be found on the map.
    var pointed: Int?

    /// What the map is drawn around: nothing for the city, -1 for a district.
    var frame: Int? { close ? street ?? -1 : nil }

    mutating func choose(_ next: Int) {
        if next != district { street = nil }
        district = next
        window = nil
        pointed = nil
    }

    /// The pointer came to a street in the list, or left it.
    mutating func point(at street: Int, _ on: Bool) {
        if on { pointed = street } else if pointed == street { pointed = nil }
    }

    /// One step out: from a street to its district, from there to the city.
    mutating func back() {
        window = nil
        pointed = nil
        if street != nil { street = nil } else { close = false }
    }
}

// MARK: - The map

struct CityBoard: View {
    let map: CityMap
    let city: CityState
    @Binding var look: CityLook
    /// What the card covers on the right.
    let margin: CGFloat
    /// Lit by the core and not shown yet.
    var waiting: Set<Int> = []
    var trail: Trail?
    var stop: Int?
    /// A picture of one part of the city, not to be pressed.
    var frame: CGRect?
    var knock: ((Int) -> Void)?
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    /// Beside each district and never on its windows, in map units.
    private static let labels: [CGPoint] = [
        CGPoint(x: 452, y: 262), CGPoint(x: 128, y: 6), CGPoint(x: 312, y: 596), CGPoint(x: 460, y: 362),
        CGPoint(x: 8, y: 84), CGPoint(x: 60, y: 458), CGPoint(x: 322, y: 84), CGPoint(x: 248, y: 470),
    ]
    /// Barracas, south of San Telmo: past the last of the eight.
    private static let beyond = CGPoint(x: 176, y: 636)

    var body: some View {
        GeometryReader { proxy in
            let camera = Camera(showing: scene,
                                in: CGSize(width: proxy.size.width - margin, height: proxy.size.height))
            ZStack(alignment: .topLeading) {
                CityCanvas(map: map, lit: city.shining(besides: waiting), look: look, palette: palette,
                           plain: frame != nil, stops: trail?.stops.map(\.place) ?? [], stop: stop, opened: Set(trail?.doors.map(\.place) ?? []),
                           out: out, camera: camera)
                    .contentShape(Rectangle())
                    .onTapGesture(count: 2) { point in
                        if frame == nil, !look.close, let hit = district(at: camera.map(point)) { look.choose(hit); look.close = true }
                    }
                    .onTapGesture { press(camera.map($0), camera) }
                    .onContinuousHover { phase in
                        guard look.close, case .active(let point) = phase else { return set(nil) }
                        set(map.window(near: camera.map(point), in: look.district, within: 11 / camera.scale))
                    }
                    .accessibilityHidden(true)
                if look.close {
                    if let place = look.window { note(place, camera) }
                } else if frame == nil {
                    ForEach(city.districts.indices, id: \.self) { label($0, camera) }
                    if let outside = city.outside { visitor(outside, camera) }
                }
            }
            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .topLeading)
            .overlay(alignment: .bottomLeading) { credit }
        }
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
    }

    /// The city, a district, or a street with a little of what is around it.
    private var scene: CGRect {
        if let frame { return frame }
        guard look.close else { return CityMap.core }
        let district = map.districts[look.district]
        guard let street = look.street else { return district.bounds.insetBy(dx: -14, dy: -14) }
        // The houses stand a little past the ends of the line.
        let bounds = district.streets[street].windows.reduce(district.streets[street].bounds) { $0.union($1.outline.boundingRect) }
        return bounds.insetBy(dx: min(-10, (bounds.width - 90) / 2), dy: min(-10, (bounds.height - 90) / 2))
    }

    private func set(_ place: Int?) {
        if look.window != place { look.window = place }
    }

    private func district(at point: CGPoint) -> Int? {
        map.districts.firstIndex { $0.outline.contains(point) }
    }

    /// Windows of the stop being read that are known to be the wrong ones.
    private var out: Set<Int> {
        guard let trail, let stop else { return [] }
        return Set(trail.stops[stop].crossed + (trail.stops[stop].last ? trail.dark : []))
    }

    private func press(_ point: CGPoint, _ camera: Camera) {
        guard frame == nil else { return }
        if look.close {
            guard let place = map.window(near: point, in: look.district, within: 11 / camera.scale) else { return }
            // On the street already: that is a knock. Off it: a change of street.
            if trail != nil, look.street == (place >> 4) & 15 { knock?(place) } else { look.street = (place >> 4) & 15 }
        } else if let hit = district(at: point) {
            look.choose(hit)
        }
    }

    private func label(_ index: Int, _ camera: Camera) -> some View {
        let state = city.districts[index]
        let at = camera.screen(Self.labels[index])
        // Counted up as they light, not ahead of it.
        let lit = city.shining(besides: waiting).filter { $0 >> 8 == index }.count
        let chosen = look.district == index
        return Button { look.choose(index) } label: {
            HStack(spacing: 5) {
                if state.courier != nil { Portrait(who: "lalo", name: "Lalo", size: 16) }
                if city.offers.contains(where: { $0.client == state.slug }) {
                    Image(systemName: "figure.walk").foregroundStyle(palette.accent)
                }
                if state.sinking != nil { Circle().fill(palette.info).frame(width: 7, height: 7) }
                Text(map.districts[index].name)
                Text(verbatim: "\(lit)").foregroundStyle(palette.warn).monospacedDigit()
            }
            .font(.caption.weight(.medium))
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(palette.surface, in: Capsule())
            .overlay(Capsule().strokeBorder(chosen ? palette.accent : palette.line, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .fixedSize()
        .offset(x: max(6, at.x), y: max(6, at.y))
        .accessibilityLabel(map.districts[index].name)
        .accessibilityValue(([app.chrome("cityWindows", ["a": "\(lit)", "b": "256"])]
                + city.offers.filter { $0.client == state.slug }.map(\.codename)).joined(separator: ", "))
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    /// Lalo, somewhere the map has no windows.
    private func visitor(_ outside: CityState.Outside, _ camera: Camera) -> some View {
        let at = camera.screen(Self.beyond)
        return HStack(spacing: 5) {
            Portrait(who: "lalo", name: "Lalo", size: 16)
            Text(outside.name)
            Text(app.chrome("laloIn", ["n": outside.courier.inBlocks])).foregroundStyle(.secondary)
        }
        .font(.caption.weight(.medium))
        .padding(.horizontal, 8)
        .padding(.vertical, 4)
        .background(palette.surface, in: Capsule())
        .overlay(Capsule().strokeBorder(palette.line, lineWidth: 1))
        .fixedSize()
        .offset(x: max(6, at.x), y: max(6, at.y))
        .accessibilityElement(children: .combine)
    }

    /// The address under the pointer, and its word once it is lit.
    private func note(_ place: Int, _ camera: Camera) -> some View {
        let at = camera.screen(map.point(place))
        let word = city.windows.first { $0.place == place }?.word ?? trail?.word(place)
        return VStack(alignment: .leading, spacing: 1) {
            Text(map.districts[place >> 8].streets[(place >> 4) & 15].name).fontWeight(.medium)
            HStack(spacing: 5) {
                Text(app.chrome("cityHouse", ["n": "\((place & 15) + 1)"])).foregroundStyle(.secondary)
                if let word {
                    Text(word).font(.caption.monospaced()).foregroundStyle(palette.warn)
                } else {
                    Text(app.chrome("cityDark")).foregroundStyle(.secondary)
                }
            }
        }
        .font(.caption)
        .padding(.horizontal, 9)
        .padding(.vertical, 5)
        .background(palette.surface, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 9, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        .fixedSize()
        .offset(x: at.x + 14, y: at.y > 60 ? at.y - 48 : at.y + 14)
        .allowsHitTesting(false)
    }

    private var credit: some View {
        Link("© OpenStreetMap contributors", destination: URL(string: "https://www.openstreetmap.org/copyright")!)
            .buttonStyle(.plain)
            .font(.caption2)
            .foregroundStyle(palette.soft)
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .background(palette.sunken.opacity(0.85), in: Capsule())
            .padding(10)
            .help(app.chrome("cityReal"))
    }
}

/// How map units land on the screen.
struct Camera: Equatable {
    var x: CGFloat
    var y: CGFloat
    var scale: CGFloat

    init(showing rect: CGRect, in size: CGSize) {
        scale = max(0.1, min(size.width / rect.width, size.height / rect.height))
        // The map was cut a little west of the city; do not show the cut.
        x = max(-70, rect.midX - size.width / 2 / scale)
        y = rect.midY - size.height / 2 / scale
    }

    func screen(_ point: CGPoint) -> CGPoint { CGPoint(x: (point.x - x) * scale, y: (point.y - y) * scale) }
    func map(_ point: CGPoint) -> CGPoint { CGPoint(x: point.x / scale + x, y: point.y / scale + y) }
}

private struct CityCanvas: View, Animatable {
    let map: CityMap
    let lit: Set<Int>
    let look: CityLook
    let palette: Palette
    /// A picture: no district is chosen on it.
    var plain = false
    /// The windows of a trail in its order, where there are any yet.
    var stops: [Int?] = []
    var stop: Int?
    var opened: Set<Int> = []
    var out: Set<Int> = []
    var camera: Camera

    var animatableData: AnimatablePair<CGFloat, AnimatablePair<CGFloat, CGFloat>> {
        get { AnimatablePair(camera.scale, AnimatablePair(camera.x, camera.y)) }
        set {
            camera.scale = newValue.first
            camera.x = newValue.second.first
            camera.y = newValue.second.second
        }
    }

    var body: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(palette.sunken))
            let flat = context
            context.scaleBy(x: camera.scale, y: camera.scale)
            context.translateBy(x: -camera.x, y: -camera.y)

            // Lines thicken more slowly than the map grows.
            let pen = (1 + max(0, camera.scale - 1) * 0.45) / camera.scale
            func draw(_ path: Path, _ colour: Color, _ width: CGFloat) {
                context.stroke(path, with: .color(colour), style: StrokeStyle(lineWidth: width * pen, lineCap: .round, lineJoin: .round))
            }
            context.fill(map.parks, with: .color(palette.ok.opacity(0.16)))
            context.fill(map.water, with: .color(palette.water))
            draw(map.rail, palette.silt.opacity(0.3), 0.5)
            draw(map.streets, palette.silt.opacity(0.4), 0.6)
            draw(map.avenues, palette.silt.opacity(0.6), 1.3)
            draw(map.motorways, palette.silt.opacity(0.4), 2.2)
            for district in map.districts { draw(district.outline, palette.siltDeep.opacity(0.6), 1.1) }
            if !plain { draw(map.districts[look.district].outline, palette.accent, 1.5) }

            let street = look.close ? look.street.map { map.districts[look.district].streets[$0] } : nil
            // The one being walked, or the one a finger is on in the list.
            let marked = street ?? (look.close ? look.pointed.map { map.districts[look.district].streets[$0] } : nil)
            if let marked {
                context.stroke(marked.line, with: .color(palette.accent.opacity(street == nil ? 0.45 : 0.18)),
                               style: StrokeStyle(lineWidth: min(9, 26 / camera.scale), lineCap: .round, lineJoin: .round))
            }

            // From afar a house would be a speck, so each is drawn a little larger;
            // close up it has its true shape. A lit one is never hard to find.
            let least = min(CityMap.smallest, 6 / camera.scale)
            var dark = Path(), bright = Path()
            for (place, house) in map.houses.enumerated() {
                if lit.contains(place) {
                    bright.addPath(house.shown(least: max(least, 3 / camera.scale)))
                } else {
                    dark.addPath(house.shown(least: least))
                }
            }
            context.fill(dark, with: .color(palette.silt.opacity(0.5)))
            context.fill(bright, with: .color(palette.warn))

            defer { route(flat) }
            guard let street else { return }
            let toScreen = CGAffineTransform(scaleX: camera.scale, y: camera.scale).translatedBy(x: -camera.x, y: -camera.y)
            var numbered: [CGRect] = []
            for (index, house) in street.windows.enumerated() {
                let place = look.district << 8 | (look.street ?? 0) << 4 | index
                let on = lit.contains(place)
                let gone = out.contains(place)
                let at = camera.screen(house.middle)
                let large = house.shown(least: 17 / camera.scale).applying(toScreen)
                // A number that would cover the last one is left to the card.
                let room = !numbered.contains { $0.intersects(large.boundingRect) }
                let badge = room ? large : house.shown(least: least).applying(toScreen)
                flat.fill(badge, with: .color(on ? palette.warn : gone ? palette.sunken : opened.contains(place) ? palette.waterSoft : palette.surface))
                flat.stroke(badge, with: .color(gone ? palette.line : palette.accent), lineWidth: 1)
                guard room else { continue }
                numbered.append(large.boundingRect)
                flat.draw(Text(verbatim: "\(index + 1)").font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(on ? palette.bg : gone ? palette.muted : palette.ink), at: at)
            }
        }
    }

    /// The way walked so far: a line between stops that follow one another, and
    /// a numbered pin on each.
    private func route(_ context: GraphicsContext) {
        let pins = stops.map { $0.map { camera.screen(map.point($0)) } }
        var line = Path()
        for (from, to) in zip(pins, pins.dropFirst()) {
            guard let from, let to else { continue }
            line.move(to: from)
            line.addLine(to: to)
        }
        context.stroke(line, with: .color(palette.accent), style: StrokeStyle(lineWidth: 1.5, lineCap: .round, dash: [2, 5]))
        for (index, pin) in pins.enumerated() {
            guard let pin, let place = stops[index] else { continue }
            let radius: CGFloat = index == stop ? 10 : 8.5
            let circle = Path(ellipseIn: CGRect(x: pin.x - radius, y: pin.y - radius, width: radius * 2, height: radius * 2))
            let on = lit.contains(place)
            context.fill(circle, with: .color(on ? palette.warn : palette.accent))
            context.stroke(circle, with: .color(palette.surface), lineWidth: 1.5)
            context.draw(Text(verbatim: "\(index + 1)").font(.system(size: 9, weight: .bold)).foregroundStyle(palette.bg), at: pin)
        }
    }
}

// MARK: - The card

private struct CityCard: View {
    let map: CityMap
    let city: CityState
    @Binding var look: CityLook
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    private var state: CityState.District { city.districts[look.district] }
    private var district: CityMap.District { map.districts[look.district] }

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
            if look.close { streets } else { keeper }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var keeper: some View {
        HStack(spacing: 10) {
            Portrait(who: state.who, name: state.person, size: 44)
            VStack(alignment: .leading, spacing: 2) {
                Text(district.name).font(.headline)
                Text(state.person == state.client ? state.client : "\(state.person), \(state.client)")
                    .font(.caption).foregroundStyle(.secondary).lineLimit(2)
            }
        }
        Text(state.silent ? app.chrome("citySilent") : state.quote)
            .font(.system(size: 15, design: .serif))
            .foregroundStyle(state.silent ? palette.muted : palette.ink)
            .fixedSize(horizontal: false, vertical: true)
        VStack(alignment: .leading, spacing: 6) {
            Text(app.chrome("cityWindows", ["a": "\(state.lit)", "b": "256"])).font(.callout.weight(.medium)).monospacedDigit()
            MeterBar(share: Double(state.lit) / 256)
        }
        Divider()
        if let courier = state.courier { FactRow(name: "Lalo", value: app.chrome("laloIn", ["n": courier.inBlocks])) }
        if let street = state.sinking {
            FactRow(name: app.chrome("water"), value: app.chrome("streetShuts", ["n": street.inBlocks]), tint: palette.info)
        }
        FactRow(name: app.chrome("cityContracts"), value: "\(state.solved) / \(state.total)")
        ForEach(city.offers.filter { $0.client == state.slug }) { offer in
            VStack(alignment: .leading, spacing: 8) {
                Text(offer.codename).font(.callout.weight(.semibold))
                Text(offer.brief).font(.system(size: 14, design: .serif)).fixedSize(horizontal: false, vertical: true)
                Text(app.chrome("trailTitle")).font(.callout).foregroundStyle(.secondary)
                Button(app.chrome("trailOpen")) { app.walk(offer.id) }.buttonStyle(PillStyle(prominent: true))
            }
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(palette.waterSoft, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
        }
        elsewhere
        Flow(spacing: 8) {
            Button(app.chrome("cityCloser")) { look.close = true }
                .buttonStyle(PillStyle(prominent: !city.offers.contains { $0.client == state.slug }))
            Button(Panel.board.label(app.lang)) { app.show(.board, [.client(state.slug)]) }
            if state.onLine {
                Button(app.chrome("call")) { app.openLine(state.who) }
            }
        }
    }

    /// A walk that begins in another district.
    private var elsewhere: some View {
        ForEach(city.offers.filter { $0.client != state.slug }) { offer in
            if let index = city.districts.firstIndex(where: { $0.slug == offer.client }) {
                Button { look.choose(index) } label: {
                    HStack(spacing: 8) {
                        Image(systemName: "figure.walk").foregroundStyle(palette.accent)
                        VStack(alignment: .leading, spacing: 1) {
                            Text(offer.codename).font(.callout.weight(.semibold))
                            Text("\(app.chrome("trailTitle")) · \(map.districts[index].name)")
                                .font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    }
                    .padding(10)
                    .background(palette.waterSoft, in: RoundedRectangle(cornerRadius: Metrics.radius, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder private var streets: some View {
        Button { look.back() } label: {
            Label(app.chrome(look.street == nil ? "cityWhole" : "cityStreets"), systemImage: "chevron.left")
        }
        if let index = look.street {
            Text(district.streets[index].name).font(.headline).fixedSize(horizontal: false, vertical: true)
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible())], spacing: 6) {
                ForEach(0..<16, id: \.self) { house(look.district << 8 | index << 4 | $0) }
            }
        } else {
            Text(district.name).font(.headline)
            VStack(spacing: 0) {
                ForEach(district.streets.indices, id: \.self) { index in
                    Button { look.street = index } label: {
                        HStack(spacing: 8) {
                            Text(district.streets[index].name).lineLimit(1).truncationMode(.middle)
                            Spacer(minLength: 6)
                            Text(verbatim: "\(lit(on: index))/16").monospacedDigit().foregroundStyle(.secondary)
                        }
                        .font(.callout)
                        .padding(.vertical, 4)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .onHover { look.point(at: index, $0) }
                    .help(district.streets[index].name)
                }
            }
        }
        Text(app.chrome("cityReal")).font(.caption).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
    }

    private func lit(on street: Int) -> Int {
        city.windows.count { $0.place >> 4 == look.district << 4 | street }
    }

    private func house(_ place: Int) -> some View {
        let word = city.windows.first { $0.place == place }?.word
        return HStack(spacing: 6) {
            Text(verbatim: "\((place & 15) + 1)").foregroundStyle(.secondary).monospacedDigit().frame(width: 16, alignment: .trailing)
            Text(word ?? "·").font(.callout.monospaced()).foregroundStyle(word == nil ? palette.muted : palette.ink).lineLimit(1)
            Spacer(minLength: 0)
        }
        .font(.caption)
        .padding(.horizontal, 6)
        .frame(height: 26)
        .background(word == nil ? Color.clear : palette.warn.opacity(0.16), in: RoundedRectangle(cornerRadius: 7, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 7, style: .continuous).strokeBorder(palette.line, lineWidth: 1))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(app.chrome("cityHouse", ["n": "\((place & 15) + 1)"]))
        .accessibilityValue(word ?? app.chrome("cityDark"))
    }
}
