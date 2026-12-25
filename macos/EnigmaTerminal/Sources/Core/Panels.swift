import SwiftUI

/// The pages: the web build's twelve under its ids, and the Mac's own four —
/// the desk a session starts from, the line people are asked on, the city, the puzzles.
///
/// Each has one glyph (Glyphs.swift), used everywhere the page is named, so a
/// page always looks like itself.
enum Panel: String, CaseIterable, Identifiable, Hashable {
    case desk, line, city, games, cases, board, acta, terminal, decrypt, ledger, explorer, random, forge, archive, journal, about

    var id: String { rawValue }

    /// What the Mac app speaks. The web build also keeps Russian and Portuguese;
    /// a save set to either opens in English here.
    static let languages = ["en", "es", "it"]

    enum Section: CaseIterable {
        case now, investigation, chain, records
    }

    var section: Section {
        switch self {
        case .desk, .line, .city, .games: return .now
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
        case .city: return "c"
        case .games: return "g"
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
            .desk: ["en": "Desk", "ru": "Стол", "es": "Escritorio", "pt": "Mesa", "it": "Scrivania"],
            .line: ["en": "The line", "ru": "Линия", "es": "La línea", "pt": "A linha", "it": "La linea"],
            .city: ["en": "City", "es": "Ciudad", "it": "Città"],
            .games: ["en": "Puzzles", "es": "Acertijos", "it": "Rompicapi"],
            .terminal: ["en": "Terminal", "ru": "Терминал", "es": "Terminal", "pt": "Terminal", "it": "Terminale"],
            .cases: ["en": "Case files", "ru": "Дела", "es": "Casos", "pt": "Casos", "it": "Casi"],
            .board: ["en": "Contracts", "ru": "Контракты", "es": "Contratos", "pt": "Contratos", "it": "Contratti"],
            .acta: ["en": "Acta", "ru": "Акт", "es": "Acta", "pt": "Ata", "it": "Acta"],
            .decrypt: ["en": "Decrypt", "ru": "Дешифровка", "es": "Descifrado", "pt": "Decifração", "it": "Decifra"],
            .ledger: ["en": "Ledger", "ru": "Реестр", "es": "Registro", "pt": "Registro", "it": "Registro"],
            .explorer: ["en": "Explorer", "ru": "Эксплорер", "es": "Explorador", "pt": "Explorador", "it": "Explorer"],
            .archive: ["en": "Archive", "ru": "Архив дел", "es": "Archivo", "pt": "Arquivo", "it": "Archivio"],
            .random: ["en": "Randomizer", "ru": "Рандомайзер", "es": "Aleatorio", "pt": "Aleatório", "it": "Casuale"],
            .forge: ["en": "Nameforge", "ru": "Nameforge", "es": "Nameforge", "pt": "Nameforge", "it": "Nameforge"],
            .journal: ["en": "Journal", "ru": "Журнал", "es": "Diario", "pt": "Diário", "it": "Diario"],
            .about: ["en": "About", "ru": "О программе", "es": "Acerca de", "pt": "Sobre", "it": "Informazioni"],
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
        // Only the Mac says these, so they are written in the Mac's languages.
        "askOwn": ["en": "Ask in your own words, or say a word from a sheet", "es": "Preguntá con tus palabras, o decí una palabra de una hoja", "it": "Chiedi con parole tue, o di' una parola di un foglio"],
        "heardAs": ["en": "taken as: {w}", "es": "entendido como: {w}", "it": "inteso come: {w}"],
        "heardNone": ["en": "nobody knew what to do with that", "es": "nadie supo qué hacer con eso", "it": "nessuno ha saputo che farsene"],
        "doorField": ["en": "Say something to him", "es": "Decile algo", "it": "Digli qualcosa"],
        "doorChips": ["en": "Or try", "es": "O probá", "it": "Oppure prova"],
        "proseTitle": ["en": "Say it in a sentence", "es": "Decilo en una frase", "it": "Dillo in una frase"],
        "proseHelp": ["en": "Name the wallet, who ordered what, the member and the year. It becomes a draft below; what is not understood stays empty, and nothing here says whether you are right.", "es": "Nombrá la billetera, quién encargó qué, el socio y el año. Queda como borrador más abajo; lo que no se entiende queda vacío, y nada acá dice si tenés razón.", "it": "Indica il wallet, chi ha ordinato cosa, il socio e l'anno. Diventa una bozza qui sotto; ciò che non si capisce resta vuoto, e niente qui dice se hai ragione."],
        // Made up from end to end: an example taken from a sheet would be an answer.
        "proseField": ["en": "Wallet 0: the bakery, a receipt, p. 0:0, 1888", "es": "Billetera 0: la panadería, un recibo, p. 0:0, 1888", "it": "Wallet 0: il panificio, una ricevuta, p. 0:0, 1888"],
        "proseWrite": ["en": "Put it on the sheet", "es": "Pasarlo a la planilla", "it": "Riportalo sul foglio"],
        "proseDone": ["en": "Written in, as a draft. Read it over, then file it yourself.", "es": "Anotado, como borrador. Repasalo y después presentalo vos.", "it": "Riportato, come bozza. Rileggilo, poi depositalo tu."],
        "proseWallet": ["en": "Which wallet is this? Name it by number or by codename.", "es": "¿De qué billetera hablás? Nombrala por número o por nombre en clave.", "it": "Di quale wallet parli? Indicalo con il numero o con il nome in codice."],
        "proseClosed": ["en": "That case is not closed yet, so its row stays blank.", "es": "Ese caso todavía no está cerrado, así que su fila queda en blanco.", "it": "Quel caso non è ancora chiuso, quindi la sua riga resta vuota."],
        "proseNothing": ["en": "Nothing in that for the sheet. A client, a form, a member or a year would do.", "es": "Ahí no hay nada para la planilla. Sirve un cliente, una forma, un socio o un año.", "it": "Qui non c'è niente per il foglio. Basta un cliente, una forma, un socio o un anno."],
        "traineeGive": ["en": "Give Nico a note", "es": "Darle una nota a Nico", "it": "Dai un appunto a Nico"],
        "gamesLead": ["en": "Five small puzzles, each hiding a real phrase", "es": "Cinco acertijos cortos, cada uno con una frase real escondida", "it": "Cinque rompicapi brevi, ognuno nasconde una frase vera"],
        "gameDaily": ["en": "Puzzle of the day", "es": "Acertijo del día", "it": "Rompicapo del giorno"],
        "gamesOwn": ["en": "For its own sake", "es": "Por gusto", "it": "Per il gusto di farlo"],
        "gameLength": ["en": "Words in the phrase", "es": "Palabras de la frase", "it": "Parole della frase"],
        "gameWords": ["en": "{n} words", "es": "{n} palabras", "it": "{n} parole"],
        "gameEarns": ["en": "Solve it and somebody owes you a favour.", "es": "Resolvelo y alguien te debe un favor.", "it": "Risolvilo e qualcuno ti deve un favore."],
        "gameDoneToday": ["en": "Solved. There will be another tomorrow.", "es": "Resuelto. Mañana habrá otro.", "it": "Risolto. Domani ce ne sarà un altro."],
        "gamePlay": ["en": "Play", "es": "Jugar", "it": "Gioca"],
        "gameLook": ["en": "Look at it", "es": "Verlo", "it": "Guardalo"],
        "gameNew": ["en": "New", "es": "Nuevo", "it": "Nuovo"],
        "gameList": ["en": "Word list", "es": "Lista de palabras", "it": "Elenco di parole"],
        "gameCheck": ["en": "Check", "es": "Revisar", "it": "Controlla"],
        "gameHint": ["en": "Hint", "es": "Pista", "it": "Indizio"],
        "gameUndo": ["en": "Undo", "es": "Deshacer", "it": "Annulla"],
        "gameReset": ["en": "Start over", "es": "Empezar de nuevo", "it": "Ricomincia"],
        "gamePhrase": ["en": "The phrase", "es": "La frase", "it": "La frase"],
        "gameSolved": ["en": "Solved", "es": "Resuelto", "it": "Risolto"],
        "gameChecksum": ["en": "These {n} words, in this order, are a valid BIP-39 phrase: the checksum in the last one agrees.", "es": "Estas {n} palabras, en este orden, son una frase BIP-39 válida: la suma de comprobación de la última coincide.", "it": "Queste {n} parole, in quest'ordine, sono una frase BIP-39 valida: il checksum nell'ultima torna."],
        "gameEarned": ["en": "You are owed a favour.", "es": "Te deben un favor.", "it": "Ti devono un favore."],
        "gameWarn": ["en": "These phrases are made for the puzzle and can be worked out by others. Never put money on one.", "es": "Estas frases se hacen para el acertijo y otros pueden deducirlas. Nunca pongas dinero en una.", "it": "Queste frasi nascono per il rompicapo e altri possono ricavarle. Non metterci mai del denaro."],
        "gameAgain": ["en": "Another one", "es": "Otro", "it": "Un altro"],
        "gameAll": ["en": "All puzzles", "es": "Todos los acertijos", "it": "Tutti i rompicapi"],
        "gameAcross": ["en": "Across", "es": "Horizontales", "it": "Orizzontali"],
        "gameDown": ["en": "Down", "es": "Verticales", "it": "Verticali"],
        "gameFits": ["en": "Of the 2048 words on the list, only {n} would pass the check here.", "es": "De las 2048 palabras de la lista, solo {n} pasarían la verificación acá.", "it": "Delle 2048 parole dell'elenco, solo {n} qui supererebbero la verifica."],
        "gameNotYet": ["en": "Every letter is used, but that is not the word.", "es": "Usaste todas las letras, pero esa no es la palabra.", "it": "Le lettere ci sono tutte, ma la parola non è questa."],
        "gameMoves": ["en": "moves", "es": "movimientos", "it": "mosse"],
        "gamePar": ["en": "shortest way", "es": "camino más corto", "it": "via più breve"],
        "gameSteer_up": ["en": "Up", "es": "Arriba", "it": "Su"],
        "gameSteer_down": ["en": "Down", "es": "Abajo", "it": "Giù"],
        "gameSteer_left": ["en": "Left", "es": "Izquierda", "it": "Sinistra"],
        "gameSteer_right": ["en": "Right", "es": "Derecha", "it": "Destra"],
        "blockAhead": ["en": "Next block", "es": "Próximo bloque", "it": "Prossimo blocco"],
        "everyTen": ["en": "about ten minutes apart", "es": "uno cada diez minutos, más o menos", "it": "uno ogni dieci minuti circa"],
        "laloIn": ["en": "back in {n}", "es": "vuelve en {n}", "it": "torna tra {n}"],
        "streetShuts": ["en": "under water in {n}", "es": "bajo el agua en {n}", "it": "sott'acqua tra {n}"],
        "nobodyOut": ["en": "Nobody is on an errand. The block will still bring something.", "es": "Nadie salió a hacer un recado. Igual, algo va a traer el bloque.", "it": "Nessuno è fuori per una commissione. Il blocco porterà comunque qualcosa."],
        "windows": ["en": "Windows lit", "es": "Ventanas encendidas", "it": "Finestre accese"],
        "windowsHelp": ["en": "Each of the 2048 words on the list is a window. Closing a case lights the ones in its phrase, and they never go out.", "es": "Cada una de las 2048 palabras de la lista es una ventana. Al cerrar un caso se encienden las de su frase, y no se apagan nunca.", "it": "Ognuna delle 2048 parole dell'elenco è una finestra. Chiudere un caso accende quelle della sua frase, e non si spengono più."],
        "cityLead": ["en": "Every word on the list is a window. A closed case lights its own.", "es": "Cada palabra de la lista es una ventana. Un caso cerrado enciende las suyas.", "it": "Ogni parola dell'elenco è una finestra. Un caso chiuso accende le sue."],
        "cityOpen": ["en": "Open the city", "es": "Ver la ciudad", "it": "Apri la città"],
        "cityCloser": ["en": "Look closer", "es": "Ver de cerca", "it": "Guarda da vicino"],
        "cityWhole": ["en": "Whole city", "es": "Toda la ciudad", "it": "Tutta la città"],
        "cityStreets": ["en": "All streets", "es": "Todas las calles", "it": "Tutte le strade"],
        "cityWindows": ["en": "{a} of {b} windows lit", "es": "{a} de {b} ventanas encendidas", "it": "{a} finestre accese su {b}"],
        "cityContracts": ["en": "Contracts closed", "es": "Contratos cerrados", "it": "Contratti chiusi"],
        "cityHouse": ["en": "window {n}", "es": "ventana {n}", "it": "finestra {n}"],
        "cityDark": ["en": "still dark", "es": "todavía a oscuras", "it": "ancora buia"],
        "cityReal": ["en": "The streets and houses are real. The numbers are not addresses.", "es": "Las calles y las casas son reales. Los números no son direcciones.", "it": "Le strade e le case sono vere. I numeri non sono indirizzi."],
        "citySilent": ["en": "The phone rings and nobody picks up.", "es": "Suena y nadie atiende.", "it": "Squilla e nessuno risponde."],
        "trailOpen": ["en": "Walk it on the map", "es": "Recorrerlo en el mapa", "it": "Percorrilo sulla mappa"],
        "trailTitle": ["en": "Twelve stops across the city", "es": "Doce paradas por la ciudad", "it": "Dodici fermate per la città"],
        "trailSheet": ["en": "How it began", "es": "Cómo empezó", "it": "Com'è cominciato"],
        "kindWalk": ["en": "Walk", "es": "Recorrer", "it": "Percorri"],
        "trailHelp": ["en": "Each clue leads to a window. Knock, and it gives you its word.", "es": "Cada pista lleva a una ventana. Golpeá y te da su palabra.", "it": "Ogni indizio porta a una finestra. Bussa e ti dà la sua parola."],
        "trailStop": ["en": "Stop {n}", "es": "Parada {n}", "it": "Fermata {n}"],
        "trailWhich": ["en": "which street?", "es": "¿qué calle?", "it": "quale via?"],
        "trailKnock": ["en": "Choose a window and knock.", "es": "Elegí una ventana y golpeá.", "it": "Scegli una finestra e bussa."],
        "trailPick": ["en": "Choose a street, here or on the map.", "es": "Elegí una calle, acá o en el mapa.", "it": "Scegli una via, qui o sulla mappa."],
        "trailTake": ["en": "This is stop {n}", "es": "Es la parada {n}", "it": "È la fermata {n}"],
        "trailDrop": ["en": "Not this one after all", "es": "Al final, no es esta", "it": "Alla fine non è questa"],
        "trailAsk": ["en": "Send Lalo to ask here", "es": "Mandar a Lalo a preguntar", "it": "Manda Lalo a chiedere qui"],
        "trailWrong": ["en": "Lalo: nobody on this street saw the machine.", "es": "Lalo: en esta calle nadie vio la máquina.", "it": "Lalo: in questa via nessuno ha visto la macchina."],
        "trailCrossed": ["en": "Lalo crossed out eight windows.", "es": "Lalo tachó ocho ventanas.", "it": "Lalo ha cancellato otto finestre."],
        "trailEarly": ["en": "Eleven stops first. Then one of these sixteen windows will fit.", "es": "Primero, once paradas. Después, una de estas dieciséis ventanas va a encajar.", "it": "Prima undici fermate. Poi una di queste sedici finestre combacerà."],
        "trailReady": ["en": "Eleven words are in place. The last one is behind one of these windows, and the windows go in the order of the word list.", "es": "Hay once palabras en su lugar. La última está detrás de una de estas ventanas, y las ventanas siguen el orden de la lista.", "it": "Undici parole sono al loro posto. L'ultima è dietro una di queste finestre, e le finestre seguono l'ordine della lista."],
        "trailDark": ["en": "Dark. Not this one.", "es": "A oscuras. Esta no es.", "it": "Buia. Non è questa."],
        "trailNotOurs": ["en": "It fits, but the light is not ours. One of the stops is wrong.", "es": "Encaja, pero la luz no es la nuestra. Una de las paradas está mal.", "it": "Combacia, ma la luce non è la nostra. Una delle fermate è sbagliata."],
        "trailLeave": ["en": "Put the sheet away", "es": "Guardar la hoja", "it": "Metti via il foglio"],
        "trailFile": ["en": "Case file", "es": "Expediente", "it": "Fascicolo"],
        "trailDone": ["en": "Back to the city", "es": "Volver a la ciudad", "it": "Torna alla città"],
        "trailMarked": ["en": "crossed out", "es": "tachada", "it": "cancellata"],
        "litNow": ["en": "New windows: {n}", "es": "Ventanas nuevas: {n}", "it": "Finestre nuove: {n}"],
        "mapData": ["en": "Map data", "es": "Datos del mapa", "it": "Dati della mappa"],
        "casesClosed": ["en": "Cases closed", "es": "Casos cerrados", "it": "Casi chiusi"],
        "casesClean": ["en": "Without a hint", "es": "Sin ninguna pista", "it": "Senza indizi"],
        "windowsDark": ["en": "Closed before windows were counted: {n}. Put the phrase through Decrypt again and they light up.", "es": "Cerrados antes de contar ventanas: {n}. Volvé a pasar la frase por Descifrado y se encienden.", "it": "Chiusi prima che si contassero le finestre: {n}. Ripassa la frase in Decifra e si accendono."],
        "wordsFound": ["en": "{a} of {b} words found", "es": "{a} de {b} palabras halladas", "it": "{a} parole trovate su {b}"],
        "favours": ["en": "Favours owed to you", "es": "Favores que te deben", "it": "Favori che ti devono"],
        "favoursHelp": ["en": "From the puzzle of the day and from clients. One strikes off a favour you owe for a hint, or brings Lalo home {n} blocks sooner without raising the water.", "es": "Del acertijo del día y de los clientes. Uno cancela un favor que debés por una pista, o trae a Lalo {n} bloques antes sin que suba el agua.", "it": "Dal rompicapo del giorno e dai clienti. Uno cancella un favore che devi per un indizio, o riporta Lalo {n} blocchi prima senza far salire l'acqua."],
        "favourDebt": ["en": "Strike one off · you owe {n}", "es": "Cancelar uno · debés {n}", "it": "Cancellane uno · ne devi {n}"],
        "favourLalo": ["en": "Lalo, {n} blocks sooner", "es": "Lalo, {n} bloques antes", "it": "Lalo, {n} blocchi prima"],
        "kindSooner": ["en": "3 blocks sooner", "es": "3 bloques antes", "it": "3 blocchi prima"],
        "gameOpen": ["en": "Open the puzzle", "es": "Abrir el acertijo", "it": "Apri il rompicapo"],
        "gameGone": ["en": "That puzzle has gone to somebody else.", "es": "Ese acertijo ya se lo dieron a otro.", "it": "Quel rompicapo è andato a qualcun altro."],
        "previously": ["en": "Previously", "es": "Anteriormente", "it": "Nelle puntate precedenti"],
        "gotIt": ["en": "Go on", "es": "Seguir", "it": "Avanti"],
        "radio": ["en": "Night radio", "es": "Radio de noche", "it": "Radio notturna"],
        "sectionNow": ["en": "Now", "ru": "Сейчас", "es": "Ahora", "pt": "Agora", "it": "Adesso"],
        "sectionInvestigation": ["en": "Investigation", "ru": "Расследование", "es": "Investigación", "pt": "Investigação", "it": "Indagine"],
        "sectionChain": ["en": "Keys & chain", "ru": "Ключи и цепь", "es": "Claves y cadena", "pt": "Chaves e cadeia", "it": "Chiavi e catena"],
        "sectionRecords": ["en": "Records", "ru": "Записи", "es": "Registros", "pt": "Registros", "it": "Archivi"],
        "water": ["en": "Water in the basements", "ru": "Вода в подвалах", "es": "Agua en los sótanos", "pt": "Água nos porões", "it": "Acqua negli scantinati"],
        "cm": ["en": "cm", "ru": "см", "es": "cm", "pt": "cm", "it": "cm"],
        "dry": ["en": "dry", "ru": "сухо", "es": "seco", "pt": "seco", "it": "asciutto"],
        "closedOf": ["en": "{a} of {b} closed", "ru": "Закрыто {a} из {b}", "es": "{a} de {b} cerrados", "pt": "{a} de {b} fechados", "it": "{a} di {b} chiusi"],
        "continueCase": ["en": "Continue", "ru": "Продолжить дело", "es": "Continuar", "pt": "Continuar", "it": "Continua"],
        "openCase": ["en": "Open the case", "ru": "Открыть дело", "es": "Abrir el caso", "pt": "Abrir o caso", "it": "Apri il caso"],
        "openActa": ["en": "Open the Acta", "ru": "Открыть Акт", "es": "Abrir el Acta", "pt": "Abrir a Ata", "it": "Apri l'Acta"],
        "openCases": ["en": "All cases", "ru": "Все дела", "es": "Todos los casos", "pt": "Todos os casos", "it": "Tutti i casi"],
        "canDo": ["en": "You can now", "ru": "Сейчас можно", "es": "Ahora podés", "pt": "Agora você pode", "it": "Adesso puoi"],
        "noWaiting": ["en": "no waiting", "ru": "без ожидания", "es": "sin esperar", "pt": "sem esperar", "it": "senza attesa"],
        "kindAsk": ["en": "Ask", "ru": "Спросить", "es": "Preguntar", "pt": "Perguntar", "it": "Chiedi"],
        "kindSend": ["en": "Send", "ru": "Послать", "es": "Enviar", "pt": "Enviar", "it": "Manda"],
        "kindRead": ["en": "Read", "ru": "Прочитать", "es": "Leer", "pt": "Ler", "it": "Leggi"],
        "kindCase": ["en": "Solve", "ru": "Разгадать", "es": "Resolver", "pt": "Resolver", "it": "Risolvi"],
        "call": ["en": "Call", "ru": "Позвонить", "es": "Llamar", "pt": "Ligar", "it": "Chiama"],
        "openIt": ["en": "Open", "ru": "Открыть", "es": "Abrir", "pt": "Abrir", "it": "Apri"],
        "daily": ["en": "Case of the day", "ru": "Дело дня", "es": "Caso del día", "pt": "Caso do dia", "it": "Caso del giorno"],
        "dailyHelp": ["en": "There will be another tomorrow.", "ru": "Завтра будет другое.", "es": "Mañana habrá otro.", "pt": "Amanhã haverá outro.", "it": "Domani ce ne sarà un altro."],
        "take": ["en": "Take it", "ru": "Взять", "es": "Tomarlo", "pt": "Pegar", "it": "Prendilo"],
        "feed": ["en": "Block feed", "ru": "Лента блоков", "es": "Cinta de bloques", "pt": "Fita de blocos", "it": "Dal blocco"],
        "feedEmpty": ["en": "The next block will bring the first message. About ten minutes, and nobody is waiting for you.", "ru": "Первое сообщение придёт со следующим блоком. Это минут десять, и никто тебя не торопит.", "es": "El próximo bloque traerá el primer mensaje. Unos diez minutos, y nadie te apura.", "pt": "O próximo bloco trará a primeira mensagem. Uns dez minutos, e ninguém tem pressa.", "it": "Il prossimo blocco porterà il primo messaggio. Circa dieci minuti, e nessuno ti sta aspettando."],
        "nextBlock": ["en": "next in ~{n} min", "ru": "след. ~{n} мин", "es": "próx. ~{n} min", "pt": "próx. ~{n} min", "it": "il prossimo tra ~{n} min"],
        "anyMinute": ["en": "any minute", "ru": "вот-вот", "es": "en cualquier momento", "pt": "a qualquer momento", "it": "da un momento all'altro"],
        "away": ["en": "While you were away", "ru": "Пока тебя не было", "es": "Mientras no estabas", "pt": "Enquanto você esteve fora", "it": "Mentre non c'eri"],
        "blocksPassed": ["en": "Blocks passed: {n}", "ru": "Прошло блоков: {n}", "es": "Bloques pasados: {n}", "pt": "Blocos passados: {n}", "it": "Blocchi passati: {n}"],
        "later": ["en": "Later", "ru": "Позже", "es": "Más tarde", "pt": "Mais tarde", "it": "Più tardi"],
        "lineEmpty": ["en": "The line is quiet. Clients write here themselves, one message a block, and you can write back. Witnesses take questions once the first Acta is filed.", "ru": "На линии тихо. Заказчики пишут сюда сами, по сообщению на блок, и им можно ответить. Свидетели отвечают на вопросы после первого поданного Акта.", "es": "La línea está en silencio. Los clientes escriben aquí solos, un mensaje por bloque, y podés contestarles. Los testigos responden tras presentar la primera Acta.", "pt": "A linha está quieta. Os clientes escrevem aqui sozinhos, uma mensagem por bloco, e você pode responder. As testemunhas aceitam perguntas depois de entregar a primeira Ata.", "it": "La linea è muta. I clienti scrivono qui da soli, un messaggio per blocco, e puoi rispondere. I testimoni accettano domande quando avrai depositato la prima Acta."],
        "onLine": ["en": "on the line", "ru": "на линии", "es": "en línea", "pt": "na linha", "it": "in linea"],
        "answering": ["en": "answering…", "ru": "отвечает…", "es": "respondiendo…", "pt": "respondendo…", "it": "sta rispondendo…"],
        "answerNow": ["en": "Show the answer now", "ru": "Показать ответ сразу", "es": "Mostrar la respuesta ya", "pt": "Mostrar a resposta já", "it": "Mostra subito la risposta"],
        "noAnswer": ["en": "no answer", "ru": "не отвечает", "es": "no contesta", "pt": "não atende", "it": "non risponde"],
        "writeField": ["en": "Write a message", "ru": "Написать сообщение", "es": "Escribí un mensaje", "pt": "Escreva uma mensagem", "it": "Scrivi un messaggio"],
        "wordsSeen": ["en": "Words off the sheets", "ru": "Слова с листов", "es": "Palabras de las hojas", "pt": "Palavras das folhas", "it": "Parole dei fogli"],
        "wordsHelp": ["en": "A word appears here once you have read it on a sheet.", "ru": "Слово появляется здесь, когда ты прочёл его на листе.", "es": "Una palabra aparece aquí cuando la leíste en una hoja.", "pt": "Uma palavra aparece aqui depois que você a lê em uma folha.", "it": "Una parola compare qui quando l'hai letta su un foglio."],
        "showSheet": ["en": "Show a sheet", "ru": "Предъявить лист", "es": "Mostrar una hoja", "pt": "Mostrar uma folha", "it": "Mostra un foglio"],
        "shown": ["en": "shown", "ru": "предъявлен", "es": "mostrada", "pt": "mostrada", "it": "mostrato"],
        "unreadSheet": ["en": "unread", "ru": "не прочитан", "es": "sin leer", "pt": "não lida", "it": "non letto"],
        "newWordGot": ["en": "New word: {w}", "ru": "Новое слово: {w}", "es": "Palabra nueva: {w}", "pt": "Palavra nova: {w}", "it": "Parola nuova: {w}"],
        "wordField": ["en": "A word you have seen on a sheet", "ru": "Слово, которое ты видел на листе", "es": "Una palabra que viste en una hoja", "pt": "Uma palavra que você viu em uma folha", "it": "Una parola vista su un foglio"],
        "close": ["en": "Close", "ru": "Закрыть", "es": "Cerrar", "pt": "Fechar", "it": "Chiudi"],
        "slotsOf": ["en": "{a} of {b} words", "ru": "{a} из {b} слов", "es": "{a} de {b} palabras", "pt": "{a} de {b} palavras", "it": "{a} parole su {b}"],
        "slotsHelp": ["en": "The words stay hidden until you ask. Paste a whole phrase into any slot and it will spread out.", "ru": "Слова скрыты, пока не попросишь показать. Вставь всю фразу в любое поле, и она разойдётся по местам.", "es": "Las palabras quedan ocultas hasta que las pidas. Pegá la frase entera en cualquier casilla y se repartirá.", "pt": "As palavras ficam ocultas até você pedir. Cole a frase inteira em qualquer campo e ela se distribui.", "it": "Le parole restano nascoste finché non lo chiedi. Incolla una frase intera in una casella qualsiasi e si distribuirà da sola."],
        "bytesHelp": ["en": "This case gives bytes, not words. Type all 32 hex characters and the words fill in by themselves.", "ru": "В этом деле даны байты, а не слова. Введи все 32 hex-символа, и слова встанут на места сами.", "es": "Este caso da bytes, no palabras. Escribí los 32 caracteres hex y las palabras se completan solas.", "pt": "Este caso dá bytes, não palavras. Digite os 32 caracteres hex e as palavras se preenchem sozinhas.", "it": "Questo caso dà byte, non parole. Scrivi tutti i 32 caratteri esadecimali e le parole si compilano da sole."],
        "bytesFill": ["en": "Fill in the words", "ru": "Подставить слова", "es": "Completar palabras", "pt": "Preencher palavras", "it": "Compila le parole"],
        "bytesBad": ["en": "Only 0–9 and a–f belong here", "ru": "Здесь только 0–9 и a–f", "es": "Acá solo van 0–9 y a–f", "pt": "Aqui só entram 0–9 e a–f", "it": "Qui vanno solo 0–9 e a–f"],
        "showWords": ["en": "Show words", "ru": "Показать слова", "es": "Mostrar palabras", "pt": "Mostrar palavras", "it": "Mostra le parole"],
        "hideWords": ["en": "Hide words", "ru": "Скрыть слова", "es": "Ocultar palabras", "pt": "Ocultar palavras", "it": "Nascondi le parole"],
        "notInList": ["en": "Not in the BIP-39 list", "ru": "Нет в словаре BIP-39", "es": "No está en la lista BIP-39", "pt": "Não está na lista BIP-39", "it": "Non è nella lista BIP-39"],
        "notify": ["en": "Block notifications", "ru": "Уведомления о блоках", "es": "Avisos de bloque", "pt": "Avisos de bloco", "it": "Notifiche dei blocchi"],
        "notifyHelp": ["en": "Only while the app is in the background: three a day at the most, silent from 22:00 to 9:00.", "ru": "Только когда приложение в фоне: не больше трёх в день, с 22:00 до 9:00 тишина.", "es": "Solo con la app en segundo plano: tres al día como máximo, silencio de 22:00 a 9:00.", "pt": "Só com o app em segundo plano: no máximo três por dia, silêncio das 22h às 9h.", "it": "Solo quando l'app è in secondo piano: al massimo tre al giorno, silenzio dalle 22:00 alle 9:00."],
        "notifyDenied": ["en": "macOS does not allow notifications for Abandon Zoo. Turn them on in System Settings.", "ru": "macOS не разрешает уведомления для Abandon Zoo. Включи их в Системных настройках.", "es": "macOS no permite avisos de Abandon Zoo. Activalos en Ajustes del Sistema.", "pt": "O macOS não permite avisos do Abandon Zoo. Ative-os nos Ajustes do Sistema.", "it": "macOS non consente le notifiche a Abandon Zoo. Attivale in Impostazioni di Sistema."],
        "eightClients": ["en": "Eight employers", "ru": "Восемь заказчиков", "es": "Ocho clientes", "pt": "Oito clientes", "it": "Otto clienti"],
        "today": ["en": "Today", "ru": "Сегодня", "es": "Hoy", "pt": "Hoje", "it": "Oggi"],
        "yesterday": ["en": "Yesterday", "ru": "Вчера", "es": "Ayer", "pt": "Ontem", "it": "Ieri"],
        "pipeWords": ["en": "Words", "ru": "Слова", "es": "Palabras", "pt": "Palavras", "it": "Parole"],
        "pipeSum": ["en": "Checksum", "ru": "Контрольная сумма", "es": "Suma de comprobación", "pt": "Soma de verificação", "it": "Checksum"],
        "pipeSeed": ["en": "Seed", "ru": "Зерно", "es": "Semilla", "pt": "Semente", "it": "Seed"],
        "pipeKey": ["en": "Key", "ru": "Ключ", "es": "Clave", "pt": "Chave", "it": "Chiave"],
        "pipeAddress": ["en": "Addresses", "ru": "Адреса", "es": "Direcciones", "pt": "Endereços", "it": "Indirizzi"],
        "oneKey": ["en": "Twelve words are one key", "ru": "Двенадцать слов — это один ключ", "es": "Doce palabras son una sola clave", "pt": "Doze palavras são uma só chave", "it": "Dodici parole sono una sola chiave"],
        "neverReal": ["en": "Never type the phrase of a real wallet. Not even here.", "ru": "Никогда не вводи фразу от настоящего кошелька. Даже сюда.", "es": "Nunca escribas la frase de una billetera real. Ni siquiera aquí.", "pt": "Nunca digite a frase de uma carteira real. Nem aqui.", "it": "Non scrivere mai la frase di un wallet vero. Nemmeno qui."],
        "bitsTitle": ["en": "{n} bits", "ru": "{n} бит", "es": "{n} bits", "pt": "{n} bits", "it": "{n} bit"],
        "bitsHelp": ["en": "each square is 0 or 1", "ru": "каждый квадрат — 0 или 1", "es": "cada cuadro es 0 o 1", "pt": "cada quadrado é 0 ou 1", "it": "ogni quadratino è 0 o 1"],
        "bitsStory": ["en": "These squares add up to a phrase", "ru": "Из этих квадратов складывается фраза", "es": "Estos cuadros forman una frase", "pt": "Estes quadrados formam uma frase", "it": "Questi quadratini compongono una frase"],
        "bitsStoryHelp": ["en": "Eleven bits a word. The end of the last word checks all the others, so it cannot be picked at random.", "ru": "Одиннадцать бит на слово. Хвост последнего слова проверяет остальные, поэтому его нельзя выбрать наугад.", "es": "Once bits por palabra. El final de la última comprueba las demás, así que no puede elegirse al azar.", "pt": "Onze bits por palavra. O fim da última confere as outras, por isso ela não pode ser escolhida ao acaso.", "it": "Undici bit per parola. La fine dell'ultima parola controlla tutte le altre, perciò non si può scegliere a caso."],
        "fitting": ["en": "Useful now", "ru": "Уместно сейчас", "es": "Útil ahora", "pt": "Útil agora", "it": "Utile adesso"],
        "askOnLine": ["en": "Witnesses answer on the line: bring a word or a sheet.", "ru": "Свидетели отвечают на линии: приходи со словом или с листом.", "es": "Los testigos responden en la línea: traé una palabra o una hoja.", "pt": "As testemunhas respondem na linha: traga uma palavra ou uma folha.", "it": "I testimoni rispondono sulla linea: porta una parola o un foglio."],
        "realCrypto": ["en": "The cryptography is real", "ru": "Криптография настоящая", "es": "La criptografía es real", "pt": "A criptografia é real", "it": "La crittografia è vera"],
        "realCryptoHelp": ["en": "BIP-39 dictionary, 2048 rounds, secp256k1. All computed on this Mac.", "ru": "Словарь BIP-39, 2048 раундов, secp256k1. Всё считается на этом Mac.", "es": "Diccionario BIP-39, 2048 rondas, secp256k1. Todo se calcula en este Mac.", "pt": "Dicionário BIP-39, 2048 rodadas, secp256k1. Tudo é calculado neste Mac.", "it": "Dizionario BIP-39, 2048 iterazioni, secp256k1. Tutto calcolato su questo Mac."],
        "liveChain": ["en": "The chain is live", "ru": "Цепь живая", "es": "La cadena está viva", "pt": "A cadeia está viva", "it": "La catena è dal vivo"],
        "liveChainHelp": ["en": "A block about every ten minutes brings one message.", "ru": "Блок примерно раз в десять минут приносит одно сообщение.", "es": "Un bloque cada diez minutos, más o menos, trae un mensaje.", "pt": "Um bloco a cada dez minutos, mais ou menos, traz uma mensagem.", "it": "Un blocco ogni dieci minuti circa porta un messaggio."],
        "nothingToSteal": ["en": "Nothing to steal", "ru": "Красть нечего", "es": "No hay nada que robar", "pt": "Não há nada para roubar", "it": "Niente da rubare"],
        "nothingToStealHelp": ["en": "Case phrases are published test phrases. The whole world knows their keys.", "ru": "Фразы дел — опубликованные тестовые фразы. Их ключи знает весь мир.", "es": "Las frases de los casos son frases de prueba publicadas. Todo el mundo conoce sus claves.", "pt": "As frases dos casos são frases de teste publicadas. O mundo inteiro conhece suas chaves.", "it": "Le frasi dei casi sono frasi di prova pubblicate. Le loro chiavi le conosce tutto il mondo."],
        "go": ["en": "Go", "ru": "Переход", "es": "Ir", "pt": "Ir", "it": "Vai"],
        "daylight": ["en": "Daylight", "ru": "Освещение", "es": "Luz", "pt": "Luz", "it": "Luce"],
        "language": ["en": "Language", "ru": "Язык", "es": "Idioma", "pt": "Idioma", "it": "Lingua"],
        "live": ["en": "Live", "ru": "Live", "es": "Live", "pt": "Live", "it": "Dal vivo"],
        "light": ["en": "Day", "ru": "День", "es": "Día", "pt": "Dia", "it": "Giorno"],
        "dark": ["en": "Night", "ru": "Ночь", "es": "Noche", "pt": "Noite", "it": "Notte"],
        "liveHelp": [
            "en": "Follows the clock, like the web build: ivory by day, charcoal by night.",
            "ru": "Следует за часами, как в веб-версии: слоновая кость днём, графит ночью.",
            "es": "Sigue al reloj, como la versión web: marfil de día, carbón de noche.",
            "pt": "Segue o relógio, como a versão web: marfim de dia, carvão à noite.",
            "it": "Segue l'orologio, come la versione web: avorio di giorno, grafite di notte.",
        ],
        "sound": ["en": "Block sound", "ru": "Звук блока", "es": "Sonido de bloque", "pt": "Som do bloco", "it": "Suono dei blocchi"],
        "soundHelp": [
            "en": "Three short notes when a new block lands.",
            "ru": "Три коротких ноты, когда приходит новый блок.",
            "es": "Tres notas cortas cuando llega un bloque nuevo.",
            "pt": "Três notas curtas quando chega um bloco novo.",
            "it": "Tre note brevi quando arriva un nuovo blocco.",
        ],
        "tools": ["en": "Tools", "ru": "Инструменты", "es": "Herramientas", "pt": "Ferramentas", "it": "Strumenti"],
        "toggleTools": ["en": "Show or hide the tools", "ru": "Показать или скрыть инструменты", "es": "Mostrar u ocultar herramientas", "pt": "Mostrar ou ocultar ferramentas", "it": "Mostra o nascondi gli strumenti"],
        "back": ["en": "Back", "ru": "Назад", "es": "Atrás", "pt": "Voltar", "it": "Indietro"],
        "general": ["en": "General", "ru": "Основные", "es": "General", "pt": "Geral", "it": "Generali"],
        "lastBlock": ["en": "Last block", "ru": "Последний блок", "es": "Último bloque", "pt": "Último bloco", "it": "Ultimo blocco"],
        "waitingChain": ["en": "Waiting for the chain…", "ru": "Жду цепь…", "es": "Esperando la cadena…", "pt": "Aguardando a cadeia…", "it": "In attesa della catena…"],
        "operator": ["en": "Operator", "ru": "Оператор", "es": "Operador", "pt": "Operador", "it": "Operatore"],
        "run": ["en": "Run", "ru": "Выполнить", "es": "Ejecutar", "pt": "Executar", "it": "Esegui"],
        "clear": ["en": "Clear", "ru": "Очистить", "es": "Limpiar", "pt": "Limpar", "it": "Pulisci"],
        "engineDown": [
            "en": "The game core did not load.",
            "ru": "Игровое ядро не загрузилось.",
            "es": "El núcleo del juego no cargó.",
            "pt": "O núcleo do jogo não carregou.",
            "it": "Il nucleo del gioco non si è caricato.",
        ],
        "exportSaved": ["en": "Copied and saved", "ru": "Скопировано и сохранено", "es": "Copiado y guardado", "pt": "Copiado e salvo", "it": "Copiato e salvato"],
        "source": ["en": "Source on GitHub", "ru": "Исходники на GitHub", "es": "Código en GitHub", "pt": "Código no GitHub", "it": "Codice su GitHub"],
        "privacy": ["en": "Privacy", "ru": "Конфиденциальность", "es": "Privacidad", "pt": "Privacidade", "it": "Privacy"],
        "web": ["en": "Web edition", "ru": "Веб-версия", "es": "Versión web", "pt": "Versão web", "it": "Versione web"],
        "native": [
            "en": "Native macOS edition — the same game core as the web build, run in JavaScriptCore.",
            "ru": "Нативная версия для macOS — то же игровое ядро, что и в веб-версии, запущенное в JavaScriptCore.",
            "es": "Edición nativa para macOS — el mismo núcleo que la versión web, ejecutado en JavaScriptCore.",
            "pt": "Edição nativa para macOS — o mesmo núcleo da versão web, executado em JavaScriptCore.",
            "it": "Versione nativa per macOS: lo stesso nucleo di gioco della versione web, eseguito in JavaScriptCore.",
        ],
        "contracts": ["en": "contracts", "ru": "контрактов", "es": "contratos", "pt": "contratos", "it": "contratti"],
        "entries": ["en": "entries", "ru": "записей", "es": "entradas", "pt": "entradas", "it": "voci"],
        "noPhrase": ["en": "Load a phrase in Decrypt first.", "ru": "Сначала загрузи фразу в «Дешифровке».", "es": "Cargá antes una frase en Descifrado.", "pt": "Carregue antes uma frase em Decifração.", "it": "Prima carica una frase in Decifra."],
        "cancel": ["en": "Cancel", "ru": "Отмена", "es": "Cancelar", "pt": "Cancelar", "it": "Annulla"],
        "emptyWords": ["en": "Type a word, part of one, or a number.", "ru": "Введи слово, его часть или номер.", "es": "Escribí una palabra, parte de ella o un número.", "pt": "Digite uma palavra, parte dela ou um número.", "it": "Scrivi una parola, una sua parte o un numero."],
    ]

    /// Web copy that talks about a browser, said the way it is true here.
    static func override(_ key: String, _ lang: String) -> String? {
        overrides[key]?[lang] ?? overrides[key]?["en"]
    }

    private static let overrides: [String: [String: String]] = [
        "decryptHelp": [
            "en": "Validated against the official BIP-39 wordlist, checksum included. Everything runs on this Mac, and unknown phrases are never written to the journal in full.",
            "ru": "Проверка идёт по официальному словарю BIP-39 вместе с контрольной суммой. Всё считается на этом Mac, и незнакомые фразы в журнал целиком не попадают.",
            "es": "Se valida contra la lista oficial BIP-39, suma de comprobación incluida. Todo corre en este Mac y las frases desconocidas nunca se guardan completas en el diario.",
            "pt": "Validado contra a lista oficial BIP-39, com checksum. Tudo roda neste Mac, e frases desconhecidas nunca vão inteiras para o diário.",
            "it": "Verificata sulla lista ufficiale BIP-39, checksum compreso. Tutto gira su questo Mac, e le frasi sconosciute non vengono mai scritte per intero nel diario.",
        ],
        "randomHelp": [
            "en": "Entropy comes from the system’s secure random generator — the same source real wallets use. Nothing leaves this Mac.",
            "ru": "Энтропия берётся из системного криптостойкого генератора — того же, которым пользуются настоящие кошельки. Ничего не покидает этот Mac.",
            "es": "La entropía viene del generador aleatorio seguro del sistema, el mismo que usan las billeteras reales. Nada sale de este Mac.",
            "pt": "A entropia vem do gerador aleatório seguro do sistema, o mesmo das carteiras reais. Nada sai deste Mac.",
            "it": "L'entropia viene dal generatore casuale sicuro del sistema, la stessa fonte usata dai wallet veri. Niente esce da questo Mac.",
        ],
        "realWalletBody": [
            "en": "The phrase comes from the system’s cryptographic randomness and controls real Bitcoin addresses. Do not fund these addresses.",
            "ru": "Фраза собрана из криптостойкой случайности системы и управляет настоящими адресами Bitcoin. Не клади на эти адреса деньги.",
            "es": "La frase sale de la aleatoriedad criptográfica del sistema y controla direcciones Bitcoin reales. No envíes fondos a estas direcciones.",
            "pt": "A frase vem da aleatoriedade criptográfica do sistema e controla endereços Bitcoin reais. Não envie fundos para esses endereços.",
            "it": "La frase nasce dalla casualità crittografica del sistema e controlla indirizzi Bitcoin veri. Non inviare fondi a questi indirizzi.",
        ],
        "journalHelp": [
            "en": "Every move lands here and survives a relaunch. Press Recall to re-run it in the tool that made it. Seed phrases the game does not recognise are recorded masked and never written to disk.",
            "ru": "Каждый шаг записывается сюда и переживает перезапуск. Нажми «Вернуться», чтобы повторить запрос в том же инструменте. Незнакомые сид-фразы записываются в замаскированном виде и на диск не попадают.",
            "es": "Cada paso queda aquí y sobrevive a un reinicio. Apretá Retomar para repetirlo en la herramienta que lo hizo. Las frases que el juego no reconoce se guardan enmascaradas y nunca en disco.",
            "pt": "Cada passo fica aqui e sobrevive a reinícios. Toque em Recuperar para repeti-lo na ferramenta de origem. Frases que o jogo não reconhece ficam mascaradas e nunca vão para o disco.",
            "it": "Ogni mossa finisce qui e resta anche se riavvii. Premi Richiama per rieseguirla nello strumento che l'ha fatta. Le frasi seed che il gioco non riconosce sono registrate mascherate e non vengono mai scritte su disco.",
        ],
    ]
}
