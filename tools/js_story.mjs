// Plays the first act of the case file under Node, for tests/test_story.py.
//
// The answers arrive on the command line so that this file, like everything
// else under tools/, gives nothing away. Storage is a plain Map behind the
// localStorage name: the code under test is the code that ships.

import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const memory = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key) => (memory.has(key) ? memory.get(key) : null),
    setItem: (key, value) => memory.set(key, String(value)),
    removeItem: (key) => memory.delete(key),
  },
});

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (path) => import(join(root, path));
const core = await load('docs/js/core.js');
const story = await load('docs/js/story.js');
const { Engine } = await load('docs/js/engine.js');

const { deriveWallet } = await load('docs/js/crypto/wallet.js');

const { solution, phrases, accusation, retiro, seal } = JSON.parse(
  process.argv[2],
);
const STORAGE_KEY = 'enigma-terminal/progress/v1';
const caseFile = (id) => core.caseById(id);
const fresh = () => {
  memory.clear();
  return new core.ProgressStore();
};
const report = {};

const rowsFor = (progress, ids) => {
  for (const id of ids) story.setRow(progress, id, solution[id]);
};
const finishActOne = (progress) => {
  for (const id of [1, 2, 3]) story.closeCase(progress, caseFile(id));
  rowsFor(progress, [1, 2, 3]);
  return story.fileActa(progress, { height: 100 });
};
const close = (progress, id, height = null) =>
  story.closeCase(progress, caseFile(id), { height });
const finishActTwo = (progress) => {
  finishActOne(progress);
  story.ask(progress, 'levene', 'lot');
  for (const id of [4, 5, 6]) close(progress, id, 101);
  rowsFor(progress, [4, 5, 6]);
  return story.fileActa(progress, { height: 110 });
};
const finishActThree = (progress) => {
  finishActTwo(progress);
  for (const id of [7, 8]) close(progress, id, 111);
  rowsFor(progress, [7, 8]);
  return story.fileActa(progress, { height: 120 });
};
const readAll = (progress) => {
  for (const paper of story.papers(progress)) story.markRead(progress, paper);
};
const ids = (list) => list.map((entry) => entry.id);
const ninthWallet = deriveWallet(phrases[8], { passphrase: seal });
const proveIt = (progress) => {
  finishActThree(progress);
  readAll(progress);
  return story.accuse(progress, accusation);
};
/** Everything the fourth act hands over, in the order it hands it over. */
const gatherRetiro = (progress) => {
  proveIt(progress);
  story.cite(progress, 'yamila', 'filing', { height: 974219 });
  story.sendErrand(progress, 'bis', { height: 200 });
  story.collectErrand(progress, { height: 210 });
  story.ask(progress, 'abel', 'name');
  story.openNinth(progress, ninthWallet);
  readAll(progress);
};
const writeRetiro = (progress, rows = retiro) => {
  for (const [id, row] of Object.entries(rows))
    story.setRetiroRow(progress, id, row);
};
const finishRetiro = (progress) => {
  gatherRetiro(progress);
  writeRetiro(progress);
  return story.fileRetiro(progress, { height: 220 });
};

// --- the book ---------------------------------------------------------------
report.book = {
  byNumber: story.bookLookup('515'),
  byPosition: story.bookLookup('33:3'),
  byWord: story.bookLookup('doctor'),
  flooded: story.bookLookup('2047'),
  nonsense: story.bookLookup('not-a-word'),
  outOfRange: story.bookLookup('129:1'),
};

// --- closing a case -----------------------------------------------------------
{
  const progress = fresh();
  const third = story.closeCase(progress, caseFile(3), { height: 900001 });
  const again = story.closeCase(progress, caseFile(3), { height: 900002 });
  const first = story.closeCase(progress, caseFile(1), { height: null });
  report.closure = {
    third,
    again,
    first,
    solved: progress.solved,
    papers: story.papers(progress).map((paper) => paper.id),
  };
}

// --- the end of the campaign, which a contract closed later is not ------------
{
  const progress = fresh();
  const done = (id) =>
    story.closeCase(progress, { id }, { height: 900001 }).campaignDone;
  report.campaignDone = {
    seven: [1, 2, 3, 4, 5, 6, 7].some(done),
    eighth: done(8),
    contract: done(73),
  };
}

// --- the Acta -----------------------------------------------------------------
{
  const progress = fresh();
  const rows = Object.entries(solution);
  const wrong = { ...solution[1], employer: 'martillero' };
  const results = {};
  results.unknownField = story.setRow(progress, 1, {
    ...solution[1],
    employer: 'nobody',
  });
  results.notClosedYet = story.setRow(progress, 1, solution[1]);
  for (const id of [1, 2, 3]) story.closeCase(progress, caseFile(id));
  results.before = story.fileActa(progress, { height: 100 });
  results.afterClosing = story.setRow(progress, 1, wrong);
  for (const [id, row] of rows.slice(1))
    story.setRow(progress, Number(id), row);
  results.first = story.fileActa(progress, { height: 100 });
  results.second = story.fileActa(progress, { height: 100 });
  results.third = story.fileActa(progress, { height: 100 });
  const debtBefore = story.debt(progress);
  results.paid = story.fileActa(progress, { height: 100, payFavour: true });
  results.debtAfterPaying = story.debt(progress) - debtBefore;
  results.nextBlock = story.fileActa(progress, { height: 101 });
  story.setRow(progress, 1, solution[1]);
  results.accepted = story.fileActa(progress, { height: 101 });
  results.again = story.fileActa(progress, { height: 101 });
  results.filed = story.actaFiled(progress);
  // A reload keeps what the player wrote and what happened to it.
  results.reloaded = story.actaFiled(new core.ProgressStore());
  report.acta = results;
}

