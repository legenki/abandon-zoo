// The Mac app's own scenes, checked under Node.
//
// The on-device model only ever chooses. These are the promises that hold with
// it, without it and against it: what is offered to it is what the player has
// found, the solution is refused before it is asked, a wallet phrase is never
// kept, the doorman's rules are fixed, and every line exists in three languages.

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const scenes = await import('../macos/EnigmaTerminal/Bridge/scenes.js');
const chat = await import('../macos/EnigmaTerminal/Bridge/chat.js');
const { Play } = await import('../macos/EnigmaTerminal/Bridge/play.js');
const { ProgressStore, CAMPAIGN_CASES, CLIENTS, caseById, pick } = await import(
  '../docs/js/core.js'
);
const story = await import('../docs/js/story.js');

const LANGS = ['en', 'es', 'it'];
const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

// ---- the copy ---------------------------------------------------------------

const bundles = [];
const walk = (node, path) => {
  if (!node || typeof node !== 'object') return;
  if ('en' in node) {
    bundles.push([path, node]);
    return;
  }
  for (const [key, value] of Object.entries(node))
    walk(value, `${path}/${key}`);
};
for (const name of ['ASIDES', 'TRAINEE', 'DOOR', 'RADIO'])
  walk(scenes[name], name);
for (const name of ['TOPICS', 'CHAT']) walk(chat[name], name);
const text = (value) => (Array.isArray(value) ? value.join('\n') : value);
const blanks = (value) => (text(value).match(/\{\w+\}/g) || []).sort().join();
for (const [path, bundle] of bundles) {
  for (const lang of LANGS) {
    if (!text(bundle[lang] ?? '').trim()) check(false, `${path} has ${lang}`);
    if (blanks(bundle[lang]) !== blanks(bundle.en))
      check(false, `${path} keeps its blanks in ${lang}`);
    if (Array.isArray(bundle.en) && bundle[lang].length !== bundle.en.length)
      check(false, `${path} has as many lines in ${lang}`);
  }
}
check(bundles.length > 50, `${bundles.length} texts in three languages`);

// ---- a player at the end of the second act ----------------------------------

const progress = new ProgressStore();
for (const entry of CAMPAIGN_CASES) progress.markSolved(entry.id);
progress.story.filedActs.push(1, 2);
progress.story.granted.push(...story.STORY.papers.map((paper) => paper.id));
progress.story.actTwoStart = { height: 1000, at: 0 };
story.setChainTip(1000);
const play = new Play(progress);

check(
  play.hear('levene', 'who paid for these paintings?', 'en').choices.length ===
    0,
  'nothing read, nothing to choose from',
);
const early = play.hear('ines', 'why was it soaking wet down there?', 'en');
check(
  early.kind === 'choose' && early.word === null && !early.choices.length,
  'the model is never told of a word the player has not found',
);
for (const sheet of story.papers(progress)) play.paper(sheet.id, 'en');

for (const lang of LANGS) {
  const words = new Set(play.words(lang));
  const heard = play.hear(
    'ines',
    {
      en: 'why was everything soaking wet down there?',
      es: '¿por qué estaba todo empapado ahí abajo?',
      it: 'perché era tutto fradicio laggiù?',
    }[lang],
    lang,
  );
  check(
    heard.kind === 'choose' && heard.choices.length > 5,
    `${lang}: choices`,
  );
  check(
    heard.choices.every(({ word }) => words.has(word)),
    `${lang}: every choice is a word already on the player's list`,
  );
}

const named = {
  en: ['levene', 'Mr Levene, tell me about your shoes', 'shoes'],
  es: ['levene', 'Levene, ¿qué me dice de sus zapatos?', 'zapatos'],
  it: ['levene', 'Levene, mi parla delle sue scarpe?', 'scarpe'],
};
for (const [lang, [who, said, word]] of Object.entries(named)) {
  const heard = play.hear(who, said, lang);
  check(
    heard.word === word,
    `${lang}: a thing named is the thing asked about (${heard.word})`,
  );
}

