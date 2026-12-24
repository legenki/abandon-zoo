// Cases that are walked on the map.
//
// A word's place on the list is an address: 8 districts of 16 streets of 16
// windows. A trail gives a phrase as twelve stops. Some name the window, some
// only the street or the district, and the last is settled by the phrase
// itself: with eleven words in place exactly one window in sixteen passes the
// checksum, on any street.
//
// The clues stand here and the answers do not. What a stop comes to is read
// from the contract's own clue, which gives it as a row and a column, so a
// trail can never disagree with the case it belongs to. Nothing here tells the
// player whether a word is right: only the last window does.

import { caseById, caseState, pick } from '../../../docs/js/core.js';
import { chainTip, errandOut } from '../../../docs/js/story.js';
import { WORDLIST } from '../../../docs/js/wordlist.js';
import { deliver } from './beats.js';
import { count, fill } from './voices.js';

const M = (en, es, it) => ({ en, es, it });
const PLACE = new Map(WORDLIST.map((word, i) => [word, i]));
const BLOCK_MS = 10 * 60 * 1000;
//: Lalo asks one street, and that takes one block.
const ASK_BLOCKS = 1;
const DOORS = 16;
//: How many of them he can cross out: half.
const CROSSED = 8;
const STOPS = 12;

/**
 * `at` is what the clue gives away: a district, then a street, then a window.
 * `ending` is what the way led to, told once the last window is lit, and
 * `thanks` is the client's word on it, in place of the usual one.
 */