// A member can be named however the player found them.
{
  const progress = fresh();
  story.closeCase(progress, caseFile(1));
  for (const [key, member] of [
    ['byWord', 'abandon'],
    ['byPlace', '1:1'],
    ['byNumber', '1'],
  ]) {
    story.setRow(progress, 1, { ...solution[1], member });
    report[key] = story.draft(progress)[1].member;
  }
  report.badMember = story.setRow(progress, 1, {
    ...solution[1],
    member: 'not-a-word',
  });
}

// The second act's Acta wants the statute in the folder.
{
  const progress = fresh();
  finishActOne(progress);
  for (const id of [4, 5, 6]) close(progress, id, 101);
  rowsFor(progress, [4, 5, 6]);
  report.needsStatute = story.fileActa(progress, { height: 110 }).status;
  report.knewBlank = null;
  story.sendErrand(progress, 'statute', { height: 110 });
  story.collectNow(progress);
  const accepted = story.fileActa(progress, { height: 111 });
  report.acceptedWithStatute = accepted.status;
  report.knewBlank = accepted.knewIt;
}
{
  const progress = fresh();
  finishActOne(progress);
  story.ask(progress, 'levene', 'lot');
  story.closeCase(progress, caseFile(4), { height: 101, blind: true });
  for (const id of [5, 6]) close(progress, id, 101);
  rowsFor(progress, [4, 5, 6]);
  report.knewIt = story.fileActa(progress, { height: 111 }).knewIt;
}

// A witness who hands over what Lalo went to fetch ends the errand.
{
  const progress = fresh();
  finishActOne(progress);
  story.sendErrand(progress, 'statute', { height: 200 });
  story.ask(progress, 'levene', 'lot');
  report.errandOverlap = {
    out: story.errandOut(progress)?.id ?? null,
    again: story.sendErrand(progress, 'statute', { height: 201 }).status,
    free: story.sendErrand(progress, 'pump-log', { height: 201 }).status,
  };
}

// Russian bends its words; a witness should not care.
{
  const progress = fresh();
  finishActOne(progress);
  report.inflected = {
    genitive: story.ask(progress, 'ines', 'откачке').status,
    noise: story.ask(progress, 'ines', 'zzzzzz').status,
  };
}

// Weak spots: what a witness says to a wrong paper, and what a favour costs.
{
  const progress = fresh();
  finishActOne(progress);
  const nudge = story.cite(progress, 'ines', 'catalogue');
  const asked = story.cite(progress, 'ines', '');
  report.nudge = {
    status: nudge.status,
    lines: nudge.lines,
    asked: asked.status,
    askedLines: asked.lines,
    lalo: story.cite(progress, 'lalo', 'catalogue').lines,
  };
}
{
  const progress = fresh();
  finishActOne(progress);
  const flood = {};
  const olmos = story.errandById('olmos');
  flood.before = story.floodLeft(progress, olmos, { height: 101 });
  for (const id of ['pump-log', 'register']) {
    story.sendErrand(progress, id, { height: 101 });
    story.collectNow(progress);
  }
  flood.afterTwoRushes = story.floodLeft(progress, olmos, { height: 101 });
  flood.stillOpen = story.errandStatus(progress, olmos, { height: 101 });
  story.sendErrand(progress, 'page-128', { height: 101 });
  flood.rush = story.collectNow(progress).rushed;
  flood.afterThree = story.errandStatus(progress, olmos, { height: 101 });
  flood.send = story.sendErrand(progress, 'olmos', { height: 101 }).status;
  report.flood = flood;
}
{
  const progress = fresh();
  finishActOne(progress);
  const call = {};
  const paper = story.paperById('attestation');
  progress.useHint(1);
  progress.useHint(2);
  call.early = story.debtCall(progress, { lang: 'en' });
  call.cleanBefore = story.paperLines(progress, paper, 'en').join(' ');
  progress.useHint(3);
  call.first = story.debtCall(progress, { lang: 'en' });
  call.second = story.debtCall(progress, { lang: 'en' });
  call.borrowed = story.paperLines(progress, paper, 'en').join(' ');
  story.sendErrand(progress, 'pump-log', { height: 101 });
  story.collectErrand(progress, { height: 102 });
  call.returned = story.paperLines(progress, paper, 'en').join(' ');
  call.noRepeat = story.debtCall(progress, { lang: 'en' });
  report.call = call;
}
{
  const progress = fresh();
  for (const id of [1, 2, 3]) {
    close(progress, id);
    progress.useHint(id);
  }
  story.debtCall(progress, { lang: 'en' });
  const paper = story.paperById('attestation');
  const during = story.paperLines(progress, paper, 'en').join(' ');
  rowsFor(progress, [1, 2, 3]);
  story.fileActa(progress, { height: 1 });
  report.callClearsOnFiling = {
    during,
    after: story.paperLines(progress, paper, 'en').join(' '),
  };
}

