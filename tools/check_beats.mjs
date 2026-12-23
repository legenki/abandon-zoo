// The Mac app's pacing and memory, checked under Node.
//
// beats.js promises one beat a block, the story before the courier before the
// clients before the city, and three at the most after an absence. play.js
// promises that a whole phrase never reaches the disk and that yesterday's
// conversation is readable in today's language.

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const { emptyBeats, enqueue, markRead, onBlock, readBeats, unread } =
  await import('../macos/EnigmaTerminal/Bridge/beats.js');
const { Play, SLOTS } = await import('../macos/EnigmaTerminal/Bridge/play.js');
const voices = await import('../macos/EnigmaTerminal/Bridge/voices.js');
const { ProgressStore } = await import('../docs/js/core.js');
const story = await import('../docs/js/story.js');

const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

// ---- the queue --------------------------------------------------------------

const none = () => null;
const city = (n) => ({ kind: 'city', who: 'mesa', key: `city:${n}` });

{
  const state = emptyBeats();
  check(
    onBlock(state, 100, { errand: none, city }).beats.length === 0,
    'the first height only sets the clock',
  );
  enqueue(state, { kind: 'client', who: 'omar', key: 'c1' });
  enqueue(state, { kind: 'client', who: 'omar', key: 'c1' });
  enqueue(state, { kind: 'story', who: 'levene', key: 's1' });
  check(state.queue.length === 2, 'the same beat never waits twice');
  const errands = [{ key: 'errand', kind: 'errand' }];
  const errand = () => errands.shift() ?? null;
  const order = [];
  for (const height of [101, 102, 103, 104]) {
    const { beats } = onBlock(state, height, { errand, city });
    check(beats.length === 1, `block ${height} brings exactly one beat`);
    order.push(beats[0].key);
  }
  check(
    order.join() === 's1,errand,c1,city:0',
    `story, errand, client, city (${order.join()})`,
  );
  check(
    onBlock(state, 104, { errand, city }).beats.length === 0,
    'the same block brings nothing twice',
  );
  for (const key of ['a', 'b', 'c', 'd'])
    enqueue(state, { kind: 'client', who: 'mabel', key });
  const digest = onBlock(state, 140, { errand, city });
  check(
    digest.beats.length === 3 && digest.missed === 36,
    'an absence is three beats at the most',
  );
  check(state.queue.length === 1, 'the rest wait for their own block');
  onBlock(state, 141, { errand, city });
  check(
    onBlock(state, 180, { errand, city }).beats.length === 1,
    'a quiet absence is one rumour, not three',
  );
  check(unread(state, 'mabel') === 4, 'client beats arrive unread');
  markRead(state, 'mabel');
  check(unread(state, 'mabel') === 0, 'opening the thread reads them');
  check(readBeats('junk').feed.length === 0, 'a broken save is a fresh one');
}

// ---- the copy ---------------------------------------------------------------

{
  const langs = ['en', 'ru', 'es', 'pt', 'it'];
  const whole = (entry) => langs.every((lang) => entry[lang]?.trim());
  const lines = [
    ...Object.values(voices.PEOPLE).flatMap((p) => [p.name, p.quote]),
    ...Object.values(voices.CLOSED),
    ...voices.CITY.map(([, line]) => line),
    ...Object.values(voices.TEXT),
  ];
  check(lines.every(whole), `${lines.length} lines exist in four languages`);
}

// ---- the windows ------------------------------------------------------------

{
  const store = new ProgressStore();
  const first =
    'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about';
  const entry = { payload: { mnemonic: first } };
  const play = new Play(store);
  play.light(1, first);
  check(play.score([]).windows === 0, 'an open case lights nothing');
  store.markSolved(1);
  play.light(1, first);
  play.light(1, first);
  check(
    play.score([1]).windows === 2,
    'a closed case lights each of its words once',
  );
  check(new Play(store).score([1]).windows === 2, 'windows survive a relaunch');
  check(
    ![...storage.values()].join('').includes('abandon'),
    'and the save holds no words, only places on the list',
  );
  store.useHint(1);
  check(
    play.score([1]).clean === 0 && play.score([1]).windows === 2,
    'a hint costs the clean close and no window',
  );
  store.reset();
  play.relight([entry], []);
  check(play.score([]).windows === 0, 'erased progress takes the windows');
  store.markSolved(1);
  play.relight([], [1]);
  check(play.score([1]).dark === 1, 'a case without its words is owned up to');
  play.relight([entry], [1]);
  check(
    play.score([1]).windows === 2 && play.score([1]).dark === 0,
    'an older case is lit from the journal',
  );
  const city = play.city('en');
  check(
    city.windows.map((w) => `${w.place} ${w.word}`).join() ===
      '0 abandon,3 about' &&
      city.districts.length === 8 &&
      city.districts[0].lit === 2 &&
      city.districts.slice(1).every((d) => d.lit === 0),
    'the city gives a lit window its word, and puts it in its district',
  );
  store.reset();
  storage.clear();

  // The second act, before anybody goes to the street by the water.
  story.setChainTip(1000);
  store.story.filedActs.push(1);
  store.story.actTwoStart = { height: 1000, at: 0 };
  const near = (height) => {
    story.setChainTip(height);
    return play.ahead('en').sinking;
  };
  check(!near(1002).near && near(1003).near, 'the water is news from 3 blocks');
  check(near(1003).inBlocks === '3 blocks', 'and says how long is left');
  check(near(1006) === null, 'a street under water is no longer awaited');
  store.reset();
  storage.clear();
  story.setChainTip(null);
}

