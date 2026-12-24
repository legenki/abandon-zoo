import SwiftUI

/// The film's stage: a frame's shapes, drawn as they stand at `second` in the
/// middle of whatever room there is.
///
/// docs/js/gui/film.js in SwiftUI. It keeps no time and knows no story: given
/// the end of a frame it draws the frame finished, which is all that reduced
/// motion needs.
struct FilmStage: View {
    let film: Film
    let frame: Film.Frame
    let second: Double
    @Environment(\.palette) private var palette

    /// No stage is drawn larger than this, however much room there is.
    private static let largest = 1.12

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / film.width, size.height / film.height, Self.largest)
            var stage = context
            stage.translateBy(x: (size.width - film.width * scale) / 2, y: (size.height - film.height * scale) / 2)
            stage.scaleBy(x: scale, y: scale)
            for shape in frame.shapes { draw(shape, on: stage) }
        }
        .accessibilityHidden(true)
    }

    private func ease(_ p: Double) -> Double { 1 - pow(1 - p, 3) }

    /// How far along a shape is: 0 before it comes, 1 once it has.
    private func progress(_ at: Double, _ dur: Double) -> Double {
        if second < at { return 0 }
        return dur > 0 ? min(1, (second - at) / dur) : 1
    }

    private func draw(_ shape: Film.Shape, on stage: GraphicsContext) {
        let at = shape.at ?? 0
        let p = progress(at, shape.dur ?? 0)
        if (shape.fx != nil || at > 0) && p <= 0 { return }
        if let out = shape.out, second >= out { return }

        var context = stage
        switch shape.fx {
        case "in":
            context.opacity = ease(p)
            context.translateBy(x: 0, y: (1 - ease(p)) * 7)
        case "fall":
            context.opacity = min(1, p * 3)
            context.translateBy(x: 0, y: (1 - ease(p)) * -20)
        case "shake":
            context.opacity = min(1, p * 6)
            context.translateBy(x: sin(p * .pi * 7) * 6 * (1 - p), y: 0)
        case "type":
            break
        default:
            break
        }
        context.opacity *= shape.alpha ?? 1

        switch shape.k {
        case "pen":
            stroke(path(shape.curve ?? [], closed: false), ease(p), colour(shape.color ?? "accent"), on: context)
        case "text":
            write(shape, p, on: context)
        case "poly":
            paint(path(shape.curve ?? [], closed: true), shape, on: context)
        case "box":
            let box = CGRect(x: shape.x ?? 0, y: shape.y ?? 0, width: shape.w ?? 0, height: shape.h ?? 0)
            paint(Path(roundedRect: box, cornerRadius: min(shape.r ?? 0, box.width / 2, box.height / 2)), shape, on: context)
        default:
            break
        }
    }

    private func paint(_ path: Path, _ shape: Film.Shape, on context: GraphicsContext) {
        if let fill = shape.fill {
            var ground = context
            if shape.lift == true {
                let shade = palette.isDark ? Color.black.opacity(0.45) : Color(red: 0.24, green: 0.2, blue: 0.12).opacity(0.18)
                ground.addFilter(.shadow(color: shade, radius: 12, x: 0, y: 9))
            }
            ground.fill(path, with: .color(colour(fill)))
        }
        if let line = shape.line { context.stroke(path, with: .color(colour(line)), lineWidth: 1.2) }
    }

    /// A line up to where the hand has got.
    private func stroke(_ path: Path, _ p: Double, _ colour: Color, on context: GraphicsContext) {
        guard p > 0 else { return }
        context.stroke(
            path.trimmedPath(from: 0, to: p), with: .color(colour),
            style: StrokeStyle(lineWidth: 2.2, lineCap: .round, lineJoin: .round)
        )
    }

    private func write(_ shape: Film.Shape, _ p: Double, on context: GraphicsContext) {
        let whole = shape.text ?? ""
        let said = shape.fx == "type" ? String(whole.prefix(Int((Double(whole.count) * p).rounded(.up)))) : whole
        func set(_ text: String) -> GraphicsContext.ResolvedText {
            context.resolve(Text(text).font(font(shape)).foregroundStyle(colour(shape.color ?? "ink")))
        }
        let space = CGSize(width: film.width, height: film.height)
        let full = set(whole)
        let width = full.measure(in: space).width
        // `x` and `y` are where the line stands, not its corner.
        let left: Double
        switch shape.align {
        case "center": left = (shape.x ?? 0) - width / 2
        case "end": left = (shape.x ?? 0) - width
        default: left = shape.x ?? 0
        }
        let y = shape.y ?? 0
        context.draw(set(said), at: CGPoint(x: left, y: y - full.firstBaseline(in: space)), anchor: .topLeading)
        guard let from = shape.pen else { return }
        let underline = path([[left, y + 6], [left + width * 0.3, y + 3, left + width * 0.6, y + 9, left + width, y + 5]], closed: false)
        stroke(underline, ease(progress(from, 0.6)), palette.accent, on: context)
    }

    /// A start, then a step to each point: two numbers straight, six a cubic.
    private func path(_ curve: [[Double]], closed: Bool) -> Path {
        Path { path in
            for (index, step) in curve.enumerated() {
                if index == 0 {
                    path.move(to: CGPoint(x: step[0], y: step[1]))
                } else if step.count == 6 {
                    path.addCurve(to: CGPoint(x: step[4], y: step[5]), control1: CGPoint(x: step[0], y: step[1]), control2: CGPoint(x: step[2], y: step[3]))
                } else {
                    path.addLine(to: CGPoint(x: step[0], y: step[1]))
                }
            }
            if closed { path.closeSubpath() }
        }
    }

    private func font(_ shape: Film.Shape) -> Font {
        let size = shape.size ?? 14
        let weight = shape.bold == true ? Font.Weight.semibold : .regular
        switch shape.font {
        case "mono": return .system(size: size, weight: weight, design: .monospaced)
        case "serif": return .system(size: size, weight: weight, design: .serif)
        default: return .system(size: size, weight: weight)
        }
    }

    private func colour(_ name: String) -> Color {
        switch name {
        case "soft": return palette.soft
        case "line": return palette.line
        case "sunken": return palette.sunken
        case "surface": return palette.surface
        case "accent": return palette.accent
        case "danger": return palette.danger
        case "ok": return palette.ok
        case "tint": return palette.tint
        case "btn": return palette.btn
        case "btnInk": return .white
        case "paper": return palette.paper
        case "silt": return palette.silt
        case "siltSoft": return palette.siltSoft
        case "water": return palette.water
        case "ink": return palette.ink
        default: return palette.ink
        }
    }
}
