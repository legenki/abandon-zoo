// The way in: a short film, a training folder, and pencil marks in the margin.
//
// What a newcomer is told, and when, is decided here for both builds; each of
// them only draws it. The voice is a pencil's, and nobody's in particular: it
// says where to look and never what the answer is.
//
// A player who already has a save is told nothing. They can ask for all three
// under About.

import { MnemonicError, pick } from './core.js';
import { normalize, validateMnemonic, WORD_INDEX } from './crypto/bip39.js';
import { read, write } from './storage.js';
import { bookLookup, isUnread, papers } from './story.js';

const KEY = 'enigma-terminal/onboarding/v1';

const fill = (text, fields = {}) =>
  text.replace(/\{(\w+)\}/g, (whole, name) => fields[name] ?? whole);

// ---------------------------------------------------------------------------
// The made-up folders
// ---------------------------------------------------------------------------
// Both phrases pass their checksum and open no case. They are printed in the
// source of a public page, so nobody should ever keep money on one.

const FIRST =
  'river stone lamp window garden paper ticket pencil bridge cousin orange pilot'.split(
    ' ',
  );
const SECOND =
  'chair bread clock market winter kitchen basket street morning copper velvet forest'.split(
    ' ',
  );

// ---------------------------------------------------------------------------
// The film
// ---------------------------------------------------------------------------
// Six pages, and the player turns them. A frame is a title, a line or two, and
// one thing drawn as a list of shapes in the middle of a square stage. A shape
// comes `at` a second, takes `dur` to do it, and may be gone `out` again:
//
//   box   a rounded rectangle      poly  a filled outline
//   text  one line, `pen` seconds in underlined where it stands
//   pen   a stroke through the points of `d`, the pencil's unless coloured
//
// `fx` is how it comes: `in` rises, `fall` is put down, `type` is typed,
// `shake` refuses. `lift` gives it a shadow. Colours are palette names.

export const FILM_STAGE = { width: 400, height: 400 };

const box = (x, y, w, h, more = {}) => ({ k: 'box', x, y, w, h, ...more });
const line = (x, y, text, more = {}) => ({ k: 'text', x, y, text, ...more });
const pen = (at, d, more = {}) => ({ k: 'pen', at, dur: 0.7, d, ...more });
const poly = (d, more = {}) => ({ k: 'poly', d, ...more });

/** How a thing comes, and when. */
const comes = (at, dur = 0.35, fx = 'in') => ({ at, dur, fx });

const tick = (x, y, at) =>
  pen(
    at,
    [
      [x, y],
      [x + 4, y + 4.5],
      [x + 11, y - 5],
    ],
    { dur: 0.25, smooth: false, color: 'ok' },
  );

/**
 * The points of a shape as one path: a start, then a step to each point after
 * it — two numbers for a straight one, six for a cubic. Worked out here so that
 * two renderers cannot draw two different hands.
 */
const curveOf = ({ k, d, smooth = k === 'pen' }) => {
  const steps = k === 'pen' ? d.length - 1 : d.length;
  const at = (i) =>
    k === 'pen'
      ? d[Math.max(0, Math.min(d.length - 1, i))]
      : d[(i + d.length) % d.length];
  return [
    d[0],
    ...Array.from({ length: steps }, (_, i) => {
      const [before, from, to, after] = [
        at(i - 1),
        at(i),
        at(i + 1),
        at(i + 2),
      ];
      return smooth
        ? [0, 1]
            .map((n) => from[n] + (to[n] - before[n]) / 6)
            .concat([0, 1].map((n) => to[n] - (after[n] - from[n]) / 6))
            .concat(to)
        : to;
    }),
  ];
};

/** Eight folders, the last of them in front with its twelve empty places. */
const folders = Array.from({ length: 8 }, (_, back) => {
  const i = 7 - back;
  const front = i === 0;
  const [x, y] = [50, 95 + back * 10];
  const come = comes(back * 0.07);
  const edge = { line: 'silt', ...come };
  return [
    box(x + i * 37.5, y - 20, 37.5, 34, {
      ...edge,
      r: 7,
      fill: front ? 'btn' : 'siltSoft',
      ...(front ? { line: 'btn' } : {}),
    }),
    line(x + i * 37.5 + 18.75, y - 5, String(i + 1), {
      ...come,
      font: 'mono',
      size: 12,
      bold: true,
      align: 'center',
      color: front ? 'btnInk' : 'ink',
    }),
    box(x, y, 300, 160, { ...edge, r: 9, fill: front ? 'paper' : 'siltSoft' }),
  ];
}).flat();

const places = Array.from({ length: 12 }, (_, i) =>
  box(70 + (i % 4) * 67.5, 200 + Math.floor(i / 4) * 36, 57.5, 26, {
    r: 6,
    fill: 'surface',
    line: 'silt',
    ...comes(0.9 + i * 0.05, 0.3),
  }),
);

const TORN = [
  [27, 100],
  [373, 100],
  [373, 224],
  [356, 233],
  [335, 224],
  [311, 236],
  [287, 227],
  [259, 237],
  [231, 227],
  [203, 238],
  [176, 228],
  [148, 237],
  [120, 226],
  [93, 236],
  [65, 227],
  [44, 234],
  [27, 225],
];

/** The twelve words of the folder nobody is asked to open. */
const CELL = { w: 108, h: 40 };
const cell = (i) => [30 + (i % 3) * 116, 86 + Math.floor(i / 3) * 48];
const written = (i, word, come, more = {}) => {
  const [x, y] = cell(i);
  return [
    box(x, y, CELL.w, CELL.h, {
      r: 8,
      fill: 'surface',
      line: more.line || 'line',
      ...come,
    }),
    line(x + 11, y + 25, word, {
      font: 'mono',
      size: 14,
      color: more.color || 'ink',
      ...come,
    }),
  ];
};