// With no chain to read, the clock falls back to ten minutes of the real one.
{
  const progress = fresh();
  for (const id of [1, 2, 3]) {
    story.closeCase(progress, caseFile(id));
    story.setRow(progress, id, { ...solution[id], year: 1999 });
  }
  const at = 1_000_000;
  report.offline = {
    first: story.fileActa(progress, { height: null, now: at }).status,
    second: story.fileActa(progress, { height: null, now: at + 1000 }).status,
    third: story.fileActa(progress, { height: null, now: at + 2000 }).status,
    later: story.fileActa(progress, { height: null, now: at + 600_000 }).status,
  };
}

// --- hints are favours --------------------------------------------------------
{
  const progress = fresh();
  progress.useHint(1);
  progress.useHint(2);
  // A contract's hint is somebody else's favour.
  progress.useHint(73);
  const shown = story.useActaHint(progress);
  report.debt = { total: story.debt(progress), shown: Boolean(shown) };
  for (let i = 0; i < 5; i++) story.useActaHint(progress);
  report.debt.capped = story.debt(progress);
}

// --- a save of the wrong shape ------------------------------------------------
report.badSaves = {};
for (const body of [
  '{"story": 5}',
  '{"story": {"draft": 7, "filings": [], "attempts": "x"}}',
  '{"story": {"draft": {"1": 9}}}',
]) {
  memory.clear();
  memory.set(STORAGE_KEY, body);
  const progress = new core.ProgressStore();
  story.closeCase(progress, caseFile(1), { height: 5 });
  report.badSaves[body] = {
    draft: story.draft(progress),
    closed: progress.isSolved(1),
  };
}
memory.clear();
memory.set(STORAGE_KEY, '{"solved": [1, 2]}');
report.oldSave = {
  solved: new core.ProgressStore().solved,
  papers: story.papers(new core.ProgressStore()).map((paper) => paper.id),
};
{
  const progress = fresh();
  story.closeCase(progress, caseFile(1));
  progress.reset();
  report.afterReset = {
    papers: story.papers(progress).length,
    draft: story.draft(progress),
  };
}

// --- two front-ends, two stores -------------------------------------------------
{
  // The panel writes; the terminal, holding an older copy, must not undo it.
  memory.clear();
  const { Engine: Terminal } = await load('docs/js/engine.js');
  const quiet = new Proxy({}, { get: () => () => quiet });
  const terminal = new Terminal(quiet, { lang: 'en' });
  const panel = new core.ProgressStore();
  for (const id of [1, 2]) story.closeCase(panel, caseFile(id));
  story.setRow(panel, 1, solution[1]);
  await terminal.run('ACTA');
  await terminal.run('HINT');
  await terminal.run('ACTA HINT');
  const after = new core.ProgressStore();
  report.twoStores = {
    solved: after.solved,
    draft: story.draft(after),
    terminalSees: terminal.progress.solved,
  };
}

// --- the terminal -------------------------------------------------------------
const playerFor = (lang) => {
  memory.clear();
  const lines = [];
  const term = new Proxy(
    {},
    {
      get: (_, prop) => {
        if (prop === 'animating') return false;
        return (...args) => {
          for (const value of args) {
            if (typeof value === 'string') lines.push(value);
            else if (Array.isArray(value)) {
              lines.push(
                value
                  .map((item) => (typeof item === 'string' ? item : item.text))
                  .join(lines.length ? '\n' : ''),
              );
            }
          }
          return term;
        };
      },
    },
  );
  const player = new Engine(term, { lang });
  return { player, lines };
};

report.terminal = {};
for (const lang of ['en', 'ru', 'es', 'pt', 'it']) {
  const { player, lines } = playerFor(lang);
  player.chain.transactions = async (_, limit) => {
    report.terminal.txlogLimit = limit;
    return [
      {
        txid: 'a'.repeat(64),
        confirmed: true,
        blockHeight: 672212,
        blockTime: 1614309360,
      },
    ];
  };
  const run = async (line) => {
    lines.length = 0;
    await player.run(line);
    return lines.join('\n');
  };
  const seen = {};
  seen.emptyActa = await run('ACTA');
  seen.emptyPapers = await run('PAPERS');
  seen.decrypt = await run(`DECRYPT ${phrases[1]}`);
  seen.papers = await run('PAPERS');
  seen.firstPaper = await run('PAPERS 1');
  seen.book = await run('BOOK 33:3');
  seen.bookWord = await run('BOOK 1');
  seen.bookFlooded = await run('BOOK 2047');
  seen.badRow = await run('ACTA 1 NOBODY 11B 1 2021');
  seen.txlog = await run('TXLOG 1EBuf21icKTE5m3HWVndKx2bTxvqrWCqV6 ALL');
  const onePage = player.chain.transactions;
  player.chain.transactions = async () =>
    Array.from({ length: 25 }, (_, i) => ({
      txid: String(i).repeat(64).slice(0, 64),
      confirmed: true,
      blockHeight: 900000 - i,
      blockTime: 1700000000 - i,
    }));
  seen.txlogFull = await run('TXLOG 1EBuf21icKTE5m3HWVndKx2bTxvqrWCqV6 ALL');
  player.chain.transactions = onePage;
  await run(`DECRYPT ${phrases[2]}`);
  seen.memo = await run('PAPERS');
  seen.thirdClose = await run(`DECRYPT ${phrases[3]}`);
  seen.hint = await run('ACTA HINT');
  seen.wrong = await run('ACTA 1 MARTILLERO LOT 1 2021');
  seen.draft = await run('ACTA');
  seen.early = await run('ACTA FILE');
  for (const id of [2, 3]) {
    const row = solution[id];
    await run(
      `ACTA ${id} ${row.employer} ${row.form} ${row.member} ${row.year}`,
    );
  }
  seen.rejected = await run('ACTA FILE');
  const one = solution[1];
  await run(`ACTA 1 ${one.employer} ${one.form} ${one.member} ${one.year}`);
  seen.accepted = await run('ACTA FILE');
  seen.help = await run('HELP');
  report.terminal[lang] = seen;
}

