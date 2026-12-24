// Smoke test for the macOS app's JavaScriptCore bundle, run under Node.
//
// The bundle expects a native host: timers, storage, fetch and workers arrive
// as `__native*` functions. This script plays that host with Node's own
// facilities — offline, so every network call fails the way it would with no
// connection — and drives the bridge through the calls the SwiftUI panels
// make. It answers with a non-zero exit on the first thing that breaks.

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE = join(ROOT, 'macos/EnigmaTerminal/Resources/enigma_engine.js');

const storage = new Map();
const events = [];
const started = performance.now();

const context = {
  __nativeLog: (level, message) => {
    if (level === 'error') events.push({ channel: 'error', message });
  },
  __nativeNow: () => performance.now() - started,
  __nativeTimer: (id, ms) => {
    setTimeout(() => context.__fireTimer(id), ms).unref();
  },
  __nativeRandom: (n) => Array.from(randomBytes(n)),
  __nativeStorageGet: (key) => (storage.has(key) ? storage.get(key) : null),
  __nativeStorageSet: (key, value) => storage.set(key, value),
  __nativeStorageRemove: (key) => storage.delete(key),
  __nativeFetch: (id, url) => {
    setImmediate(() => {
      if (url.startsWith('enigma-resource:')) {
        const path = join(ROOT, url.slice('enigma-resource:'.length));
        context.__fetchDone(id, 200, readFileSync(path, 'utf8'), null);
      } else {
        context.__fetchDone(id, 0, '', 'offline (smoke test)');
      }
    });
  },
  __nativeFetchCancel: () => {},
  __nativeEmit: (channel, json) =>
    events.push({ channel, data: JSON.parse(json) }),
  __nativeCopy: () => {},
  __nativeOpen: () => {},
  __nativeWorkerSpawn: () => {},
  __nativeWorkerPost: () => {},
  __nativeWorkerTerminate: () => {},
  __nativeCores: 4,
};
context.globalThis = context;
vm.createContext(context);
vm.runInContext(readFileSync(BUNDLE, 'utf8'), context, { filename: BUNDLE });

const call = async (name, ...args) => {
  const raw = await context.EnigmaBridge.call(name, JSON.stringify(args));
  const value = JSON.parse(raw);
  if (value && typeof value === 'object' && '__error' in value) {
    throw new Error(`${name}: ${value.__error}`);
  }
  return value;
};

const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

const TEST_VECTOR =
  'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';

const dict = await call('dictionary', 'ru');
check(
  dict.gui.derive && dict.story.actaTitle,
  'dictionary carries GUI and story strings',
);

// The way in, on a machine nobody has played on.
check(
  dict.guide.skip === 'Пропустить' && dict.guide.film,
  'dictionary carries the words of the film and the training folder',
);
check(await call('filmWanted'), 'a newcomer is owed the film');
const film = await call('film', 'es');
check(
  film.width > 0 &&
    film.frames.length === 6 &&
    film.frames.every(
      ({ title, caption, shapes }) => title && caption && shapes.length,
    ) &&
    film.frames.some(({ caption }) => caption.includes('ventana')),
  'the film comes whole, and its Mac captions speak of windows',
);
await call('filmDone');
check(!(await call('filmWanted')), 'and is owed it once');
check(
  (await call('desk', 'en')).leading.join() === 'desk,cases,terminal,about',
  'until a first case is closed the desk names the pages that lead to it',
);
const mark = (place, page = {}) => call('mark', place, page, 'it');
check((await mark('desk'))?.id === 'desk', 'the desk has a mark');
await call('markSeen', 'desk');
check((await mark('desk')) === null, 'which goes once it is read');
check(
  (await mark('case', { caseId: 1, filled: 0 })).id === 'clue' &&
    (await mark('acta')) === null,
  'a case has one, a page with nothing on it has none',
);
let lesson = await call('training', true, 'es');
check(
  lesson.step === 'word' && lesson.wallets.length === 1 && !lesson.paper,
  'the training folder opens at its first step',
);
for (const [action, value, step] of [
  ['word', 'river', 'book'],
  ['book', '69:2', 'owner'],
  ['owner', 'second', 'row'],
  ['form', 'receipt', 'row'],
  ['year', '2019', 'row'],
]) {
  lesson = await call('trainingDo', action, value, 'es');
  check(lesson.step === step, `training: ${action} leads to ${step}`);
}
check(
  (await call('training', false, 'ru')).form === 'receipt',
  'a change of language keeps the training folder where it was',
);
lesson = await call('trainingDo', 'file', '', 'es');
check(
  lesson.step === 'done' && lesson.reply.kind === 'ok',
  'and it can be filed',
);
check(
  (await mark('case', { caseId: 1, filled: 0 })) === null,
  'whoever has been taught is not told again',
);
await call('marksAgain');
check(
  (await mark('case', { caseId: 1, filled: 0 })).id === 'clue',
  'unless they ask',
);