export const FILM = [
  {
    id: 'desk',
    seconds: 2,
    title: {
      en: 'ORACLE is gone',
      ru: 'ORACLE исчез',
      es: 'ORACLE se fue',
      pt: 'ORACLE sumiu',
      it: 'ORACLE è sparito',
    },
    caption: {
      en: 'You are operator NULLSEC. The archivist left eight wallets, and twelve words open each one.',
      ru: 'Ты оператор NULLSEC. Архивист оставил восемь кошельков, каждый открывают двенадцать слов.',
      es: 'Sos el operador NULLSEC. El archivista dejó ocho billeteras y doce palabras abren cada una.',
      pt: 'Você é o operador NULLSEC. O arquivista deixou oito carteiras, e doze palavras abrem cada uma.',
      it: "Sei l'operatore NULLSEC. L'archivista ha lasciato otto wallet: dodici parole aprono ciascuno.",
    },
    shapes: [...folders, ...places],
  },
  {
    id: 'clue',
    seconds: 2.2,
    title: {
      en: 'Read the scraps',
      ru: 'Читай обрывки',
      es: 'Leé los retazos',
      pt: 'Leia os pedaços',
      it: 'Leggi i frammenti',
    },
    caption: {
      en: 'Each one says something about a word, never the word itself.',
      ru: 'Каждый говорит что-то о слове, но само слово не называет.',
      es: 'Cada uno dice algo de una palabra, nunca la palabra.',
      pt: 'Cada um diz algo sobre uma palavra, nunca a palavra.',
      it: 'Ognuno dice qualcosa di una parola, mai la parola.',
    },
    shapes: [
      poly(TORN, { fill: 'paper', lift: true, ...comes(0, 0.55, 'fall') }),
      line(
        50,
        147,
        {
          en: 'It has four legs.',
          ru: 'У него четыре ноги.',
          es: 'Tiene cuatro patas.',
          pt: 'Tem quatro pernas.',
          it: 'Ha quattro gambe.',
        },
        { font: 'serif', size: 18.5, pen: 1, ...comes(0.3) },
      ),
      line(
        50,
        180,
        {
          en: 'It has never gone anywhere.',
          ru: 'Он ещё ни разу никуда не ушёл.',
          es: 'Nunca fue a ningún lado.',
          pt: 'Nunca foi a lugar nenhum.',
          it: 'Non è mai andata da nessuna parte.',
        },
        { font: 'serif', size: 18.5, ...comes(0.45) },
      ),
      ...[0, 1, 2].flatMap((i) => [
        box(27 + i * 119, 262, 108, 40, {
          r: 8,
          fill: 'surface',
          line: i ? 'line' : 'accent',
          ...comes(1.5 + i * 0.08),
        }),
        line(40 + i * 119, 287, String(i + 1), {
          font: 'mono',
          size: 12.5,
          color: 'soft',
          ...comes(1.5 + i * 0.08),
        }),
      ]),
    ],
  },
  {
    id: 'list',
    seconds: 1.8,
    title: {
      en: 'Find it on the list',
      ru: 'Ищи слово в списке',
      es: 'Buscala en la lista',
      pt: 'Procure na lista',
      it: "Cerca nell'elenco",
    },
    caption: {
      en: 'Every word is one of 2048 English ones. You never guess from a whole language.',
      ru: 'В нём всего 2048 английских слов. Угадывать из целого языка не нужно.',
      es: 'Son solo 2048 palabras en inglés. No hace falta adivinar entre todo un idioma.',
      pt: 'São só 2048 palavras em inglês. Não é preciso adivinhar entre um idioma inteiro.',
      it: 'Sono solo 2048 parole inglesi. Non devi indovinare in una lingua intera.',
    },
    shapes: [
      box(38, 98, 324, 50, { r: 12, fill: 'surface', line: 'accent' }),
      pen(
        0,
        Array.from({ length: 13 }, (_, i) => [
          66 + 6 * Math.sin((i * Math.PI) / 6),
          120 - 6 * Math.cos((i * Math.PI) / 6),
        ]),
        { dur: 0, color: 'soft' },
      ),
      pen(
        0,
        [
          [70.5, 124.5],
          [76, 130],
        ],
        { dur: 0, color: 'soft' },
      ),
      line(88, 129, 'cha', {
        font: 'mono',
        size: 17,
        ...comes(0.2, 0.45, 'type'),
      }),
      box(120, 113, 1.5, 21, { fill: 'accent', ...comes(0.65, 0.1) }),
      box(38, 158, 324, 138, {
        r: 12,
        fill: 'surface',
        line: 'line',
        lift: true,
        ...comes(0.7),
      }),
      box(44, 164, 312, 42, { r: 8, fill: 'tint', ...comes(1.1) }),
      ...[
        ['303', 'chair'],
        ['304', 'chalk'],
        ['305', 'champion'],
      ].flatMap(([number, word], row) => [
        line(60, 190 + row * 42, number, {
          font: 'mono',
          size: 12.5,
          color: 'soft',
          ...comes(0.9 + row * 0.1),
        }),
        line(102, 190 + row * 42, word, {
          font: 'mono',
          size: 15,
          bold: row === 0,
          color: row ? 'soft' : 'ink',
          ...comes(0.9 + row * 0.1),
        }),
      ]),
      tick(332, 185, 1.4),
    ],
  },
  {
    id: 'sum',
    seconds: 3.4,
    title: {
      en: 'Try it, it costs nothing',
      ru: 'Ошибаться можно',
      es: 'Probá, no cuesta nada',
      pt: 'Errar não custa nada',
      it: 'Sbagliare non costa nulla',
    },
    caption: {
      en: 'The last word checks the others, so a slip shows at once.',
      ru: 'Последнее слово проверяет остальные, поэтому промах видно сразу.',
      es: 'La última palabra controla a las demás, así que un error salta enseguida.',
      pt: 'A última palavra confere as outras, então um erro aparece na hora.',
      it: "L'ultima parola controlla le altre, quindi uno sbaglio si vede subito.",
    },
    shapes: [
      ...SECOND.slice(0, 11).flatMap((word, i) =>
        written(i, word, comes(i * 0.05, 0.3)),
      ),
      ...written(
        11,
        'tunnel',
        { ...comes(0.9, 0.5, 'shake'), out: 2.6 },
        { line: 'danger', color: 'danger' },
      ),
      ...written(11, 'forest', comes(2.6, 0.3), { line: 'ok' }),
      tick(349, 250, 2.9),
      line(
        200,
        312,
        {
          en: 'The phrase does not hold',
          ru: 'Фраза не сходится',
          es: 'La frase no cierra',
          pt: 'A frase não fecha',
          it: 'La frase non torna',
        },
        {
          size: 15,
          align: 'center',
          color: 'danger',
          ...comes(1.1),
          out: 2.6,
        },
      ),
      line(
        200,
        312,
        {
          en: 'The phrase holds',
          ru: 'Фраза сходится',
          es: 'La frase cierra',
          pt: 'A frase fecha',
          it: 'La frase torna',
        },
        { size: 15, align: 'center', color: 'ok', ...comes(2.8) },
      ),
    ],
  },
  {
    id: 'paper',
    seconds: 2.2,
    title: {
      en: 'Read the wet paper',
      ru: 'Прочитай мокрый лист',
      es: 'Leé el papel mojado',
      pt: 'Leia o papel molhado',
      it: 'Leggi il foglio bagnato',
    },
    caption: {
      en: 'A closed case brings one. Somebody has signed for somebody else.',
      ru: 'Его приносит закрытое дело. Кто\u2011то расписался за другого.',
      es: 'Lo trae cada caso cerrado. Alguien firmó por otra persona.',
      pt: 'Cada caso fechado traz um. Alguém assinou por outra pessoa.',
      it: "Lo porta ogni caso chiuso. Qualcuno ha firmato per un'altra persona.",
    },
    // The browser has no city whose windows could light.
    macCaption: {
      en: 'A closed case brings one and lights windows in the city. Somebody has signed for somebody else.',
      ru: 'Закрытое дело приносит его и зажигает окна в городе. Кто\u2011то расписался за другого.',
      es: 'Cada caso cerrado trae uno y enciende ventanas en la ciudad. Alguien firmó por otra persona.',
      pt: 'Cada caso fechado traz um e acende janelas na cidade. Alguém assinou por outra pessoa.',
      it: "Ogni caso chiuso ne porta uno e accende finestre in città. Qualcuno ha firmato per un'altra persona.",
    },
    shapes: [
      box(74, 68, 252, 264, {
        r: 3,
        fill: 'paper',
        lift: true,
        ...comes(0, 0.55, 'fall'),
      }),
      line(
        102,
        113,
        {
          en: 'Wet paper',
          ru: 'Мокрый лист',
          es: 'Papel mojado',
          pt: 'Papel molhado',
          it: 'Foglio bagnato',
        },
        { font: 'serif', size: 21, ...comes(0.3) },
      ),
      ...[196, 180, 190, 126].map((w, i) =>
        box(102, 136 + i * 16, w, 5.5, {
          r: 2.5,
          fill: 'siltSoft',
          ...comes(0.4 + i * 0.05),
        }),
      ),
      poly(
        [
          ...Array.from({ length: 43 }, (_, i) => [
            74 + i * 6,
            288 + 3.5 * Math.sin(i * 0.52),
          ]),
          [326, 332],
          [74, 332],
        ],
        { fill: 'water', alpha: 0.45, ...comes(0.5, 0.7) },
      ),
      box(130, 261, 140, 1, { fill: 'ink', ...comes(0.6) }),
      line(
        130,
        277,
        {
          en: 'signed',
          ru: 'подпись',
          es: 'firma',
          pt: 'assinatura',
          it: 'firma',
        },
        { size: 12.5, ...comes(0.6) },
      ),
      pen(
        1.1,
        [
          [134, 252],
          [147, 222],
          [150, 254],
          [165, 224],
          [168, 252],
          [184, 230],
          [190, 250],
          [212, 233],
          [262, 240],
        ],
        { dur: 1 },
      ),
    ],
  },
  {
    id: 'acta',
    seconds: 3,
    title: {
      en: 'Fill in the Acta',
      ru: 'Заполни Акт',
      es: 'Completá el Acta',
      pt: 'Preencha a Ata',
      it: "Compila l'Acta",
    },
    caption: {
      en: 'Who ordered what, in whose name, and when. The papers lead there; the meaning is yours.',
      ru: 'Кто что заказал, на чьё имя и когда. Бумаги ведут к ответу, вывод делаешь ты.',
      es: 'Quién encargó qué, a nombre de quién y cuándo. Los papeles te llevan; la conclusión es tuya.',
      pt: 'Quem encomendou o quê, em nome de quem e quando. Os papéis levam até lá; a conclusão é sua.',
      it: 'Chi ha ordinato cosa, a nome di chi e quando. I fogli ti portano lì; la conclusione è tua.',
    },
    shapes: [
      box(30, 84, 340, 236, {
        r: 14,
        fill: 'surface',
        line: 'line',
        lift: true,
        ...comes(0),
      }),
      line(
        56,
        129,
        { en: 'Acta', ru: 'Акт', es: 'Acta', pt: 'Ata', it: 'Acta' },
        { font: 'serif', size: 23, ...comes(0.1) },
      ),
      ...[
        { en: 'Paper', ru: 'Бумага', es: 'Papel', pt: 'Papel', it: 'Atto' },
        { en: 'Name', ru: 'Имя', es: 'Nombre', pt: 'Nome', it: 'Nome' },
        { en: 'Year', ru: 'Год', es: 'Año', pt: 'Ano', it: 'Anno' },
      ].flatMap((text, i) => {
        const y = 150 + i * 51;
        const at = 0.7 + i * 0.7;
        return [
          line(56, y + 25, text, { size: 14.5, color: 'soft', ...comes(0.2) }),
          box(132, y, 184, 40, {
            r: 8,
            fill: 'sunken',
            line: 'line',
            ...comes(0.2),
          }),
          pen(
            at,
            [
              [150, y + 23],
              [150 + [40, 32, 18][i], y + 17],
              [150 + [82, 62, 38][i], y + 22],
              [150 + [122, 86, 54][i], y + 18],
            ],
            { dur: 0.6 },
          ),
          tick(334, y + 20, at + 0.6),
        ];
      }),
    ],
  },
];

