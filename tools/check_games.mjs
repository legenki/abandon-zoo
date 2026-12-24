// The Mac app's puzzles, checked under Node.
//
// Every board has to come from a phrase that passes its checksum, and every
// board has to be solvable from what it shows: the crossword from its clues,
// the boat from its start. The seed is kept, the phrase is not.

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};

const games = await import('../macos/EnigmaTerminal/Bridge/games.js');
const { Arcade, CLUES, EVERY, GAMES, NOTES, OFFERS, POCKET, solveByClues } =
  await import('../macos/EnigmaTerminal/Bridge/arcade.js');
const { readBeats } = await import('../macos/EnigmaTerminal/Bridge/beats.js');
const { Play } = await import('../macos/EnigmaTerminal/Bridge/play.js');
const { ProgressStore } = await import('../docs/js/core.js');
const { validateMnemonic } = await import('../docs/js/crypto/bip39.js');
const story = await import('../docs/js/story.js');

const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

// ---- the copy ---------------------------------------------------------------

const texts = [];
const walk = (node) => {
  if ('en' in node) texts.push(node);
  else for (const value of Object.values(node)) walk(value);
};
for (const copy of [GAMES, OFFERS, NOTES, CLUES]) walk(copy);
const blanks = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
check(
  texts.every((text) =>
    ['en', 'es', 'it'].every(
      (lang) => text[lang]?.trim() && blanks(text[lang]) === blanks(text.en),
    ),
  ),
  `${texts.length} texts in three languages`,
);

// ---- the boards -------------------------------------------------------------

const note = NOTES.ines[0].en;
for (const kind of games.KINDS) {
  for (const count of games.COUNTS) {
    for (let i = 0; i < 12; i++) {
      const board = games.makeGame(kind, count, `check-${i}`, note);
      const at = `${kind} ${count} #${i}`;
      const fail = (what) => check(false, `${at}: ${what}`);
      if (board.words.length !== count) fail('length');
      validateMnemonic(board.words.join(' '));
      if (kind === 'crossword') {
        if (solveByClues(board)?.join() !== board.words.join())
          fail('the clues give one answer');
      }
      if (kind === 'search') {
        board.spots.forEach((cells, n) => {
          const line = games.lineOf(board.side, cells[0], cells.at(-1));
          const said = line.map((cell) => board.letters[cell]).join('');
          if (said !== board.words[n]) fail('every word is there');
        });
      }
      if (kind === 'anagram') {
        if ([...board.bank].sort().join() !== [...board.word].sort().join())
          fail('the letters are the word');
      }
      if (kind === 'cipher') {
        const read = board.phrase.map((word) =>
          word.map((code) => board.letters[code]).join(''),
        );
        if (read.join() !== board.words.join()) fail('the numbers read back');
        const seen = new Set(board.note.flat());
        for (const code of board.phrase.flat())
          if (!seen.has(code) && !board.given.includes(code))
            fail('a letter the note never uses is given');
      }
      if (kind === 'boat') {
        // Wander, then ask the way: there must always be one.
        const dice = games.dice(at);
        let cell = board.start;
        for (let step = 0; step < 25; step++) {
          const heading = Object.keys(games.HEADINGS)[dice.below(4)];
          cell = games.slide(board.roofs, cell, heading);
        }
        if (!games.route(board, cell, board.stops)) fail('never stranded');
      }
    }
  }
  check(true, `${kind}: every length is a valid phrase and can be solved`);
}
const once = games.makeGame('crossword', 12, 'same').words.join(' ');
const again = games.makeGame('crossword', 12, 'same').words.join(' ');
check(once === again, 'a seed is always the same puzzle');

// ---- playing ----------------------------------------------------------------

