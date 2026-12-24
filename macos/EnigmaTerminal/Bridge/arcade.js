// The puzzles as part of the game: who sends them, what is kept, what they earn.
//
// A client's puzzle and the puzzle of the day earn a favour. A favour is spent
// on something the game already counts: one owed for a hint is struck off, or
// the courier is home some blocks sooner. No clue to the story is ever here,
// nothing is on a timer and no day in a row is counted.

import { WORD_INDEX } from '../../../docs/js/crypto/bip39.js';
import { pick } from '../../../docs/js/core.js';
import {
  BOAT_SIDE,
  COUNTS,
  candidates,
  HEADINGS,
  KINDS,
  lineOf,
  makeGame,
  route,
  slide,
} from './games.js';
import { fill, PEOPLE } from './voices.js';

const KEY = 'enigma-terminal/mac/games/v1';
export const POCKET = 3;
export const HURRY_BLOCKS = 3;
//: Blocks between two puzzles from clients, and how long one stays on offer.
export const EVERY = 6;
const STALE = 40;

const L = (en, es, it) => ({ en, es, it });

export const GAMES = {
  crossword: {
    name: L('Crossword', 'Crucigrama', 'Cruciverba'),
    about: L(
      'Every word is a word of the phrase, and its number is its place there.',
      'Cada palabra es una palabra de la frase, y su número es su lugar en ella.',
      'Ogni parola è una parola della frase, e il suo numero è il suo posto.',
    ),
    how: L(
      'Click a square and type. Click it again to turn from across to down. The word list on the right answers clues by number and by neighbour.',
      'Hacé clic en una casilla y escribí. Otro clic cambia entre horizontal y vertical. La lista de palabras de la derecha sirve para las pistas por número y por vecina.',
      "Clicca una casella e scrivi. Un altro clic passa da orizzontale a verticale. L'elenco di parole a destra serve per gli indizi con il numero e con la parola vicina.",
    ),
  },
  search: {
    name: L('Flooded grid', 'Sopa de letras', 'Griglia allagata'),
    about: L(
      'The whole phrase lies under the letters. You know each word only by its first letter and its length.',
      'Toda la frase está bajo las letras. De cada palabra solo sabés la primera letra y el largo.',
      "Tutta la frase è sotto le lettere. Di ogni parola conosci solo l'iniziale e la lunghezza.",
    ),
    how: L(
      'Drag across a word, or click its first and last letters. Words run across, down and along the diagonals.',
      'Arrastrá sobre una palabra, o hacé clic en la primera y la última letra. Van en horizontal, en vertical y en diagonal.',
      'Trascina su una parola, o clicca la prima e l’ultima lettera. Vanno in orizzontale, in verticale e in diagonale.',
    ),
  },
  anagram: {
    name: L('The last word', 'La última palabra', "L'ultima parola"),
    about: L(
      'The phrase is whole but for its last word, and the last word is what checks the rest.',
      'A la frase solo le falta la última palabra, y la última es la que verifica a las demás.',
      "Alla frase manca solo l'ultima parola, ed è l'ultima che verifica le altre.",
    ),
    how: L(
      'Type, or click the letters in order. Click a placed letter to take it back.',
      'Escribí, o hacé clic en las letras en orden. Un clic en una letra puesta la devuelve.',
      'Scrivi, o clicca le lettere in ordine. Un clic su una lettera già messa la riprende.',
    ),
  },
  cipher: {
    name: L('Intercepted note', 'Nota interceptada', 'Biglietto intercettato'),
    about: L(
      'One number stands for one letter, in the note and in the phrase under it.',
      'Cada número es una letra, en la nota y en la frase de abajo.',
      'Ogni numero è una lettera, nel biglietto e nella frase sotto.',
    ),
    how: L(
      'Click a number and type its letter. The note is an ordinary sentence without accents; the phrase is English words off the list.',
      'Hacé clic en un número y escribí su letra. La nota es una oración común sin tildes; la frase son palabras en inglés de la lista.',
      "Clicca un numero e scrivi la sua lettera. Il biglietto è una frase comune senza accenti; sotto ci sono parole inglesi dell'elenco.",
    ),
  },
  boat: {
    name: L('The boat', 'La lancha', 'La barca'),
    about: L(
      'Three words of the phrase wait at every landing. The boat has no brakes.',
      'En cada muelle esperan tres palabras de la frase. La lancha no tiene frenos.',
      'A ogni molo aspettano tre parole della frase. La barca non ha freni.',
    ),
    how: L(
      'Steer with the arrow keys. The boat slides until a roof or the edge stops it, and picks up words only where it stops.',
      'Manejá con las flechas. La lancha sigue hasta que la frena un techo o el borde, y solo junta palabras donde se detiene.',
      'Guida con le frecce. La barca scivola finché un tetto o il bordo la ferma, e raccoglie parole solo dove si ferma.',
    ),
  },
};

