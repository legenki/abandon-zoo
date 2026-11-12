import SwiftUI

/// The twelve pages, in the web build's order and under its ids.
///
/// Each has one icon, used everywhere the page is named — the sidebar tile,
/// the page header, the Go menu — so a page always looks like itself.
enum Panel: String, CaseIterable, Identifiable, Hashable {
    case terminal, cases, board, acta, decrypt, ledger, explorer, archive, random, forge, journal, about

    var id: String { rawValue }

    enum Section: CaseIterable {
        case desk, chain, records
    }

    var section: Section {
        switch self {
        case .terminal, .cases, .board, .acta: return .desk
        case .decrypt, .ledger, .explorer, .random, .forge: return .chain
        case .archive, .journal, .about: return .records
        }
    }

    /// SF Symbol, filled where a filled form exists — one family throughout.
    var symbol: String {
        switch self {
        case .terminal: return "terminal.fill"
        case .cases: return "folder.fill"
        case .board: return "square.grid.2x2.fill"
        case .acta: return "scroll.fill"
        case .decrypt: return "key.fill"
        case .ledger: return "bitcoinsign"
        case .explorer: return "globe"
        case .archive: return "doc.text.magnifyingglass"
        case .random: return "dice.fill"
        case .forge: return "rosette"
        case .journal: return "book.pages.fill"
        case .about: return "info"
        }
    }

    /// The tile behind the symbol, System Settings style.
    var tile: Color {
        switch self {
        case .terminal: return Color(red: 0.24, green: 0.23, blue: 0.22)
        case .cases: return Color(red: 0.18, green: 0.48, blue: 0.86)
        case .board: return Color(red: 0.93, green: 0.52, blue: 0.16)
        case .acta: return Color(red: 0.58, green: 0.42, blue: 0.29)
        case .decrypt: return Color(red: 0.86, green: 0.65, blue: 0.10)
        case .ledger: return Color(red: 0.27, green: 0.62, blue: 0.33)
        case .explorer: return Color(red: 0.13, green: 0.62, blue: 0.68)
        case .archive: return Color(red: 0.36, green: 0.36, blue: 0.80)
        case .random: return Color(red: 0.87, green: 0.30, blue: 0.48)
        case .forge: return Color(red: 0.85, green: 0.47, blue: 0.34)
        case .journal: return Color(red: 0.55, green: 0.38, blue: 0.75)
        case .about: return Color(red: 0.52, green: 0.52, blue: 0.55)
        }
    }

    /// The web's key for this page; on the Mac it takes ⌘ (letters take ⌥⌘,
    /// since ⌘A and ⌘F already mean Select All and Find).
    var key: Character {
        switch self {
        case .terminal: return "1"
        case .cases: return "2"
        case .board: return "3"
        case .acta: return "a"
        case .decrypt: return "4"
        case .ledger: return "5"
        case .explorer: return "6"
        case .archive: return "7"
        case .random: return "8"
        case .forge: return "f"
        case .journal: return "9"
        case .about: return "0"
        }
    }

    var modifiers: EventModifiers { key.isLetter ? [.command, .option] : .command }

    func label(_ lang: String) -> String {
        let labels: [Panel: [String: String]] = [
            .terminal: ["en": "Terminal", "ru": "Терминал", "es": "Terminal", "pt": "Terminal"],
            .cases: ["en": "Case files", "ru": "Дела", "es": "Casos", "pt": "Casos"],
            .board: ["en": "Contracts", "ru": "Контракты", "es": "Contratos", "pt": "Contratos"],
            .acta: ["en": "Acta", "ru": "Акт", "es": "Acta", "pt": "Ata"],
            .decrypt: ["en": "Decrypt", "ru": "Дешифровка", "es": "Descifrado", "pt": "Decifração"],
            .ledger: ["en": "Ledger", "ru": "Реестр", "es": "Registro", "pt": "Registro"],
            .explorer: ["en": "Explorer", "ru": "Эксплорер", "es": "Explorador", "pt": "Explorador"],
            .archive: ["en": "Archive", "ru": "Архив дел", "es": "Archivo", "pt": "Arquivo"],
            .random: ["en": "Randomizer", "ru": "Рандомайзер", "es": "Aleatorio", "pt": "Aleatório"],
            .forge: ["en": "Nameforge", "ru": "Nameforge", "es": "Nameforge", "pt": "Nameforge"],
            .journal: ["en": "Journal", "ru": "Журнал", "es": "Diario", "pt": "Diário"],
            .about: ["en": "About", "ru": "О программе", "es": "Acerca de", "pt": "Sobre"],
        ]
        return labels[self]?[lang] ?? labels[self]?["en"] ?? rawValue
    }
}