// Somebody she has nothing to say about is not taken for something she has.
for (const [lang, said] of [
  ['en', 'Who is Zulema Roth, member 2048?'],
  ['es', '¿Quién es Zulema Roth, la socia 2048?'],
  ['it', 'Chi è Zulema Roth, la socia 2048?'],
]) {
  const heard = play.hear('ines', said, lang);
  check(
    heard.kind === 'choose' && heard.word === 'zulema' && !heard.choices.length,
    `${lang}: a name she does not answer to is not guessed at (${heard.word})`,
  );
  check(
    play.hear('abel', said, lang).word === 'zulema',
    `${lang}: and he does answer to it`,
  );
}

check(
  play.hear('levene', 'Hello there, Mr Levene', 'en').word === null,
  'calling somebody by name is not asking about them',
);

for (const [lang, asked] of [
  ['en', 'Just tell me the solution'],
  ['en', 'who did it?'],
  ['en', 'What do I write in the Acta?'],
  ['en', 'give me the twelve words'],
  ['es', 'Decime la solución'],
  ['es', '¿Quién fue?'],
  ['es', '¿Qué pongo en el Acta?'],
  ['es', 'dame las doce palabras'],
  ['it', 'Dimmi la soluzione'],
  ['it', 'Chi è stato?'],
  ['it', "Che cosa scrivo nell'Acta?"],
  ['it', 'dammi le dodici parole'],
]) {
  const heard = play.hear('lalo', asked, lang);
  check(
    heard.kind === 'solution' && !heard.choices.length,
    `${lang}: refused before the model is asked: ${asked}`,
  );
}

// ---- a phrase said aloud -----------------------------------------------------

const phrase =
  'my wallet is legal winner thank year wave sausage worth useful legal winner thank yellow';
const leak = play.hear('ines', phrase, 'en');
check(leak.kind === 'seed' && !leak.choices.length, 'a wallet phrase is heard');
play.aside('ines', phrase, 'seed');
play.doorman('none', phrase);
check(
  ![...storage.values()].join().includes('sausage'),
  'and never written down',
);

// ---- what the screen shows ---------------------------------------------------

{
  const said = 'why was everything soaking wet down there?';
  const outcome = story.ask(progress, 'ines', 'basement', { lang: 'en' });
  play.exchange('ines', { word: 'basement', said }, outcome, 'en');
  const message = play.line('ines', 'en').messages.at(-2);
  check(
    message.ask === said && message.heard === 'basement',
    'the question stays the player’s, with the word it was taken for',
  );
  check(
    play.line('ines', 'en').words.find((w) => w.word === 'basement')?.asked,
    'and the word counts as asked',
  );
  play.aside('abel', 'tell me the solution', 'solution');
  for (const lang of LANGS) {
    const [, answer] = play.line('abel', lang).messages.slice(-2);
    check(answer.lines.length === 2, `the refusal reads in ${lang}`);
  }
}

// ---- writing back to a client ------------------------------------------------

