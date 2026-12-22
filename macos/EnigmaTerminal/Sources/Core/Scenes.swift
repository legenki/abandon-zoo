import Foundation

/// Where the player's own sentences meet the model.
///
/// The core says what there is to choose from, `Wits` may choose, the core acts
/// on the choice. Without a choice each of these does what the game did before
/// it had a model.
@MainActor
enum Scenes {
    /// Put a sentence, or a word, to a witness.
    static func ask(_ who: String, _ text: String, _ lang: String) async {
        guard let heard = try? await Engine.hear(who, text, lang) else { return }
        switch heard.kind {
        case "seed", "solution":
            await Engine.lineAside(who, text, heard.kind)
        case "word":
            _ = try? await Engine.actaAsk(who, heard.word ?? text, lang, said: nil)
        default:
            let choices = heard.choices.map { Wits.Choice($0.word, $0.about) }
            // Nothing fits, or nobody to ask: the word that was spelled out, if any.
            let word = await Wits.pick(.topic, text, from: choices, lang: lang) ?? heard.word
            _ = try? await Engine.actaAsk(who, word, lang, said: text)
        }
    }

    /// Say something to the doorman; what he makes of it is up to fixed rules.
    static func say(_ text: String, _ tactics: [LineTactic], _ lang: String) async {
        let choices = tactics.map { Wits.Choice($0.id, $0.about) }
        var tactic = await Engine.doorHear(text)
        if tactic == nil { tactic = await Wits.pick(.tactic, text, from: choices, lang: lang) }
        await Engine.doorSay(tactic ?? "none", text)
    }

    /// Write to a client. What is not understood still gets an answer.
    static func chat(_ who: String, _ text: String, _ topics: [LineTactic], _ lang: String) async {
        let choices = topics.map { Wits.Choice($0.id, $0.about) }
        var topic = await Engine.chatHear(text)
        if topic == nil { topic = await Wits.pick(.chat, text, from: choices, lang: lang) }
        await Engine.chatSay(who, topic ?? "other", text)
    }

    /// Draft rows out of prose. A field that is not understood stays empty.
    static func finding(_ text: String, _ lang: String) async -> [FindingRow] {
        guard let finding = try? await Engine.actaRead(text, lang) else { return [] }
        var rows = finding.rows
        for index in rows.indices {
            let row = rows[index]
            if row.open.contains("employer") {
                let choices = finding.employers.map { Wits.Choice($0.id, $0.about) }
                rows[index].employer = await Wits.pick(.employer, row.text, from: choices, lang: lang) ?? ""
            }
            if row.open.contains("form") {
                let choices = finding.forms.map { Wits.Choice($0.id, $0.about) }
                rows[index].form = await Wits.pick(.form, row.text, from: choices, lang: lang) ?? ""
            }
        }
        return rows
    }

    /// Nico takes one of the notes and gets it wrong.
    static func misread(_ desk: Trainee, _ lang: String) async -> Trainee? {
        let list = desk.notes.map { Wits.Choice(String($0.id), $0.text) }
        let picked = list.count > 1 ? await Wits.pick(.note, "", from: list, lang: lang) : nil
        guard let note = desk.notes.first(where: { String($0.id) == picked }) ?? desk.notes.last else { return nil }
        let ideas = desk.kinds.map { Wits.Choice($0.id, $0.about) }
        let idea = await Wits.pick(.idea, note.text, from: ideas, lang: lang)
        return try? await Engine.traineeRead(note.id, idea, lang)
    }

    /// Three things to remember, in the order they happened.
    static func previously(_ lang: String) async -> [PastEvent] {
        guard let events = try? await Engine.previously(lang), events.count >= 3 else { return [] }
        let list = events.map { Wits.Choice(String($0.id), $0.text) }
        let picked = events.count > 3 ? await Wits.several(.highlights, "", from: list, count: 3, lang: lang) : nil
        let kept = picked.map { ids in events.filter { ids.contains(String($0.id)) } } ?? Array(events.prefix(3))
        return kept.reversed()
    }
}
