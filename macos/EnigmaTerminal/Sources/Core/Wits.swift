import Foundation
import FoundationModels

/// The model that ships with macOS, used for the one thing the game lets it do:
/// choose from a list the game wrote.
///
/// It never writes a line the player reads, never states a fact and is never
/// told whether a guess is right. Every job is one short call with a closed set
/// of answers. `nil` means "no help": no model, too slow, refused, or none of
/// the choices fits; every caller has a way to go on without it.
///
/// This file depends on nothing else in the app, so tools/measure_model.sh can
/// compile it alone and measure exactly what ships.
enum Wits {
    struct Choice: Sendable, Hashable {
        /// What comes back.
        let id: String
        /// What the model is told it stands for.
        let about: String

        init(_ id: String, _ about: String = "") {
            self.id = id
            self.about = about
        }
    }

    enum Job: Sendable {
        case topic, chat, employer, form, tactic, idea, note, highlights

        var brief: String {
            switch self {
            case .topic:
                return """
                A player questions a witness in a detective game, in English, Spanish or Italian. \
                First say in a few English words what the question is about. Then choose the topic it belongs to, \
                even when the question describes the thing without naming it. \
                Choose "none" only for small talk that has nothing to do with any topic.
                """
            case .chat:
                return """
                A player writes to a client in a detective game, in English, Spanish or Italian. \
                First say in a few English words what the message is about. Then choose the topic it belongs to. \
                Choose "none" when no topic fits.
                """
            case .employer:
                return """
                A detective's sentence may name or describe the organisation that ordered a document. \
                First copy the words of the sentence that say who did it. If they are only "somebody", "he", "she", \
                "they" or a dead person, or if nobody is mentioned, write "nobody" instead. \
                Then choose the organisation that fits those words best. Look only at who did it, never at what was done: \
                an auction, a key, a certificate or electricity does not say who ordered it.
                Examples:
                "The bakery sold it at the auction": the bakery.
                "Alguien firmó un contrato de luz": nobody.
                "È stato venduto all'asta": nobody.
                "Firmaron que era legal": nobody.
                """
            case .form:
                return """
                A detective's sentence may say what kind of document was ordered. \
                First copy the words of the sentence that say what was signed, issued, sold or asked for. \
                If the sentence only says who did it, write "nothing" instead. \
                Then choose the kind of document that fits those words best. Look only at what was done, never at who did it.
                Examples:
                "The bakery paid for it": nothing.
                "Fue el señor que vende flores": nothing.
                "La scuola l'ha ordinato": nothing.
                "The museum that closed years ago": nothing.
                "No sé qué pensar de esto": nothing.
                "Chiamare Marta stasera": nothing.
                "The ink is a different colour": nothing.
                "Il fornaio ha chiesto di essere risarcito": risarcito.
                """
            case .tactic:
                return """
                A player talks to a doorman who will not open a door, in English, Spanish or Italian. \
                First say what the player is doing with these words: just chatting, begging, offering something, menacing, \
                admitting the truth, or praising. A menace is often polite: it hints that harm may come to him, \
                or that the player has powerful friends. Then choose the approach.
                Examples:
                "Is it Monday today?": just chatting, none.
                "Good morning": just chatting, none.
                "Il gatto dorme": just chatting, none.
                "Snow fell on Friday": just chatting, none.
                "Tengo hambre y estoy solo, ayudame": begging, pity.
                "Ti imploro": begging, pity.
                "Ti offro una cena se mi fai passare": offering something, bribe.
                "Agarrá este regalo y hacete el distraído": offering something, bribe.
                "How much do you want for it?": offering something, bribe.
                "Te voy a hacer la vida imposible": menacing, threat.
                "What a shame if your car caught fire": menacing, threat.
                "Non sai per chi lavoro": menacing, threat.
                "Conozco a tu familia": menacing, threat.
                "I have no excuse, I simply like roofs": admitting the truth, honesty.
                "Vengo solo para ver el río desde arriba": admitting the truth, honesty.
                "Your shoes are beautiful": praising, flattery.
                """
            case .idea:
                return """
                A detective wrote a short note in English, Spanish or Italian. \
                First say in a few English words what the note is about. Then choose the closest subject.
                """
            case .note:
                return "These are a detective's notes. Choose the number of the most curious one."
            case .highlights:
                return """
                These are things that happened in a detective story. \
                Choose the numbers of the three that matter most to somebody coming back to it.
                """
            }
        }

        fileprivate var asksTwice: Bool { self == .employer || self == .form || self == .tactic }

        fileprivate var leadDeclines: Bool { self == .employer || self == .form }

        /// What the model puts into words before it chooses. A small model
        /// chooses far better after it has said what it is looking at. The words
        /// go nowhere: they are not shown, kept or returned.
        fileprivate var lead: String? {
            switch self {
            case .topic, .chat, .idea: return "about"
            case .employer: return "who"
            case .form: return "what"
            case .tactic: return "doing"
            case .note, .highlights: return nil
            }
        }

        /// The name of the answer itself. A plain "choice" after a lead called
        /// "organisation" got the organisation written into the lead.
        fileprivate var verdict: String {
            switch self {
            case .employer: return "organisation"
            case .form: return "document"
            case .tactic: return "approach"
            case .idea: return "subject"
            case .topic, .chat, .note, .highlights: return "choice"
            }
        }