export const TRAILS = {
  73: {
    evidence: M(
      [
        'EXHIBIT: a porter’s delivery sheet. One coffee machine, one hand truck, twelve stops.',
        'At every stop somebody left a word behind a window. The sheet says which one, until it got wet.',
      ],
      [
        'PRUEBA: la hoja de reparto de un changarín. Una máquina de café, una carretilla, doce paradas.',
        'En cada parada alguien dejó una palabra detrás de una ventana. La hoja dice cuál, hasta que se mojó.',
      ],
      [
        'REPERTO: il foglio di consegna di un facchino. Una macchina del caffè, un carrello, dodici fermate.',
        'A ogni fermata qualcuno ha lasciato una parola dietro una finestra. Il foglio dice quale, finché non si è bagnato.',
      ],
    ),
    hint: M(
      'The windows of a street stand in the order of the dictionary. Knock on two of them and you know roughly where the others are.',
      'Las ventanas de una calle siguen el orden del diccionario. Golpeá en dos y ya sabés más o menos dónde están las demás.',
      'Le finestre di una strada seguono l’ordine del dizionario. Bussa a due e sai più o meno dove sono le altre.',
    ),
    ending: M(
      [
        'Twelfth door. They had the machine plugged in before I could put it down.',
        'Everybody took it apart looking for the key. The key was the order I knocked in.',
        'I left them the hand truck too. It had stopped squeaking, and I missed the company.',
      ],
      [
        'Puerta doce. Enchufaron la máquina antes de que la apoyara.',
        'Todos la desarmaron buscando la llave. La llave era el orden en que golpeé.',
        'Les dejé también la carretilla. Ya no chillaba, y se extrañaba la compañía.',
      ],
      [
        'Dodicesima porta. Hanno attaccato la spina prima che posassi la macchina.',
        'Tutti l’hanno smontata cercando la chiave. La chiave era l’ordine in cui ho bussato.',
        'Gli ho lasciato anche il carrello. Non cigolava più, e mi mancava la compagnia.',
      ],
    ),
    thanks: M(
      'Key is up. They can keep the machine. Nobody dives for coffee.',
      'La llave salió a flote. La máquina, que se la queden. Por un café no bucea nadie.',
      'La chiave è a galla. La macchina se la tengano. Per un caffè non si immerge nessuno.',
    ),
    stops: [
      {
        at: [1, 13, 1],
        text: M(
          'First stop. They did not ask for coffee. They insisted.',
          'Primera parada. No pidieron café. Lo exigieron.',
          'Prima fermata. Non hanno chiesto un caffè. L’hanno preteso.',
        ),
      },
      {
        at: [0, 1],
        text: M(
          'He wept when I put the machine down. Then he bowed.',
          'Lloró cuando apoyé la máquina. Después saludó al público.',
          'Ha pianto quando ho posato la macchina. Poi ha fatto l’inchino.',
        ),
      },
      {
        at: [4, 12],
        text: M(
          'The hand truck squeaked all the way to this door. After it, not once.',
          'La carretilla chilló hasta esta puerta. Después, ni una vez.',
          'Il carrello ha cigolato fino a questa porta. Dopo, mai più.',
        ),
      },
      {
        at: [4, 1],
        text: M(
          'She had everything written down, one thing under another. I was number nine.',
          'Tenía todo anotado, una cosa debajo de la otra. Yo era el número nueve.',
          'Aveva scritto tutto, una cosa sotto l’altra. Io ero il numero nove.',
        ),
      },
      {
        at: [3],
        text: M(
          'The street has the name of the longest, thinnest country there is. Something in the yard had just laid an egg and wanted it known.',
          'La calle lleva el nombre del país más largo y más flaco que hay. En el patio alguien acababa de poner un huevo y quería que se supiera.',
          'La via porta il nome del paese più lungo e più stretto che ci sia. In cortile qualcuno aveva appena fatto l’uovo e voleva che si sapesse.',
        ),
      },
      {
        at: [5, 6],
        text: M(
          'A schoolboy opened and stared at me. The word for him is also the dark part of his eye.',
          'Abrió un alumno y se quedó mirándome. En inglés, él y lo negro del ojo son la misma palabra.',
          'Ha aperto uno scolaro e mi ha fissato. In inglese lui e il nero dell’occhio sono la stessa parola.',
        ),
      },
      {
        at: [5],
        text: M(
          'The street is named after a combat. It smelt of Sunday: meat, the oven, the good plates.',
          'La calle lleva el nombre de un combate. Olía a domingo: carne, horno, los platos buenos.',
          'La via porta il nome di un combattimento. C’era odore di domenica: carne, forno, i piatti buoni.',
        ),
      },
      {
        at: [5, 11],
        text: M(
          'CLOSED, said the card. And under it, what they would do on Monday.',
          'CERRADO, decía el cartel. Y abajo, lo que iban a hacer el lunes.',
          'CHIUSO, diceva il cartello. E sotto, quello che avrebbero fatto lunedì.',
        ),
      },
      {
        at: [2, 8],
        text: M(
          'I told him what the machine had cost. His wife caught him before the floor did.',
          'Le dije cuánto había costado la máquina. La mujer lo atajó antes que el piso.',
          'Gli ho detto quanto era costata la macchina. La moglie l’ha preso prima del pavimento.',
        ),
      },
      {
        at: [6],
        text: M(
          'The shortest street in the district. Four sides, all the same. The other kind has pigeons and a statue.',
          'La calle más corta del barrio. Cuatro lados iguales. En inglés, la que tiene palomas y estatua se llama igual.',
          'La via più corta del quartiere. Quattro lati uguali. In inglese quella con i piccioni e la statua si chiama allo stesso modo.',
        ),
      },
      {
        at: [3],
        text: M(
          'Between Adolfo Alsina and Avenida Belgrano. The whole world stood on the desk. He spun it to show me how far I still had to go.',
          'Entre Adolfo Alsina y Avenida Belgrano. El mundo entero estaba sobre el escritorio. Lo hizo girar para mostrarme cuánto me faltaba.',
          'Tra Adolfo Alsina e Avenida Belgrano. Il mondo intero stava sulla scrivania. L’ha fatto girare per mostrarmi quanta strada mancava.',
        ),
      },
      {
        at: [2, 13],
        text: M(
          'Last stop, by the water. The sheet got wet here. One line can still be read: “Never back. The other way.” Knock where it fits and the light goes on.',
          'Última parada, junto al agua. Acá se mojó la hoja. Se lee una sola línea: «Para atrás, nunca. Para el otro lado.» Golpeá donde encaje y se prende la luz.',
          'Ultima fermata, vicino all’acqua. Qui il foglio si è bagnato. Si legge una riga sola: «Indietro mai. Dall’altra parte.» Bussa dove combacia e si accende la luce.',
        ),
      },
    ],
  },
};

