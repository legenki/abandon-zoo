import Foundation

/// How long somebody takes to answer on the line.
///
/// Only the showing waits. The answer is already in the save when the pause
/// begins, so leaving the page, skipping or quitting never loses one.
enum Pace {
    /// Seconds before they begin, and how fast they go once they have.
    private static let habits: [String: (pause: Double, speed: Double)] = [
        "ines": (0.8, 1.1),
        "levene": (0.6, 1.0),
        "abel": (1.4, 0.8),
        "lalo": (0.4, 1.3),
        "omar": (0.4, 1.2),
        // The cable is long.
        "federico": (2.2, 0.9),
        "mabel": (0.3, 1.1),
        "mesa": (1.8, 1.0),
        "soledad": (1.9, 0.7),
        "aleph": (1.2, 0.9),
        "olmos": (0.9, 1.1),
        // She counts first.
        "nora": (1.6, 1.2),
        // Short questions, short answers, and no hurry between them.
        "yamila": (1.3, 1.0),
        "doorman": (0.6, 1.0),
    ]

    /// `pause` is read in silence; `answering` is when the dots are shown.
    static func of(_ who: String, _ message: LineMessage) -> (pause: Double, answering: Double) {
        let habit = habits[who] ?? (0.8, 1.0)
        let letters = Double(message.lines.joined(separator: " ").count)
        return (habit.pause, min(3.2, max(0.9, letters / 45)) / habit.speed)
    }
}