const loaded = await call('contracts');
check(loaded === 256, `contracts load from the bundled resource (${loaded})`);

const list = await call('caseList', 'en');
check(list.campaign.length === 8, 'campaign has eight case files');
check(
  list.campaign[0].sigil.startsWith('enigma-case-1-'),
  'case sigil seed matches the web',
);

const board = await call('board', 'en');
check(
  board.loaded && board.clients.length === 8,
  'board lists eight employers',
);

const client = await call('clientBoard', board.clients[0].slug, 'en');
check(
  client.acts.length === 4 && client.acts[0].cases.length === 8,
  'client board has four acts of eight',
);

const opened = await call('openCase', 1, 'en');
check(
  opened.brief.length > 0 && opened.clues.length > 0,
  'case 1 opens with brief and clues',
);

// A case made of bytes says so, and its bytes become words the page can place.
const ofBytes = await call('openCase', 2, 'en');
check(
  opened.kind === 'words' && ofBytes.kind === 'entropy',
  'a case says whether it is made of words or of bytes',
);
const spelled = await call('fromEntropy', '00'.repeat(16));
check(
  spelled.mnemonic === TEST_VECTOR,
  'thirty-two hex characters become the twelve words they stand for',
);

const decrypted = await call('decrypt', TEST_VECTOR, 'en');
check(
  decrypted.wallet?.addresses.length === 3 &&
    decrypted.wallet.addresses[0].address ===
      '1LqBGSKuX5yYUonjxT5qGfpUsXKYYWeabA',
  'decrypt derives the BIP-44 test vector address',
);
const lit = await call('desk', 'en');
check(
  lit.closed === 1 && lit.score.windows === 2 && lit.score.dark === 0,
  'the case it closes lights its two different words',
);
const city = await call('city', 'es');
check(
  city.windows.length === 2 && city.districts.every((d) => d.total === 32),
  'the city shows the two windows and all 256 contracts',
);

const completed = await call(
  'complete',
  TEST_VECTOR.replace(/about$/, '?'),
  'en',
);
check(
  completed.candidates.some((c) => c.word === 'about'),
  'recovery names the missing word',
);

const words = await call('words', 'aban', 'en');
check(words.items[0].word === 'abandon', 'wordlist search finds a prefix');

const rolled = await call('random', 12, 'en');
check(
  rolled.words.length === 12 && rolled.bits === 128,
  'randomizer draws a 12-word phrase',
);

const estimate = await call('forgeEstimate', 'Ab', false, 'en');
check(
  estimate.stamp === 'Ab' && estimate.rows.length === 5,
  'nameforge prices a stamp',
);

const typed = await call('caseDraft', 5, ['ocean', 'drum', 'xyzzy']);
const five = (await call('caseList', 'en')).campaign[4];
check(
  typed === 2 && five.folder === 'started' && five.filled === 2,
  'a draft opens the folder as far as its real words go',
);
const table = await call('today', 'en');
check(
  table.hero.caseId === 5 && table.moves.length === 3,
  'the desk shows the case in hand and three moves',
);
const phone = await call('line', null, 'en');
check(
  phone.open === false && phone.words.length === 0,
  'the line waits for the first Acta',
);
const face = (await call('board', 'en')).clients[0];
check(
  face.person === 'Inés Rocamora' && face.acts.length === 4,
  'an employer has a face and four folders',
);