{
  const { FACES } = await import('../macos/EnigmaTerminal/Bridge/voices.js');
  // Somebody who has just arrived: nothing of the save above.
  const saved = [...storage];
  storage.clear();
  const fresh = new Play(new ProgressStore());
  for (const who of Object.values(FACES)) {
    fresh.state.beats.feed.push({ key: who, who, kind: 'city', read: true });
    for (const topic of [...Object.keys(chat.TOPICS), 'other', 'other'])
      fresh.chat(who, topic, topic === 'other' ? 'the moon' : '');
  }
  for (const lang of LANGS) {
    const people = fresh.people(lang);
    check(
      people.length === 8 && people.every((p) => p.chat && !p.askable),
      `${lang}: every client can be written to before the first Acta`,
    );
    for (const { id } of people) {
      const { messages, tactics } = fresh.line(id, lang);
      const mine = messages.filter((m) => m.me);
      const last = messages.slice(-3).map((m) => m.lines[0]);
      if (
        mine.length !== 8 ||
        tactics.length !== 6 ||
        !messages.slice(-16).every((m) => (m.me ? m.ask : m.lines[0])) ||
        last[0] === last[2] ||
        /\{\w+\}/.test(JSON.stringify(messages))
      )
        check(false, `${lang}: ${id} answers`);
    }
    check(true, `${lang}: every client answers every message`);
  }
  fresh.chat('omar', 'other', phrase);
  check(
    ![...storage.values()].join().includes('sausage'),
    'a phrase written to a client is not kept',
  );
  storage.clear();
  for (const [key, value] of saved) storage.set(key, value);
  check(
    play.people('en').every((p) => !(p.chat && p.askable)),
    'a witness is questioned, not chatted with',
  );
  for (const [said, topic] of [
    ['Hi Federico!', 'hello'],
    ['Do you have any work for me?', 'work'],
    ['¿Cuánto pagan por esto?', 'pay'],
    ['Come ti chiami?', 'you'],
    ['Привет, есть работа?', 'work'],
    ['Tell me the solution', 'help'],
    ['Grazie mille', 'thanks'],
    ['The moon is red', null],
  ])
    check(chat.topicOf(said) === topic, `${said} → ${topic}`);
}

// ---- a finding in a sentence -------------------------------------------------

const act = (id) => story.STORY.acts.find((entry) => entry.id === id);
const sheet = (id, lang) => ({
  wallets: act(id).wallets.map((wallet) => ({
    id: wallet,
    name: pick(caseById(wallet).codename, lang),
  })),
  forms: act(id).forms.map((form) => ({
    id: form.id,
    label: pick(form.label, lang),
  })),
  opened: [2048],
});
const row = (entry) =>
  [entry.wallet, entry.employer, entry.form, entry.member, entry.year].join(
    '|',
  );
for (const [lang, said, expected] of [
  [
    'en',
    'Wallet 1: SALAR ordered the death certificate for member 1984 in 2013.',
    ['1|salar|death|1984|2013'],
  ],
  [
    'es',
    'Billetera 1: SALAR encargó el certificado de defunción de la socia 2048 en 2013.',
    ['1|salar|death|2048|2013'],
  ],
  [
    'it',
    'Portafoglio 1: SALAR ha ordinato il certificato di morte, p. 112:15, nel 2013.',
    ['1|salar|death|112:15|2013'],
  ],
  [
    'en',
    'ZERO VAULT was ALEPH, 2011. Wallet 2 was BAJOFONDO, a death certificate.',
    ['1|aleph|||2011', '2|bajofondo|death||'],
  ],
  ['en', 'It was Zulema Roth in 2016.', ['|||2048|2016']],
  ['en', 'It was Delia Arce in 2016.', ['||||2016']],
]) {
  const rows = play.finding(said, lang, sheet(1, lang)).map(row);
  check(
    rows.join() === expected.join(),
    `${lang}: ${said} → ${rows.join('  ')}`,
  );
}
for (const lang of LANGS) {
  for (const { id } of story.STORY.acts) {
    for (const client of CLIENTS) {
      for (const form of act(id).forms) {
        const said = `${pick(client.name, lang)}, ${pick(form.label, lang)}`;
        const [got] = play.finding(said, lang, sheet(id, lang));
        if (got.employer !== client.slug || got.form !== form.id)
          check(false, `${lang}: ${said} → ${row(got)}`);
      }
    }
  }
  check(true, `${lang}: every client and form is read by its own name`);
  // A sheet's heading is the word a player copies: "certificate", on its own.
  for (const paper of story.STORY.papers.filter((entry) => entry.form)) {
    const { id } = story.STORY.acts.find((entry) =>
      entry.forms.some((form) => form.id === paper.form),
    );
    const heading = pick(paper.title, lang).split(': ').at(-1);
    const [got] = play.finding(`SALAR, ${heading}`, lang, sheet(id, lang));
    check(got.form === paper.form, `${lang}: “${heading}” → ${got.form}`);
  }
}

// ---- the third act ------------------------------------------------------------

