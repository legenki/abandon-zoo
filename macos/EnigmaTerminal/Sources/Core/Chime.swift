import AppKit
import Foundation

/// The sound a block makes when it lands: D5, A5, D6 — the web's figure.
///
/// docs/js/chime.js synthesises it with an oscillator so it ships no asset;
/// this renders the same three enveloped sine notes into a WAV in memory once
/// and plays that.
@MainActor
final class Chime {
    static let shared = Chime()

    private lazy var sound: NSSound? = NSSound(data: Self.render())

    func play() {
        guard let sound else { return }
        sound.stop()
        sound.play()
    }

    private static func render() -> Data {
        let rate = 44_100.0
        let figure: [(hz: Double, at: Double, hold: Double, gain: Double)] = [
            (587.33, 0.00, 0.19, 0.09),
            (880.00, 0.11, 0.20, 0.075),
            (1174.66, 0.21, 0.26, 0.035),
        ]
        let length = Int(rate * 0.6)
        var samples = [Double](repeating: 0, count: length)
        for note in figure {
            let start = Int(note.at * rate)
            let attack = 0.01
            let total = note.hold + 0.12
            for i in 0..<Int(total * rate) where start + i < length {
                let t = Double(i) / rate
                let envelope = t < attack ? t / attack : exp(-(t - attack) / (note.hold / 2.2))
                samples[start + i] += sin(2 * .pi * note.hz * t) * note.gain * envelope * 3.2
            }
        }
        var pcm = Data()
        for sample in samples {
            var value = Int16(max(-1, min(1, sample)) * Double(Int16.max)).littleEndian
            pcm.append(Data(bytes: &value, count: 2))
        }
        var wav = Data()
        func put(_ text: String) { wav.append(text.data(using: .ascii)!) }
        func put32(_ value: UInt32) { var v = value.littleEndian; wav.append(Data(bytes: &v, count: 4)) }
        func put16(_ value: UInt16) { var v = value.littleEndian; wav.append(Data(bytes: &v, count: 2)) }
        put("RIFF"); put32(UInt32(36 + pcm.count)); put("WAVE")
        put("fmt "); put32(16); put16(1); put16(1); put32(UInt32(rate)); put32(UInt32(rate) * 2); put16(2); put16(16)
        put("data"); put32(UInt32(pcm.count))
        wav.append(pcm)
        return wav
    }
}
