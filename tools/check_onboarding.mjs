// The way in — the film, the training folder and the pencil marks — checked
// under Node.
//
// Two promises are held here. A newcomer is shown each thing once and an old
// player is shown nothing; and nothing in it gives away a case: the phrases,
// the paper and the book line are made up, though the checks on them are real.

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const { FILM, FILM_STAGE, MARKS, Onboarding, TRAINING, Training, WORDS } =
  await import('../docs/js/onboarding.js');
const { ProgressStore, caseForMnemonic, LANGS } = await import(
  '../docs/js/core.js'
);
const { Journal } = await import('../docs/js/journal.js');
const { validateMnemonic } = await import('../docs/js/crypto/bip39.js');
const { bookLookup, STORY } = await import('../docs/js/story.js');

const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

const fresh = () => {
  storage.clear();
  return new Onboarding({
    progress: new ProgressStore(),
    journal: new Journal(),
  });
};

// ---- the copy ---------------------------------------------------------------

const texts = [];
const walk = (node) => {
  if (!node || typeof node !== 'object') return;
  if ('en' in node) texts.push(node);
  else for (const value of Object.values(node)) walk(value);
};
for (const copy of [FILM, MARKS, TRAINING, WORDS]) walk(copy);
const blanks = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
check(
  texts.length > 60 &&
    texts.every((text) =>
      LANGS.every(
        (lang) => text[lang]?.trim() && blanks(text[lang]) === blanks(text.en),
      ),
    ),
  `${texts.length} texts in ${LANGS.length} languages`,
);
const tu =
  /\b(haz|pulsa|puedes|tienes|quieres|necesitas|has|cartera|escribe)\b/i;
const slip = texts.find((text) => tu.test(text.es));
check(!slip, `Spanish says vos ${slip ? slip.es : ''}`);

// ---- the film ---------------------------------------------------------------

check(FILM.length === 6, 'the film has six frames');
for (const frame of FILM) {
  for (const shape of frame.shapes) {
    const points = shape.d || [
      [shape.x, shape.y],
      [shape.x + (shape.w || 0), shape.y + (shape.h || 0)],
    ];
    for (const [x, y] of points) {
      if (
        !(x >= 0 && y >= 0 && x <= FILM_STAGE.width && y <= FILM_STAGE.height)
      )
        check(false, `${frame.id}: ${JSON.stringify(shape)} is off the stage`);
    }
    const ends = [
      (shape.at || 0) + (shape.dur || 0),
      shape.pen ? shape.pen + 0.6 : 0,
      shape.out || 0,
    ];
    if (Math.max(...ends) > frame.seconds)
      check(false, `${frame.id}: ${JSON.stringify(shape)} comes too late`);
  }
}
check(true, 'every shape is on the stage and in time');
check(
  FILM.every((frame) => frame.seconds <= 4),
  'a drawing is done before anybody waits for it',
);
{
  const long = FILM.flatMap(({ id, title, caption, macCaption }) =>
    LANGS.flatMap((lang) => [
      title?.[lang]?.length <= 28 ? null : `${id} ${lang}: title`,
      ...[caption, macCaption].map((text) =>
        !text || text[lang].length <= 110
          ? null
          : `${id} ${lang}: ${text[lang]}`,
      ),
    ]),
  ).filter(Boolean);
  check(
    !long.length,
    `a frame is a short title and a line or two ${long.join('; ')}`,
  );
}
check(
  !WORDS.pause && !WORDS.play && WORDS.of && WORDS.lang,
  'it waits for the player, so there is nothing to pause',
);

{
  const onboarding = fresh();
  const mac = onboarding.film('en', 'mac');
  const web = onboarding.film('en', 'web');
  check(
    [mac, web].every(
      ({ frames }) =>
        frames.length === 6 &&
        frames.every(({ title }) => title && typeof title === 'string'),
    ),
    'both builds show all of it, each frame under its title',
  );
  const says = (film, word) =>
    film.frames.some((frame) => frame.caption.toLowerCase().includes(word));
  check(
    says(mac, 'window') && !says(web, 'window'),
    'the web promises no city it does not have',
  );
  check(
    mac.frames.every((frame) =>
      frame.shapes.every((s) => !s.text || typeof s.text === 'string'),
    ),
    'the words on the stage arrive in one language',
  );
  const drawn = web.frames.flatMap((frame) => frame.shapes);
  check(
    drawn
      .filter((shape) => shape.d)
      .every(
        ({ d, curve, k }) =>
          curve[0].join() === d[0].join() &&
          curve.length === (k === 'pen' ? d.length : d.length + 1) &&
          curve
            .slice(1)
            .every(
              (to, i) =>
                (to.length === 2 || to.length === 6) &&
                to.slice(-2).join() === d[(i + 1) % d.length].join(),
            ),
      ),
    'a stroke arrives as one curve through its points, an outline closed',
  );
}