// ---------------------------------------------------------------------------
// The training folder
// ---------------------------------------------------------------------------

export const TRAINING = {
  wallets: [
    { id: 'first', words: FIRST },
    { id: 'second', words: SECOND },
  ],
  shape: 'r____',
  paper: { place: '69:2', word: 'market' },
  form: 'receipt',
  year: '2019',
  forms: [
    {
      id: 'refusal',
      label: {
        en: 'a refusal',
        ru: 'отказ',
        es: 'una negativa',
        pt: 'uma recusa',
        it: 'un rifiuto',
      },
    },
    {
      id: 'receipt',
      label: {
        en: 'a receipt',
        ru: 'расписка',
        es: 'un recibo',
        pt: 'um recibo',
        it: 'una ricevuta',
      },
    },
    {
      id: 'order',
      label: {
        en: 'an order',
        ru: 'заказ',
        es: 'un pedido',
        pt: 'uma encomenda',
        it: 'un ordine',
      },
    },
  ],
  // Newest first, as the ledger shows them.
  payments: [
    { year: '2024', day: '2024-03-11', amount: '0.0021' },
    { year: '2021', day: '2021-11-02', amount: '0.0400' },
    { year: '2019', day: '2019-06-18', amount: '0.0125' },
  ],
  name: {
    en: 'Training folder {n}',
    ru: 'Учебная папка {n}',
    es: 'Carpeta de práctica {n}',
    pt: 'Pasta de treino {n}',
    it: 'Cartella di prova {n}',
  },
  clue: {
    en: 'It runs all day and never leaves its bed.',
    ru: 'Весь день бежит и никуда не убегает. Берега есть, ног нет.',
    es: 'Corre todo el día y nunca sale de su lecho.',
    pt: 'Corre o dia inteiro e nunca sai do seu leito.',
    it: 'Corre tutto il giorno e non lascia mai il suo letto.',
  },
  paperTitle: {
    en: 'Wet paper',
    ru: 'Мокрый лист',
    es: 'Papel mojado',
    pt: 'Papel molhado',
    it: 'Foglio bagnato',
  },
  lines: {
    form: {
      en: 'I have received the key and will ask no more questions.',
      ru: 'Ключ я получил и больше вопросов не задаю.',
      es: 'Recibí la llave y no voy a preguntar nada más.',
      pt: 'Recebi a chave e não farei mais perguntas.',
      it: 'Ho ricevuto la chiave e non farò altre domande.',
    },
    member: {
      en: 'Signed for the member on p. {place}.',
      ru: 'Подписано за члена Caja, стр. {place}.',
      es: 'Firmado por el socio de la p. {place}.',
      pt: 'Assinado pelo sócio da p. {place}.',
      it: 'Firmato per il socio a p. {place}.',
    },
    date: {
      en: 'In the year of the first payment to training folder 1.',
      ru: 'В год первого платежа на учебную папку 1.',
      es: 'En el año del primer pago a la carpeta de práctica 1.',
      pt: 'No ano do primeiro pagamento à pasta de treino 1.',
      it: "Nell'anno del primo pagamento alla cartella di prova 1.",
    },
  },
  // What the pencil says at each step, and more of it after two refusals.
  pencil: {
    word: {
      en: 'Eleven words are in, the first is missing. Read the scrap, then type an English word. It begins with r and has five letters.',
      ru: 'Одиннадцать слов на месте, нет первого. Прочитай обрывок и впиши английское слово: на букву r, пять букв.',
      es: 'Ya hay once palabras, falta la primera. Leé el retazo y escribí una palabra en inglés. Empieza con r y tiene cinco letras.',
      pt: 'Onze palavras já estão no lugar, falta a primeira. Leia o pedaço e escreva uma palavra em inglês. Começa com r e tem cinco letras.',
      it: 'Undici parole ci sono, manca la prima. Leggi il frammento e scrivi una parola inglese. Comincia con r e ha cinque lettere.',
    },
    book: {
      en: 'The paper names a page and a line, not a person. The book turns them into a word. Copy the two numbers.',
      ru: 'На бумаге не имя, а страница и строка. Книга превращает их в слово. Перепиши два числа.',
      es: 'El papel no da un nombre, da una página y una línea. El libro las convierte en una palabra. Copiá los dos números.',
      pt: 'O papel não dá um nome, dá uma página e uma linha. O livro as transforma em uma palavra. Copie os dois números.',
      it: 'Il foglio non dà un nome, ma una pagina e una riga. Il libro le trasforma in una parola. Ricopia i due numeri.',
    },
    owner: {
      en: 'Now find the phrase that has this word in it. That folder owns the paper.',
      ru: 'Теперь найди фразу, в которой есть это слово. Бумага принадлежит той папке.',
      es: 'Ahora encontrá la frase que tiene esa palabra. El papel es de esa carpeta.',
      pt: 'Agora encontre a frase que tem essa palavra. O papel é dessa pasta.',
      it: 'Adesso trova la frase che contiene quella parola. Il foglio è di quella cartella.',
    },
    row: {
      en: 'Two things are left: what kind of paper it is, and its year. Both are on the paper, in other words.',
      ru: 'Осталось два поля: что это за бумага и какого она года. И то и другое есть на листе, только другими словами.',
      es: 'Faltan dos cosas: qué clase de papel es y de qué año. Las dos están en el papel, dichas de otra manera.',
      pt: 'Faltam duas coisas: que tipo de papel é e de que ano. As duas estão no papel, ditas de outro jeito.',
      it: 'Mancano due cose: che tipo di atto è e di che anno. Ci sono tutte e due sul foglio, dette in un altro modo.',
    },
    form: {
      en: 'Look at the verb: what does the hand that signed say it did?',
      ru: 'Посмотри на глагол: что, по его словам, сделал тот, кто подписал?',
      es: 'Mirá el verbo: ¿qué dice que hizo la mano que firmó?',
      pt: 'Olhe o verbo: o que diz que fez a mão que assinou?',
      it: 'Guarda il verbo: che cosa dice di aver fatto la mano che ha firmato?',
    },
    year: {
      en: 'The first payment is the oldest one, and the list begins with the newest.',
      ru: 'Первый платёж самый старый, а список начинается с самого нового.',
      es: 'El primer pago es el más viejo, y la lista empieza por el más nuevo.',
      pt: 'O primeiro pagamento é o mais antigo, e a lista começa pelo mais novo.',
      it: "Il primo pagamento è il più vecchio, e l'elenco comincia dal più recente.",
    },
    done: {
      en: 'That is the whole trade. A scrap gives a word, words open a wallet, a paper names a line, and the Acta puts them together.',
      ru: 'Вот и всё ремесло. Обрывок даёт слово, слова открывают кошелёк, бумага называет строку, а Акт собирает всё вместе.',
      es: 'Ese es todo el oficio. Un retazo da una palabra, las palabras abren una billetera, un papel nombra una línea y el Acta lo junta todo.',
      pt: 'Esse é todo o ofício. Um pedaço dá uma palavra, as palavras abrem uma carteira, um papel indica uma linha e a Ata junta tudo.',
      it: "Il mestiere è tutto qui. Un frammento dà una parola, le parole aprono un wallet, un foglio indica una riga e l'Acta mette insieme tutto.",
    },
  },
  replies: {
    notListed: {
      en: '“{word}” is not on the list. The list holds 2048 English words and nothing else.',
      ru: 'Слова «{word}» нет в списке. В нём 2048 английских слов и больше ничего.',
      es: '“{word}” no está en la lista. La lista tiene 2048 palabras en inglés y nada más.',
      pt: '“{word}” não está na lista. A lista tem 2048 palavras em inglês e nada mais.',
      it: "“{word}” non è nell'elenco. L'elenco ha 2048 parole inglesi e nient'altro.",
    },
    sum: {
      en: 'With “{word}” the sum does not add up. Refused, and it cost you nothing.',
      ru: 'Со словом «{word}» сумма не сходится. Отказ, и он ничего тебе не стоил.',
      es: 'Con “{word}” la suma no da. Rechazada, y no te costó nada.',
      pt: 'Com “{word}” a soma não fecha. Recusada, e não custou nada.',
      it: 'Con “{word}” la somma non torna. Respinta, e non ti è costato niente.',
    },
    otherWallet: {
      en: 'With “{word}” the sum adds up, but some other wallet opens. Read the scrap again.',
      ru: 'Со словом «{word}» сумма сходится, но открывается какой-то другой кошелёк. Перечитай обрывок.',
      es: 'Con “{word}” la suma da, pero se abre otra billetera. Leé el retazo de nuevo.',
      pt: 'Com “{word}” a soma fecha, mas abre outra carteira. Leia o pedaço de novo.',
      it: 'Con “{word}” la somma torna, ma si apre un altro wallet. Rileggi il frammento.',
    },
    opened: {
      en: 'The folder is open. A paper has come with it, and an older folder.',
      ru: 'Папка открыта. Вместе с ней пришли бумага и ещё одна папка, постарше.',
      es: 'La carpeta está abierta. Con ella vino un papel, y otra carpeta más vieja.',
      pt: 'A pasta está aberta. Com ela veio um papel, e outra pasta mais antiga.',
      it: "La cartella è aperta. Con lei è arrivato un foglio, e un'altra cartella più vecchia.",
    },
    noLine: {
      en: 'The book goes by page and line, two numbers with a colon between them.',
      ru: 'В книге ищут по странице и строке: два числа через двоеточие.',
      es: 'En el libro se busca por página y línea: dos números con dos puntos en el medio.',
      pt: 'No livro se procura por página e linha: dois números com dois-pontos no meio.',
      it: 'Nel libro si cerca per pagina e riga: due numeri con i due punti in mezzo.',
    },
    otherLine: {
      en: 'That line is “{word}”. The paper names another one.',
      ru: 'На этой строке «{word}». На бумаге указана другая.',
      es: 'Esa línea es “{word}”. El papel nombra otra.',
      pt: 'Essa linha é “{word}”. O papel indica outra.',
      it: "Quella riga è “{word}”. Il foglio ne indica un'altra.",
    },
    line: {
      en: 'Line {number} is “{word}”.',
      ru: 'Строка {number}: «{word}».',
      es: 'La línea {number} es “{word}”.',
      pt: 'A linha {number} é “{word}”.',
      it: 'La riga {number} è “{word}”.',
    },
    notOwner: {
      en: '“{word}” is not in that phrase. The date mentions that folder, but a date is only a date.',
      ru: 'В этой фразе нет слова «{word}». Дата упоминает эту папку, но дата это только дата.',
      es: '“{word}” no está en esa frase. La fecha menciona esa carpeta, pero una fecha es solo una fecha.',
      pt: '“{word}” não está nessa frase. A data menciona essa pasta, mas uma data é só uma data.',
      it: '“{word}” non è in quella frase. La data nomina quella cartella, ma una data è solo una data.',
    },
    owner: {
      en: 'Yes: “{word}” is there. The row is that folder’s.',
      ru: 'Да, «{word}» там есть. Строка принадлежит этой папке.',
      es: 'Sí: “{word}” está ahí. La fila es de esa carpeta.',
      pt: 'Sim: “{word}” está lá. A linha é dessa pasta.',
      it: 'Sì: “{word}” è lì. La riga è di quella cartella.',
    },
    incomplete: {
      en: 'Choose the kind of paper and the year first.',
      ru: 'Сначала выбери вид бумаги и год.',
      es: 'Primero elegí la clase de papel y el año.',
      pt: 'Primeiro escolha o tipo de papel e o ano.',
      it: "Prima scegli il tipo di atto e l'anno.",
    },
    refused: {
      en: 'Refused. Something in the row is wrong. The registry never says what.',
      ru: 'Отклонено. Что-то в строке неверно. Что именно, канцелярия не говорит никогда.',
      es: 'Rechazada. Algo en la fila está mal. El registro nunca dice qué.',
      pt: 'Recusada. Algo na linha está errado. O registro nunca diz o quê.',
      it: 'Respinta. Qualcosa nella riga è sbagliato. Il registro non dice mai che cosa.',
    },
    accepted: {
      en: 'Accepted.',
      ru: 'Принято.',
      es: 'Aceptada.',
      pt: 'Aceita.',
      it: 'Accettata.',
    },
  },
};