// --- the second act -------------------------------------------------------------
{
  const progress = fresh();
  const two = {};
  two.askBefore = story.ask(progress, 'lalo', 'bike');
  two.sendBefore = story.sendErrand(progress, 'pump-log', { height: 1 });
  two.rowBefore = story.setRow(progress, 4, solution[4]);
  two.papersBefore = story
    .papers(progress)
    .filter((paper) => paper.act === 2)
    .map((paper) => paper.id);
  two.acceptedOne = finishActOne(progress);
  two.currentAfterOne = story.currentAct(progress)?.id ?? null;
  two.askIntro = story.ask(progress, 'levene', '');
  two.askTopic = story.ask(progress, 'levene', 'recoleta');
  two.askUnknownWord = story.ask(progress, 'levene', 'zzzz');
  two.askNobody = story.ask(progress, 'nobody', 'bike');
  two.viaLevene = story.ask(progress, 'levene', 'lot');
  two.viaLeveneAgain = story.ask(progress, 'levene', 'lot');
  two.citeMissing = story.cite(progress, 'levene', 'acceptance');
  two.citeNothing = story.cite(progress, 'abel', 'catalogue');
  story.closeCase(progress, caseFile(1));
  two.citeHit = story.cite(progress, 'levene', 'memo');
  for (const id of [4, 5, 6]) close(progress, id, 101);
  rowsFor(progress, [4, 5, 6]);
  two.acceptedTwo = story.fileActa(progress, { height: 102 });
  two.currentAfterTwo = story.currentAct(progress)?.id ?? null;
  two.filedAll = story.filedActs(progress);
  report.actTwo = two;
}
{
  const progress = fresh();
  finishActOne(progress);
  const errand = {};
  errand.first = story.sendErrand(progress, 'pump-log', { height: 200 });
  errand.second = story.sendErrand(progress, 'register', { height: 200 });
  errand.tooSoon = story.collectErrand(progress, { height: 200 });
  errand.back = story.collectErrand(progress, { height: 201 });
  errand.again = story.sendErrand(progress, 'pump-log', { height: 202 });
  errand.unknown = story.sendErrand(progress, 'nothing', { height: 202 });
  errand.payIdle = story.collectNow(progress);
  const before = story.debt(progress);
  story.sendErrand(progress, 'register', { height: 202 });
  errand.paid = story.collectNow(progress);
  errand.debtForPaying = story.debt(progress) - before;
  report.errand = errand;
  const early = fresh();
  finishActOne(early);
  errand.olmosEarly = story.sendErrand(early, 'olmos', { height: 103 });
  const late = fresh();
  finishActOne(late);
  errand.olmosLate = story.sendErrand(late, 'olmos', { height: 100 + 7 });
  const offline = fresh();
  finishActOne(offline);
  story.sendErrand(offline, 'pump-log', { height: null, now: 1000 });
  errand.offlineSoon = story.collectErrand(offline, {
    height: null,
    now: 2000,
  });
  errand.offlineBack = story.collectErrand(offline, {
    height: null,
    now: 1000 + 600_000,
  });
  const statute = fresh();
  finishActOne(statute);
  story.sendErrand(statute, 'statute', { height: 300 });
  errand.statute = story.collectErrand(statute, { height: 302 });
}
{
  const death = {};
  const named = fresh();
  for (const id of [1, 2, 3]) close(named, id, 100);
  rowsFor(named, [1, 2, 3]);
  story.setRow(named, 1, { ...solution[1], employer: 'martillero' });
  story.fileActa(named, { height: 100 });
  rowsFor(named, [1]);
  story.fileActa(named, { height: 100 });
  death.afterOne = close(named, 4, 101).event;
  story.ask(named, 'levene', 'lot');
  story.ask(named, 'levene', 'memo');
  death.whileTalking = story.ask(named, 'levene', 'recoleta').event ?? null;
  const closed = close(named, 5, 102);
  death.named = { ...closed.event, newPapers: closed.newPapers };
  death.onlyOnce = close(named, 6, 103).event;
  death.askAfter = story.ask(named, 'levene', 'lot');
  death.citeAfter = story.cite(named, 'levene', 'memo');
  const clean = fresh();
  finishActOne(clean);
  close(clean, 4, 101);
  story.ask(clean, 'levene', 'recoleta');
  story.ask(clean, 'levene', 'memo');
  death.clean = close(clean, 5, 102).event;
  const silent = fresh();
  finishActOne(silent);
  close(silent, 4, 101);
  death.silentTwo = close(silent, 5, 102).event;
  death.silentAll = close(silent, 6, 103).event;
  const courier = fresh();
  finishActOne(courier);
  close(courier, 4, 101);
  close(courier, 5, 102);
  story.ask(courier, 'levene', 'recoleta');
  story.ask(courier, 'levene', 'memo');
  story.sendErrand(courier, 'page-128', { height: 103 });
  death.onReturn = story.collectErrand(courier, { height: 104 }).event;
  const lateFiler = fresh();
  for (const id of [4, 5]) close(lateFiler, id, 90);
  death.lateFiling = finishActOne(lateFiler);
  death.lateThird = close(lateFiler, 6, 103).event;
  report.death = death;
}
{
  const noise = {};
  const progress = fresh();
  for (const id of [1, 2, 3]) close(progress, id);
  for (const id of [1, 2, 3])
    story.setRow(progress, id, { ...solution[id], year: 1999 });
  noise.first = story.fileActa(progress, { height: 1 });
  const named = noise.first.reactions.map((item) => item.employer);
  noise.reactedToCorrect = named.includes(solution[1].employer);
  story.setRow(progress, 2, { ...solution[2], employer: 'salar', year: 1999 });
  noise.second = story.fileActa(progress, { height: 1 });
  noise.secondEmployers = noise.second.reactions.map((item) => item.employer);
  story.setRow(progress, 2, { ...solution[2], year: 1999 });
  noise.reactedToWrong = true;
  noise.reactionsAreOnlyForNamed = named.every((slug) =>
    [1, 2, 3].some((id) => solution[id].employer === slug),
  );
  noise.second.reactions = noise.second.reactions.filter(
    (item) => item.employer !== 'salar',
  );
  noise.reactedToWrong = noise.secondEmployers.includes('salar');
  noise.third = story.fileActa(progress, { height: 2 });
  noise.kept = progress.story.rejected.length;
  noise.fourthHigh = Boolean(story.fileActa(progress, { height: 2 }).noiseHigh);
  rowsFor(progress, [1, 2, 3]);
  story.fileActa(progress, { height: 3 });
  const paper = story.paperById('attestation');
  noise.redacted = story.paperLines(progress, paper, 'en').join('\n');
  noise.cluesSurvive =
    noise.redacted.includes('112:15') && noise.redacted.includes('Nested');
  story.sendErrand(progress, 'pump-log', { height: 10 });
  story.collectErrand(progress, { height: 11 });
  noise.clean = story.paperLines(progress, paper, 'en').join('\n');
  report.noise = noise;
}
{
  const progress = fresh();
  report.notes = { blank: story.addNote(progress, '   ') };
  story.addNote(progress, 'ask about the shoes');
  story.addNote(progress, 'who is T');
  report.notes.saved = story.notes(progress);
  progress.reset();
  report.notes.afterReset = story.notes(progress);
}
memory.clear();
memory.set(
  STORAGE_KEY,
  '{"solved":[1,2,3],"story":{"filed":true,"actaHints":2}}',
);
{
  const progress = new core.ProgressStore();
  report.oldFiled = {
    filed: story.actaFiled(progress),
    hints: story.debt(progress),
  };
}
report.terminal2 = {};
for (const lang of ['en', 'ru', 'es', 'pt', 'it']) {
  const { player, lines } = playerFor(lang);
  const run = async (line) => {
    lines.length = 0;
    await player.run(line);
    return lines.join('\n');
  };
  const seen = {};
  for (const id of [1, 2, 3]) await run(`DECRYPT ${phrases[id]}`);
  for (const id of [1, 2, 3]) {
    const row = solution[id];
    await run(
      `ACTA ${id} ${row.employer} ${row.form} ${row.member} ${row.year}`,
    );
  }
  seen.accepted = await run('ACTA FILE');
  seen.errandList = await run('SEND');
  seen.papersList = await run('PAPERS');
  seen.papersNew = await run('PAPERS NEW');
  seen.papersNone = await run('PAPERS NEW');
  seen.ask = await run('ASK levene recoleta');
  seen.intro = await run('ASK lalo');
  seen.cite = await run('CITE levene 2');
  seen.citeAsk = await run('CITE ines');
  seen.send = await run('SEND pump-log');
  seen.busy = await run('SEND register');
  seen.now = await run('SEND NOW');
  seen.note = await run('NOTE shoes');
  seen.statute = await run('ASK levene lot');
  seen.notes = await run('NOTE');
  for (const id of [4, 5, 6])
    seen[`close${id}`] = await run(`DECRYPT ${phrases[id]}`);
  for (const id of [4, 5, 6]) {
    const row = solution[id];
    await run(
      `ACTA ${id} ${row.employer} ${row.form} ${row.member} ${row.year}`,
    );
  }
  seen.end = await run('ACTA FILE');
  seen.after = await run('ACTA');
  report.terminal2[lang] = seen;
}