/** What comes with a puzzle on the line. Lalo sends his own once he is met. */
export const OFFERS = {
  ines: [
    L(
      'A form with numbered squares. Complete it in print. I certify the result, not the enjoyment.',
      'Un formulario con casillas numeradas. Complételo en imprenta. Certifico el resultado, no el disfrute.',
      'Un modulo a caselle numerate. Lo compili in stampatello. Certifico il risultato, non il divertimento.',
    ),
    L(
      'Another form. The squares are numbered, as squares should be. Black ink.',
      'Otro formulario. Las casillas están numeradas, como corresponde. Tinta negra.',
      'Un altro modulo. Le caselle sono numerate, come si deve. Inchiostro nero.',
    ),
    L(
      'A client left this unfinished. I do not keep unfinished things. Complete it or return it.',
      'Un cliente dejó esto sin terminar. No guardo cosas sin terminar. Complételo o devuélvalo.',
      "Un cliente l'ha lasciato a metà. Non conservo cose a metà. Lo completi o lo restituisca.",
    ),
  ],
  omar: [
    L(
      'A whole phrase went under and only the letters came up. Find the words. Mind the diagonals, they bite.',
      'Se hundió una frase entera y subieron solo las letras. Encontrá las palabras. Ojo con las diagonales, muerden.',
      'Una frase intera è andata a fondo e sono risalite solo le lettere. Trova le parole. Occhio alle diagonali, mordono.',
    ),
    L(
      'More letters in the filter. Same as before: words in there somewhere. Bring a towel.',
      'Más letras en el filtro. Como la otra vez: hay palabras ahí adentro. Traé toalla.',
      "Altre lettere nel filtro. Come l'altra volta: lì dentro ci sono parole. Porta un asciugamano.",
    ),
    L(
      'Drained a room. Alphabet all over the floor. Sort it, I have a pump on.',
      'Vacié un cuarto. Quedó el abecedario en el piso. Ordenalo, tengo una bomba andando.',
      'Svuotata una stanza. Alfabeto su tutto il pavimento. Sistemalo tu, ho una pompa accesa.',
    ),
  ],
  federico: [
    L(
      '…hello? The last word arrived in pieces. All the letters are there. The order was lost on the way.',
      '…¿hola? La última palabra llegó en pedazos. Las letras están todas. El orden se perdió en el camino.',
      "…pronto? L'ultima parola è arrivata a pezzi. Le lettere ci sono tutte. L'ordine si è perso per strada.",
    ),
    L(
      '…it happened again. The end of the sentence came first, in a bag. Could you put it together?',
      '…pasó de nuevo. El final de la frase llegó primero, en una bolsa. ¿Me lo arma?',
      '…è successo di nuovo. La fine della frase è arrivata prima, in un sacchetto. Me la rimette insieme?',
    ),
    L(
      '…one word is missing, and I am holding all of its letters. I have tried shaking them.',
      '…falta una palabra y tengo todas sus letras en la mano. Ya probé sacudirlas.',
      '…manca una parola e ho in mano tutte le sue lettere. Ho già provato a scuoterle.',
    ),
  ],
  soledad: [
    L(
      'Someone sent me a note in numbers. Stones are clearer. Read it for me, there is no hurry.',
      'Alguien me mandó una nota en números. Las piedras son más claras. Leémela, no hay apuro.',
      "Qualcuno mi ha mandato un biglietto in numeri. Le pietre sono più chiare. Leggimelo, non c'è fretta.",
    ),
    L(
      'Another note in numbers. Whoever writes them has time. I like that in a person.',
      'Otra nota en números. Quien las escribe tiene tiempo. Eso me gusta en una persona.',
      'Un altro biglietto in numeri. Chi li scrive ha tempo. In una persona mi piace.',
    ),
    L(
      'This was under a stone. The stone could not read it either.',
      'Esto estaba debajo de una piedra. La piedra tampoco supo leerlo.',
      'Questo era sotto una pietra. Nemmeno la pietra è riuscita a leggerlo.',
    ),
  ],
  mabel: [
    L(
      'The clinic boat has slipped its rope, dear, with our papers on it. Would you bring them in? Do sit down first.',
      'Se nos soltó la lancha de la clínica, con los papeles arriba. ¿Los trae? Siéntese primero.',
      'Si è slegata la barca della clinica, con le nostre carte sopra. Ce le riporta? Prima si sieda, però.',
    ),
    L(
      'The boat is off again. We tied it very kindly, perhaps too kindly. Would you?',
      'La lancha se soltó otra vez. La atamos con mucho cariño, quizás demasiado. ¿Nos ayuda?',
      "La barca se n'è andata di nuovo. L'avevamo legata con dolcezza, forse troppa. Ci aiuta?",
    ),
    L(
      'Our papers are out on the water, enjoying themselves. Please bring them in before supper.',
      'Nuestros papeles andan por el agua, muy contentos. Tráigalos antes de la cena, por favor.',
      "Le nostre carte sono in giro sull'acqua, contentissime. Ce le riporti prima di cena, per favore.",
    ),
  ],
  lalo: [
    L(
      'Boss, the boat has no brakes today. You steer, I grab the papers. What could go wrong.',
      'Che, hoy la lancha no tiene frenos. Vos manejás, yo agarro los papeles. Qué puede salir mal.',
      'Senti, oggi la barca è senza freni. Tu guidi, io prendo le carte. Cosa può andare storto.',
    ),
    L(
      'I found the brakes. They were in the other boat. We are in this one.',
      'Encontré los frenos. Estaban en la otra lancha. Nosotros estamos en esta.',
      "Ho trovato i freni. Erano nell'altra barca. Noi siamo in questa.",
    ),
    L(
      'Same boat, same problem, new papers. I brought sandwiches. One is wet.',
      'La misma lancha, el mismo problema, otros papeles. Traje sándwiches. Uno está mojado.',
      'Stessa barca, stesso problema, altre carte. Ho portato i panini. Uno è bagnato.',
    ),
  ],
};