const STEPS = ['word', 'book', 'owner', 'row', 'done'];

/** One go at the training folder. Kept in memory: it is never a save. */
export class Training {
  constructor() {
    this.reset();
  }

  reset() {
    this.step = 'word';
    this.book = null;
    this.form = '';
    this.year = '';
    this.refusals = 0;
    this.reply = null;
  }

  say(kind, key, fields = {}) {
    this.reply = { kind, key, fields };
  }

  /** A move of the player's: `action` names it, the core decides. */
  do(action, value = '') {
    if (action === 'again') {
      this.reset();
    } else if (action === 'word' && this.step === 'word') {
      this.tryWord(value);
    } else if (action === 'book' && this.step === 'book') {
      this.tryLine(value);
    } else if (action === 'owner' && this.step === 'owner') {
      this.tryOwner(value);
    } else if (action === 'form' && this.step === 'row') {
      if (TRAINING.forms.some(({ id }) => id === value)) this.form = value;
      this.reply = null;
    } else if (action === 'year' && this.step === 'row') {
      if (TRAINING.payments.some(({ year }) => year === value))
        this.year = value;
      this.reply = null;
    } else if (action === 'file' && this.step === 'row') {
      this.file();
    }
  }

  tryWord(value) {
    const word = normalize(String(value));
    if (!word) return;
    if (!WORD_INDEX.has(word)) {
      this.say('warn', 'notListed', { word });
      return;
    }
    const phrase = [word, ...FIRST.slice(1)].join(' ');
    try {
      validateMnemonic(phrase);
    } catch (error) {
      if (!(error instanceof MnemonicError)) throw error;
      this.say('danger', 'sum', { word });
      return;
    }
    if (word !== FIRST[0]) {
      this.say('warn', 'otherWallet', { word });
      return;
    }
    this.step = 'book';
    this.say('ok', 'opened');
  }