// --- the third act ----------------------------------------------------------------
{
  const progress = fresh();
  const three = {};
  finishActOne(progress);
  three.errandsInTwo = ids(story.errandsFor(progress));
  three.witnessesInTwo = story.witnessIds(progress);
  three.sendEarly = story.sendErrand(progress, 'visitors', { height: 1 });
  three.askEarly = story.ask(progress, 'olmos', 'truco').status;
  three.topicEarly = story.ask(progress, 'ines', 'honest').status;
  const open = fresh();
  three.acceptedTwo = finishActTwo(open);
  three.current = story.currentAct(open)?.id ?? null;
  three.errands = ids(story.errandsFor(open));
  three.witnesses = story.witnessIds(open);
  three.topicOpen = story.ask(open, 'ines', 'honest').status;
  three.afterSeven = close(open, 7, 111).newPapers;
  three.afterEight = close(open, 8, 112).newPapers;
  rowsFor(open, [7, 8]);
  // Nobody was sent anywhere and nobody was asked anything in this act.
  three.accepted = story.fileActa(open, { height: 120 });
  three.stage = story.finaleStage(open);
  three.witnessesAfter = story.witnessIds(open);
  report.actThree = three;
}
{
  // Both cases closed while the second Acta was still open.
  const progress = fresh();
  finishActOne(progress);
  story.ask(progress, 'levene', 'lot');
  for (const id of [4, 5, 6, 7, 8]) close(progress, id, 101);
  report.closedAhead = {
    before: ids(story.papers(progress)),
    accepted: (() => {
      rowsFor(progress, [4, 5, 6]);
      return story.fileActa(progress, { height: 110 });
    })(),
  };
}
{
  const progress = fresh();
  finishActTwo(progress);
  story.sendErrand(progress, 'window', { height: 111 });
  const back = story.collectErrand(progress, { height: 113 });
  report.window = {
    papers: back.newPapers,
    witnesses: story.witnessIds(progress),
    olmos: story.ask(progress, 'olmos', 'truco').status,
  };
}
memory.clear();
memory.set(
  STORAGE_KEY,
  '{"solved":[1,2,3,4,5,6],"story":{"filedActs":[1,2],"leveneFound":"b"}}',
);
{
  const progress = new core.ProgressStore();
  report.oldTwoActs = {
    current: story.currentAct(progress)?.id ?? null,
    papers: ids(story.papers(progress)),
    stage: story.finaleStage(progress),
  };
}