const LALO = {
  out: M(
    'The coffee machine people? I’ll ask the doormen. Everybody talks to a man who drips.',
    '¿Los de la máquina de café? Les pregunto a los porteros. Con uno que chorrea habla todo el mundo.',
    'Quelli della macchina del caffè? Chiedo ai portinai. Con uno che gocciola parlano tutti.',
  ),
  ok: M(
    '“{name}”, stop {n}. Eight doors on that street never saw a coffee machine. I crossed them out.',
    '«{name}», parada {n}. Ocho puertas de esa calle nunca vieron una máquina de café. Te las taché.',
    '«{name}», fermata {n}. Otto porte di quella via non hanno mai visto una macchina del caffè. Te le ho cancellate.',
  ),
  no: M(
    '“{name}”, stop {n}. Wrong street. Nobody there saw a coffee machine, and they would remember.',
    '«{name}», parada {n}. Esa calle no es. Nadie vio una máquina de café, y se acordarían.',
    '«{name}», fermata {n}. Via sbagliata. Nessuno ha visto una macchina del caffè, e se ne ricorderebbero.',
  ),
  busy: M(
    'Lalo is asking on another street for you. He has the one bicycle.',
    'Lalo está preguntando en otra calle. La bicicleta es una sola.',
    'Lalo sta chiedendo in un’altra via per te. La bicicletta è una sola.',
  ),
  what: M(
    '“{name}”, stop {n}',
    '«{name}», parada {n}',
    '«{name}», fermata {n}',
  ),
};

/** Where each stop really is, off the rows and columns of the case's own clue. */
export function answers(caseFile) {
  const out = [];
  for (const line of pick(caseFile.clues, 'en') || []) {
    const match = line.match(/^\s*(\d+)\. row (\d+), column (\d+)$/);
    if (match) out.push((Number(match[2]) - 1) * DOORS + Number(match[3]) - 1);
  }
  return out;
}

/**
 * The windows Lalo rules out: the same eight every time, in an order that has
 * nothing to do with where the answer is.
 */
export function crossedOut(id, stop, answer) {
  const order = Array.from({ length: DOORS }, (_, door) => door).sort(
    (a, b) => mix(id, stop, a) - mix(id, stop, b),
  );
  return order
    .filter((door) => door !== answer % DOORS)
    .slice(0, CROSSED)
    .map((door) => (answer >> 4) * DOORS + door)
    .sort((a, b) => a - b);
}