  tryLine(value) {
    const text = String(value).trim().replace(/^\D+/, '');
    const found = /^\d+\s*:\s*\d+$/.test(text)
      ? bookLookup(text.replace(/\s/g, ''))
      : null;
    if (!found) {
      this.say('warn', 'noLine');
      return;
    }
    if (found.word !== TRAINING.paper.word) {
      this.say('warn', 'otherLine', { word: found.word });
      return;
    }
    this.book = { number: found.number, word: found.word };
    this.step = 'owner';
    this.say('ok', 'line', this.book);
  }

  tryOwner(id) {
    const wallet = TRAINING.wallets.find((entry) => entry.id === id);
    if (!wallet) return;
    const { word } = this.book;
    if (!wallet.words.includes(word)) {
      this.say('warn', 'notOwner', { word });
      return;
    }
    this.step = 'row';
    this.say('ok', 'owner', { word });
  }

  file() {
    if (!this.form || !this.year) {
      this.say('warn', 'incomplete');
      return;
    }
    if (this.form !== TRAINING.form || this.year !== TRAINING.year) {
      this.refusals += 1;
      this.say('danger', 'refused');
      return;
    }
    this.step = 'done';
    this.say('ok', 'accepted');
  }

  /** What the pencil points at: a refusal is explained the second time. */
  get pointing() {
    if (this.step !== 'row' || this.refusals < 2) return this.step;
    return this.form === TRAINING.form ? 'year' : 'form';
  }