/** Moves that finish a slot, taken from its board. */
function solve(arcade, slot) {
  const game = arcade.state.games[slot];
  const board = arcade.board(game);
  const go = (action, value) => arcade.play(slot, action, value, 'en');
  if (game.kind === 'crossword')
    for (const [cell, letter] of Object.entries(board.letters))
      go('put', { cell: Number(cell), letter });
  if (game.kind === 'search')
    for (const cells of board.spots)
      go('pick', { from: cells.at(-1), to: cells[0] });
  if (game.kind === 'anagram') {
    // A hint may already have put the first letters down.
    const placed = game.input.placed?.length ?? 0;
    for (const letter of board.word.slice(placed)) go('type', letter);
  }
  if (game.kind === 'cipher')
    for (const [code, letter] of Object.entries(board.letters))
      go('put', { code: Number(code), letter });
  if (game.kind === 'boat')
    for (const heading of games.route(board, board.start, board.stops))
      go('go', heading);
  return arcade.view(slot, 'en');
}

for (const kind of games.KINDS) {
  const arcade = new Arcade();
  const slot = `free:${kind}`;
  const first = arcade.start(slot, 15, 'en');
  check(!first.done && first.count === 15, `${kind} opens`);
  check(
    first.words.some((word) => word === null),
    `${kind} hides the phrase`,
  );
  const hinted = arcade.play(
    slot,
    'hint',
    kind === 'crossword'
      ? { cell: first.crossword.cells[0].at }
      : kind === 'cipher'
        ? { code: first.cipher.codes.find((code) => !code.fixed).code }
        : null,
    'en',
  );
  check(hinted.hints === 1, `${kind} gives a hint and counts it`);
  if (kind === 'boat') arcade.play(slot, 'clear', null, 'en');
  const again = new Arcade().start(slot, 24, 'es');
  check(again.count === 15, `${kind} is still there after a relaunch`);
  const end = solve(arcade, slot);
  check(end.done && end.words.every(Boolean), `${kind} can be finished`);
  // One or two may match a name the save itself uses, such as "search".
  const kept = [...storage.values()].join(' ').toLowerCase();
  check(
    end.words.filter((word) => kept.includes(`"${word}"`)).length < 3,
    `${kind} leaves no phrase on disk`,
  );
  check(arcade.state.favours === 0, `${kind} for its own sake earns nothing`);
}
{
  const arcade = new Arcade();
  arcade.start('free:crossword', 12, 'en', { again: true });
  const game = arcade.state.games['free:crossword'];
  const board = arcade.board(game);
  const cell = Number(Object.keys(board.letters)[0]);
  const letter = board.letters[cell] === 'q' ? 'z' : 'q';
  arcade.play('free:crossword', 'put', { cell, letter }, 'en');
  const { crossword } = arcade.play('free:crossword', 'check', null, 'en');
  check(
    crossword.cells.filter((c) => c.wrong).length === 1,
    'a check marks what is wrong and nothing else',
  );
  for (const junk of [null, 5, 'x', { cell: 'a' }, { code: -1 }, []])
    for (const kind of games.KINDS)
      for (const action of ['put', 'pick', 'go', 'take', 'type', 'junk']) {
        arcade.start(`free:${kind}`, 12, 'en');
        arcade.play(`free:${kind}`, action, junk, 'en');
      }
  check(true, 'nonsense moves are ignored');
}

// ---- hints in the word grid -------------------------------------------------

{
  const slot = 'free:search';
  const arcade = new Arcade();
  arcade.start(slot, 12, 'en', { again: true });
  const { spots } = arcade.board(arcade.state.games[slot]);
  const hint = (from = arcade) => from.play(slot, 'hint', null, 'en');
  const lit = (view) => [view.search.lit].flat().join();
  const ends = (n) => `${spots[n][0]},${spots[n].at(-1)}`;
  check(lit(hint()) === String(spots[0][0]), 'a hint lights a first letter');
  check(lit(hint()) === ends(0), 'the next one, the whole of that word');
  check(
    lit(hint(new Arcade())) === String(spots[1][0]),
    'the third goes on to another word, even after a relaunch',
  );
  arcade.start(slot, 12, 'en', { again: true });
  const fresh = arcade.board(arcade.state.games[slot]).spots;
  hint();
  arcade.play(slot, 'pick', { from: fresh[0][0], to: fresh[0].at(-1) }, 'en');
  check(
    lit(hint()) === String(fresh[1][0]),
    'a word found needs no more hints',
  );
  let last;
  for (let i = 0; i < 40; i++) last = hint();
  check(
    last.hints === 23 && last.search.lit.length === 2,
    `a hint with nothing new to show is not counted (${last.hints})`,
  );
}