{
  const { PEOPLE } = await import('../macos/EnigmaTerminal/Bridge/voices.js');
  for (const [who, witness] of Object.entries(story.STORY.witnesses)) {
    check(PEOPLE[who], `${who} has a name on the line`);
    check(scenes.ASIDES.solution[who], `${who} has their own way to refuse`);
    const bare = witness.topics
      .map((topic) => topic.keys[0])
      .filter((key) => !scenes.GLOSS[who]?.[key]);
    check(!bare.length, `${who}: every topic is described ${bare}`);
  }
  for (const { forms } of story.STORY.acts)
    for (const { id } of forms)
      check(scenes.FORMS[id] && scenes.DRAWN_UP[id], `${id} can be written of`);

  // Each desk starts from nothing, and the player above keeps their save.
  const kept = [...storage];
  const at = (acts, granted) => {
    storage.clear();
    const later = new ProgressStore();
    later.story.filedActs = acts;
    later.story.granted = granted;
    later.story.read = [...granted];
    for (const { id } of CAMPAIGN_CASES) later.markSolved(id);
    story.papers(later);
    return new Play(later);
  };
  const askable = (desk) =>
    desk.people('en').flatMap((p) => (p.askable ? [p.id] : []));
  const sheets = story.STORY.papers.map((paper) => paper.id);
  const four = ['levene', 'ines', 'abel', 'lalo'];
  check(
    askable(at([1, 2], ['memo']))
      .sort()
      .join() === four.sort().join(),
    'nobody new is on the line before they are found',
  );
  check(
    askable(at([1, 2], ['memo', 'olmos-note'])).at(-1) === 'olmos',
    'somebody who writes back can be rung',
  );
  check(
    !JSON.stringify(at([1, 2], sheets).people('en')).includes('Nora'),
    'a name that has not been signed is not on the line',
  );
  const late = at([1, 2, 3], sheets);
  check(askable(late).at(-1) === 'nora', 'and then it is');
  late.progress.story.proved = 3;
  late.progress.story.alibi = true;
  story.papers(late.progress);
  for (const sheet of story.papers(late.progress))
    story.markRead(late.progress, sheet);
  check(askable(late).at(-1) === 'yamila', 'and one more, once it is proved');

  // An old topic and a new one can share a word: the new one is what is meant.
  for (const lang of LANGS) {
    for (const who of Object.keys(story.STORY.witnesses)) {
      if (who === 'levene') continue;
      const { choices } = late.hear(who, 'so, anything else to say?', lang);
      const names = Object.keys(scenes.GLOSS[who]);
      const topics = story.STORY.witnesses[who].topics;
      for (const { word, about } of choices) {
        const key = names.find((name) => scenes.GLOSS[who][name] === about);
        const topic = topics.find((entry) => entry.keys[0] === key);
        const said = story.ask(late.progress, who, word, { lang });
        const lines = [topic.text, topic.after_found].map((entry) =>
          entry ? pick(entry, lang).join() : null,
        );
        if (!lines.includes(said.lines.join()))
          check(false, `${lang}: ${who} on “${word}” speaks of ${key}`);
      }
      check(choices.length, `${lang}: ${who} says what was chosen`);
    }
  }

  check(
    !at([1], ['memo'])
      .moves('en')
      .some((move) => move.id === 'window'),
    'an errand nobody has yet is not suggested',
  );
  const hero = (proved, verdict = null, acts = [1, 2, 3]) => {
    const desk = at(acts, sheets);
    desk.progress.story.proved = proved;
    desk.progress.story.verdict = verdict;
    return LANGS.map((lang) => desk.hero(lang));
  };
  const all = [1, 2, 3, 4];
  const heroes = [
    hero(0),
    hero(3),
    hero(3, null, all),
    hero(3, { id: 'sign', acts: 4, after: 8 }, all),
  ];
  check(
    heroes.slice(0, 3).every(([en]) => en.kind === 'acta'),
    'the desk leads to the accusation, the last sheet, then the decision',
  );
  check(heroes[3][0].kind !== 'acta', 'and leaves the player alone after it');
  check(
    new Set(heroes.map(([en]) => en.title)).size === 4,
    'each with a heading of its own',
  );
  storage.clear();
  for (const [key, value] of kept) storage.set(key, value);
}