  view(lang) {
    const at = STEPS.indexOf(this.step);
    const opened = at > 0;
    const pointing = this.pointing;
    const underlined = { book: 'member', form: 'form', year: 'date' }[pointing];
    const words = (entry, i) =>
      entry.words.map((word, slot) => ({
        word: !opened && i === 0 && slot === 0 ? '' : word,
        hit: at > STEPS.indexOf('owner') && word === this.book?.word,
      }));
    return {
      step: this.step,
      index: at + 1,
      total: STEPS.length,
      pencil: pick(TRAINING.pencil[pointing], lang),
      reply: this.reply && {
        kind: this.reply.kind,
        text: fill(
          pick(TRAINING.replies[this.reply.key], lang),
          this.reply.fields,
        ),
      },
      shape: TRAINING.shape,
      clue: pick(TRAINING.clue, lang),
      wallets: TRAINING.wallets.slice(0, opened ? 2 : 1).map((entry, i) => ({
        id: entry.id,
        name: fill(pick(TRAINING.name, lang), { n: i + 1 }),
        words: words(entry, i),
      })),
      paper: opened
        ? {
            title: pick(TRAINING.paperTitle, lang),
            lines: Object.entries(TRAINING.lines).map(([id, text]) => ({
              id,
              text: fill(pick(text, lang), TRAINING.paper),
              pen: id === underlined,
            })),
          }
        : null,
      book: this.book,
      forms: TRAINING.forms.map(({ id, label }) => ({
        id,
        label: pick(label, lang),
      })),
      form: this.form,
      payments: TRAINING.payments,
      year: this.year,
    };
  }
}

// ---------------------------------------------------------------------------
// The marks
// ---------------------------------------------------------------------------
// One at a time, where the player is, the first time it is of use. `done` says
// it is of none any more: they got there on their own, or have been taught.
// `go` names the place it speaks of, where that is somewhere else.

export const MARKS = [
  {
    id: 'desk',
    place: 'desk',
    done: (now) => now.closed > 0,
    text: {
      en: 'Begin with this folder. Everything else can wait until it is closed.',
      ru: 'Начни с этой папки. Всё остальное подождёт, пока она не закрыта.',
      es: 'Empezá por esta carpeta. Todo lo demás puede esperar hasta que la cierres.',
      pt: 'Comece por esta pasta. Todo o resto pode esperar até ela ser fechada.',
      it: 'Comincia da questa cartella. Tutto il resto può aspettare finché non è chiusa.',
    },
  },
  {
    id: 'clue',
    place: 'case',
    when: (now) => now.caseId === 1 && !now.solved,
    done: (now) => now.trained || now.filled > 0 || now.closed > 0,
    text: {
      en: 'Three scraps. Each says something about the words: how many times, which place, what kind. None says a word outright.',
      ru: 'Три обрывка. Каждый говорит что-то о словах: сколько раз, на каком месте, какое. Прямо слово не называет ни один.',
      es: 'Tres retazos. Cada uno dice algo de las palabras: cuántas veces, en qué lugar, de qué clase. Ninguno dice una palabra directamente.',
      pt: 'Três pedaços. Cada um diz algo sobre as palavras: quantas vezes, em que lugar, de que tipo. Nenhum diz uma palavra diretamente.',
      it: 'Tre frammenti. Ognuno dice qualcosa delle parole: quante volte, in che posto, di che tipo. Nessuno dice una parola apertamente.',
    },
  },
  {
    id: 'list',
    place: 'case',
    go: 'words',
    when: (now) => now.caseId === 1 && !now.solved,
    done: (now) => now.trained || now.filled > 0 || now.closed > 0,
    text: {
      en: 'All the words are on one list. Type the first letters, or a number: the clue may give either.',
      ru: 'Все слова есть в одном списке. Введи первые буквы или номер: улика может дать и то и другое.',
      es: 'Todas las palabras están en una lista. Escribí las primeras letras, o un número: la pista puede dar cualquiera de los dos.',
      pt: 'Todas as palavras estão em uma lista. Digite as primeiras letras ou um número: a pista pode dar qualquer um dos dois.',
      it: "Tutte le parole sono in un elenco. Scrivi le prime lettere o un numero: l'indizio può dare l'uno o l'altro.",
    },
  },
  {
    id: 'derive',
    place: 'case',
    when: (now) => now.caseId === 1 && !now.solved && now.filled >= 12,
    done: (now) => now.trained || now.closed > 0,
    text: {
      en: 'Twelve words are in. Press the button: the last word will check the rest, and a wrong try costs nothing.',
      ru: 'Двенадцать слов на месте. Жми кнопку: последнее слово проверит остальные, а неверная попытка ничего не стоит.',
      es: 'Ya están las doce palabras. Apretá el botón: la última controla a las demás, y un intento fallido no cuesta nada.',
      pt: 'As doze palavras estão no lugar. Aperte o botão: a última confere as outras, e uma tentativa errada não custa nada.',
      it: "Le dodici parole ci sono. Premi il pulsante: l'ultima controlla le altre, e un tentativo sbagliato non costa niente.",
    },
  },
  {
    id: 'paper',
    place: 'case',
    go: 'acta',
    when: (now) => now.solved && now.unread > 0,
    done: (now) => now.closed > 0 && now.papers > now.unread,
    text: {
      en: 'Papers have come with it. They are in the Acta. Read them before the next case.',
      ru: 'С делом пришли бумаги, они лежат в Акте. Прочитай их до следующего дела.',
      es: 'Con el caso llegaron papeles. Están en el Acta. Leelos antes del próximo caso.',
      pt: 'Com o caso chegaram papéis. Estão na Ata. Leia antes do próximo caso.',
      it: "Con il caso sono arrivati dei fogli. Sono nell'Acta. Leggili prima del prossimo caso.",
    },
  },
  {
    id: 'acta',
    place: 'acta',
    when: (now) => now.papers > 0,
    done: (now) => now.trained,
    text: {
      en: 'One row for each wallet. A paper gives a page and a line, the book makes a word of them, and the word is in somebody’s phrase. It stays a draft until all the rows are filed.',
      ru: 'По строке на каждый кошелёк. Бумага даёт страницу и строку, книга делает из них слово, а слово стоит в чьей-то фразе. Пока не поданы все строки, это черновик.',
      es: 'Una fila por cada billetera. Un papel da una página y una línea, el libro las hace palabra, y la palabra está en la frase de alguna. Queda como borrador hasta que presentes todas las filas.',
      pt: 'Uma linha para cada carteira. Um papel dá uma página e uma linha, o livro faz delas uma palavra, e a palavra está na frase de alguma. Fica como rascunho até todas as linhas serem entregues.',
      it: 'Una riga per ogni wallet. Un foglio dà una pagina e una riga, il libro ne fa una parola, e la parola sta nella frase di qualcuno. Resta una bozza finché non presenti tutte le righe.',
    },
  },
  {
    id: 'ledger',
    place: 'ledger',
    when: (now) => now.papers > 0,
    text: {
      en: 'Years are kept here. Put in an address and go down to its oldest payment.',
      ru: 'Годы хранятся здесь. Введи адрес и спустись к самому старому платежу.',
      es: 'Los años se guardan acá. Poné una dirección y bajá hasta el pago más viejo.',
      pt: 'Os anos ficam aqui. Coloque um endereço e desça até o pagamento mais antigo.',
      it: 'Gli anni sono custoditi qui. Inserisci un indirizzo e scendi fino al pagamento più vecchio.',
    },
  },
  {
    id: 'city',
    place: 'city',
    when: (now) => now.closed > 0,
    text: {
      en: 'There is no need to light all 2048. The story goes on without them; the rest are for whoever wants more.',
      ru: 'Все 2048 зажигать не нужно. Сюжет идёт и без них, остальные для тех, кому хочется ещё.',
      es: 'No hace falta encender las 2048. La historia sigue sin ellas; las demás son para quien quiera más.',
      pt: 'Não é preciso acender todas as 2048. A história segue sem elas; as outras são para quem quiser mais.',
      it: 'Non serve accenderle tutte e 2048. La storia va avanti anche senza; le altre sono per chi ne vuole ancora.',
    },
  },
  {
    id: 'line',
    place: 'line',
    text: {
      en: 'People write here when a block lands, about every ten minutes. Nobody is waiting, so play on.',
      ru: 'Сюда пишут, когда выходит блок, примерно раз в десять минут. Ждать не нужно, играй дальше.',
      es: 'Acá escriben cuando cae un bloque, más o menos cada diez minutos. No hace falta esperar: seguí jugando.',
      pt: 'Aqui escrevem quando sai um bloco, mais ou menos a cada dez minutos. Não é preciso esperar: continue jogando.',
      it: 'Qui scrivono quando esce un blocco, più o meno ogni dieci minuti. Non serve aspettare: continua a giocare.',
    },
  },
  {
    id: 'complete',
    place: 'complete',
    when: (now) => now.refused,
    text: {
      en: 'It takes a whole phrase with one hole in it. For twelve words that is eleven of them and one ? where the missing one goes.',
      ru: 'Сюда вводят целую фразу с одним пропуском. Для двенадцати слов это одиннадцать слов и один ? на месте недостающего.',
      es: 'Lleva una frase entera con un solo hueco. Para doce palabras son once, y un ? en el lugar de la que falta.',
      pt: 'Leva uma frase inteira com um único buraco. Para doze palavras são onze, e um ? no lugar da que falta.',
      it: 'Vuole una frase intera con un solo buco. Per dodici parole sono undici, e un ? al posto di quella che manca.',
    },
  },
];