// ---- who is shown what ------------------------------------------------------

{
  const onboarding = fresh();
  check(onboarding.wantsFilm(), 'a newcomer is shown the film');
  onboarding.filmDone();
  check(!onboarding.wantsFilm(), 'and only once');
  check(
    !new Onboarding({
      progress: new ProgressStore(),
      journal: new Journal(),
    }).wantsFilm(),
    'also after a restart',
  );
}
for (const [name, seed] of [
  ['a closed case', (p) => p.markSolved(1)],
  ['a taken contract', (p) => p.take(40)],
  ['a hint', (p) => p.useHint(1)],
  ['a journal', (_p, j) => j.push({ tool: 'search', title: 'abandon' })],
]) {
  storage.clear();
  const progress = new ProgressStore();
  const journal = new Journal();
  seed(progress, journal);
  const onboarding = new Onboarding({ progress, journal });
  check(
    !onboarding.wantsFilm() &&
      !onboarding.quiet('board') &&
      onboarding.mark('desk', {}, 'en') === null,
    `${name} means the player is not new`,
  );
}
{
  fresh();
  const journal = new Journal();
  journal.push({ tool: 'search', title: 'opened while the film ran' });
  check(
    new Onboarding({ progress: new ProgressStore(), journal }).wantsFilm(),
    'leaving halfway through the film does not make an old player',
  );
}
{
  storage.clear();
  storage.set('enigma-terminal/onboarding/v1', '{"film":5,"marks":[');
  const onboarding = new Onboarding({
    progress: new ProgressStore(),
    journal: new Journal(),
  });
  check(onboarding.wantsFilm(), 'a broken record is no record');
}

// ---- the training folder ----------------------------------------------------

for (const wallet of TRAINING.wallets) {
  const phrase = wallet.words.join(' ');
  validateMnemonic(phrase);
  if (caseForMnemonic(phrase)) check(false, `${phrase} opens a real case`);
}
check(
  new Set(TRAINING.wallets.flatMap((w) => w.words)).size === 24,
  'two valid phrases that share no word and open no case',
);
{
  const line = bookLookup(TRAINING.paper.place);
  check(
    line?.word === TRAINING.paper.word && !STORY.book[line.number],
    'the paper names a line of the book that the story does not use',
  );
  check(
    TRAINING.wallets[1].words.includes(line.word) &&
      !TRAINING.wallets[0].words.includes(line.word),
    'and it belongs to the other folder, as the real ones do',
  );
}

const before = JSON.stringify([...storage]);
{
  const training = new Training();
  const at = () => training.view('en');
  const reply = () => at().reply?.kind;
  check(at().step === 'word' && !at().paper, 'it begins with a word');
  check(
    !JSON.stringify(at()).includes(TRAINING.wallets[0].words[0]),
    'and does not say which',
  );
  training.do('word', 'zebrafish');
  check(at().step === 'word' && reply() === 'warn', 'a word off the list');
  training.do('word', 'rice');
  check(
    at().step === 'word' && reply() === 'danger',
    'a word the checksum refuses',
  );
  training.do('word', 'route');
  check(
    at().step === 'word' && reply() === 'warn',
    'a word that opens some other wallet',
  );
  training.do('word', ' River ');
  check(at().step === 'book' && at().paper, 'the right one brings a paper');
  training.do('book', '1:1');
  check(at().step === 'book' && reply() === 'warn', 'the wrong line');
  training.do('book', 'nonsense');
  check(at().step === 'book' && reply() === 'warn', 'not a line at all');
  training.do('book', TRAINING.paper.place);
  check(at().step === 'owner' && at().book.word, 'the line gives its word');
  training.do('owner', TRAINING.wallets[0].id);
  check(
    at().step === 'owner' && reply() === 'warn',
    'the date points at a folder, the word does not',
  );
  training.do('owner', TRAINING.wallets[1].id);
  check(at().step === 'row', 'the word decides whose row it is');
  training.do('file');
  check(at().step === 'row' && reply() === 'warn', 'an empty row is not filed');
  training.do('form', 'refusal');
  training.do('year', '2024');
  const plain = at().pencil;
  training.do('file');
  check(
    at().step === 'row' && reply() === 'danger' && at().pencil === plain,
    'a wrong row is refused, and nothing says where',
  );
  training.do('file');
  check(at().pencil !== plain, 'the second time the pencil helps');
  training.do('form', TRAINING.form);
  training.do('file');
  check(at().step === 'row', 'half right is still wrong');
  training.do('year', TRAINING.year);
  training.do('file');
  check(at().step === 'done' && reply() === 'ok', 'and then it is accepted');
  training.do('again');
  check(at().step === 'word' && !at().reply, 'it can be done over');
  check(
    Math.min(...TRAINING.payments.map((p) => Number(p.year))) ===
      Number(TRAINING.year) && TRAINING.payments.at(-1).year === TRAINING.year,
    'the year is the oldest payment, at the bottom as in a real history',
  );
}
check(
  JSON.stringify([...storage]) === before,
  'none of it touches the save or the journal',
);