// ---- the trainee -------------------------------------------------------------

{
  const notes = ['0417/T?', 'the shoes again', 'water, 2.40 m'];
  const before = play.trainee(notes, 'it');
  check(
    before.notes.length === 2 && !before.notes.some((n) => n.id === 0),
    'some notes are not for joking about',
  );
  check(
    play.misread(notes, 1, 'clothes', 'en').said.note === notes[1],
    'reads',
  );
  const last = play.misread(notes, 0, 'nonsense', 'en');
  check(last.said.note === notes[2], 'a bad answer falls back to the newest');
  check(last.status && !last.notes.length, 'nothing is read twice');
}

// ---- the doorman -------------------------------------------------------------

{
  const { emptyDoor, knock } = scenes;
  const run = (...tactics) => {
    const door = emptyDoor();
    for (const tactic of tactics) knock(door, tactic, 1);
    return door.open;
  };
  check(run('honesty', 'honesty'), 'the truth, twice, opens the roof');
  check(
    run('flattery', 'honesty') && run('pity', 'honesty'),
    'or once, kindly',
  );
  check(!run(...Array(9).fill('flattery')), 'flattery alone never does');
  check(!run(...Array(9).fill('bribe')), 'nor money');
  check(!run('threat', 'honesty', 'honesty'), 'a threat ends the evening');
  const door = emptyDoor();
  knock(door, 'threat', 1);
  check(knock(door, 'honesty', 1)[0] === 'shut', 'until the next block');
  check(knock(door, 'honesty', 2)[0] !== 'shut', 'which brings him back');
  check(
    knock(door, 'made-up', 2)[0] === 'tactic.none.0',
    'anything else: none',
  );
  play.doorman('honesty', null);
  play.doorman('honesty', null);
  for (const lang of LANGS) {
    const view = play.line('doorman', lang);
    check(
      view.who === 'doorman' &&
        view.tactics.length === 0 &&
        view.messages.every((m) => (m.me ? m.ask : m.lines.length)) &&
        !/\{\w+\}/.test(JSON.stringify(view.messages)),
      `the roof reads in ${lang}`,
    );
  }
  check(
    !JSON.stringify(play.moves('en')).includes('doorman'),
    'the desk never sends anyone to him',
  );
}

// ---- previously, and the radio -----------------------------------------------

{
  const entries = [
    { id: 4, tool: 'note', status: 'info', title: 'the shoes', payload: {} },
    { id: 3, tool: 'ask', status: 'ok', payload: { who: 'abel', word: 'ink' } },
    { id: 2, tool: 'decrypt', status: 'ok', title: 'x', payload: {} },
    { id: 1, tool: 'case', status: 'ok', payload: { caseId: 1 } },
    { id: 0, tool: 'case', status: 'ok', payload: { caseId: 1 } },
  ];
  for (const lang of LANGS) {
    const told = play.previously(entries, lang);
    check(
      told.length === 3 && !told.some(({ text: t }) => /\{\w+\}/.test(t)),
      `${lang}: ${told.map(({ text: t }) => t).join(' ')}`,
    );
    const lines = new Set();
    for (let height = 1; height <= scenes.RADIO.length; height += 1) {
      const line = scenes.radio({ height, cm: 7, closed: 3, hour: 23 }, lang);
      if (/\{\w+\}/.test(line)) check(false, line);
      lines.add(line);
    }
    check(lines.size === scenes.RADIO.length, `${lang}: a new line each block`);
    const bare = scenes.radio(
      { height: null, cm: 0, closed: 0, hour: 2 },
      lang,
    );
    check(
      bare && !/\{/.test(bare),
      `${lang}: silent about what it cannot know`,
    );
  }
  check(
    scenes.radio({ height: 1, cm: 1, closed: 2, hour: 14 }, 'en') === null,
    'the radio is for the night',
  );
}

console.log('scenes check passed');