// ---------------------------------------------------------------------------
// The buttons
// ---------------------------------------------------------------------------

export const WORDS = {
  skip: {
    en: 'Skip',
    ru: 'Пропустить',
    es: 'Saltar',
    pt: 'Pular',
    it: 'Salta',
  },
  back: { en: 'Back', ru: 'Назад', es: 'Atrás', pt: 'Voltar', it: 'Indietro' },
  next: {
    en: 'Next',
    ru: 'Дальше',
    es: 'Siguiente',
    pt: 'Avançar',
    it: 'Avanti',
  },
  of: { en: 'of', ru: 'из', es: 'de', pt: 'de', it: 'di' },
  lang: {
    en: 'Language',
    ru: 'Язык',
    es: 'Idioma',
    pt: 'Idioma',
    it: 'Lingua',
  },
  tryIt: {
    en: 'Try it on a training folder',
    ru: 'Попробовать на учебной папке',
    es: 'Probar con una carpeta de práctica',
    pt: 'Testar com uma pasta de treino',
    it: 'Prova con una cartella di prova',
  },
  toCase: {
    en: 'Straight to the first case',
    ru: 'Сразу к первому делу',
    es: 'Directo al primer caso',
    pt: 'Direto ao primeiro caso',
    it: 'Subito al primo caso',
  },
  training: {
    en: 'Training folder',
    ru: 'Учебная папка',
    es: 'Carpeta de práctica',
    pt: 'Pasta de treino',
    it: 'Cartella di prova',
  },
  close: {
    en: 'Close',
    ru: 'Закрыть',
    es: 'Cerrar',
    pt: 'Fechar',
    it: 'Chiudi',
  },
  scrap: {
    en: 'Scrap',
    ru: 'Обрывок',
    es: 'Retazo',
    pt: 'Pedaço',
    it: 'Frammento',
  },
  check: {
    en: 'Check',
    ru: 'Проверить',
    es: 'Comprobar',
    pt: 'Conferir',
    it: 'Controlla',
  },
  missing: {
    en: 'The missing word',
    ru: 'Недостающее слово',
    es: 'La palabra que falta',
    pt: 'A palavra que falta',
    it: 'La parola che manca',
  },
  book: {
    en: 'The book: page and line',
    ru: 'Книга: страница и строка',
    es: 'El libro: página y línea',
    pt: 'O livro: página e linha',
    it: 'Il libro: pagina e riga',
  },
  lookUp: {
    en: 'Look up',
    ru: 'Найти',
    es: 'Buscar',
    pt: 'Procurar',
    it: 'Cerca',
  },
  whose: {
    en: 'Whose paper is it?',
    ru: 'Чья это бумага?',
    es: '¿De quién es el papel?',
    pt: 'De quem é o papel?',
    it: 'Di chi è il foglio?',
  },
  form: {
    en: 'What kind of paper',
    ru: 'Что это за бумага',
    es: 'Qué clase de papel',
    pt: 'Que tipo de papel',
    it: 'Che tipo di atto',
  },
  payments: {
    en: 'Payments to training folder 1',
    ru: 'Платежи на учебную папку 1',
    es: 'Pagos a la carpeta de práctica 1',
    pt: 'Pagamentos à pasta de treino 1',
    it: 'Pagamenti alla cartella di prova 1',
  },
  file: {
    en: 'File the row',
    ru: 'Подать строку',
    es: 'Presentar la fila',
    pt: 'Entregar a linha',
    it: 'Presenta la riga',
  },
  again: {
    en: 'Once more',
    ru: 'Ещё раз',
    es: 'Otra vez',
    pt: 'Mais uma vez',
    it: 'Ancora una volta',
  },
  begin: {
    en: 'Open the first case',
    ru: 'Открыть первое дело',
    es: 'Abrir el primer caso',
    pt: 'Abrir o primeiro caso',
    it: 'Apri il primo caso',
  },
  show: {
    en: 'Show me where',
    ru: 'Показать где',
    es: 'Mostrame dónde',
    pt: 'Mostrar onde',
    it: 'Fammi vedere dove',
  },
  gotIt: {
    en: 'Got it',
    ru: 'Понятно',
    es: 'Entendido',
    pt: 'Entendi',
    it: 'Capito',
  },
  howTo: {
    en: 'How to play',
    ru: 'Как играть',
    es: 'Cómo se juega',
    pt: 'Como se joga',
    it: 'Come si gioca',
  },
  howToHelp: {
    en: 'The film is six short pages, the training folder takes about two minutes. The pencil marks come up again where they are needed.',
    ru: 'В заставке шесть коротких страниц, учебная папка занимает минуты две. Карандашные пометки снова появятся там, где нужны.',
    es: 'La película tiene seis páginas cortas, la carpeta de práctica lleva unos dos minutos. Las marcas de lápiz vuelven a aparecer donde hacen falta.',
    pt: 'O filme tem seis páginas curtas, a pasta de treino leva uns dois minutos. As marcas de lápis voltam a aparecer onde fazem falta.',
    it: 'Il filmato ha sei pagine brevi, la cartella di prova richiede circa due minuti. I segni a matita ricompaiono dove servono.',
  },
  film: {
    en: 'Watch the film',
    ru: 'Посмотреть заставку',
    es: 'Ver la película',
    pt: 'Ver o filme',
    it: 'Guarda il filmato',
  },
  marks: {
    en: 'Pencil marks again',
    ru: 'Снова показать пометки',
    es: 'Marcas de lápiz otra vez',
    pt: 'Marcas de lápis de novo',
    it: 'Di nuovo i segni a matita',
  },
  marksOn: {
    en: 'They will come up as you go.',
    ru: 'Они появятся по ходу игры.',
    es: 'Van a aparecer mientras jugás.',
    pt: 'Elas vão aparecer enquanto você joga.',
    it: 'Compariranno mentre giochi.',
  },
};