/** Ordinary sentences to hide. None says anything about the case. */
export const NOTES = {
  ines: [
    L(
      'The stamp is in the second drawer. Please do not lend it to anyone before lunch.',
      'El sello está en el segundo cajón. Por favor no se lo preste a nadie antes del almuerzo.',
      'Il timbro è nel secondo cassetto. Per favore non prestarlo a nessuno prima di pranzo.',
    ),
  ],
  omar: [
    L(
      'Bring dry gloves and a long rope. The pump works again but it sings at night.',
      'Traé guantes secos y una soga larga. La bomba anda de nuevo pero canta de noche.',
      'Porta guanti asciutti e una corda lunga. La pompa funziona di nuovo ma canta di notte.',
    ),
  ],
  federico: [
    L(
      'If you hear me twice it is the echo. If you hear me once please call again.',
      'Si me escuchás dos veces es el eco. Si me escuchás una sola volvé a llamar.',
      "Se mi senti due volte è l'eco. Se mi senti una volta sola richiama per favore.",
    ),
  ],
  mabel: [
    L(
      'The kettle is on and the good cups are out. Nobody leaves before the second biscuit.',
      'La pava está en el fuego y saqué las tazas buenas. Nadie se va antes de la segunda galletita.',
      'Il bollitore è sul fuoco e ho tirato fuori le tazze buone. Nessuno va via prima del secondo biscotto.',
    ),
  ],
  soledad: [
    L(
      'I left the salt samples on your chair. They are older than the chair so sit elsewhere.',
      'Dejé las muestras de sal en tu silla. Son más viejas que la silla así que sentate en otro lado.',
      'Ho lasciato i campioni di sale sulla tua sedia. Sono più vecchi della sedia quindi siediti altrove.',
    ),
  ],
  lalo: [
    L(
      'I fixed the bicycle with a spoon. Do not ask which spoon and do not eat the soup.',
      'Arreglé la bicicleta con una cuchara. No preguntes qué cuchara y no tomes la sopa.',
      'Ho riparato la bicicletta con un cucchiaio. Non chiedere quale cucchiaio e non mangiare la zuppa.',
    ),
  ],
};
const WRITERS = Object.keys(NOTES);

