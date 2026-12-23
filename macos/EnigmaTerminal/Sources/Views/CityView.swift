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
            PanelHeader(panel: .city, subtitle: app.chrome("cityLead")) {
                Text(verbatim: "\(app.desk.score.windows) / \(app.desk.score.of)")
                    .font(.title2.weight(.semibold).monospacedDigit())
                    .foregroundStyle(palette.warn)
                    .accessibilityLabel(app.chrome("windows"))
                    .accessibilityValue("\(app.desk.score.windows)")
            }
            if let map, let city {
                GeometryReader { proxy in
                    // Too narrow for a card on the river: it goes under the map.
                    if proxy.size.width < 720 {
                        VStack(spacing: 12) {
                            CityBoard(map: map, city: city, look: $model.look, margin: 0)
                            CityCard(map: map, city: city, look: $model.look).frame(height: min(300, proxy.size.height * 0.45), alignment: .top)
                        }
                    } else {
                        CityBoard(map: map, city: city, look: $model.look, margin: 284)
                            .overlay(alignment: .topTrailing) {
                                CityCard(map: map, city: city, look: $model.look)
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
                // Open where something is happening, or where the most is lit.
                model.opened = true
                model.look.district = next.districts.firstIndex { $0.sinking?.near == true || $0.courier != nil }
                    ?? next.districts.indices.max { next.districts[$0].lit < next.districts[$1].lit } ?? 0
            }
            city = next
        }
    }
}

/// Kept while the player is on another page.
@MainActor
final class CityModel: ObservableObject {
    @Published var look = CityLook()
    var opened = false
}

/// Where the player is looking.
struct CityLook: Equatable {
    var district = 0
    /// One district close up, rather than the whole city.
    var close = false
    var street: Int?
    /// The window under the pointer, by its place on the list.
    var window: Int?

    /// What the map is drawn around: nothing for the city, -1 for a district.
    var frame: Int? { close ? street ?? -1 : nil }

    mutating func choose(_ next: Int) {
        if next != district { street = nil }
        district = next
        window = nil
    }

    /// One step out: from a street to its district, from there to the city.
    mutating func back() {
        window = nil
        if street != nil { street = nil } else { close = false }
    }
}

// MARK: - The map

private struct CityBoard: View {
    let map: CityMap
    let city: CityState
    @Binding var look: CityLook
    /// What the card covers on the right.
    let margin: CGFloat
    @EnvironmentObject private var app: AppState
    @Environment(\.palette) private var palette

    /// Beside each district and never on its windows, in map units.
    private static let labels: [CGPoint] = [
        CGPoint(x: 452, y: 262), CGPoint(x: 128, y: 6), CGPoint(x: 312, y: 596), CGPoint(x: 460, y: 362),
        CGPoint(x: 8, y: 84), CGPoint(x: 60, y: 458), CGPoint(x: 322, y: 84), CGPoint(x: 248, y: 470),
    ]

    var body: some View {
        GeometryReader { proxy in
            let camera = Camera(showing: scene,
                                in: CGSize(width: proxy.size.width - margin, height: proxy.size.height))
            ZStack(alignment: .topLeading) {
                CityCanvas(map: map, lit: Set(city.windows.map(\.place)), look: look, palette: palette, camera: camera)
                    .contentShape(Rectangle())
                    .onTapGesture(count: 2) { point in
                        if !look.close, let hit = district(at: camera.map(point)) { look.choose(hit); look.close = true }
                    }
                    .onTapGesture { press(camera.map($0), camera) }
                    .onContinuousHover { phase in
                        guard look.close, case .active(let point) = phase else { return set(nil) }
                        set(map.window(near: camera.map(point), in: look.district, within: 11 / camera.scale))
                    }
                    .accessibilityHidden(true)
                if look.close {
                    if let place = look.window { note(place, camera) }
                } else {
                    ForEach(city.districts.indices, id: \.self) { label($0, camera) }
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
        guard look.close else { return CityMap.core }
        let district = map.districts[look.district]
        guard let street = look.street else { return district.bounds.insetBy(dx: -14, dy: -14) }
        let bounds = district.streets[street].bounds
        return bounds.insetBy(dx: min(-10, (bounds.width - 90) / 2), dy: min(-10, (bounds.height - 90) / 2))
    }

    private func set(_ place: Int?) {
        if look.window != place { look.window = place }
    }

    private func district(at point: CGPoint) -> Int? {
        map.districts.firstIndex { $0.outline.contains(point) }
    }

    private func press(_ point: CGPoint, _ camera: Camera) {
        if look.close {
            if let place = map.window(near: point, in: look.district, within: 11 / camera.scale) { look.street = (place >> 4) & 15 }
        } else if let hit = district(at: point) {
            look.choose(hit)
        }
    }

    private func label(_ index: Int, _ camera: Camera) -> some View {
        let state = city.districts[index]
        let at = camera.screen(Self.labels[index])
        let chosen = look.district == index
        return Button { look.choose(index) } label: {
            HStack(spacing: 5) {
                if state.courier != nil { Portrait(who: "lalo", name: "Lalo", size: 16) }
                if state.sinking != nil { Circle().fill(palette.info).frame(width: 7, height: 7) }
                Text(map.districts[index].name)
                Text(verbatim: "\(state.lit)").foregroundStyle(palette.warn).monospacedDigit()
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
        .accessibilityValue(app.chrome("cityWindows", ["a": "\(state.lit)", "b": "256"]))
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    /// The address under the pointer, and its word once it is lit.
    private func note(_ place: Int, _ camera: Camera) -> some View {
        let at = camera.screen(map.point(place))
        let word = city.windows.first { $0.place == place }?.word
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
            draw(map.districts[look.district].outline, palette.accent, 1.5)

            let street = look.close ? look.street.map { map.districts[look.district].streets[$0] } : nil
            if let street {
                context.stroke(street.line, with: .color(palette.accent.opacity(0.18)),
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

            guard let street else { return }
            let toScreen = CGAffineTransform(scaleX: camera.scale, y: camera.scale).translatedBy(x: -camera.x, y: -camera.y)
            var numbered: [CGRect] = []
            for (index, house) in street.windows.enumerated() {
                let on = lit.contains(look.district << 8 | (look.street ?? 0) << 4 | index)
                let at = camera.screen(house.middle)
                let large = house.shown(least: 17 / camera.scale).applying(toScreen)
                // A number that would cover the last one is left to the card.
                let room = !numbered.contains { $0.intersects(large.boundingRect) }
                let badge = room ? large : house.shown(least: least).applying(toScreen)
                flat.fill(badge, with: .color(on ? palette.warn : palette.surface))
                flat.stroke(badge, with: .color(palette.accent), lineWidth: 1)
                guard room else { continue }
                numbered.append(large.boundingRect)
                flat.draw(Text(verbatim: "\(index + 1)").font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(on ? palette.bg : palette.ink), at: at)
            }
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
        Text(state.quote)
            .font(.system(size: 15, design: .serif))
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
        Flow(spacing: 8) {
            Button(app.chrome("cityCloser")) { look.close = true }.buttonStyle(PillStyle(prominent: true))
            Button(Panel.board.label(app.lang)) { app.show(.board, [.client(state.slug)]) }
            if state.onLine {
                Button(app.chrome("call")) { app.openLine(state.who) }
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
