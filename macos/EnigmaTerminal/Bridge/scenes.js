// The Mac app's own scenes: a question in the player's words, a finding in a
// sentence, the trainee, the doorman, "previously" and the night radio.
//
// The on-device model, where there is one, chooses from lists this file makes
// and never writes a line. Everything read on screen is below, in the three
// languages the Mac app speaks. Nothing here is a clue, a date or a verdict.

import { count, fill } from './voices.js';

export { fill };

const M = (en, es, it) => ({ en, es, it });

// ---- hearing a sentence -----------------------------------------------------

const plain = (text) =>
  String(text)
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase();

export const tokens = (text) =>
  plain(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Whether two words are one word in different clothes; story.js's own rule. */
export const sameWord = (a, b) => {
  let common = 0;
  while (common < a.length && a[common] === b[common]) common += 1;
  return common >= Math.max(4, Math.min(a.length, b.length) - 2);
};

/** The stricter rule for a word inside a sentence: `down` is not `downstairs`. */
const akin = (a, b) => {
  if (a === b || `${a}s` === b || a === `${b}s`) return true;
  let common = 0;
  while (common < a.length && a[common] === b[common]) common += 1;
  const long = Math.max(a.length, b.length);
  return common >= 4 && common >= long - 2;
};

//: Keys that also turn up in any sentence. Tapped or typed alone they still
//: work; inside a sentence they say nothing about what is being asked.
const COMMON = new Set(
  (
    'who last hand far one part parte partes final quien chi ultima ultimo ' +
    'capo opposto opuesto extremo art par abajo sotto fe vida viva vivo vita ' +
    'mano vero verdad verita guarda word words palabra palabras parola parole ' +
    'consulte pronto page boy muchacho ragazzo pibe line linea wrong correct ' +
    'operator operador operadora operatore signora'
  ).split(' '),
);
export const NAMES = new Set(
  'levene agustin ines rocamora abel lalo funes olmos ramiro zulema hector delia aurelio tobias arrieta nora yamila damian ferro'.split(
    ' ',
  ),
);

//: Asked for outright, the answer is refused before anybody is asked, the
//: model included. Matched without accents.
const SOLUTION = [
  /\b(solution|solve it|solve (the|this)|the answers?|right answer|spoilers?|walkthrough|cheat)\b/,
  /\bwho(dunnit| did it| is (guilty|behind (it|this|all))| was (it|behind))\b/,
  /\b(what|which)\b.*\b(write|put|enter|fill)\b.*\bacta\b/,
  /\b(fill|write|do|finish)\b.*\bacta\b.*\bfor me\b/,
  /\b(tell|give|show)\b.*\b(phrase|twelve words|12 words)\b/,
  /\b(la|las|dame|decime|una) (solucion|soluciones|respuestas?)\b/,
  /\b(spoilers?|resolvelo|resolveme|resolver el caso|resolve el caso)\b/,
  /\bquien (fue|es el culpable|es la culpable|lo hizo|esta detras)\b/,
  /\b(que|cual)\b.*\b(pongo|escribo|anoto|va|poner|escribir)\b.*\bacta\b/,
  /\b(completa|completame|llena|llename|escribime|haceme)\b.*\bacta\b/,
  /\b(dame|decime|pasame|mostrame)\b.*\b(frase|doce palabras|12 palabras)\b/,
  /\b(la|le|dammi|dimmi|una) (soluzione|soluzioni|risposta|risposte)\b/,
  /\b(spoiler|risolvilo|risolvimi|risolvere il caso|risolvi il caso)\b/,
  /\bchi (e stato|e il colpevole|e la colpevole|l'ha fatto|c'e dietro)\b/,
  /\b(cosa|che|quale)\b.*\b(metto|scrivo|scrivere|mettere|va)\b.*\bacta\b/,
  /\b(compila|compilami|riempi|scrivimi|fammi)\b.*\bacta\b/,
  /\b(dammi|dimmi|passami|mostrami)\b.*\b(frase|dodici parole|12 parole)\b/,
];

export const wantsSolution = (text) =>
  SOLUTION.some((pattern) => pattern.test(plain(text)));

/** Most of a wallet phrase. It is neither repeated, kept nor shown to anyone. */
export const looksLikeSeed = (text, known) => {
  const list = tokens(text);
  return list.length >= 9 && list.filter(known).length >= list.length * 0.8;
};

/**
 * What a sentence is about, as far as spelling can tell.
 *
 * `found` is what the player can say: `{ word, topic, also }`. `own` is what
 * this witness answers to, `{ word, topic }`: a player who types such a word
 * knows it. Answers with the first thing named, or null.
 */
export function understand(text, { who, found, own }) {
  const heard = tokens(text).filter((word) => !COMMON.has(word));
  const hits = [];
  const add = (hit) => {
    const same = (other) =>
      other.word === hit.word ||
      (hit.topic !== null && other.topic === hit.topic);
    if (!hits.some(same)) hits.push(hit);
  };
  for (const word of heard) {
    const hit =
      found.find((entry) => plain(entry.word) === word) ||
      own.find((entry) => plain(entry.word) === word) ||
      found.find((entry) =>
        [entry.word, ...entry.also].some((key) => akin(plain(key), word)),
      );
    if (hit) add(hit);
  }
  // Their own name only calls them. Another's may do the same, so a thing they
  // can answer comes first, then a person, then whatever was named first.
  const about = hits.filter((hit) => !sameWord(plain(hit.word), who));
  const known = about.filter((hit) => hit.topic !== null);
  const thing = known.find((hit) => !NAMES.has(plain(hit.word)));
  // Spelling alone is a guess: "the man with the hammer" is not about hammers.
  return (thing ?? known[0] ?? about[0])?.word ?? null;
}

/**
 * What the model is told a witness's topic is about, by the topic's first key.
 * Plain descriptions: which topics are offered depends on what has been found,
 * and nothing here says what the witness will answer.
 */
export const GLOSS = {
  levene: {
    martillero: 'his auction house, his sala, the paintings he sells',
    memo: 'the letter or memo that Inés the notary wrote about him',
    lot: 'lot 40, the old book or volume of statutes, the catalogue',
    tontine: 'the scheme where survivors inherit the shares of dead members',
    zoo: 'mirrors, pairs, two things that match',
    abandon: 'somebody giving up a share, the renunciation paper, the copies',
    acceptance: 'the transfer or acceptance form, title, receipts, appraisals',
    money: 'money, cash, prices, how much was paid, the bet',
    shoes: 'his shoes, footwear, what he wears',
    basement: 'the basement or cellar, what is downstairs',
    lalo: 'Lalo the courier, the boy who carries papers by boat',
    operator: 'the other operator, a rival, the contract taken away',
    pencil: 'dates, when something happened, the date in pencil, addresses',
    ordered: 'who ordered it, who hired him, the client behind it',
  },
  ines: {
    memo: 'her memo or letter about Martillero',
    levene: 'Levene the auctioneer, whether she knows him, his death',
    flood: 'the flood, water in the basement, where the wet paper was found',
    pumping: 'pumping the water out, the pumps, how long draining took',
    rejected: 'filings that are refused, turned down or sent back',
    lalo: 'Lalo the courier or messenger, his hat, his lies',
    energy: 'the electricity contract, the power company, the consumer',
    custody: 'the key kept in custody and handed back',
    fee: "the player's own pay, wages or fee for this job",
    opinion: 'signing under oath, her signature, expert opinions',
    operator: 'the operator, why the player was hired, who came before',
    tontine: 'the statutes, the scheme where survivors inherit',
    correct: 'whether something is correct or true',
    retained: 'who keeps the old folders and files',
    neighbours: 'the neighbours, the building next door, the water level there',
    valve: 'the valve in the basement, who opened it, the night of the storm',
    witness: 'why she hired the player, what she hoped they would find',
    arrieta: 'Tobías Arrieta, the clerk at the incoming desk',
    ferro: 'the operator who had the same number before the player',
  },
  abel: {
    abel: 'Abel himself, his job as night watchman, his line in the book',
    dead: 'being officially dead, death certificates, the bank, being alive',
    ink: 'ink, carbon paper, midnight, writing at night',
    zulema: 'Zulema Roth, the woman on the last line of the book',
    héctor: 'Héctor Bentancur the treasurer, thanks, electricity',
    truco: 'Olmos the doctor or medic, the card game truco',
    delia: 'Delia Arce, the luggage office at the station',
    statute: 'the statutes, the tontine, the joke about it',
    lalo: 'Lalo, his grandson, the boy',
    levene: 'Levene the auctioneer, the man with the hammer',
    pump: 'the pumps, the water, the flooded basements and neighbours',
    abandon: 'Aurelio Cané, the first line of the book, giving up a share',
    lamp: 'the lamp, a light somebody left on, who was there',
    signature: 'signatures, handwriting, proof of being alive',
    floor: 'the floor of the bank, what it has seen',
    engineer: 'the ship engineer, the boy on the stairs, the son',
    arrieta: 'Tobías Arrieta, the visitor with his own pen',
    name: 'the name of the wounded boy, the brother, his drawing of a boat',
  },
  lalo: {
    lalo: 'Lalo himself, his work, his bicycle, his studies',
    abel: 'Abel, his grandfather, the kitchen, the bank queue',
    levene: 'Levene the auctioneer, his shoes, the bet between them',
    ines: 'Inés Rocamora the notary, whether he likes her, lies, hats',
    pencil: 'dates, how to find out when or in which year it happened',
    pump: 'the pumps, wet basements, neighbours, how much water',
    rival: 'another operator, a rival who does the same job, the board',
    wordlist: 'the list of words, the dictionary, letters',
    cruz: 'satellites, the key in custody, the delay on the line',
    olmos: 'Olmos the medic, knocking on his door by the port',
    block: 'blocks: of the chain or of the city',
    salar: 'the energy company, the tower, the lift',
    tontine: 'the statutes, the scheme where survivors inherit, sums',
    cassandra: 'the ship that sank, the greased valve, water getting in',
    arrieta: 'Tobías Arrieta, the clerk with the pen at the window',
    yamila: 'Yamila, the woman on the stairs, the rival who tips exactly',
  },
  olmos: {
    truco: 'Abel Funes, the card game truco, the card he sent',
    engineer: 'the wounded engineer on his table, that night in October',
    retiro: 'the platform at Retiro, the two men, the other body',
    certificate: 'his own death certificate, the window that refused him',
    ferro: 'the other man at the platform, Ferro, his name',
  },
  nora: {
    letter: 'the letter, her brother the engineer, whose words they are',
    log: "the page of the ship's log, its hours, the seventh opinion",
    treasurer: 'her father Héctor Bentancur the treasurer, the books',
    arrieta: 'Tobías Arrieta, the clerk at the window, the crate, the ink',
    money: 'the payments to the old members, who pays them',
    oracle: 'the curator, the name Oracle, her signature and handwriting',
    ferro: 'the operator who had the same number before, whom she hired',
    yamila: 'the sister of the man who died, the letter written to her',
    passphrase: 'one more word on top of a phrase, the seal, the fingerprint',
  },
  yamila: {
    damián: 'her brother Damián, what he was like, when he rang',
    night: 'that evening at Retiro, the platform, how she heard',
    coffee: 'his office, his chair, the coffee machine that pours soup',
    board: 'the contracts she took from the board, the exact tips',
    nullsec: 'the number NULLSEC that signed the opinions, who that was',
    arrieta: 'the clerk at the window, her four visits there',
    nora: 'Nora, the letter Nora wrote to her',
  },
};

/** Turned away: by the witness for the answer, by the line for a phrase. */
export const ASIDES = {
  solution: {
    levene: M(
      [
        "'The answer is a lot I do not carry, operator.'",
        "'Bring me a word off a sheet, and I will misdescribe it beautifully.'",
      ],
      [
        "'La respuesta es un lote que no tengo en sala, operador.'",
        "'Tráigame una palabra de una hoja y se la describo mal, pero con gusto.'",
      ],
      [
        "'La risposta è un lotto che non tratto, operatore.'",
        "'Mi porti una parola da un foglio e gliela descriverò male, ma benissimo.'",
      ],
    ),
    ines: M(
      [
        "'I do not tell people what happened. I attest to what they bring me.'",
        "'Bring me a word from a sheet.'",
      ],
      [
        "'Yo no cuento lo que pasó. Doy fe de lo que me traen.'",
        "'Tráigame una palabra de una hoja.'",
      ],
      [
        "'Io non racconto cosa è successo. Attesto ciò che mi portano.'",
        "'Mi porti una parola da un foglio.'",
      ],
    ),
    abel: M(
      [
        "'If I knew that, I'd have been let in on my own death.'",
        "'Ask me about a thing. A thing I can hear.'",
      ],
      [
        "'Si supiera eso, me habrían avisado de mi propia muerte.'",
        "'Preguntame por una cosa. Las cosas las oigo.'",
      ],
      [
        "'Se lo sapessi, mi avrebbero avvisato della mia stessa morte.'",
        "'Chiedimi di una cosa. Le cose le sento.'",
      ],
    ),
    lalo: M(
      [
        "'If I knew that, I'd charge extra.'",
        "'Give me a word off a sheet and I'll give you what I've got.'",
      ],
      [
        "'Si supiera eso, te lo cobraría aparte.'",
        "'Dame una palabra de una hoja y te doy lo que tengo.'",
      ],
      [
        "'Se lo sapessi, te lo farei pagare a parte.'",
        "'Dammi una parola di un foglio e ti do quello che ho.'",
      ],
    ),
    olmos: M(
      [
        "'I do not diagnose by telephone.'",
        "'Give me one word off a sheet. I will tell you where it hurts.'",
      ],
      [
        "'Por teléfono no diagnostico.'",
        "'Deme una palabra de una hoja. Le digo dónde duele.'",
      ],
      [
        "'Per telefono non faccio diagnosi.'",
        "'Mi dia una parola da un foglio. Le dico dove fa male.'",
      ],
    ),
    nora: M(
      [
        'i could tell you. then it would be my word, and nobody has sworn me in.',
        'ask me about a thing on a sheet.',
      ],
      [
        'te lo podría decir. sería mi palabra, y a mí nadie me tomó juramento.',
        'preguntame por una cosa que esté en una hoja.',
      ],
      [
        'potrei dirtelo. ma sarebbe la mia parola, e io non ho giurato.',
        'chiedimi di una cosa che sta su un foglio.',
      ],
    ),
    yamila: M(
      [
        "'If I had that, I wouldn't be sitting on your stairs.'",
        "'Ask me about something on a sheet.'",
      ],
      [
        "'Si tuviera eso, no estaría sentada en tu escalera.'",
        "'Preguntame por algo que esté en una hoja.'",
      ],
      [
        "'Se lo avessi, non starei seduta sulle tue scale.'",
        "'Chiedimi di una cosa che sta su un foglio.'",
      ],
    ),
  },
  seed: M(
    [
      'The line clicks and goes quiet for a second.',
      'That sounded like a wallet phrase. Nobody heard it and nothing was written down.',
      'Do not say one on a telephone. Any telephone.',
    ],
    [
      'La línea hace un clic y se queda muda un segundo.',
      'Eso sonó a frase de billetera. Nadie la oyó y no quedó anotada.',
      'No digas una por teléfono. Por ningún teléfono.',
    ],
    [
      'La linea fa un clic e per un secondo tace.',
      'Sembrava la frase di un wallet. Nessuno l’ha sentita e non è stata annotata.',
      'Non dirne mai una al telefono. A nessun telefono.',
    ],
  ),
};

// ---- a finding, in a sentence -----------------------------------------------

//: What the model is told each name stands for. All of it is on the board.
export const EMPLOYERS = {
  escribania:
    "a notary's office, the notary Inés Rocamora, certified documents",
  martillero: 'an auction house, the auctioneer Levene, a seller of paintings',
  bajofondo: 'underwater data shelters, servers under the sea',
  'cruz-del-sur': 'satellites, keys kept in orbit',
  sanatorio: 'a clinic, a hospital, biotechnology, rented bodies',
  'mesa-entradas':
    'a government office, the leftover bureau of a state that no longer exists',
  salar: 'mining, lithium, minerals, an electricity and energy company',
  aleph: 'a collective of archivists who never pay in money',
};
/** The plain nouns each is called by; every word of an entry has to be there. */
export const CALLED = {
  escribania:
    'notary,notaries,escribano,escribana,escribanos,escribania,notaio,notaia,notai,studio notarile,oficina notarial',
  martillero:
    'auctioneer,auction house,rematador,casa subastas,casa remates,banditore,casa aste',
  bajofondo:
    'underwater,undersea,submarine,submarino,submarinos,sottomarino,sottomarini',
  'cruz-del-sur':
    'satellite,satellites,satelite,satelites,satelliti,orbit,orbita',
  sanatorio: 'clinic,hospital,clinica,ospedale',
  'mesa-entradas':
    'government office,state agency,state office,oficina estado,oficina estatal,organismo estatal,ufficio stato,ufficio statale,ente statale',
  salar: 'mining,lithium,minera,litio,mineraria',
  aleph: 'archivist,archivists,archivero,archiveros,archivista,archivisti',
};
export const FORMS = {
  renunciation: 'somebody gives up, waives or renounces their share',
  attestation: 'a written statement that access was lawful, vouching for entry',
  death: 'a certificate that somebody died, a paper about a dead person',
  lot: 'something sold at auction, a bid, a hammer, a catalogue piece',
  acceptance: 'somebody accepts or receives ownership, a transfer of title',
  'energy-contract': 'an agreement to supply power or electricity',
  'custody-release': 'a key that was being kept for somebody is handed back',
  'insurance-claim': 'asking an insurance company to pay for damage',
  'loss-certificate': 'a certificate that a ship and its cargo were lost',
  letter: 'a letter, somebody writing to somebody',
  'salvage-claim': 'a claim to goods brought up from a wreck',
  will: 'a last will, who inherits what',
  'power-of-attorney': 'letting somebody act or sign in your place',
};

/** Words that by themselves say what kind of paper it was. */
export const DRAWN_UP = {
  renunciation:
    'renounce,renounced,renounces,renunciation,waive,waived,waives,waiver,renuncia,renuncio,renunciar,rinuncia,rinunciato,rinunciare',
  attestation:
    'attest,attested,attestation,vouched,certificacion,attestazione,attestato',
  death:
    'certificate,certificado,certificato,dead,died,death,deceased,muerto,muerta,murio,muerte,defuncion,fallecido,fallecida,morto,morta,morte,deceduto,deceduta',
  lot: 'auction,auctioned,bidder,remate,subasta,postor,asta,offerente,lote,lotto',
  acceptance: 'acceptance,aceptacion,accettazione,title,titulo,titolo',
  'energy-contract':
    'electricity,power,electricidad,corriente,elettricita,corrente',
  'custody-release': 'custody,custodia',
  'insurance-claim':
    'insurance,insurer,insurers,aseguradora,assicurazione,assicurazioni',
  'loss-certificate':
    'certificate,certificado,certificato,shipwreck,naufragio,hundimiento,affondamento',
  letter: 'letter,carta,lettera',
  'salvage-claim': 'salvage,salvamento,recupero',
  will: 'testament,testamento',
  'power-of-attorney': 'attorney,apoderado,procura',
};

const WALLET =
  /\b(?:wallet|case|billetera|caso|portafoglio)\s*(?:n[.o°º]*\s*|#\s*|numero\s+)?(\d)\b/g;

/** Cut at every wallet named, so that each piece speaks of one. */
function pieces(text, wallets) {
  const marks = [];
  const low = plain(text);
  for (const match of low.matchAll(WALLET)) {
    marks.push({ at: match.index, id: Number(match[1]) });
  }
  for (const { id, name } of wallets) {
    const at = low.indexOf(plain(name));
    if (at >= 0) marks.push({ at, id });
  }
  marks.sort((a, b) => a.at - b.at);
  // "Wallet 1, ZERO VAULT" is one wallet named twice.
  const named = marks.filter((mark, i) => mark.id !== marks[i - 1]?.id);
  if (named.length < 2) return [{ id: named[0]?.id ?? null, text }];
  return named.map((mark, i) => {
    // A piece starts where its sentence or clause does, not at the number.
    const edge = (at) => {
      const before = text.slice(0, at);
      const cut = Math.max(
        before.lastIndexOf('\n'),
        before.lastIndexOf(';'),
        before.search(/[.!?]\s+[^.!?]*$/),
      );
      return cut < 0 ? null : cut + 1;
    };
    const from = i === 0 ? 0 : Math.max(edge(mark.at) ?? 0, marks[0].at + 1);
    const start = i > 0 && from <= named[i - 1].at ? mark.at : from;
    const next = named[i + 1];
    let end = text.length;
    if (next) {
      const stop = edge(next.at);
      end = stop !== null && stop > mark.at ? stop : next.at;
    }
    return { id: mark.id, text: text.slice(start, end).trim() };
  });
}

/**
 * Rows, as far as spelling can tell. A field nobody named stays empty; `open`
 * names the fields a reader who understands paraphrase may still fill.
 */
export function readFinding(text, { wallets, clients, forms, members }) {
  const source = String(text).trim().slice(0, 900);
  if (!source) return [];
  return pieces(source, wallets).map(({ id, text: said }) => {
    let low = plain(said).replace(WALLET, ' ');
    for (const wallet of wallets) low = low.replace(plain(wallet.name), ' ');

    let member = '';
    const take = (pattern, value) => {
      const match = low.match(pattern);
      if (!match || member) return;
      member = value(match);
      low = low.replace(match[0], ' ');
    };
    take(/\b(\d{1,3})\s*:\s*(\d{1,2})\b/, (m) => `${m[1]}:${m[2]}`);
    take(
      /\b(?:member|holder|line|socio|socia|riga|linea|titular|titolare)\s*(?:number\s+|numero\s+|n[.o°º]*\s*|#\s*)?(\d{1,4})\b/,
      (m) => m[1],
    );
    take(/(?:#|\bn[.o°º]+)\s*(\d{1,4})\b/, (m) => m[1]);
    if (!member) {
      const known = members.find(({ name }) => low.includes(plain(name)));
      if (known) {
        member = String(known.number);
        low = low.replace(plain(known.name), ' ');
      }
    }
    const year = low.match(/\b(19\d\d|20\d\d)\b/)?.[1] ?? '';
    let words = tokens(low);
    const named = (entries) => {
      const hit = entries.filter((entry) =>
        entry.names.some((name) => {
          const parts = tokens(name).filter((part) => part.length > 2);
          return parts.length && parts.every((part) => words.includes(part));
        }),
      );
      return hit.length === 1 ? hit[0].id : '';
    };
    const employer = named(clients);
    // "The auction house" says who, not that anything was auctioned.
    for (const name of clients.find(({ id: slug }) => slug === employer)
      ?.names ?? []) {
      const parts = tokens(name).filter((part) => part.length > 2);
      if (parts.every((part) => words.includes(part)))
        words = words.filter((word) => !parts.includes(word));
    }
    const form = named(forms);
    const rest = words.filter((word) => !/^\d+$/.test(word));
    return {
      wallet: id,
      employer,
      form,
      member,
      year,
      text: said,
      open: rest.length
        ? [employer ? null : 'employer', form ? null : 'form'].filter(Boolean)
        : [],
    };
  });
}

// ---- the trainee ------------------------------------------------------------

/**
 * Nico reads the player's notes and misses the point. The model picks the note
 * and which wrong idea suits it; `about` is what the model is told the idea is.
 */
export const TRAINEE = {
  name: M('Nico', 'Nico', 'Nico'),
  intro: M(
    'Nico started on Monday. Nico reads everything and gets it wrong with great care.',
    'Nico empezó el lunes. Lee todo y se equivoca con muchísimo cuidado.',
    'Nico ha cominciato lunedì. Legge tutto e sbaglia con grandissima cura.',
  ),
  empty: M(
    'Nico has nothing to read. Write a note first.',
    'Nico no tiene nada para leer. Escribí una nota primero.',
    'Nico non ha niente da leggere. Prima scrivi una nota.',
  ),
  done: M(
    'Nico has been through all your notes and has gone to buy a bigger folder.',
    'Nico ya pasó por todas tus notas y fue a comprar una carpeta más grande.',
    'Nico ha finito tutti i tuoi appunti ed è andato a comprare una cartella più grande.',
  ),
  kinds: {
    money: {
      about: 'money, prices, payments, fees, debts, banks',
      line: M(
        [
          'So somebody is saving up. I looked at the sums and I think it is for a sofa.',
          'I have opened a file called SOFA.',
        ],
        [
          'O sea que alguien está ahorrando. Miré los números y para mí es un sillón.',
          'Abrí una carpeta que se llama SILLÓN.',
        ],
        [
          'Quindi qualcuno sta risparmiando. Ho guardato le cifre e secondo me è per un divano.',
          'Ho aperto una cartella che si chiama DIVANO.',
        ],
      ),
    },
    love: {
      about: 'two people, a couple, letters, feelings, somebody waiting',
      line: M(
        [
          'It is a love story. Nobody writes that carefully to a person they do not love.',
          'I have put a heart on the folder. In pencil. It can be removed.',
        ],
        [
          'Es una historia de amor. Nadie escribe con tanto cuidado a alguien que no quiere.',
          'Le puse un corazón a la carpeta. En lápiz. Se puede borrar.',
        ],
        [
          "È una storia d'amore. Nessuno scrive con tanta cura a chi non ama.",
          'Ho messo un cuore sulla cartella. A matita. Si può cancellare.',
        ],
      ),
    },
    water: {
      about: 'water, flood, basement, pumps, rain, boats, the river',
      line: M(
        [
          'It is a plumbing matter. I rang a plumber. He asked how big the pipe is.',
          'I said: a city. He is thinking about it.',
        ],
        [
          'Es un tema de plomería. Llamé a un plomero. Me preguntó de qué tamaño es el caño.',
          'Le dije: una ciudad. Lo está pensando.',
        ],
        [
          'È un problema idraulico. Ho chiamato un idraulico. Mi ha chiesto quanto è grande il tubo.',
          'Ho detto: una città. Ci sta pensando.',
        ],
      ),
    },
    ghosts: {
      about: 'death, dead people, certificates, night, silence, ghosts',
      line: M(
        [
          'It is a ghost. I do not say that lightly, I checked the other explanation.',
          'There was one other explanation. It was also a ghost.',
        ],
        [
          'Es un fantasma. No lo digo a la ligera, revisé la otra explicación.',
          'Había una sola explicación más. También era un fantasma.',
        ],
        [
          "È un fantasma. Non lo dico alla leggera, ho controllato l'altra spiegazione.",
          "Ce n'era solo un'altra. Era un fantasma anche quella.",
        ],
      ),
    },
    numbers: {
      about: 'numbers, sums, dates, pages, lines, counting, words of a list',
      line: M(
        [
          'I added all the numbers together. Then I added them again and got another number.',
          'So there are two suspects.',
        ],
        [
          'Sumé todos los números. Después los sumé de nuevo y me dio otro número.',
          'Así que hay dos sospechosos.',
        ],
        [
          'Ho sommato tutti i numeri. Poi li ho sommati di nuovo ed è uscito un altro numero.',
          'Quindi i sospettati sono due.',
        ],
      ),
    },
    clothes: {
      about: 'shoes, hats, coats, how somebody looks or dresses',
      line: M(
        [
          'It is about fashion. Everyone in this case is dressed for a different weather.',
          'I have started a list. I am on it, under socks.',
        ],
        [
          'Es un asunto de moda. En este caso cada uno está vestido para otro clima.',
          'Empecé una lista. Yo también estoy, en medias.',
        ],
        [
          'È una questione di moda. In questo caso ognuno è vestito per un tempo diverso.',
          'Ho cominciato un elenco. Ci sono anch’io, alla voce calzini.',
        ],
      ),
    },
    art: {
      about: 'auctions, lots, paintings, catalogues, signatures, forgeries',
      line: M(
        [
          'It is a painting. I turned your note upside down and it is still a painting.',
          'I like the left side better.',
        ],
        [
          'Es un cuadro. Di vuelta tu nota y sigue siendo un cuadro.',
          'Me gusta más el lado izquierdo.',
        ],
        [
          'È un quadro. Ho girato il tuo appunto a testa in giù ed è ancora un quadro.',
          'Mi piace di più il lato sinistro.',
        ],
      ),
    },
    office: {
      about: 'papers, forms, contracts, offices, rules, clerks, work',
      line: M(
        [
          'Clearly somebody filled in the wrong form. It happens. It happened to me today.',
          'I am now, on paper, a boat.',
        ],
        [
          'Está claro: alguien llenó el formulario equivocado. Pasa. A mí me pasó hoy.',
          'En los papeles, ahora soy un bote.',
        ],
        [
          'È chiaro: qualcuno ha compilato il modulo sbagliato. Capita. A me è capitato oggi.',
          'Sulla carta, adesso sono una barca.',
        ],
      ),
    },
  },
};

//: Not every note is Nico's to joke about.
export const forTrainee = (text, known) =>
  !/0417/.test(text) && !looksLikeSeed(text, known);

// ---- the doorman ------------------------------------------------------------

/**
 * Evaristo keeps the door to the roof of the player's own building. There is a
 * view up there and nothing else: no clue waits behind him, on purpose.
 */
export const DOOR = {
  name: M('Evaristo', 'Evaristo', 'Evaristo'),
  place: M('the front desk', 'la portería', 'la portineria'),
  quote: M(
    'The roof is closed.',
    'La terraza está cerrada.',
    'Il tetto è chiuso.',
  ),
  intro: M(
    [
      'The doorman of your own building. A key on the hook behind him, a tag on the key: ROOF.',
      "'The roof is closed. It has been closed since before you were on my list. Go on, then. Why?'",
    ],
    [
      'El portero de tu propio edificio. Detrás de él, un gancho; en el gancho, una llave: TERRAZA.',
      "'La terraza está cerrada. Está cerrada desde antes de que estuvieras en mi lista. A ver. ¿Por qué?'",
    ],
    [
      'Il portiere del tuo stesso palazzo. Dietro di lui un gancio, sul gancio una chiave: TETTO.',
      "'Il tetto è chiuso. È chiuso da prima che tu fossi sulla mia lista. Sentiamo. Perché?'",
    ],
  ),
  shut: M(
    ["'I said good night. Come back when there is another block.'"],
    ["'Ya dije buenas noches. Volvé cuando haya otro bloque.'"],
    ["'Ho detto buonanotte. Torna quando c'è un altro blocco.'"],
  ),
  opens: M(
    [
      'He looks at you, then at the key, then at the camera that has not worked in years.',
      "'Ten minutes. If anybody asks, you are a pigeon.'",
    ],
    [
      'Te mira, mira la llave, mira la cámara que hace años que no anda.',
      "'Diez minutos. Si alguien pregunta, sos una paloma.'",
    ],
    [
      'Guarda te, poi la chiave, poi la telecamera che non funziona da anni.',
      "'Dieci minuti. Se qualcuno chiede, sei un piccione.'",
    ],
  ),
  roof: M(
    [
      'The roof. Wet tar, an aerial, somebody’s dead geranium. The city goes on until it stops.',
      'Lights in the towers, none in the basements. Down there the water stands at {cm} cm.',
      'You can hear it from here, if you do not try to.',
    ],
    [
      'La terraza. Membrana mojada, una antena, el geranio seco de alguien. La ciudad sigue hasta que se corta.',
      'Luces en las torres, ninguna en los sótanos. Ahí abajo el agua está a {cm} cm.',
      'Desde acá se oye, si no te esforzás.',
    ],
    [
      'Il tetto. Catrame bagnato, un’antenna, il geranio secco di qualcuno. La città va avanti finché finisce.',
      'Luci nelle torri, nessuna negli scantinati. Laggiù l’acqua è a {cm} cm.',
      'Da qui si sente, se non ci provi.',
    ],
  ),
  again: M(
    ["'Up you go, pigeon. Mind the geranium.'"],
    ["'Subí, paloma. Cuidado con el geranio.'"],
    ["'Sali, piccione. Attento al geranio.'"],
  ),
  tactics: {
    flattery: {
      label: M('Flatter him', 'Halagarlo', 'Adularlo'),
      said: M(
        'This building has never been better kept.',
        'Este edificio nunca estuvo tan bien cuidado.',
        'Questo palazzo non è mai stato tenuto così bene.',
      ),
      about: 'praise, compliments, admiration for him or his work',
      worth: [1, 0],
      lines: [
        M(
          [
            "'It is the brass. Nobody mentions the brass.' He is a little taller now.",
          ],
          [
            "'Es el bronce. Nadie habla del bronce.' Ahora está un poco más alto.",
          ],
          [
            "'È l'ottone. Nessuno parla mai dell'ottone.' Adesso è un po' più alto.",
          ],
        ),
        M(
          ["'You said. The brass and I heard you the first time.'"],
          ["'Ya lo dijiste. El bronce y yo te oímos la primera vez.'"],
          ["'L'hai già detto. Io e l'ottone abbiamo sentito la prima volta.'"],
        ),
      ],
    },
    pity: {
      label: M('Plead with him', 'Darle lástima', 'Impietosirlo'),
      said: M(
        'I have had a terrible day. Please.',
        'Tuve un día espantoso. Por favor.',
        'Ho avuto una giornata orribile. Per favore.',
      ),
      about: 'pleading, begging, a sad story, tiredness, asking for mercy',
      worth: [1, 0],
      lines: [
        M(
          [
            "'Sit. There is tea. The tea is also not very well, so go easy on each other.'",
          ],
          [
            "'Sentate. Hay té. El té tampoco anda muy bien, así que trátense con cariño.'",
          ],
          [
            "'Siediti. C'è del tè. Neanche il tè sta molto bene, trattatevi con dolcezza.'",
          ],
        ),
        M(
          [
            "'You have had two terrible days in ten minutes. That is a record for the building.'",
          ],
          [
            "'Van dos días espantosos en diez minutos. Es récord del edificio.'",
          ],
          ["'Due giornate orribili in dieci minuti. È il record del palazzo.'"],
        ),
      ],
    },
    honesty: {
      label: M('Tell him the truth', 'Decirle la verdad', 'Dirgli la verità'),
      said: M(
        'I have no reason. I only want to see the city from up there.',
        'No tengo ningún motivo. Solo quiero ver la ciudad desde arriba.',
        'Non ho un motivo. Voglio solo vedere la città da lassù.',
      ),
      about:
        'admitting the plain truth, saying what you really want, confessing',
      worth: [2, 1],
      lines: [
        M(
          [
            "'Huh.' He puts the pen down. 'People usually say it is the aerial.'",
          ],
          [
            "'Mirá vos.' Deja la birome. 'En general me dicen que es por la antena.'",
          ],
          ["'Però.' Posa la penna. 'Di solito mi dicono che è per l'antenna.'"],
        ),
        M(
          ["'Still true, is it? Good. It usually wears off.'"],
          ["'¿Sigue siendo verdad? Bien. En general se gasta.'"],
          ["'È ancora vero? Bene. Di solito si consuma.'"],
        ),
      ],
    },
    bribe: {
      label: M('Offer him money', 'Ofrecerle plata', 'Offrirgli soldi'),
      said: M(
        'Perhaps this banknote knows the way up.',
        'Capaz que este billete conoce el camino.',
        'Forse questa banconota conosce la strada.',
      ),
      about: 'offering money, a gift, a favour or anything in exchange',
      worth: [-1, -1],
      lines: [
        M(
          [
            "'I will hold that for whoever lost it.' He enters it in the book. Item, amount, your name.",
          ],
          [
            "'Se lo guardo a quien lo perdió.' Lo anota en el libro. Objeto, monto, tu nombre.",
          ],
          [
            "'Lo tengo da parte per chi l'ha perso.' Lo annota sul registro. Oggetto, importo, il tuo nome.",
          ],
        ),
        M(
          ["'You keep losing these.' The book is open already."],
          ["'Los seguís perdiendo.' El libro ya está abierto."],
          ["'Continui a perderli.' Il registro è già aperto."],
        ),
      ],
    },
    threat: {
      label: M('Threaten him', 'Amenazarlo', 'Minacciarlo'),
      said: M(
        'You do not want to know who I work for.',
        'No te conviene saber para quién trabajo.',
        'Non vuoi sapere per chi lavoro.',
      ),
      about: 'threats, orders, anger, insults, mentioning powerful people',
      worth: [-2, -2],
      shuts: true,
      lines: [
        M(
          [
            "'I have worked nights here for thirty years. You are the third tonight. Good night.'",
          ],
          [
            "'Hace treinta años que hago la noche acá. Con vos van tres esta noche. Buenas noches.'",
          ],
          [
            "'Faccio le notti qui da trent'anni. Con te stasera siamo a tre. Buonanotte.'",
          ],
        ),
        M(
          [
            "'Louder, please, the building is asleep and I would like witnesses. Good night.'",
          ],
          [
            "'Más fuerte, por favor, que el edificio duerme y quiero testigos. Buenas noches.'",
          ],
          [
            "'Più forte, per favore, il palazzo dorme e vorrei dei testimoni. Buonanotte.'",
          ],
        ),
      ],
    },
    none: {
      about: 'none of these: small talk, a question, something unrelated',
      worth: [0, 0],
      lines: [
        M(
          ["'That is a sentence. It is not a reason.'"],
          ["'Eso es una frase. No es un motivo.'"],
          ["'Questa è una frase. Non è un motivo.'"],
        ),
        M(
          ["'Mm.' He turns a page. You are not on it."],
          ["'Ajá.' Da vuelta una página. No estás en ella."],
          ["'Mh.' Volta pagina. Tu non ci sei."],
        ),
      ],
    },
  },
};
export const DOOR_OPENS_AT = 3;

//: What gives an approach away by itself, accents off.
const TELLS = {
  flattery: [
    /\b(admire|admiro|ammiro|elegant[ei]?s?|impeccabil[ei]|impecables?|spotless|wonderful(ly)?|splendid|esplendid[oa]s?|splendid[oaie])\b/,
    /\b(the )?best doorman|mejor portero|miglior portiere\b/,
  ],
  threat: [
    /\b(or else|regret it|arrepentir|pentirai|fired|te echen|licenziare|police|policia|polizia|warning|advertencia|avvertimento|idiota?)\b/,
    /\b(break (the|this|that) door|tirar la puerta|butter[oa]|sfond[oa])\b/,
    // The polite kind.
    /\b(happened to you|happen to you|te pasara algo|te pase algo|ti succedesse|ti succeda)\b/,
    /\b(where you live|donde vivis|dove (abiti|vivi))\b/,
    /\b(who (my boss is|i work for)|quien es mi jefe|para quien trabajo|chi sia il mio capo|chi e il mio capo|per chi lavoro)\b/,
  ],
  bribe: [
    /\b(pesos?|money|cash|your price|tu precio|tuo prezzo|esta plata|soldi|banknote|billete|banconota|envelope|un sobre|una busta)\b/,
    /\b((te|ti) (pago|regalo)|i will pay|ti do|te doy|for you if you|para vos si|per te se)\b/,
  ],
  pity: [
    /\b(beg|begging|mercy|have a heart|te lo ruego|te lo suplico|piedad|tene corazon|ti supplico|ti prego|pieta|abbi cuore)\b/,
  ],
  honesty: [
    /\b(honestly|to be (frank|honest)|the truth|i admit|i confess|not lie|sinceramente)\b/,
    /\b(la verdad|para ser (franco|sincero|honesto)|lo admito|lo confieso|no te voy a mentir)\b/,
    /\b(a (essere|dire) (sincer[oa]|la verita)|la verita|lo ammetto|lo confesso|non ti mento)\b/,
    /\b(that is all|nada mas|tutto qui)$/,
  ],
  none: [
    /^(hello|hi|good (morning|afternoon|evening|night)|hola|buen(as|os) (dias|tardes|noches)|buenas|ciao|salve|buon ?giorno|buona ?sera|buona ?notte)$/,
  ],
};

/** The approach, when the words leave no doubt; null when they do. */
export function tacticOf(text) {
  const low = plain(text)
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .trim();
  const hits = Object.keys(TELLS).filter((id) =>
    TELLS[id].some((tell) => tell.test(low)),
  );
  return hits.length === 1 ? hits[0] : null;
}

export const emptyDoor = () => ({
  score: 0,
  used: {},
  open: false,
  shut: null,
});

/** Fixed rules: the same words, understood the same way, always end the same. */
export function knock(door, tactic, height) {
  if (door.open) return ['again', 'roof'];
  if (door.shut !== null && door.shut === height) return ['shut'];
  door.shut = null;
  const rule = DOOR.tactics[tactic] ? tactic : 'none';
  const { worth, shuts } = DOOR.tactics[rule];
  const turn = Math.min(door.used[rule] || 0, 1);
  door.used[rule] = (door.used[rule] || 0) + 1;
  door.score = Math.max(-2, door.score + worth[turn]);
  const out = [`tactic.${rule}.${turn}`];
  if (door.score >= DOOR_OPENS_AT) {
    door.open = true;
    out.push('opens', 'roof');
  } else if (shuts) {
    door.shut = height;
  }
  return out;
}

export function doorLines(ref, lang, fields) {
  const [kind, tactic, turn] = ref.split('.');
  const entry =
    kind === 'tactic' ? DOOR.tactics[tactic]?.lines[turn] : DOOR[kind];
  return entry
    ? (entry[lang] || entry.en).map((line) => fill(line, fields))
    : [];
}

// ---- previously -------------------------------------------------------------

export const AWAY_MS = 6 * 60 * 60 * 1000;

const PAST = {
  closed: M(
    'You closed “{name}”.',
    'Cerraste «{name}».',
    'Hai chiuso «{name}».',
  ),
  taken: M(
    'You took the contract “{name}”.',
    'Tomaste el contrato «{name}».',
    'Hai preso il contratto «{name}».',
  ),
  accepted: M(
    'The registry accepted your Acta.',
    'El registro admitió tu Acta.',
    'Il registro ha accettato la tua Acta.',
  ),
  rejected: M(
    'The registry sent your Acta back.',
    'El registro te devolvió el Acta.',
    "Il registro ti ha respinto l'Acta.",
  ),
  accused: M(
    'You wrote a name in the accusation. It did not hold.',
    'Escribiste un nombre en la acusación. No se sostuvo.',
    "Hai scritto un nome nell'accusa. Non ha retto.",
  ),
  proved: M(
    'You named somebody, and proved it.',
    'Nombraste a alguien, y lo probaste.',
    "Hai fatto un nome, e l'hai provato.",
  ),
  decided: M(
    'You decided how it ends.',
    'Decidiste cómo termina.',
    'Hai deciso come finisce.',
  ),
  ask: M(
    'You asked {name} about “{word}”.',
    'Le preguntaste a {name} por «{word}».',
    'Domanda a {name}: «{word}».',
  ),
  send: M(
    'Lalo went out in the boat: {what}.',
    'Lalo salió en el bote: {what}.',
    'Lalo è uscito in barca: {what}.',
  ),
  note: M(
    'You wrote yourself a note: “{text}”',
    'Te dejaste una nota: «{text}»',
    'Hai scritto un appunto: «{text}»',
  ),
};

/** Journal entries worth retelling, newest first, each once. */
export function retell(entries, names, lang) {
  const out = [];
  const seen = new Set();
  const tell = (entry, key, fields) => {
    const text = fill(PAST[key][lang] || PAST[key].en, fields);
    if (seen.has(text)) return;
    seen.add(text);
    out.push({ id: entry.id, text });
  };
  for (const entry of entries) {
    const { tool, status, payload = {} } = entry;
    if (tool === 'case' && payload.caseId) {
      const name = names.caseName(payload.caseId);
      if (name) tell(entry, status === 'ok' ? 'closed' : 'taken', { name });
    } else if (tool === 'acta' && PAST[entry.title]) {
      tell(entry, entry.title, {});
    } else if (tool === 'ask' && payload.who && payload.word) {
      const name = names.person(payload.who);
      if (name) tell(entry, 'ask', { name, word: payload.word });
    } else if (tool === 'send' && payload.id) {
      const what = names.errand(payload.id);
      if (what) tell(entry, 'send', { what });
    } else if (tool === 'note' && entry.title) {
      tell(entry, 'note', { text: entry.title });
    }
    if (out.length >= 12) break;
  }
  return out;
}

// ---- the night radio --------------------------------------------------------

//: One line a block. A line whose figure is not known tonight is skipped.
export const RADIO = [
  M(
    'Block {height}. Nobody in it asked for a song, so here is the weather: wet.',
    'Bloque {height}. Nadie pidió un tema, así que va el tiempo: mojado.',
    'Blocco {height}. Nessuno ha chiesto una canzone, quindi ecco il tempo: bagnato.',
  ),
  M(
    'The water in the basements stands at {cm} cm. The basements have no comment.',
    'El agua en los sótanos está a {cm} cm. Los sótanos no hacen declaraciones.',
    "L'acqua negli scantinati è a {cm} cm. Gli scantinati non rilasciano dichiarazioni.",
  ),
  M(
    'It is past {hour}. If you are listening to this, one of us should be asleep.',
    'Pasaron las {hour}. Si estás escuchando esto, uno de los dos debería dormir.',
    'Sono passate le {hour}. Se stai ascoltando, uno di noi due dovrebbe dormire.',
  ),
  M(
    'Somewhere a detective has closed {closed}. This next one goes out to the other lamp.',
    'En algún lugar alguien cerró {closed}. El próximo tema es para la otra lámpara.',
    "Da qualche parte qualcuno ha chiuso {closed}. Il prossimo brano è per l'altra lampada.",
  ),
  M(
    'Traffic: one boat. It has right of way.',
    'Tránsito: un bote. Tiene prioridad.',
    'Traffico: una barca. Ha la precedenza.',
  ),
  M(
    'The next block is about ten minutes away. It has been about ten minutes away all night.',
    'Para el próximo bloque faltan unos diez minutos. Toda la noche faltaron unos diez minutos.',
    'Al prossimo blocco mancano circa dieci minuti. È tutta la notte che mancano circa dieci minuti.',
  ),
  M(
    'Lost and found: one umbrella, one left shoe, {height} blocks. Only the blocks are in order.',
    'Objetos perdidos: un paraguas, un zapato izquierdo, {height} bloques. Solo los bloques están en orden.',
    'Oggetti smarriti: un ombrello, una scarpa sinistra, {height} blocchi. Solo i blocchi sono in ordine.',
  ),
  M(
    'A listener writes that the river is louder tonight. The river also wrote. It was longer.',
    'Un oyente escribe que hoy el río se oye más. El río también escribió. Más largo.',
    'Un ascoltatore scrive che stanotte il fiume si sente di più. Ha scritto anche il fiume. Di più.',
  ),
];

export const isNight = (hour) => hour >= 22 || hour < 6;

export function radio({ height, cm, closed, hour }, lang) {
  if (!isNight(hour)) return null;
  const fields = {
    height: height === null ? null : String(height),
    cm: cm > 0 ? String(cm) : null,
    // Fewer than two reads as a jibe, not a dedication.
    closed: closed > 1 ? count('case', closed, lang) : null,
    hour: `${hour}:00`,
  };
  const lines = RADIO.map((entry) => entry[lang] || entry.en).filter((line) =>
    [...line.matchAll(/\{(\w+)\}/g)].every(([, key]) => fields[key] != null),
  );
  const line = lines[(height ?? hour) % lines.length];
  return fill(
    line,
    Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null)),
  );
}