const actaSheet = await call('acta', 'en');
check(
  Array.isArray(actaSheet.rows) && actaSheet.rows.length > 0,
  'acta sheet has wallet rows',
);

const journal = await call('journal', '', 'en');
check(
  journal.entries.length > 0 && journal.entries[0].sigil,
  'journal entries carry sigils',
);

await call('termRun', 'HELP', 'en');
check(
  events.some((event) => event.channel === 'term' && event.data.op === 'line'),
  'terminal engine prints through the sink',
);

// ---- one conversation, whether by terminal or by telephone ------------------

storage.clear();
storage.set(
  'enigma-terminal/progress/v1',
  JSON.stringify({ solved: [1, 2, 3], story: { filedActs: [1] } }),
);
vm.runInContext(readFileSync(BUNDLE, 'utf8'), context, { filename: BUNDLE });
const messages = async (who) => (await call('line', who, 'en')).messages;
const folder = (await call('acta', 'en')).folder;
for (const sheet of folder) await call('paper', sheet.id, 'en');
const suggested = async () =>
  (await call('today', 'en')).moves.find((move) => move.kind === 'ask');
const first = await suggested();
const wordIn = (move) => move.detail.match(/[“"](.+?)[”"]/)[1];
const word = wordIn(first);
await call('termRun', `ASK ${first.target.toUpperCase()} ${word}`, 'en');
const [asked, answered] = await messages(first.target);
check(
  asked?.me && asked.ask === word && answered?.lines.length > 0,
  'a question put in the terminal is in the conversation',
);
for (const other of ['levene', 'ines', 'abel', 'lalo'])
  if (other !== first.target)
    await call('termRun', `ask ${other} ${word}`, 'en');
const next = await suggested();
check(
  next.target !== first.target || wordIn(next) !== word,
  `and the desk does not suggest it again (${word}, then ${next.detail})`,
);
await call('termRun', 'CITE ines 1', 'en');
check(
  (await messages('ines')).at(-2)?.cite === folder[0].title,
  'a sheet shown in the terminal is there too',
);
const before = (await messages('ines')).length;
for (const line of ['ASK', 'ASK nobody memo', 'CITE ines 99', 'CITE ines'])
  await call('termRun', line, 'en');
check((await messages('ines')).length === before, 'what nobody heard is not');
await call('termRun', `ASK ines ${TEST_VECTOR}`, 'en');
check(
  !storage.get('enigma-terminal/mac/play/v1').includes(TEST_VECTOR),
  'nor is a phrase kept because it was typed after a name',
);

// ---- the end of the case ----------------------------------------------------