        var mayDecline: Bool {
            switch self {
            case .topic, .chat: return true
            default: return false
            }
        }
    }

    private static let none = "none"
    /// Words that name nobody and no document, on their own or together.
    private static let refusals: Set<String> = [
        "nobody", "none", "nothing", "no", "one", "someone", "somebody", "something", "he", "she", "they", "it", "was", "this",
        "ordered", "wanted", "paid", "asked", "for",
        "nadie", "nada", "alguien", "algo", "ellos", "él", "ella", "lo", "encargó", "encargaron", "quería", "pagó", "pagaron", "pidió", "pidieron",
        "nessuno", "niente", "qualcuno", "qualcosa", "loro", "lui", "lei", "ha", "l", "ordinato", "voleva", "pagato", "chiesto",
    ]
    private static let model = SystemLanguageModel(guardrails: .permissiveContentTransformations)

    /// Apple Intelligence is on, the model is here, and it speaks this language.
    static func ready(_ lang: String) -> Bool {
        guard case .available = model.availability else { return false }
        return model.supportsLocale(Locale(identifier: lang))
    }

    /// Load the model before the first question, which is otherwise the slow one.
    static func warm(_ lang: String) {
        guard ready(lang) else { return }
        LanguageModelSession(model: model, instructions: Job.topic.brief).prewarm()
    }

    /// The one choice that fits, or nil.
    ///
    /// Where a wrong guess would be written down for the player, or held
    /// against them, the model is asked twice with the list turned round. A
    /// guess tends to move with the list; an understanding stays. Two different
    /// answers count as none.
    static func pick(_ job: Job, _ text: String, from choices: [Choice], lang: String,
                     limit: Duration = .seconds(6)) async -> String? {
        let first = await several(job, text, from: choices, count: 1, lang: lang, limit: limit)?.first
        guard job.asksTwice, let first else { return first }
        let second = await several(job, text, from: choices.reversed(), count: 1, lang: lang, limit: limit)?.first
        return second == first ? first : nil
    }

    /// `count` different choices, or nil.
    static func several(_ job: Job, _ text: String, from choices: [Choice], count: Int, lang: String,
                        limit: Duration = .seconds(6)) async -> [String]? {
        guard ready(lang), choices.count >= count, !choices.isEmpty else { return nil }
        let ids = choices.map(\.id)
        let answers = job.mayDecline ? ids + [none] : ids
        let list = choices.map { $0.about.isEmpty ? "- \($0.id)" : "- \($0.id): \($0.about)" }.joined(separator: "\n")
        let prompt = text.isEmpty ? "Choices:\n\(list)" : "Choices:\n\(list)\n\nText: \(text.prefix(400))"
        let picked = await within(limit) { try await ask(job, prompt, answers, count) }
        guard let picked else { return nil }
        // The schema should make anything else impossible; the game does not rely on it.
        var seen = Set<String>()
        let known = picked.filter { ids.contains($0) && seen.insert($0).inserted }
        return known.count == count ? known : nil
    }

    private static func ask(_ job: Job, _ prompt: String, _ answers: [String], _ count: Int) async throws -> [String] {
        let answer = DynamicGenerationSchema(name: "Choice", anyOf: answers)
        let shape = count == 1
            ? answer
            : DynamicGenerationSchema(arrayOf: answer, minimumElements: count, maximumElements: count)
        var fields = [DynamicGenerationSchema.Property(name: job.verdict, schema: shape)]
        if let lead = job.lead {
            fields.insert(.init(name: lead, schema: DynamicGenerationSchema(type: String.self)), at: 0)
        }
        let root = DynamicGenerationSchema(name: "Answer", properties: fields)
        let schema = try GenerationSchema(root: root, dependencies: [])
        let session = LanguageModelSession(model: model, instructions: job.brief)
        let options = GenerationOptions(samplingMode: .greedy, maximumResponseTokens: 120)
        // Greedy: the same sentence is understood the same way every time.
        let reply = try await session.respond(to: prompt, schema: schema, options: options)
        #if MEASURE
        print("   ", reply.content.jsonString)
        #endif
        // Asked who did it, the model says "nobody" more reliably than it then
        // picks "none"; so for these the first answer is what declines.
        if let lead = job.lead, job.leadDeclines,
           let said = try? reply.content.value(String.self, forProperty: lead),
           said.lowercased().split(whereSeparator: { !$0.isLetter }).allSatisfy({ refusals.contains(String($0)) }) {
            return []
        }
        return count == 1
            ? [try reply.content.value(String.self, forProperty: job.verdict)]
            : try reply.content.value([String].self, forProperty: job.verdict)
    }

    /// The answer, unless it takes too long or fails. The clock does not wait
    /// for the model to notice that it has been cancelled.
    private static func within<T: Sendable>(_ limit: Duration, _ work: @escaping @Sendable () async throws -> T) async -> T? {
        let (stream, answer) = AsyncStream.makeStream(of: T?.self, bufferingPolicy: .bufferingOldest(1))
        let working = Task { answer.yield(try? await work()) }
        let clock = Task {
            try? await Task.sleep(for: limit)
            answer.yield(nil)
        }
        defer {
            working.cancel()
            clock.cancel()
        }
        for await first in stream { return first }
        return nil
    }
}
