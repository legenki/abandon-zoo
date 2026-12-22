import Foundation

// Puts every prepared phrase to the model the way the app does, and counts.

struct Item: Codable {
    struct Option: Codable { let id: String; let about: String }
    let job: String
    let lang: String
    let text: String
    let settled: String?
    let fallback: String?
    let choices: [Option]
    let accept: [String]
}

let jobs: [String: Wits.Job] = [
    "topic": .topic, "employer": .employer, "form": .form, "tactic": .tactic, "idea": .idea,
]
let items = try JSONDecoder().decode([Item].self, from: FileHandle.standardInput.readDataToEndOfFile())
guard Wits.ready("en"), Wits.ready("es"), Wits.ready("it") else {
    print("This Mac has no on-device model for English, Spanish and Italian.")
    exit(2)
}

struct Tally { var right = 0; var wrong = 0; var asked = 0; var total = 0; var outside = 0; var seconds = 0.0 }
var tallies: [String: Tally] = [:]
let only = CommandLine.arguments.dropFirst().filter { !$0.hasPrefix("--") }
// The phrases alternate: wording is tuned on the odd half and judged on the even.
let half = CommandLine.arguments.contains("--odd") ? 0 : CommandLine.arguments.contains("--even") ? 1 : nil
let langs = ["en", "es", "it"].filter { CommandLine.arguments.contains("--\($0)") }
var at: [String: Int] = [:]
for item in items where only.isEmpty || only.contains(item.job) {
    at["\(item.job) \(item.lang)", default: -1] += 1
    if !langs.isEmpty, !langs.contains(item.lang) { continue }
    let number = at["\(item.job) \(item.lang)"]!
    // `--fresh`: only the phrases written after the wording was last changed.
    if CommandLine.arguments.contains("--fresh"), number < 50 { continue }
    if let half, number % 2 != half || number >= 50 { continue }
    var answer = item.settled
    var tally = tallies["\(item.job) \(item.lang)"] ?? Tally()
    if answer == nil, let job = jobs[item.job] {
        let start = Date()
        answer = await Wits.pick(job, item.text, from: item.choices.map { .init($0.id, $0.about) }, lang: item.lang)
        answer = answer ?? item.fallback
        tally.seconds += Date().timeIntervalSince(start)
        tally.asked += 1
        if let answer, answer != item.fallback, !item.choices.contains(where: { $0.id == answer }) { tally.outside += 1 }
    }
    tally.total += 1
    if item.accept.contains(answer ?? "none") {
        tally.right += 1
    } else {
        // Not understood is an empty field; wrong is a wrong one.
        if let answer, answer != "none" { tally.wrong += 1 }
        print("miss \(item.job) \(item.lang): \(item.text) → \(answer ?? "none"), not \(item.accept.joined(separator: "/"))")
    }
    tallies["\(item.job) \(item.lang)"] = tally
}
var poor = false
for (name, t) in tallies.sorted(by: { $0.key < $1.key }) {
    let share = Double(t.right) / Double(t.total)
    poor = poor || share < 0.95 || t.outside > 0
    print(String(format: "%@  %d of %d right (%.0f%%), %d wrong, %d not understood, %d put to the model, %.2f s each, %d outside the list",
                 name, t.right, t.total, share * 100, t.wrong, t.total - t.right - t.wrong, t.asked, t.seconds / Double(max(1, t.asked)), t.outside))
}
exit(poor ? 1 : 0)