/** The buttons, in one language. */
export const words = (lang) =>
  Object.fromEntries(
    Object.entries(WORDS).map(([key, text]) => [key, pick(text, lang)]),
  );

// ---------------------------------------------------------------------------
// Who has been shown what
// ---------------------------------------------------------------------------

/** The pages a first case is reached from, in either build. */
const LEADING = ['desk', 'cases', 'terminal', 'about'];

export class Onboarding {
  constructor({ progress, journal }) {
    this.progress = progress;
    this.data = Onboarding.read();
    if (this.data) return;
    // No record: either nobody has played here, or they did before there was
    // anything to record. The second kind knows the way.
    const played =
      progress.solved.length > 0 ||
      progress.taken.length > 0 ||
      Object.keys(progress.hints).length > 0 ||
      journal.all().length > 0;
    this.data = { film: played, trained: played, marks: !played, seen: [] };
    this.save();
  }

  static read() {
    try {
      const data = JSON.parse(read(KEY));
      if (!data || typeof data !== 'object' || !Array.isArray(data.seen))
        return null;
      return {
        film: data.film === true,
        trained: data.trained === true,
        marks: data.marks === true,
        seen: data.seen.map(String),
      };
    } catch {
      return null;
    }
  }

  save() {
    write(KEY, JSON.stringify(this.data));
  }

  // ---- the film -------------------------------------------------------------

  wantsFilm() {
    return !this.data.film;
  }

  filmDone() {
    this.data.film = true;
    this.save();
  }

  film(lang, build) {
    return {
      ...FILM_STAGE,
      frames: FILM.map((frame) => ({
        id: frame.id,
        seconds: frame.seconds,
        title: pick(frame.title, lang),
        caption: pick(
          (build === 'mac' && frame.macCaption) || frame.caption,
          lang,
        ),
        shapes: frame.shapes.map((shape) => ({
          ...shape,
          ...(shape.d ? { curve: curveOf(shape) } : {}),
          ...(shape.text?.en ? { text: pick(shape.text, lang) } : {}),
        })),
      })),
    };
  }

  // ---- the training folder --------------------------------------------------

  trained() {
    this.data.trained = true;
    this.save();
  }

  // ---- the marks ------------------------------------------------------------

  /** What the marks go by; the page adds what only it knows. */
  now(page = {}) {
    const folder = papers(this.progress);
    return {
      closed: this.progress.solved.length,
      papers: folder.length,
      unread: folder.filter((paper) => isUnread(this.progress, paper)).length,
      trained: this.data.trained,
      filled: 0,
      ...page,
      solved: page.caseId ? this.progress.isSolved(page.caseId) : false,
    };
  }

  /** The mark to show at `place`, if there is one. */
  mark(place, page, lang) {
    if (!this.data.marks) return null;
    const now = this.now(page);
    const next = MARKS.find(
      (mark) =>
        mark.place === place &&
        !this.data.seen.includes(mark.id) &&
        !mark.done?.(now) &&
        (!mark.when || mark.when(now)),
    );
    return next
      ? { id: next.id, go: next.go || '', text: pick(next.text, lang) }
      : null;
  }

  seen(id) {
    if (this.data.seen.includes(id)) return;
    this.data.seen.push(id);
    this.save();
  }

  /** The pages to go by until a first case is closed; none once it is. */
  leading() {
    return this.data.marks && this.progress.solved.length === 0 ? LEADING : [];
  }

  /** Until then a page that does not lead to a first case is dimmed. */
  quiet(panel) {
    const leading = this.leading();
    return leading.length > 0 && !leading.includes(panel);
  }

  /** All the marks once more, asked for under About. */
  again() {
    this.data = { ...this.data, marks: true, trained: false, seen: [] };
    this.save();
  }
}