// --- the accusation ----------------------------------------------------------------
const [paperOnAbel] = story.STORY.finale.suspects.find(
  (person) => person.id === 'abel',
).papers;
const wrongName = { ...accusation, who: 'rocamora' };
{
  const progress = fresh();
  const seen = {};
  finishActTwo(progress);
  seen.early = story.accuse(progress, accusation).status;
  seen.decideEarly = story.decide(progress, 'sign').status;
  const ready = fresh();
  finishActThree(ready);
  seen.unread = ids(story.suspects(ready));
  seen.unreadName = story.accuse(ready, accusation);
  readAll(ready);
  seen.names = ids(story.suspects(ready));
  seen.badPaper = story.accuse(ready, { ...accusation, paper: 'nothing' });
  seen.badLine = story.accuse(ready, { ...accusation, line: 'not-a-word' });
  seen.noLine = story.accuse(ready, { who: accusation.who });
  seen.decideBefore = story.decide(ready, 'sign').status;
  // Two people of one surname: asked which, and nobody stays on file for it.
  ready.story.read.push(paperOnAbel);
  seen.twoOfThem = story.accuse(ready, { ...accusation, who: 'Funes' });
  seen.plainName = story.whoIs(story.suspects(ready), ['ines', '3', '1']);
  seen.fullName = story.whoIs(story.suspects(ready), [
    'Lalo',
    'Funes',
    'memo',
    '1',
  ]);
  seen.whichFunes = story.whoIs(story.suspects(ready), ['funes', '3']);
  seen.wrongName = story.accuse(ready, wrongName);
  seen.wrongPaper = story.accuse(ready, { ...accusation, paper: 'manifest' });
  seen.wrongLine = story.accuse(ready, { ...accusation, line: 1791 });
  seen.wrongTwice = story.accuse(ready, wrongName).status;
  seen.hint = Boolean(story.useActaHint(ready));
  seen.named = ready.story.accused;
  const folder = story.papers(ready);
  const at = folder.findIndex((paper) => paper.id === accusation.paper) + 1;
  // The folder number, a name as it is printed and the word on the line all do.
  seen.right = story.accuse(ready, {
    who: 'Arrieta',
    paper: String(at),
    line: 'zoo',
  });
  seen.stage = story.finaleStage(ready);
  seen.again = story.accuse(ready, accusation).status;
  seen.decideAfter = story.decide(ready, 'sign').status;
  seen.reloaded = story.finaleStage(new core.ProgressStore());
  report.accusation = seen;
}

// --- the three ends ------------------------------------------------------------------
report.endings = {};
for (const lang of ['en', 'ru', 'es', 'pt', 'it']) {
  report.endings[lang] = {};
  for (const { id } of story.STORY.finale.verdicts) {
    const progress = fresh();
    finishActThree(progress);
    readAll(progress);
    const clean = id === 'publish';
    if (!clean) story.accuse(progress, wrongName);
    finishRetiro(progress);
    const before = story.filedLine(progress, 425, lang);
    const end = story.decide(progress, id, { lang });
    const kept = new core.ProgressStore();
    report.endings[lang][id] = {
      before,
      end,
      again: story.decide(progress, 'sign', { lang }).status,
      reread: story.ending(kept, lang),
      stage: story.finaleStage(kept),
      stamp: story.filedLine(kept, 500, lang),
      next: story.closeCase(kept, { id: 73 }, { height: 130 }).incoming,
      solved: new core.ProgressStore().solved.length,
      log: story.predecessorLog(kept, lang),
      said: Object.fromEntries(
        ['ines', 'abel', 'lalo', 'olmos', 'nora', 'yamila'].map((who) => [
          who,
          [0, 1].map(() => {
            const { lines, status } = story.ask(kept, who, 'arrieta', { lang });
            return { lines, status };
          }),
        ]),
      ),
      cited: story.cite(kept, 'lalo', 'memo', { lang }).lines,
    };
  }
}
report.badFinale = {};
for (const body of [
  '{"story":{"filedActs":[1,2,3],"accused":7,"verdict":"sign","proved":"x"}}',
  '{"story":{"filedActs":[1,2,3],"verdict":{"id":"nothing","after":1,"acts":3}}}',
  '{"story":{"filedActs":[1,2,3],"accused":[1,"rocamora"],"proved":3,"verdict":{"id":"sign"}}}',
]) {
  memory.clear();
  memory.set(STORAGE_KEY, body);
  const progress = new core.ProgressStore();
  report.badFinale[body] = {
    stage: story.finaleStage(progress),
    ending: story.ending(progress, 'en'),
    stamp: story.filedLine(progress, 1, 'en'),
  };
}
{
  // The case as it was closed before the fourth act was written.
  const progress = fresh();
  proveIt(progress);
  progress.story.verdict = { id: 'sign', acts: 3, after: 8 };
  progress.save();
  const reopened = new core.ProgressStore();
  report.reopened = {
    stage: story.finaleStage(reopened),
    papers: ids(story.papers(reopened)).includes('yamila-copy'),
  };
  gatherRetiro(reopened);
  writeRetiro(reopened);
  story.fileRetiro(reopened, { height: 220 });
  const end = story.decide(reopened, 'publish');
  report.reopened.after = reopened.story.verdict;
  report.reopened.last = end.lines.at(-1);
}