export const CLUES = {
  after: L(
    'right after “{word}” in the list',
    'justo después de “{word}” en la lista',
    'subito dopo “{word}” nell’elenco',
  ),
  index: L(
    'number {a} + {b} in the list',
    'número {a} + {b} de la lista',
    'numero {a} + {b} dell’elenco',
  ),
  start: L(
    'begins with {letters}, {length} letters',
    'empieza con {letters}, {length} letras',
    'comincia con {letters}, {length} lettere',
  ),
};

const SENDERS = {
  crossword: 'ines',
  search: 'omar',
  anagram: 'federico',
  cipher: 'soledad',
  boat: 'mabel',
};

const object = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};
const whole = (value) => (Number.isInteger(value) && value >= 0 ? value : 0);

/** Where a puzzle is kept: the day's, a client's, or one of the player's own. */
const SLOTS = ['daily', 'offer', ...KINDS.map((kind) => `free:${kind}`)];

function readGame(value) {
  const game = object(value);
  if (!KINDS.includes(game.kind) || !COUNTS.includes(game.count)) return null;
  if (!/^[a-z0-9-]{1,40}$/.test(game.seed ?? '')) return null;
  return {
    kind: game.kind,
    count: game.count,
    seed: game.seed,
    who: PEOPLE[game.who] ? game.who : SENDERS[game.kind],
    said: OFFERS[game.who]?.[game.said] ? game.said : 0,
    lang: ['en', 'es', 'it'].includes(game.lang) ? game.lang : null,
    input: object(game.input),
    hints: whole(game.hints),
    done: game.done === true,
  };
}