function mix(id, stop, door) {
  let x = Math.imul(id * 4096 + stop * 64 + door + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  return (x ^ (x >>> 13)) >>> 0;
}

const whole = (value, limit) =>
  Number.isInteger(value) && value >= 0 && value < limit;

/** A hand-edited save is a fresh one, as everywhere else in the game. */
export function readTrails(value) {
  const saved = value && typeof value === 'object' ? value : {};
  const doors = {};
  const asked = {};
  for (const id of Object.keys(TRAILS)) {
    const opened = saved.doors?.[id];
    if (Array.isArray(opened)) {
      doors[id] = [...new Set(opened)].filter((n) => whole(n, WORDLIST.length));
    }
    const streets = saved.asked?.[id];
    if (Array.isArray(streets)) {
      asked[id] = streets.filter(
        (entry) => whole(entry?.stop, STOPS) && whole(entry?.street, 128),
      );
    }
  }
  const { scout } = saved;
  return {
    on: TRAILS[saved.on] ? Number(saved.on) : null,
    doors,
    asked,
    scout:
      TRAILS[scout?.id] &&
      whole(scout.stop, STOPS) &&
      whole(scout.street, 128) &&
      Number.isFinite(scout.at)
        ? {
            id: Number(scout.id),
            stop: scout.stop,
            street: scout.street,
            height: Number.isInteger(scout.height) ? scout.height : null,
            at: scout.at,
          }
        : null,
  };
}

export class Trails {
  constructor(play) {
    this.play = play;
  }

  get state() {
    return this.play.state.trails;
  }

  has(id) {
    return Boolean(TRAILS[id]);
  }

  /** The trail being walked, or null: its case may have been closed since. */
  current() {
    const { on } = this.state;
    return on !== null && this.standing(on) ? on : null;
  }

  /** Open to be walked. The board may not have been read yet. */
  standing(id) {
    const caseFile = caseById(id);
    return Boolean(
      caseFile && caseState(caseFile, this.play.progress) === 'open',
    );
  }

  /** The trails the map can offer, each with the client it is for. */
  offers(lang) {
    return Object.keys(TRAILS)
      .map(Number)
      .filter((id) => this.standing(id))
      .map((id) => ({
        id,
        codename: pick(caseById(id).codename, lang),
        client: caseById(id).client,
        brief: (pick(caseById(id).brief, lang) || []).at(-1) ?? '',
      }));
  }

  /** What the client says of a walk that is over: `null` for any other case. */
  thanks(id, lang) {
    const trail = TRAILS[id];
    return trail ? pick(trail.thanks, lang) : null;
  }

  /** What the way led to. Only the last window tells it. */
  ending(id, lang) {
    return pick(TRAILS[id].ending, lang);
  }

  walk(id) {
    this.state.on = id === null ? null : Number(id);
    this.play.save();
  }

  /** A closed or dropped case leaves nothing on the map. */
  forget(id) {
    const key = Number(id);
    if (!TRAILS[key]) return;
    delete this.state.doors[key];
    delete this.state.asked[key];
    if (this.state.on === key) this.state.on = null;
    if (this.state.scout?.id === key) this.state.scout = null;
    this.play.save();
  }

  // ---- windows --------------------------------------------------------------

  /** The eleven words before the last, or null while one is missing. */
  eleven(id) {
    const words = this.play.draft(id).slice(0, STOPS - 1);
    return words.every((word) => PLACE.has(word)) ? words : null;
  }

  /** Knock: the window gives its word, whatever it is worth. */
  open(id, place) {
    const opened = this.state.doors[id] || [];
    if (!opened.includes(place)) {
      this.state.doors[id] = [...opened, place];
      this.play.save();
    }
    return WORDLIST[place];
  }

  /** Whether the clue itself names this window. */
  named(id, stop, place) {
    const [district, street, door] = TRAILS[id].stops[stop].at;
    return (
      door !== undefined && place === (district << 8) + (street << 4) + door
    );
  }

  /** Write the word behind a window into the case; null takes it out again. */
  put(id, stop, place) {
    const words = [...this.play.draft(id)];
    words[stop] = place === null ? '' : WORDLIST[place];
    this.play.setDraft(Number(id), words);
  }

  // ---- Lalo -----------------------------------------------------------------

  asked(id, stop) {
    return (this.state.asked[id] || []).filter((entry) => entry.stop === stop);
  }

  /** One bicycle: not while an errand has it, nor another street. */
  free() {
    return !this.state.scout && !errandOut(this.play.progress);
  }

  ask(id, stop, street, { height = chainTip(), now = Date.now() } = {}) {
    if (!this.free()) return false;
    if (this.asked(id, stop).some((entry) => entry.street === street)) {
      return false;
    }
    this.state.scout = {
      id: Number(id),
      stop,
      street,
      height: height === null ? null : height + ASK_BLOCKS,
      at: now + ASK_BLOCKS * BLOCK_MS,
    };
    this.play.save();
    return true;
  }

  /** Blocks until he is back, or null when no street has been asked. */
  left(height = chainTip()) {
    const { scout } = this.state;
    if (!scout) return null;
    return height !== null && scout.height !== null
      ? Math.max(0, scout.height - height)
      : ASK_BLOCKS;
  }

  hurry(blocks) {
    const { scout } = this.state;
    if (!scout) return false;
    if (scout.height !== null) scout.height -= blocks;
    scout.at -= blocks * BLOCK_MS;
    this.play.save();
    return true;
  }

  /**
   * Lalo, if his block is up: what he found, as a message from him. An errand
   * begun in the terminal meanwhile goes first; he has the one bicycle.
   */
  collect({ height = chainTip(), now = Date.now(), read = false } = {}) {
    const { scout } = this.state;
    if (!scout || errandOut(this.play.progress)) return null;
    const due =
      height !== null && scout.height !== null
        ? height >= scout.height
        : now >= scout.at;
    if (!due) return null;
    const { id, stop, street } = scout;
    // The clock starts before the board is read; he can wait on the stairs.
    if (!caseById(id)) return null;
    this.state.scout = null;
    this.state.asked[id] = [...(this.state.asked[id] || []), { stop, street }];
    const right = answers(caseById(id))[stop] >> 4 === street;
    const beat = deliver(
      this.play.state.beats,
      {
        kind: 'errand',
        who: 'lalo',
        key: `scout:${id}:${stop}:${right ? 'ok' : 'no'}`,
      },
      { height, read },
    );
    this.play.save();
    return beat;
  }

  naming(id, stop, lang) {
    return { name: pick(caseById(id).codename, lang), n: stop + 1 };
  }

  /** What Lalo said about a street, by the key his message was kept under. */
  said(key, lang) {
    const [, id, stop, verdict] = key.split(':');
    if (!TRAILS[id] || !LALO[verdict] || !caseById(id)) return [];
    return [
      fill(
        pick(LALO[verdict], lang),
        this.naming(Number(id), Number(stop), lang),
      ),
    ];
  }

  line(name, lang) {
    return pick(LALO[name], lang);
  }

  /** What he is out for, in the words the desk uses for an errand. */
  what(lang) {
    const { scout } = this.state;
    return scout && caseById(scout.id)
      ? fill(pick(LALO.what, lang), this.naming(scout.id, scout.stop, lang))
      : null;
  }

  // ---- what the map draws ---------------------------------------------------

  /** `dark(place)` says a window fails the checksum behind the eleven words. */
  view(id, lang, dark) {
    const trail = TRAILS[id];
    if (!trail) return null;
    const caseFile = caseById(id);
    if (!caseFile) return null;
    const right = answers(caseFile);
    const words = this.play.draft(id);
    const opened = this.state.doors[id] || [];
    const ready = this.eleven(id) !== null;
    const { scout } = this.state;
    const left = this.left();
    return {
      id: Number(id),
      codename: pick(caseFile.codename, lang),
      state: caseState(caseFile, this.play.progress),
      // How it began: the client's last word and the sheet itself.
      brief: [
        ...(pick(caseFile.brief, lang) || []).slice(-1),
        ...pick(trail.evidence, lang),
      ],
      ready,
      stops: trail.stops.map((stop, n) => {
        const asked = this.asked(id, n);
        const last = n === STOPS - 1;
        return {
          district: stop.at[0],
          street: stop.at[1] ?? null,
          house: stop.at[2] ?? null,
          text: pick(stop.text, lang),
          last,
          place: last ? null : (PLACE.get(words[n]) ?? null),
          crossed: asked.some((entry) => entry.street === right[n] >> 4)
            ? crossedOut(id, n, right[n])
            : [],
          asked: asked.map((entry) => entry.street),
          wrong: asked
            .map((entry) => entry.street)
            .filter((street) => street !== right[n] >> 4),
        };
      }),
      doors: opened.map((place) => ({ place, word: WORDLIST[place] })),
      dark: ready ? opened.filter((place) => dark(place)) : [],
      free: this.free(),
      scout: scout
        ? {
            here: scout.id === Number(id),
            stop: scout.stop,
            street: scout.street,
            inBlocks: count('block', left, lang),
          }
        : null,
      hurry: this.play.arcade.state.favours > 0,
    };
  }
}
