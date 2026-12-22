import SwiftUI

/// The pages: the web build's twelve under its ids, and the Mac's own two —
/// the desk a session starts from, and the line people are asked on.
///
/// Each has one glyph (Glyphs.swift), used everywhere the page is named, so a
/// page always looks like itself.
enum Panel: String, CaseIterable, Identifiable, Hashable {
    case desk, line, cases, board, acta, terminal, decrypt, ledger, explorer, random, forge, archive, journal, about

    var id: String { rawValue }

    enum Section: CaseIterable {
        case now, investigation, chain, records
    }

    var section: Section {
        switch self {
        case .desk, .line: return .now
        case .cases, .board, .acta: return .investigation
        case .terminal, .decrypt, .ledger, .explorer, .random, .forge: return .chain
        case .archive, .journal, .about: return .records
        }
    }

    /// The web's key for this page; on the Mac it takes ⌘ (letters take ⌥⌘,
    /// since ⌘A and ⌘F already mean Select All and Find).
    var key: Character {
        switch self {
        case .desk: return "d"
        case .line: return "l"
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
            .desk: ["en": "Desk", "ru": "Стол", "es": "Escritorio", "pt": "Mesa"],
            .line: ["en": "The line", "ru": "Линия", "es": "La línea", "pt": "A linha"],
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
        case .now: return Chrome.text("sectionNow", lang)
        case .investigation: return Chrome.text("sectionInvestigation", lang)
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

    static func fill(_ key: String, _ lang: String, _ fields: [String: String]) -> String {
        fields.reduce(text(key, lang)) { $0.replacingOccurrences(of: "{\($1.key)}", with: $1.value) }
    }

    private static let strings: [String: [String: String]] = [
        "sectionNow": ["en": "Now", "ru": "Сейчас", "es": "Ahora", "pt": "Agora"],
        "sectionInvestigation": ["en": "Investigation", "ru": "Расследование", "es": "Investigación", "pt": "Investigação"],
        "sectionChain": ["en": "Keys & chain", "ru": "Ключи и цепь", "es": "Claves y cadena", "pt": "Chaves e cadeia"],
        "sectionRecords": ["en": "Records", "ru": "Записи", "es": "Registros", "pt": "Registros"],
        "water": ["en": "Water in the basements", "ru": "Вода в подвалах", "es": "Agua en los sótanos", "pt": "Água nos porões"],
        "cm": ["en": "cm", "ru": "см", "es": "cm", "pt": "cm"],
        "dry": ["en": "dry", "ru": "сухо", "es": "seco", "pt": "seco"],
        "closedOf": ["en": "{a} of {b} closed", "ru": "Закрыто {a} из {b}", "es": "{a} de {b} cerrados", "pt": "{a} de {b} fechados"],
        "continueCase": ["en": "Continue", "ru": "Продолжить дело", "es": "Continuar", "pt": "Continuar"],
        "openCase": ["en": "Open the case", "ru": "Открыть дело", "es": "Abrir el caso", "pt": "Abrir o caso"],
        "openActa": ["en": "Open the Acta", "ru": "Открыть Акт", "es": "Abrir el Acta", "pt": "Abrir a Ata"],
        "openCases": ["en": "All cases", "ru": "Все дела", "es": "Todos los casos", "pt": "Todos os casos"],
        "canDo": ["en": "You can now", "ru": "Сейчас можно", "es": "Ahora puedes", "pt": "Agora você pode"],
        "noWaiting": ["en": "no waiting", "ru": "без ожидания", "es": "sin esperar", "pt": "sem esperar"],
        "kindAsk": ["en": "Ask", "ru": "Спросить", "es": "Preguntar", "pt": "Perguntar"],
        "kindSend": ["en": "Send", "ru": "Послать", "es": "Enviar", "pt": "Enviar"],
        "kindRead": ["en": "Read", "ru": "Прочитать", "es": "Leer", "pt": "Ler"],
        "kindCase": ["en": "Solve", "ru": "Разгадать", "es": "Resolver", "pt": "Resolver"],
        "call": ["en": "Call", "ru": "Позвонить", "es": "Llamar", "pt": "Ligar"],
        "openIt": ["en": "Open", "ru": "Открыть", "es": "Abrir", "pt": "Abrir"],
        "daily": ["en": "Case of the day", "ru": "Дело дня", "es": "Caso del día", "pt": "Caso do dia"],
        "dailyHelp": ["en": "There will be another tomorrow.", "ru": "Завтра будет другое.", "es": "Mañana habrá otro.", "pt": "Amanhã haverá outro."],
        "take": ["en": "Take it", "ru": "Взять", "es": "Tomarlo", "pt": "Pegar"],
        "feed": ["en": "Block feed", "ru": "Лента блоков", "es": "Cinta de bloques", "pt": "Fita de blocos"],
        "feedEmpty": ["en": "The next block will bring the first message. About ten minutes, and nobody is waiting for you.", "ru": "Первое сообщение придёт со следующим блоком. Это минут десять, и никто тебя не торопит.", "es": "El próximo bloque traerá el primer mensaje. Unos diez minutos, y nadie te apura.", "pt": "O próximo bloco trará a primeira mensagem. Uns dez minutos, e ninguém tem pressa."],
        "nextBlock": ["en": "next in ~{n} min", "ru": "след. ~{n} мин", "es": "próx. ~{n} min", "pt": "próx. ~{n} min"],
        "anyMinute": ["en": "any minute", "ru": "вот-вот", "es": "en cualquier momento", "pt": "a qualquer momento"],
        "away": ["en": "While you were away", "ru": "Пока тебя не было", "es": "Mientras no estabas", "pt": "Enquanto você esteve fora"],
        "blocksPassed": ["en": "Blocks passed: {n}", "ru": "Прошло блоков: {n}", "es": "Bloques pasados: {n}", "pt": "Blocos passados: {n}"],
        "later": ["en": "Later", "ru": "Позже", "es": "Más tarde", "pt": "Mais tarde"],
        "lineEmpty": ["en": "The line is quiet. Clients write here themselves, one message a block. You can ask questions once the first Acta is filed.", "ru": "На линии тихо. Заказчики пишут сюда сами, по сообщению на блок. Спрашивать можно после первого поданного Акта.", "es": "La línea está en silencio. Los clientes escriben aquí solos, un mensaje por bloque. Podrás preguntar tras presentar la primera Acta.", "pt": "A linha está quieta. Os clientes escrevem aqui sozinhos, uma mensagem por bloco. Você poderá perguntar depois de entregar a primeira Ata."],
        "onLine": ["en": "on the line", "ru": "на линии", "es": "en línea", "pt": "na linha"],
        "noAnswer": ["en": "no answer", "ru": "не отвечает", "es": "no contesta", "pt": "não atende"],
        "writesOnly": ["en": "only writes", "ru": "только пишет", "es": "solo escribe", "pt": "só escreve"],
        "writesOnlyHelp": ["en": "This one writes when there is something to say. Questions go to the witnesses.", "ru": "Этот человек пишет сам, когда есть что сказать. Вопросы задают свидетелям.", "es": "Escribe cuando tiene algo que decir. Las preguntas van a los testigos.", "pt": "Escreve quando tem algo a dizer. As perguntas vão para as testemunhas."],
        "wordsSeen": ["en": "Words off the sheets", "ru": "Слова с листов", "es": "Palabras de las hojas", "pt": "Palavras das folhas"],
        "wordsHelp": ["en": "A word appears here once you have read it on a sheet.", "ru": "Слово появляется здесь, когда ты прочёл его на листе.", "es": "Una palabra aparece aquí cuando la has leído en una hoja.", "pt": "Uma palavra aparece aqui depois que você a lê em uma folha."],
        "showSheet": ["en": "Show a sheet", "ru": "Предъявить лист", "es": "Mostrar una hoja", "pt": "Mostrar uma folha"],
        "shown": ["en": "shown", "ru": "предъявлен", "es": "mostrada", "pt": "mostrada"],
        "unreadSheet": ["en": "unread", "ru": "не прочитан", "es": "sin leer", "pt": "não lida"],
        "newWordGot": ["en": "New word: {w}", "ru": "Новое слово: {w}", "es": "Palabra nueva: {w}", "pt": "Palavra nova: {w}"],
        "wordField": ["en": "A word you have seen on a sheet", "ru": "Слово, которое ты видел на листе", "es": "Una palabra que viste en una hoja", "pt": "Uma palavra que você viu em uma folha"],
        "close": ["en": "Close", "ru": "Закрыть", "es": "Cerrar", "pt": "Fechar"],
        "slotsOf": ["en": "{a} of {b} words", "ru": "{a} из {b} слов", "es": "{a} de {b} palabras", "pt": "{a} de {b} palavras"],
        "slotsHelp": ["en": "The words stay hidden until you ask. Paste a whole phrase into any slot and it will spread out.", "ru": "Слова скрыты, пока не попросишь показать. Вставь всю фразу в любое поле, и она разойдётся по местам.", "es": "Las palabras quedan ocultas hasta que las pidas. Pega la frase entera en cualquier casilla y se repartirá.", "pt": "As palavras ficam ocultas até você pedir. Cole a frase inteira em qualquer campo e ela se distribui."],
        "showWords": ["en": "Show words", "ru": "Показать слова", "es": "Mostrar palabras", "pt": "Mostrar palavras"],
        "hideWords": ["en": "Hide words", "ru": "Скрыть слова", "es": "Ocultar palabras", "pt": "Ocultar palavras"],
        "notInList": ["en": "Not in the BIP-39 list", "ru": "Нет в словаре BIP-39", "es": "No está en la lista BIP-39", "pt": "Não está na lista BIP-39"],
        "notify": ["en": "Block notifications", "ru": "Уведомления о блоках", "es": "Avisos de bloque", "pt": "Avisos de bloco"],
        "notifyHelp": ["en": "Only while the app is in the background: three a day at the most, silent from 22:00 to 9:00.", "ru": "Только когда приложение в фоне: не больше трёх в день, с 22:00 до 9:00 тишина.", "es": "Solo con la app en segundo plano: tres al día como máximo, silencio de 22:00 a 9:00.", "pt": "Só com o app em segundo plano: no máximo três por dia, silêncio das 22h às 9h."],
        "notifyDenied": ["en": "macOS does not allow notifications for Enigma Terminal. Turn them on in System Settings.", "ru": "macOS не разрешает уведомления для Enigma Terminal. Включи их в Системных настройках.", "es": "macOS no permite avisos de Enigma Terminal. Actívalos en Ajustes del Sistema.", "pt": "O macOS não permite avisos do Enigma Terminal. Ative-os nos Ajustes do Sistema."],
        "eightClients": ["en": "Eight employers", "ru": "Восемь заказчиков", "es": "Ocho clientes", "pt": "Oito clientes"],
        "today": ["en": "Today", "ru": "Сегодня", "es": "Hoy", "pt": "Hoje"],
        "yesterday": ["en": "Yesterday", "ru": "Вчера", "es": "Ayer", "pt": "Ontem"],
        "pipeWords": ["en": "Words", "ru": "Слова", "es": "Palabras", "pt": "Palavras"],
        "pipeSum": ["en": "Checksum", "ru": "Контрольная сумма", "es": "Suma de control", "pt": "Soma de verificação"],
        "pipeSeed": ["en": "Seed", "ru": "Зерно", "es": "Semilla", "pt": "Semente"],
        "pipeKey": ["en": "Key", "ru": "Ключ", "es": "Clave", "pt": "Chave"],
        "pipeAddress": ["en": "Addresses", "ru": "Адреса", "es": "Direcciones", "pt": "Endereços"],
        "oneKey": ["en": "Twelve words are one key", "ru": "Двенадцать слов — это один ключ", "es": "Doce palabras son una sola clave", "pt": "Doze palavras são uma só chave"],
        "neverReal": ["en": "Never type the phrase of a real wallet. Not even here.", "ru": "Никогда не вводи фразу от настоящего кошелька. Даже сюда.", "es": "Nunca escribas la frase de una billetera real. Ni siquiera aquí.", "pt": "Nunca digite a frase de uma carteira real. Nem aqui."],
        "bitsTitle": ["en": "{n} bits", "ru": "{n} бит", "es": "{n} bits", "pt": "{n} bits"],
        "bitsHelp": ["en": "each square is 0 or 1", "ru": "каждый квадрат — 0 или 1", "es": "cada cuadro es 0 o 1", "pt": "cada quadrado é 0 ou 1"],
        "bitsStory": ["en": "These squares add up to a phrase", "ru": "Из этих квадратов складывается фраза", "es": "Estos cuadros forman una frase", "pt": "Estes quadrados formam uma frase"],
        "bitsStoryHelp": ["en": "Eleven bits a word. The end of the last word checks all the others, so it cannot be picked at random.", "ru": "Одиннадцать бит на слово. Хвост последнего слова проверяет остальные, поэтому его нельзя выбрать наугад.", "es": "Once bits por palabra. El final de la última comprueba las demás, así que no puede elegirse al azar.", "pt": "Onze bits por palavra. O fim da última confere as outras, por isso ela não pode ser escolhida ao acaso."],
        "fitting": ["en": "Useful now", "ru": "Уместно сейчас", "es": "Útil ahora", "pt": "Útil agora"],
        "askOnLine": ["en": "Witnesses answer on the line: bring a word or a sheet.", "ru": "Свидетели отвечают на линии: приходи со словом или с листом.", "es": "Los testigos responden en la línea: trae una palabra o una hoja.", "pt": "As testemunhas respondem na linha: traga uma palavra ou uma folha."],
        "realCrypto": ["en": "The cryptography is real", "ru": "Криптография настоящая", "es": "La criptografía es real", "pt": "A criptografia é real"],
        "realCryptoHelp": ["en": "BIP-39 dictionary, 2048 rounds, secp256k1. All computed on this Mac.", "ru": "Словарь BIP-39, 2048 раундов, secp256k1. Всё считается на этом Mac.", "es": "Diccionario BIP-39, 2048 rondas, secp256k1. Todo se calcula en este Mac.", "pt": "Dicionário BIP-39, 2048 rodadas, secp256k1. Tudo é calculado neste Mac."],
        "liveChain": ["en": "The chain is live", "ru": "Цепь живая", "es": "La cadena está viva", "pt": "A cadeia está viva"],
        "liveChainHelp": ["en": "A block about every ten minutes brings one message.", "ru": "Блок примерно раз в десять минут приносит одно сообщение.", "es": "Un bloque cada diez minutos, más o menos, trae un mensaje.", "pt": "Um bloco a cada dez minutos, mais ou menos, traz uma mensagem."],
        "nothingToSteal": ["en": "Nothing to steal", "ru": "Красть нечего", "es": "No hay nada que robar", "pt": "Não há nada para roubar"],
        "nothingToStealHelp": ["en": "Case phrases are published test phrases. The whole world knows their keys.", "ru": "Фразы дел — опубликованные тестовые фразы. Их ключи знает весь мир.", "es": "Las frases de los casos son frases de prueba publicadas. Todo el mundo conoce sus claves.", "pt": "As frases dos casos são frases de teste publicadas. O mundo inteiro conhece suas chaves."],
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
        "back": ["en": "Back", "ru": "Назад", "es": "Atrás", "pt": "Voltar"],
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