// --- the fourth act ------------------------------------------------------------------
{
  const seen = {};
  const early = fresh();
  finishActThree(early);
  seen.early = {
    papers: ids(story.papers(early)),
    witnesses: story.witnessIds(early),
    errands: ids(story.errandsFor(early)),
    cite: story.cite(early, 'yamila', 'filing').status,
    log: story.predecessorLog(early, 'en'),
    file: story.fileRetiro(early, { height: 1 }).status,
    people: ids(story.retiroPeople(early)),
    name: story.ask(early, 'abel', 'name').lines,
  };
  const progress = fresh();
  seen.proved = proveIt(progress);
  seen.stage = story.finaleStage(progress);
  seen.decide = story.decide(progress, 'sign').status;
  seen.witnesses = story.witnessIds(progress);
  seen.beforeAlibi = {
    log: story.predecessorLog(progress, 'en'),
    errand: story.sendErrand(progress, 'bis', { height: 1 }).status,
    topic: story.ask(progress, 'yamila', 'damián').status,
  };
  seen.alibi = story.cite(progress, 'yamila', 'filing', { height: 974219 });
  seen.alibiAgain = story.cite(progress, 'yamila', 'filing', { height: 5 });
  seen.log = story.predecessorLog(progress, 'en');
  seen.topic = story.ask(progress, 'yamila', 'damián').status;
  seen.lost = story.ask(progress, 'yamila', 'xylophone');
  seen.sent = story.sendErrand(progress, 'bis', { height: 200 }).status;
  seen.back = story.collectErrand(progress, { height: 201 }).newPapers;
  {
    // Before the drawing is found, one of the names is not on the list yet.
    const early = fresh();
    Object.assign(early.story, JSON.parse(JSON.stringify(progress.story)));
    readAll(early);
    writeRetiro(early, { ...retiro, witnessed: retiro.warned });
    seen.rejectedEarly = story.fileRetiro(early, { height: 220 });
    progress.save();
  }
  seen.name = story.ask(progress, 'abel', 'name');
  seen.wrongNinth = story.openNinth(
    progress,
    deriveWallet(phrases[8], { passphrase: 'Ismael' }),
  );
  seen.plainNinth = story.openNinth(progress, deriveWallet(phrases[8]));
  seen.ninth = story.openNinth(progress, ninthWallet);
  seen.ninthAgain = story.openNinth(progress, ninthWallet);
  seen.unread = ids(story.retiroPeople(progress));
  readAll(progress);
  seen.people = ids(story.retiroPeople(progress));
  seen.incomplete = story.fileRetiro(progress, { height: 220 }).status;
  seen.bad = {
    row: story.setRetiroRow(progress, 'nobody', retiro.warned),
    who: story.setRetiroRow(progress, 'warned', { ...retiro.warned, who: 'x' }),
    paper: story.setRetiroRow(progress, 'warned', {
      ...retiro.warned,
      paper: 'x',
    }),
    movement: story.setRetiroRow(progress, 'warned', {
      ...retiro.warned,
      movement: 5,
    }),
  };
  writeRetiro(progress, {
    ...retiro,
    witnessed: { ...retiro.witnessed, movement: 2 },
  });
  seen.rejected = story.fileRetiro(progress, { height: 220 });
  seen.rejectedTwice = story.fileRetiro(progress, { height: 220 });
  seen.wait = story.fileRetiro(progress, { height: 220 });
  seen.kept = Object.keys(new core.ProgressStore().story.retiro);
  seen.hints = [];
  for (let hint = story.useActaHint(progress); hint; ) {
    seen.hints.push(hint.id);
    hint = story.useActaHint(progress);
  }
  // By number, by the name as it is printed and by the folder number.
  const folder = story.papers(progress);
  story.setRetiroRow(progress, '3', {
    who: 'Ismael',
    paper: String(folder.findIndex(({ id }) => id === 'testimony') + 1),
    movement: '4',
  });
  seen.accepted = story.fileRetiro(progress, { height: 221 });
  seen.after = story.finaleStage(progress);
  seen.again = story.fileRetiro(progress, { height: 222 }).status;
  seen.nora = story.cite(progress, 'nora', 'testimony').status;
  report.actFour = seen;
}
{
  // Cases closed with no network carry no height, and the alibi still has to hold.
  const progress = fresh();
  for (const id of [1, 2, 3]) close(progress, id);
  progress.story.filedActs = [1, 2, 3];
  progress.story.proved = 3;
  const said = story.cite(progress, 'yamila', 'filing', {
    now: Date.UTC(2026, 11, 24),
  });
  report.offlineAlibi = { status: said.status, lines: said.lines };
}
{
  // The seal found before anybody asked for it waits for its page.
  const progress = fresh();
  finishActThree(progress);
  const ahead = story.openNinth(progress, ninthWallet);
  const before = ids(story.papers(progress)).includes('testimony');
  readAll(progress);
  story.accuse(progress, accusation);
  story.cite(progress, 'yamila', 'filing', { height: 974219 });
  story.sendErrand(progress, 'bis', { height: 200 });
  report.ninthAhead = {
    ahead: ahead.newPapers,
    before,
    after: story.collectErrand(progress, { height: 201 }).newPapers,
  };
}
report.fingerprints = {
  right: ninthWallet.fingerprint,
  capital: deriveWallet(phrases[8], { passphrase: 'Ismael' }).fingerprint,
  spaced: deriveWallet(phrases[8], { passphrase: `${seal} ` }).fingerprint,
  empty: deriveWallet(phrases[8], { passphrase: '' }).fingerprint,
  plain: deriveWallet(phrases[8]).fingerprint,
};