extension Panel.Section {
    func title(_ lang: String) -> String {
        switch self {
        case .desk: return Chrome.text("sectionDesk", lang)
        case .chain: return Chrome.text("sectionChain", lang)
        case .records: return Chrome.text("sectionRecords", lang)
        }
    }

    var panels: [Panel] { Panel.allCases.filter { $0.section == self } }
}

/// Strings that belong to the Mac shell rather than to the game: menus,
/// settings, sections. The game's own copy comes from the web dictionary.
enum Chrome {
    static func text(_ key: String, _ lang: String) -> String {
        strings[key]?[lang] ?? strings[key]?["en"] ?? key
    }

    private static let strings: [String: [String: String]] = [
        "sectionDesk": ["en": "Desk", "ru": "Стол", "es": "Escritorio", "pt": "Mesa"],
        "sectionChain": ["en": "Keys & chain", "ru": "Ключи и цепь", "es": "Claves y cadena", "pt": "Chaves e cadeia"],
        "sectionRecords": ["en": "Records", "ru": "Записи", "es": "Registros", "pt": "Registros"],
        "go": ["en": "Go", "ru": "Переход", "es": "Ir", "pt": "Ir"],
        "daylight": ["en": "Daylight", "ru": "Освещение", "es": "Luz", "pt": "Luz"],
        "language": ["en": "Language", "ru": "Язык", "es": "Idioma", "pt": "Idioma"],
        "live": ["en": "Live", "ru": "Live", "es": "Live", "pt": "Live"],
        "light": ["en": "Day", "ru": "День", "es": "Día", "pt": "Dia"],
        "dark": ["en": "Night", "ru": "Ночь", "es": "Noche", "pt": "Noite"],
        "liveHelp": [
            "en": "Follows the clock, like the web build: ivory by day, charcoal by night.",
            "ru": "Следует за часами, как в веб-версии: слоновая кость днём, графит ночью.",
            "es": "Sigue al reloj, como la versión web: marfil de día, carbón de noche.",
            "pt": "Segue o relógio, como a versão web: marfim de dia, carvão à noite.",
        ],
        "sound": ["en": "Block sound", "ru": "Звук блока", "es": "Sonido de bloque", "pt": "Som do bloco"],
        "soundHelp": [
            "en": "Three short notes when a new block lands.",
            "ru": "Три коротких ноты, когда приходит новый блок.",
            "es": "Tres notas cortas cuando llega un bloque nuevo.",
            "pt": "Três notas curtas quando chega um bloco novo.",
        ],
        "tools": ["en": "Tools", "ru": "Инструменты", "es": "Herramientas", "pt": "Ferramentas"],
        "toggleTools": ["en": "Show or hide the tools", "ru": "Показать или скрыть инструменты", "es": "Mostrar u ocultar herramientas", "pt": "Mostrar ou ocultar ferramentas"],
        "general": ["en": "General", "ru": "Основные", "es": "General", "pt": "Geral"],
        "lastBlock": ["en": "Last block", "ru": "Последний блок", "es": "Último bloque", "pt": "Último bloco"],
        "waitingChain": ["en": "Waiting for the chain…", "ru": "Жду цепь…", "es": "Esperando la cadena…", "pt": "Aguardando a cadeia…"],
        "operator": ["en": "Operator", "ru": "Оператор", "es": "Operador", "pt": "Operador"],
        "run": ["en": "Run", "ru": "Выполнить", "es": "Ejecutar", "pt": "Executar"],
        "clear": ["en": "Clear", "ru": "Очистить", "es": "Limpiar", "pt": "Limpar"],
        "engineDown": [
            "en": "The game core did not load.",
            "ru": "Игровое ядро не загрузилось.",
            "es": "El núcleo del juego no cargó.",
            "pt": "O núcleo do jogo não carregou.",
        ],
        "exportSaved": ["en": "Copied and saved", "ru": "Скопировано и сохранено", "es": "Copiado y guardado", "pt": "Copiado e salvo"],
        "source": ["en": "Source on GitHub", "ru": "Исходники на GitHub", "es": "Código en GitHub", "pt": "Código no GitHub"],
        "web": ["en": "Web edition", "ru": "Веб-версия", "es": "Versión web", "pt": "Versão web"],
        "native": [
            "en": "Native macOS edition — the same game core as the web build, run in JavaScriptCore.",
            "ru": "Нативная версия для macOS — то же игровое ядро, что и в веб-версии, запущенное в JavaScriptCore.",
            "es": "Edición nativa para macOS — el mismo núcleo que la versión web, ejecutado en JavaScriptCore.",
            "pt": "Edição nativa para macOS — o mesmo núcleo da versão web, executado em JavaScriptCore.",
        ],
        "contracts": ["en": "contracts", "ru": "контрактов", "es": "contratos", "pt": "contratos"],
        "entries": ["en": "entries", "ru": "записей", "es": "entradas", "pt": "entradas"],
        "noPhrase": ["en": "Load a phrase in Decrypt first.", "ru": "Сначала загрузи фразу в «Дешифровке».", "es": "Carga antes una frase en Descifrado.", "pt": "Carregue antes uma frase em Decifração."],
        "cancel": ["en": "Cancel", "ru": "Отмена", "es": "Cancelar", "pt": "Cancelar"],
        "emptyWords": ["en": "Type a word, part of one, or a number.", "ru": "Введи слово, его часть или номер.", "es": "Escribe una palabra, parte de ella o un número.", "pt": "Digite uma palavra, parte dela ou um número."],
    ]