function readState() {
  let saved = {};
  try {
    saved = object(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    // A save that is not JSON is no save.
  }
  const games = {};
  for (const slot of SLOTS) {
    const game = readGame(object(saved.games)[slot]);
    if (game) games[slot] = game;
  }
  return {
    games,
    solved: Object.fromEntries(
      KINDS.map((kind) => [kind, whole(object(saved.solved)[kind])]),
    ),
    favours: Math.min(POCKET, whole(saved.favours)),
    sent: Number.isInteger(saved.sent) ? saved.sent : null,
    turn: whole(saved.turn),
  };
}

const token = () => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return `n${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
};

const dayOf = (now) =>
  Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);

export class Arcade {
  constructor() {
    this.state = readState();
    this.made = new Map();
  }

  save() {
    localStorage.setItem(KEY, JSON.stringify(this.state));
  }

  // ---- which puzzle ---------------------------------------------------------

  board(game) {
    const key = [game.kind, game.count, game.seed, game.lang, game.who].join();
    if (!this.made.has(key)) {
      if (this.made.size > 8) this.made.clear();
      const note = NOTES[game.who] || NOTES[WRITERS[0]];
      this.made.set(
        key,
        makeGame(
          game.kind,
          game.count,
          game.seed,
          pick(note[0], game.lang || 'en'),
        ),
      );
    }
    return this.made.get(key);
  }

  fresh(kind, count, seed, who) {
    return { kind, count, seed, who, lang: null, input: {}, hints: 0, done: false };
  }

  /** The puzzle of the day: the same for everybody until midnight. */
  daily(now = new Date()) {
    const day = dayOf(now);
    const seed = `d${day}`;
    const kept = this.state.games.daily;
    if (kept?.seed === seed) return kept;
    const kind = KINDS[day % KINDS.length];
    const count = COUNTS[Math.floor(day / KINDS.length) % 3];
    return this.fresh(kind, count, seed, WRITERS[day % WRITERS.length]);
  }

  /** Open a slot, dealing a new puzzle into it when asked or when it is empty. */
  start(slot, count, lang, { again = false, now = new Date() } = {}) {
    if (!SLOTS.includes(slot)) return null;
    const { games } = this.state;
    if (slot === 'daily') games.daily = this.daily(now);
    else if (slot !== 'offer' && (again || !games[slot])) {
      const mine = slot.slice(5);
      games[slot] = this.fresh(
        mine,
        COUNTS.includes(count) ? count : COUNTS[0],
        token(),
        mine === 'cipher'
          ? WRITERS[this.state.turn % WRITERS.length]
          : SENDERS[mine],
      );
      this.state.turn += 1;
    }
    const game = games[slot];
    if (!game) return null;
    // A note is written in one language, and stays in it.
    if (game.kind === 'cipher' && !game.lang) game.lang = lang;
    this.save();
    return this.view(slot, lang);
  }

  /** A client's turn to send one. Answers the beat that brings it, or null. */
  send(height, met) {
    if (this.state.sent === null) {
      this.state.sent = height;
      this.save();
      return null;
    }
    const { offer } = this.state.games;
    const since = height - this.state.sent;
    if (since < (offer && !offer.done ? STALE : EVERY)) return null;
    const kind = KINDS[this.state.turn % KINDS.length];
    const count = COUNTS[Math.floor(this.state.turn / KINDS.length) % 3];
    const who = kind === 'boat' && met ? 'lalo' : SENDERS[kind];
    const seed = token();
    // Each asks in new words, until they have used all of theirs.
    const said =
      Math.floor(this.state.turn / KINDS.length) % OFFERS[who].length;
    this.state.turn += 1;
    this.state.sent = height;
    this.state.games.offer = { ...this.fresh(kind, count, seed, who), said };
    this.save();
    return { kind: 'client', who, key: `game:${kind}:${seed}:${said}` };
  }

  /** Where the puzzle a message brought stands now. */
  offered(seed) {
    const { offer } = this.state.games;
    if (offer?.seed !== seed) return 'gone';
    return offer.done ? 'done' : 'open';
  }

  // ---- favours --------------------------------------------------------------

  spend() {
    if (!this.state.favours) return false;
    this.state.favours -= 1;
    this.save();
    return true;
  }

  // ---- playing --------------------------------------------------------------

  /** One move. What only this move shows (wrong squares) is not kept. */
  play(slot, action, value, lang) {
    const game = this.state.games[slot];
    if (!game) return null;
    let flash = {};
    if (!game.done) {
      const board = this.board(game);
      flash = MOVES[game.kind](game, board, action, value) || {};
      if (SOLVED[game.kind](game, board)) this.finish(slot, game);
      this.save();
    }
    return this.view(slot, lang, flash);
  }

  finish(slot, game) {
    game.done = true;
    // The letters are the phrase; the board draws itself from the seed.
    if (game.input.letters) game.input = {};
    this.state.solved[game.kind] += 1;
    if (!slot.startsWith('free:'))
      this.state.favours = Math.min(POCKET, this.state.favours + 1);
  }

  view(slot, lang, flash = {}) {
    const game = this.state.games[slot];
    const board = this.board(game);
    const shown = VIEWS[game.kind](game, board, flash, lang);
    return {
      slot,
      kind: game.kind,
      count: game.count,
      name: pick(GAMES[game.kind].name, lang),
      about: pick(GAMES[game.kind].about, lang),
      how: pick(GAMES[game.kind].how, lang),
      who: slot === 'offer' || game.kind === 'cipher' ? game.who : null,
      person:
        slot === 'offer' || game.kind === 'cipher'
          ? pick(PEOPLE[game.who].name, lang)
          : null,
      done: game.done,
      hints: game.hints,
      earns: !slot.startsWith('free:'),
      words: board.words.map((word, i) =>
        game.done || shown.known(i) ? word : (shown.written?.(i) ?? null),
      ),
      crossword: null,
      search: null,
      anagram: null,
      cipher: null,
      boat: null,
      [game.kind]: shown.board,
    };
  }

  lobby(lang, now = new Date()) {
    const card = (slot, game) => ({
      slot,
      kind: game.kind,
      count: game.count,
      name: pick(GAMES[game.kind].name, lang),
      who: slot === 'offer' || game.kind === 'cipher' ? game.who : null,
      person: pick(PEOPLE[game.who].name, lang),
      line: slot === 'offer' ? pick(OFFERS[game.who][game.said ?? 0], lang) : null,
      started: Object.keys(game.input).length > 0,
      done: game.done,
    });
    const { games } = this.state;
    return {
      daily: card('daily', this.daily(now)),
      offer: games.offer ? card('offer', games.offer) : null,
      kinds: KINDS.map((kind) => ({
        kind,
        name: pick(GAMES[kind].name, lang),
        about: pick(GAMES[kind].about, lang),
        solved: this.state.solved[kind],
        open:
          games[`free:${kind}`] && !games[`free:${kind}`].done
            ? games[`free:${kind}`].count
            : null,
      })),
      favours: this.state.favours,
      pocket: POCKET,
    };
  }
}

// ---- the rules of each: a move, the end, and what is drawn --------------------

const ink = (game) => object(game.input.letters);
const list = (value) => (Array.isArray(value) ? value : []);
const letterOf = (value) => {
  const letter = String(value ?? '').toLowerCase();
  return /^[a-z]$/.test(letter) ? letter : null;
};

const MOVES = {
  crossword(game, board, action, value) {
    const { cell, letter } = object(value);
    const shown = list(game.input.shown);
    if (action === 'check') {
      return {
        wrong: Object.entries(ink(game))
          .filter(([at, mark]) => board.letters[at] !== mark)
          .map(([at]) => Number(at)),
      };
    }
    if (!board.letters[cell] || shown.includes(cell)) return null;
    const letters = { ...ink(game) };
    if (action === 'put') {
      const mark = letterOf(letter);
      if (mark) letters[cell] = mark;
      else delete letters[cell];
    }
    if (action === 'hint') {
      letters[cell] = board.letters[cell];
      game.input.shown = [...shown, cell];
      game.hints += 1;
    }
    game.input.letters = letters;
    return null;
  },

  search(game, board, action, value) {
    const found = list(game.input.found);
    if (action === 'hint') {
      // First where a word begins, then all of it, then another word.
      const shown = object(game.input.shown);
      const left = board.spots
        .map((cells, n) => ({ cells, n, step: whole(shown[n]) }))
        .filter(({ n }) => !found.some((f) => f.n === n));
      const next = left.find(({ step }) => step < 2) ?? left[0];
      if (!next) return null;
      const { cells, n, step } = next;
      if (step === 2) return { lit: [cells[0], cells.at(-1)] };
      game.input.shown = { ...shown, [n]: step + 1 };
      game.hints += 1;
      return { lit: step ? [cells[0], cells.at(-1)] : [cells[0]] };
    }
    if (action !== 'pick') return null;
    const cells = lineOf(board.side, value?.from, value?.to);
    const said = cells.map((cell) => board.letters[cell]).join('');
    const back = [...said].reverse().join('');
    const n = board.words.findIndex((word) => word === said || word === back);
    if (n < 0 || found.some((f) => f.n === n)) return null;
    game.input.found = [...found, { n, cells }];
    return { got: n };
  },

  anagram(game, board, action, value) {
    const word = board.word;
    let placed = list(game.input.placed);
    // Letters a hint has put down stay down.
    const locked = whole(game.input.locked);
    if (action === 'put' && Number.isInteger(value) && board.bank[value]) {
      if (!placed.includes(value) && placed.length < word.length)
        placed = [...placed, value];
    }
    if (action === 'type') {
      const at = board.bank.findIndex(
        (letter, i) => letter === letterOf(value) && !placed.includes(i),
      );
      if (at >= 0) placed = [...placed, at];
    }
    if (action === 'back' && placed.length > locked) placed = placed.slice(0, -1);
    if (action === 'take' && Number.isInteger(value) && value >= locked)
      placed = placed.filter((_, i) => i !== value);
    if (action === 'clear') placed = placed.slice(0, locked);
    if (action === 'hint' && locked < word.length) {
      const kept = placed.slice(0, locked);
      const at = board.bank.findIndex(
        (letter, i) => letter === word[locked] && !kept.includes(i),
      );
      placed = [...kept, at];
      game.input.locked = locked + 1;
      game.hints += 1;
    }
    game.input.placed = placed;
    const full = placed.length === word.length;
    return { wrong: full && placed.map((i) => board.bank[i]).join('') !== word };
  },

  cipher(game, board, action, value) {
    const letters = { ...ink(game) };
    const shown = list(game.input.shown);
    const fixed = (code) => board.given.includes(code) || shown.includes(code);
    if (action === 'check') {
      return {
        wrong: Object.entries(letters)
          .filter(([code, letter]) => board.letters[code] !== letter)
          .map(([code]) => Number(code)),
      };
    }
    const code = object(value).code;
    if (!board.letters[code] || fixed(code)) return null;
    if (action === 'put') {
      const mark = letterOf(value.letter);
      const taken = [...board.given, ...shown].some((c) => board.letters[c] === mark);
      if (taken) return null;
      // One letter, one number: writing it again moves it.
      for (const [other, letter] of Object.entries(letters))
        if (letter === mark) delete letters[other];
      if (mark) letters[code] = mark;
      else delete letters[code];
    }
    if (action === 'hint') {
      for (const [other, letter] of Object.entries(letters))
        if (letter === board.letters[code]) delete letters[other];
      letters[code] = board.letters[code];
      game.input.shown = [...shown, code];
      game.hints += 1;
    }
    game.input.letters = letters;
    return null;
  },

  boat(game, board, action, value) {
    const path = list(game.input.path);
    const trip = voyage(board, path);
    if (action === 'go' && HEADINGS[value]) {
      if (slide(board.roofs, trip.at, value) !== trip.at)
        game.input.path = [...path, value];
    }
    if (action === 'back') game.input.path = path.slice(0, -1);
    if (action === 'clear') game.input.path = [];
    if (action === 'hint') {
      const way = route(board, trip.at, trip.left);
      game.hints += 1;
      return { heading: way?.[0] ?? null };
    }
    return null;
  },
};

function voyage(board, path) {
  let at = board.start;
  const left = new Set(board.stops);
  for (const heading of path) {
    if (!HEADINGS[heading]) continue;
    at = slide(board.roofs, at, heading);
    left.delete(at);
  }
  return { at, left: [...left] };
}

const SOLVED = {
  crossword: (game, board) =>
    Object.entries(board.letters).every(([at, mark]) => ink(game)[at] === mark),
  search: (game, board) => list(game.input.found).length === board.words.length,
  anagram: (game, board) =>
    list(game.input.placed)
      .map((i) => board.bank[i])
      .join('') === board.word,
  cipher: (game, board) =>
    Object.entries(board.letters).every(
      ([code, letter]) =>
        board.given.includes(Number(code)) || ink(game)[code] === letter,
    ),
  boat: (game, board) =>
    voyage(board, list(game.input.path)).left.length === 0,
};

const VIEWS = {
  crossword(game, board, flash, lang) {
    const letters = game.done ? board.letters : ink(game);
    const starts = {};
    for (const { n, cells } of board.entries)
      starts[cells[0]] = [...(starts[cells[0]] || []), n + 1];
    const complete = (entry) => entry.cells.every((cell) => letters[cell]);
    return {
      known: () => false,
      // What the player wrote, right or wrong: only a check says which.
      written: (n) => {
        const entry = board.entries.find((one) => one.n === n);
        return complete(entry)
          ? entry.cells.map((cell) => letters[cell]).join('')
          : null;
      },
      board: {
        width: board.width,
        height: board.height,
        cells: Object.keys(board.letters).map((at) => ({
          at: Number(at),
          number: starts[at]?.join('·') ?? null,
          letter: letters[at] ?? null,
          shown: list(game.input.shown).includes(Number(at)),
          wrong: (flash.wrong || []).includes(Number(at)),
        })),
        entries: board.entries.map((entry) => {
          const clue = board.clues[entry.n];
          return {
            number: entry.n + 1,
            down: entry.down,
            cells: entry.cells,
            clue: fill(pick(CLUES[clue.type], lang), {
              ...clue,
              letters: clue.letters?.toUpperCase(),
            }),
            full: complete(entry),
          };
        }),
      },
    };
  },

  search(game, board, flash) {
    const found = game.done
      ? board.spots.map((cells, n) => ({ n, cells }))
      : list(game.input.found);
    return {
      known: (n) => found.some((f) => f.n === n),
      board: {
        side: board.side,
        letters: board.letters,
        found: found.map(({ n, cells }) => ({ number: n + 1, cells })),
        clues: board.words.map((word) => ({ first: word[0], length: word.length })),
        lit: flash.lit ?? [],
      },
    };
  },

  anagram(game, board, flash) {
    const placed = list(game.input.placed);
    return {
      known: (n) => n < board.words.length - 1,
      board: {
        bank: board.bank,
        placed,
        locked: whole(game.input.locked),
        length: board.word.length,
        fits: board.fits,
        wrong: flash.wrong === true,
      },
    };
  },

  cipher(game, board, flash) {
    const letters = game.done ? board.letters : ink(game);
    const read = (code) =>
      game.done || board.given.includes(code) ? board.letters[code] : letters[code];
    return {
      known: () => false,
      board: {
        note: board.note,
        phrase: board.phrase,
        codes: Object.keys(board.letters).map((key) => {
          const code = Number(key);
          return {
            code,
            letter: read(code) ?? null,
            fixed:
              board.given.includes(code) || list(game.input.shown).includes(code),
            wrong: (flash.wrong || []).includes(code),
          };
        }),
      },
    };
  },

  boat(game, board, flash) {
    const path = list(game.input.path);
    const trip = voyage(board, path);
    const left = game.done ? [] : trip.left;
    return {
      known: (n) => !left.includes(board.stops[Math.floor(n / 3)]),
      board: {
        side: BOAT_SIDE,
        at: trip.at,
        roofs: [...board.roofs],
        stops: board.stops.map((cell, i) => ({
          cell,
          first: i * 3 + 1,
          done: !left.includes(cell),
        })),
        moves: path.length,
        par: board.par,
        heading: flash.heading ?? null,
      },
    };
  },
};

/** For the checks: whether the clues alone lead to this one phrase. */
export function solveByClues(board) {
  const options = board.clues.map(candidates);
  const known = new Map();
  for (let pass = 0; pass <= options.length; pass++) {
    board.entries.forEach(({ n, cells }) => {
      options[n] = options[n].filter((word) =>
        cells.every((cell, i) => !known.has(cell) || known.get(cell) === word[i]),
      );
      if (options[n].length === 1)
        cells.forEach((cell, i) => known.set(cell, options[n][0][i]));
    });
  }
  return options.every((left) => left.length === 1 && WORD_INDEX.has(left[0]))
    ? options.map(([word]) => word)
    : null;
}