// ---- the marks --------------------------------------------------------------

{
  const onboarding = fresh();
  const progress = onboarding.progress;
  onboarding.filmDone();
  const id = (place, ctx = {}) => onboarding.mark(place, ctx, 'en')?.id ?? null;
  const first = { caseId: 1, filled: 0 };
  check(id('desk') === 'desk', 'the desk says where to begin');
  check(
    ['board', 'ledger', 'forge', 'games'].every((id) => onboarding.quiet(id)) &&
      ['desk', 'cases', 'terminal', 'about'].every(
        (id) => !onboarding.quiet(id),
      ),
    'what does not lead to a first case is dimmed until it is closed',
  );
  check(id('case', { caseId: 2, filled: 0 }) === null, 'only in case 1');
  check(id('case', first) === 'clue', 'case 1 begins with the scraps');
  check(id('case', first) === 'clue', 'and stays there until it is read');
  onboarding.seen('clue');
  check(id('case', first) === 'list', 'then the list');
  check(
    onboarding.mark('case', first, 'en').go === 'words',
    'and the mark can take the player to it',
  );
  check(
    id('case', { caseId: 1, filled: 3 }) === null,
    'nobody who is typing needs either',
  );
  check(
    id('case', { caseId: 1, filled: 12 }) === 'derive',
    'twelve words: the button',
  );
  check(id('acta') === null, 'the Acta waits for a paper');
  check(id('complete') === null, 'the recovery tool waits for a refusal');
  check(
    id('complete', { refused: true }) === 'complete',
    'and then shows what it takes',
  );
  const { closeCase } = await import('../docs/js/story.js');
  const { caseById } = await import('../docs/js/core.js');
  closeCase(progress, caseById(1), { height: 900000, lang: 'en' });
  check(
    !onboarding.quiet('board') && id('desk') === null,
    'a closed case ends that',
  );
  check(
    id('case', { caseId: 1, filled: 12 }) === 'paper',
    'and points at the paper it brought',
  );
  check(
    onboarding.mark('case', { caseId: 1 }, 'en').go === 'acta',
    'which is in the Acta, a page nobody finds alone',
  );
  check(id('acta') === 'acta', 'the Acta explains a row');
  onboarding.seen('acta');
  check(id('acta') === null, 'once');
  for (const place of ['city', 'line', 'ledger']) {
    check(id(place) === place, `${place} has a word of its own`);
    onboarding.seen(place);
    check(id(place) === null, `and ${place} says it once`);
  }
  onboarding.again();
  check(id('city') === 'city', 'the marks can be asked for again');
  check(!onboarding.wantsFilm(), 'which does not start the film');
}
{
  const onboarding = fresh();
  onboarding.filmDone();
  onboarding.trained();
  const id = (place, ctx) => onboarding.mark(place, ctx, 'en')?.id ?? null;
  check(
    id('case', { caseId: 1, filled: 0 }) === null && id('desk', {}) === 'desk',
    'the folder has taught the case already',
  );
}

// ---- nothing is given away --------------------------------------------------

{
  const { SOLUTIONS } = JSON.parse(process.env.ONBOARDING_ANSWERS || '{}');
  const copy = [...new Set(texts.map((text) => text.en))].join(' ');
  for (const phrase of SOLUTIONS || []) {
    const words = [...new Set(phrase.split(' '))].filter((w) => w.length > 5);
    const told = words.filter((w) => new RegExp(`\\b${w}\\b`, 'i').test(copy));
    if (told.length) check(false, `the way in says ${told.join(', ')}`);
  }
  check(true, `${(SOLUTIONS || []).length} answers are not in the copy`);
}

console.log('onboarding check passed');