    /// Web copy that talks about a browser, said the way it is true here.
    static func override(_ key: String, _ lang: String) -> String? {
        overrides[key]?[lang] ?? overrides[key]?["en"]
    }

    private static let overrides: [String: [String: String]] = [
        "decryptHelp": [
            "en": "Validated against the official BIP-39 wordlist, checksum included. Everything runs on this Mac, and unknown phrases are never written to the journal in full.",
            "ru": "Проверка идёт по официальному словарю BIP-39 вместе с контрольной суммой. Всё считается на этом Mac, и незнакомые фразы в журнал целиком не попадают.",
            "es": "Se valida contra la lista oficial BIP-39, suma de control incluida. Todo corre en este Mac y las frases desconocidas nunca se guardan completas en el diario.",
            "pt": "Validado contra a lista oficial BIP-39, com checksum. Tudo roda neste Mac, e frases desconhecidas nunca vão inteiras para o diário.",
        ],
        "randomHelp": [
            "en": "Entropy comes from the system’s secure random generator — the same source real wallets use. Nothing leaves this Mac.",
            "ru": "Энтропия берётся из системного криптостойкого генератора — того же, которым пользуются настоящие кошельки. Ничего не покидает этот Mac.",
            "es": "La entropía viene del generador aleatorio seguro del sistema, el mismo que usan las carteras reales. Nada sale de este Mac.",
            "pt": "A entropia vem do gerador aleatório seguro do sistema, o mesmo das carteiras reais. Nada sai deste Mac.",
        ],
        "realWalletBody": [
            "en": "The phrase comes from the system’s cryptographic randomness and controls real Bitcoin addresses. Do not fund these addresses.",
            "ru": "Фраза собрана из криптостойкой случайности системы и управляет настоящими адресами Bitcoin. Не клади на эти адреса деньги.",
            "es": "La frase sale de la aleatoriedad criptográfica del sistema y controla direcciones Bitcoin reales. No envíes fondos a estas direcciones.",
            "pt": "A frase vem da aleatoriedade criptográfica do sistema e controla endereços Bitcoin reais. Não envie fundos para esses endereços.",
        ],
        "journalHelp": [
            "en": "Every move lands here and survives a relaunch. Press Recall to re-run it in the tool that made it. Seed phrases the game does not recognise are recorded masked and never written to disk.",
            "ru": "Каждый шаг записывается сюда и переживает перезапуск. Нажми «Вернуться», чтобы повторить запрос в том же инструменте. Незнакомые сид-фразы записываются в замаскированном виде и на диск не попадают.",
            "es": "Cada paso queda aquí y sobrevive a un reinicio. Pulsa Recuperar para repetirlo en la herramienta que lo hizo. Las frases que el juego no reconoce se guardan enmascaradas y nunca en disco.",
            "pt": "Cada passo fica aqui e sobrevive a reinícios. Toque em Recuperar para repeti-lo na ferramenta de origem. Frases que o jogo não reconhece ficam mascaradas e nunca vão para o disco.",
        ],
    ]
}