const everyone = [...story.STORY.finale.suspects, ...story.STORY.retiro.people];
report.terminal3 = {};
for (const lang of ['en', 'ru', 'es', 'pt', 'it']) {
  const { player, lines } = playerFor(lang);
  const run = async (line) => {
    lines.length = 0;
    await player.run(line);
    return lines.join('\n');
  };
  const seen = {};
  finishActTwo(new core.ProgressStore());
  seen.accuseEarly = await run('ACCUSE');
  seen.decideEarly = await run('DECIDE SIGN');
  seen.errands = await run('SEND');
  seen.close7 = await run(`DECRYPT ${phrases[7]}`);
  seen.close8 = await run(`DECRYPT ${phrases[8]}`);
  seen.acta = await run('ACTA');
  for (const id of [7, 8]) {
    const row = solution[id];
    await run(
      `ACTA ${id} ${row.employer} ${row.form} ${row.member} ${row.year}`,
    );
  }
  seen.accepted = await run('ACTA FILE');
  seen.nobodyRead = await run('ACCUSE');
  seen.papers = await run('PAPERS NEW');
  seen.accuse = await run('ACCUSE');
  seen.bad = await run('ACCUSE nobody 1 1');
  player.progress.story.read.push(paperOnAbel);
  player.progress.save();
  seen.twoOfThem = await run('ACCUSE funes 1 1');
  seen.notNamed = [...new core.ProgressStore().story.accused];
  seen.wrong = await run(
    `ACCUSE rocamora ${accusation.paper} ${accusation.line}`,
  );
  seen.hint = await run('ACTA HINT');
  seen.right = await run(
    `ACCUSE ${accusation.who} ${accusation.paper} ${accusation.line}`,
  );
  seen.decideFirst = await run('DECIDE');
  seen.knock = await run('ACTA');
  seen.logEarly = await run('JOURNAL --ALL');
  seen.nudge = await run('CITE yamila');
  seen.alibi = await run('CITE yamila filing');
  seen.log = await run('JOURNAL --ALL');
  seen.purge = await run('PURGE ALL');
  seen.logAfter = await run('JOURNAL --ALL');
  seen.sent = await run('SEND bis');
  seen.back = await run('SEND NOW');
  seen.name = await run('ASK abel name');
  seen.noWallet = await run('PASSPHRASE Ismael');
  await run(`DECRYPT ${phrases[8]}`);
  seen.noWord = await run('PASSPHRASE');
  seen.capital = await run('PASSPHRASE Ismael');
  seen.ninth = await run(`PASSPHRASE ${seal}`);
  seen.journal = JSON.stringify(player.journal.all());
  seen.read = await run('PAPERS NEW');
  seen.retiro = await run('ACTA');
  seen.badRow = await run('ACTA 1 nobody 1 1');
  seen.twoFerros = await run('ACTA 1 ferro 1 1');
  seen.fullRow = await run('ACTA 1 yamila ferro 1 1');
  for (const row of Object.values(retiro).entries()) {
    const [at, { who, paper, movement }] = row;
    const { name } = everyone.find((person) => person.id === who);
    seen.saved = await run(`ACTA ${at + 1} ${name} ${paper} ${movement}`);
  }
  seen.filed = await run('ACTA FILE');
  seen.options = await run('DECIDE');
  seen.unknown = await run('DECIDE nothing');
  seen.reset = await run('RESET');
  seen.keptAfterReset = new core.ProgressStore().solved.length;
  seen.ask = await run('ASK nora');
  seen.end = await run('DECIDE SIGN');
  seen.after = await run('DECIDE');
  seen.accuseAfter = await run('ACCUSE');
  seen.help = await run('HELP');
  seen.resetAfter = await run('RESET');
  seen.resetNow = await run('RESET ERASE');
  seen.erased = new core.ProgressStore().solved.length;
  report.terminal3[lang] = seen;
}

// What the screen says before anyone has typed anything.
{
  const { player, lines } = playerFor('en');
  player.chain = { nodeName: 'TEST' };
  player.explorer = {};
  await player.boot();
  report.boot = lines.join('\n');
}

process.stdout.write(`${JSON.stringify(report, null, 1)}\n`);