// ---- favours ----------------------------------------------------------------

{
  const now = new Date(2026, 11, 22, 12);
  const arcade = new Arcade();
  arcade.start('daily', 0, 'en', { now });
  solve(arcade, 'daily');
  check(arcade.state.favours === 1, 'the puzzle of the day earns a favour');
  arcade.start('daily', 0, 'en', { now, again: true });
  solve(arcade, 'daily');
  check(arcade.state.favours === 1, 'and earns it once');
  check(arcade.lobby('en', now).daily.done, 'it stays solved until midnight');
  const next = new Date(2026, 11, 23, 12);
  check(!arcade.lobby('en', next).daily.done, 'and tomorrow there is another');
}
{
  const progress = new ProgressStore();
  const play = new Play(progress);
  const quiet = () => null;
  play.block(100, quiet);
  let sent = 0;
  for (let height = 101; height <= 100 + EVERY; height++)
    for (const beat of play.block(height, quiet).beats)
      if (beat.key.startsWith('game:')) sent += 1;
  check(sent === 1, `a client sends one within ${EVERY} blocks`);
  const beat = play.state.beats.feed.find((b) => b.key.startsWith('game:'));
  check(
    play.beatView(beat, 'it').lines[0].length > 20,
    'with a word of theirs',
  );
  check(play.beatView(beat, 'en').game === 'open', 'and it can be opened');
  const before = play.arcade.state.favours;
  play.arcade.start('offer', 0, 'en');
  solve(play.arcade, 'offer');
  check(
    play.arcade.state.favours === Math.min(POCKET, before + 1),
    'solving it earns a favour',
  );
  check(play.beatView(beat, 'en').game === 'done', 'the message knows it');
  for (let height = 110; height < 200; height++) {
    play.block(height, quiet);
    if (!play.arcade.state.games.offer.done) {
      play.arcade.start('offer', 0, 'en');
      solve(play.arcade, 'offer');
    }
  }
  check(
    play.arcade.state.favours === POCKET,
    `no more than ${POCKET} are held`,
  );

  const chats = new Map();
  for (const shown of play.state.beats.feed) {
    const view = play.beatView(shown, 'en');
    chats.set(view.who, [...(chats.get(view.who) || []), view.lines.join(' ')]);
  }
  check(
    [...chats.values()].every((said) => new Set(said).size === said.length),
    `${play.state.beats.feed.length} messages and nobody repeats themselves`,
  );
  const old = { kind: 'city', who: 'levene', key: 'city:6' };
  check(
    readBeats({ feed: [old, old, old] }).feed.length === 1,
    'an old save forgets its repeats',
  );

  progress.useHint(1);
  const owed = story.debt(progress);
  check(story.repay(progress), 'a favour is struck off');
  check(story.debt(progress) === owed - 1, 'and one less is owed');
  check(!story.repay(progress) || owed > 1, 'nothing is owed below nothing');
  progress.story.filedActs.push(1);
  progress.story.actTwoStart = { height: 1000, at: Date.now() };
  const [errand] = story.STORY.errands;
  story.sendErrand(progress, errand.id, { height: 1000 });
  const water = progress.story.floodAdvance;
  const due = progress.story.errand.height;
  story.hurryErrand(progress, 3);
  check(progress.story.errand.height === due - 3, 'the courier is home sooner');
  check(progress.story.floodAdvance === water, 'and the water does not rise');
}
console.log('games check passed');