{
  const SAVE = 'enigma-terminal/progress/v1';
  const load = (extra) => {
    storage.clear();
    storage.set(
      SAVE,
      JSON.stringify({
        solved: [1, 2, 3, 4, 5, 6, 7, 8],
        story: {
          filedActs: [1, 2, 3],
          leveneFound: 'b',
          filings: { 1: { number: 1, height: 930000 } },
          ...extra,
        },
      }),
    );
    vm.runInContext(readFileSync(BUNDLE, 'utf8'), context, {
      filename: BUNDLE,
    });
  };
  const finale = async (lang = 'en') => (await call('acta', lang)).finale;

  load({ filedActs: [1, 2] });
  check(
    (await finale()).stage === 'shut',
    'no accusation before the last Acta',
  );
  check(
    (await call('actaAccuse', 'levene', 'memo', '1', 'en')).status === 'closed',
    'and none can be sent in',
  );

  load({});
  const unread = await finale();
  check(
    unread.stage === 'accuse' && !unread.names.length && unread.unread,
    'a name nobody has read is not offered',
  );
  for (const sheet of (await call('acta', 'en')).folder)
    await call('paper', sheet.id, 'en');
  const open = await finale();
  check(open.names.length > 4 && !open.unread, 'reading brings the names');
  check(!open.verdicts.length, 'the decision is not shown early');
  const blank = await call('actaAccuse', '', '', '', 'en');
  check(
    blank.status === 'invalid' && blank.notices.length === 1,
    'an empty accusation says what is missing',
  );
  const wrong = await call('actaAccuse', 'levene', 'memo', '1', 'en');
  check(
    wrong.status === 'rejected' && wrong.notices[0].title.includes('LEVENE'),
    'a wrong one is sent back with the name on it',
  );
  check((await finale()).stage === 'accuse', 'and can be tried again');

  // The key stays with the tests: tests/test_macos_bridge.py hands it over.
  if (process.argv[2]) {
    const { accusation, retiro, phrase, seal } = JSON.parse(process.argv[2]);
    const { who, paper, line } = accusation;
    check(
      !(await call('decrypt', phrase, 'en')).passphrase,
      'nobody has asked for one more word yet',
    );
    check((await call('journal', '', 'en')).before === null, 'nor for a log');
    const right = await call('actaAccuse', who, paper, String(line), 'it');
    check(
      right.status === 'accepted' &&
        right.notices[0].lines.length > 5 &&
        right.notices.length === 2,
      'the right one is proved, and brings a sheet',
    );
    const last = await finale();
    check(
      last.stage === 'retiro' &&
        last.rows.length === 3 &&
        last.rows.every((row) => row.label && !row.saved.who) &&
        last.movements >= 4 &&
        last.unread,
      'and leaves one more sheet to write',
    );
    check(
      (await call('actaDecide', 'sign', 'en')).stage === 'retiro',
      'the decision waits for it',
    );
    const desk = (await call('today', 'en')).hero;
    check(desk.kind === 'acta', 'the desk leads to it');

    const stairs = await call('line', 'yamila', 'en');
    check(
      stairs.who === 'yamila' && stairs.alibi,
      'she is on the line, and waits to be shown something',
    );
    await call('actaAsk', 'yamila', 'night', 'en', '');
    const shown = await call('actaCite', 'yamila', 'filing', 'en');
    const kept = (await messages('yamila')).length;
    await call('termRun', 'CITE yamila filing', 'en');
    const typed = (await messages('yamila')).slice(kept);
    check(
      typed.length === 2 && typed[0].me && typed[0].ask && typed[1].note,
      'and typed in the terminal it is in the same conversation',
    );
    check(shown[0].lines.join().includes('930000'), 'the player’s own filing');
    const after = await call('line', 'yamila', 'es');
    const [first, , mine, answer] = after.messages.slice(-6);
    check(
      !after.alibi &&
        first.me &&
        mine.ask &&
        !mine.cite &&
        answer.lines.length > 3,
      'which is kept as said',
    );
    check(
      answer.lines.join() !== shown[0].lines.join() &&
        answer.lines.join().includes('930000'),
      'and can be read in another language',
    );
    check(answer.note, 'and it says where the other journal is');

    const { total, before: older } = await call('journal', '', 'en');
    check(
      older.length === 10 && older.every((entry) => entry.text),
      'the journal under the journal',
    );
    check(
      total === (await call('journal', '', 'en')).entries.length,
      'which is not counted as the player’s',
    );

    await call('actaSend', 'bis', 'en');
    await call('actaPayNow', 'en');
    for (const sheet of (await call('acta', 'en')).folder)
      await call('paper', sheet.id, 'en');
    await call('actaAsk', 'abel', 'name', 'en', '');
    check(
      (await call('acta', 'en')).folder.some(({ id }) => id === 'drawing'),
      'what the name is written on',
    );

    const opened = await call('decrypt', phrase, 'en');
    check(opened.passphrase && opened.wallet.fingerprint, 'the field is there');
    check(
      (await call('passphraseWanted')) === true,
      'and is there for a phrase opened before',
    );
    const other = `${seal[0].toUpperCase()}${seal.slice(1)}`;
    const wrongWord = await call('passphrase', phrase, other, 'en');
    check(
      wrongWord.notices[0].kind === 'info' &&
        wrongWord.wallet.fingerprint !== opened.wallet.fingerprint,
      'any word is a wallet',
    );
    const sealed = await call('passphrase', phrase, ` ${seal} `, 'en');
    check(
      sealed.notices[0].kind === 'ok' &&
        sealed.wallet.fingerprint === (await call('meta')).seal,
      'one of them is the seal',
    );
    check(
      !storage.get('enigma-terminal/journal/v1').includes(other),
      'a word nobody knows is not written down',
    );
    for (const sheet of (await call('acta', 'en')).folder)
      await call('paper', sheet.id, 'en');

    const text = (rows) =>
      Object.fromEntries(
        Object.entries(rows).map(([id, row]) => [
          id,
          { ...row, movement: String(row.movement) },
        ]),
      );
    const [some] = Object.keys(retiro);
    check(
      (await call('actaRetiro', { [some]: text(retiro)[some] }, false, 'en'))
        .status === 'incomplete',
      'half a sheet is not judged',
    );
    check(
      (await finale()).rows.find((row) => row.id === some).saved.who ===
        retiro[some].who,
      'but is kept',
    );
    const no = text(retiro);
    no[some].movement = '99';
    check(
      (await call('actaRetiro', no, false, 'en')).status === 'incomplete',
      'an hour that is not there does not leave the old one standing',
    );
    no[some].movement = '2';
    check(
      (await call('actaRetiro', no, false, 'en')).status === 'rejected',
      'a wrong hour is sent back',
    );
    const yes = await call('actaRetiro', text(retiro), false, 'it');
    check(
      yes.status === 'accepted' && yes.notices[0].lines.length > 5,
      'the right ones are filed',
    );
    check((await finale()).stage === 'decide', 'and leave a decision');
  }

  // The letter about the third favour has to outlast the page being read again.
  load({ filedActs: [1, 2], leveneFound: null });
  for (let i = 0; i < 3; i += 1) await call('actaHint', 'en');
  const letters = [];
  for (let i = 0; i < 2; i += 1)
    letters.push((await call('acta', 'en')).hints.called);
  check(
    letters.every((letter) => letter?.lines.length > 2),
    'the letter about the third favour stays until clean copies come',
  );

  // A sheet that was left half written is found as it was.
  await call('actaKeep', { 7: { employer: '', member: '121:9' } }, {});
  await call('actaKeep', {}, { warned: { who: 'arrieta', paper: 7 } });
  vm.runInContext(readFileSync(BUNDLE, 'utf8'), context, { filename: BUNDLE });
  const half = (await call('acta', 'en')).rows.find((row) => row.id === 7);
  check(half.saved.member === '121:9', 'a half written row is kept');
  const rowNow = async (id) =>
    (await call('acta', 'en')).rows.find((row) => row.id === id).saved;
  await call('termRun', 'ACTA HINT', 'en');
  check((await rowNow(7)).member === '121:9', 'asking for a hint keeps it too');
  await call('termRun', 'ACTA 7 bajofondo loss-certificate 1 2020', 'en');
  check(
    (await rowNow(7)).employer === 'bajofondo',
    'a row written in the terminal is the one on the sheet',
  );

  load({ proved: 3, verdict: { id: 'sign', acts: 3, after: 8 } });
  check(
    (await finale()).stage === 'retiro',
    'a case decided before the last sheet is open again',
  );
  for (const id of ['sign', 'publish', 'give', 'reset']) {
    load({ proved: 3, accused: ['levene'], filedActs: [1, 2, 3, 4] });
    const offer = await finale('es');
    check(
      offer.verdicts.length === 4 &&
        offer.verdicts.every((v) => v.label && v.detail),
      'four ways to end it',
    );
    await call('actaDecide', id, 'es');
    const told = await finale('es');
    check(
      told.stage === 'done' && told.ending.lines.length > 8,
      `${id}: the ending is there to be read again`,
    );
    await call('actaAsk', 'nora', 'letter', 'es', '');
    const heard = (await call('line', 'nora', 'it')).messages.at(-1).lines;
    check(
      heard.length && heard.join() !== '' && /[a-z]/.test(heard.join()),
      `${id}: and she knows it`,
    );
    await call('actaDecide', 'sign', 'es');
    check(
      JSON.stringify(await finale('es')) === JSON.stringify(told),
      'and is not decided twice',
    );
  }
  check(
    (await call('journal', '', 'en')).entries.some((e) => e.tool === 'acta'),
    'the journal has it',
  );
}

const errors = events.filter((event) => event.channel === 'error');
check(
  errors.length === 0,
  `no errors reported by the bundle${errors.length ? `: ${errors[0].message}` : ''}`,
);
console.log('engine bundle smoke test passed');