// ---- drafts, the line, the desk ---------------------------------------------

const progress = new ProgressStore();
{
  const play = new Play(progress);
  check(play.today('ru').hero.caseId === 1, 'a new player starts on case 1');
  check(play.today('ru').moves.length === 3, 'and has three moves');
  play.setDraft(5, ['ocean', 'nonsense', 'drum']);
  check(play.filled(5) === 2, 'only words of the list open the folder');
  play.setDraft(5, Array(SLOTS).fill('zoo'));
  check(
    play.today('ru').hero.caseId === 5,
    'the case last touched is the one on the desk',
  );
  const saved = JSON.parse([...storage.values()].join('')).drafts[5];
  check(
    saved.filter(Boolean).length === SLOTS - 1,
    'the twelfth word is never written to disk',
  );
  check(
    new Play(progress).filled(5) === SLOTS - 1,
    'the rest survives a relaunch',
  );
  check(
    !play.line(null, 'ru').open,
    'the line is closed before the first Acta',
  );
}
{
  // The second act, as a filed first Acta leaves it.
  progress.story.filedActs.push(1);
  for (const id of story.STORY.acts[0].wallets) progress.markSolved(id);
  story.setChainTip(1000);
  progress.story.actTwoStart = { height: 1000, at: 0 };
  const play = new Play(progress);
  check(play.words('ru').length === 0, 'unread sheets give no words');
  for (const sheet of story.papers(progress)) play.paper(sheet.id, 'ru');
  const words = play.words('ru');
  check(words.length > 3, `read sheets do (${words.join(', ')})`);
  const outcome = story.ask(progress, 'levene', 'лот', { lang: 'ru' });
  play.exchange('levene', { word: 'лот' }, outcome, 'ru');
  const line = play.line('levene', 'en');
  const [asked, answer] = line.messages;
  check(asked.me && asked.ask === 'лот', 'the player’s word stays theirs');
  check(
    answer.lines[0].startsWith('Lot 40'),
    'an answer heard in Russian reads in English',
  );
  check(answer.papers[0]?.id === 'statute', 'and carries the sheet it gave');

  story.sendErrand(progress, 'olmos', { height: 1000 });
  check(
    play.courier('ru').detail.includes('2 блока'),
    'the courier is counted',
  );
  const collect = (height) => () => {
    const back = story.collectErrand(progress, { height });
    return back ? play.returned(back, { read: false }) : null;
  };
  check(
    play.ahead('es').courier.inBlocks === '2 bloques',
    'the toolbar says when he is back',
  );
  play.block(1000, collect(1000));
  check(play.block(1001, collect(1001)).beats[0].kind === 'city', 'not yet');
  check(
    play.block(1002, collect(1002)).beats[0].who === 'lalo',
    'Lalo is back',
  );
  story.setChainTip(1002);
  check(play.water().cm === 2, 'the water rises a centimetre a block');
  const { sinking, courier } = play.ahead('en');
  check(
    courier === null && sinking === null,
    'an errand run is neither awaited nor sinking',
  );
  for (const lang of ['en', 'ru', 'es', 'pt', 'it']) {
    const view = play.today(lang);
    check(
      view.feed.every((beat) => beat.name && beat.lines.every(Boolean)),
      `the feed reads in ${lang}`,
    );
    check(!/\{[a-z]+\}/.test(JSON.stringify(view)), `no blanks in ${lang}`);
  }
  progress.story.leveneFound = 'b';
  const later = play.block(1003, () => null);
  check(later.beats[0].who !== 'levene', 'nobody rings from a flooded room');
  check(
    play.people('ru').find((p) => p.id === 'levene').silent,
    'he is silent',
  );
}

console.log('beats and play check passed');
