// Five small puzzles, each made out of a freshly generated BIP-39 phrase.
//
// A puzzle is a function of its kind, its length and a short public seed, so a
// save keeps the seed and never the phrase. For the same reason no such phrase
// may ever hold money: whoever knows the seed can work it out.
//
// Nothing here knows about clients, rewards or storage; that is arcade.js.

import { entropyToMnemonic, WORD_INDEX } from '../../../docs/js/crypto/bip39.js';
import { sha256, utf8 } from '../../../docs/js/crypto/hash.js';
import { WORDLIST } from '../../../docs/js/wordlist.js';

export const KINDS = ['crossword', 'search', 'anagram', 'cipher', 'boat'];
export const COUNTS = [12, 15, 18, 21, 24];

/** A small generator with a known seed (sfc32): the same text, the same run. */
export function dice(text) {
  const seed = sha256(utf8(text));
  const read = (at) =>
    (seed[at] | (seed[at + 1] << 8) | (seed[at + 2] << 16) | (seed[at + 3] << 24)) | 0;
  let [a, b, c, d] = [read(0), read(4), read(8), read(12)];
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) next();
  const below = (n) => Math.floor(next() * n);
  return {
    below,
    chance: (share) => next() < share,
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = below(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/** The phrase of a puzzle: real entropy lengths, a real checksum. */
export function phraseFor(name, count) {
  const bytes = (count / 3) * 4;
  return entropyToMnemonic(sha256(utf8(name)).slice(0, bytes)).split(' ');
}

const distinct = (words) => new Set(words).size === words.length;

// ---- crossword --------------------------------------------------------------

/** Lay every word so that each crosses the rest; null when one cannot. */
function layOut(words, rng) {
  const grid = new Map();
  const key = (r, c) => r * 1000 + c;
  const at = (r, c) => grid.get(key(r, c));
  const placed = [];
  let box = null;
  const put = (n, r, c, down) => {
    const word = words[n];
    for (let i = 0; i < word.length; i++)
      grid.set(key(r + (down ? i : 0), c + (down ? 0 : i)), word[i]);
    const r2 = r + (down ? word.length - 1 : 0);
    const c2 = c + (down ? 0 : word.length - 1);
    box = box
      ? [Math.min(box[0], r), Math.min(box[1], c), Math.max(box[2], r2), Math.max(box[3], c2)]
      : [r, c, r2, c2];
    placed.push({ n, r, c, down });
  };
  /** How many letters it would share; 0 when it does not fit. */
  const crossings = (word, r, c, down) => {
    const dr = down ? 1 : 0;
    const dc = down ? 0 : 1;
    if (at(r - dr, c - dc) || at(r + dr * word.length, c + dc * word.length)) return 0;
    let shared = 0;
    for (let i = 0; i < word.length; i++) {
      const y = r + dr * i;
      const x = c + dc * i;
      const here = at(y, x);
      if (here) {
        if (here !== word[i]) return 0;
        shared += 1;
      } else if (at(y + dc, x + dr) || at(y - dc, x - dr)) {
        return 0;
      }
    }
    return shared === word.length ? 0 : shared;
  };
  const left = rng
    .shuffle(words.map((_, n) => n))
    .sort((a, b) => words[b].length - words[a].length);
  put(left.shift(), 500, 500, false);
  while (left.length) {
    let best = null;
    for (const n of left) {
      const word = words[n];
      for (const [cell, letter] of grid) {
        for (let i = 0; i < word.length; i++) {
          if (word[i] !== letter) continue;
          for (const down of [false, true]) {
            const r = Math.floor(cell / 1000) - (down ? i : 0);
            const c = (cell % 1000) - (down ? 0 : i);
            const shared = crossings(word, r, c, down);
            if (!shared) continue;
            const high = Math.max(box[2], r + (down ? word.length - 1 : 0)) - Math.min(box[0], r) + 1;
            const wide = Math.max(box[3], c + (down ? 0 : word.length - 1)) - Math.min(box[1], c) + 1;
            const score = shared * 12 - Math.max(high, wide) * 3 - (high * wide) / 20 + rng.below(4);
            if (!best || score > best.score) best = { score, n, r, c, down };
          }
        }
      }
    }
    if (!best) return null;
    put(best.n, best.r, best.c, best.down);
    left.splice(left.indexOf(best.n), 1);
  }
  const [top, start, bottom, end] = box;
  const width = end - start + 1;
  return {
    width,
    height: bottom - top + 1,
    entries: placed
      .sort((a, b) => a.n - b.n)
      .map(({ n, r, c, down }) => ({
        n,
        down,
        cells: [...words[n]].map(
          (_, i) => (r - top + (down ? i : 0)) * width + (c - start + (down ? 0 : i)),
        ),
      })),
  };
}

/** Every word a clue allows. */
export function candidates(clue) {
  if (clue.type === 'after') return [WORDLIST[WORD_INDEX.get(clue.word) + 1]];
  if (clue.type === 'index') return [WORDLIST[clue.a + clue.b - 1]];
  return WORDLIST.filter(
    (word) => word.length === clue.length && word.startsWith(clue.letters),
  );
}

/**
 * Clues in the clients' own ways. A clue by first letters is kept only if the
 * letters already pinned down by other words leave one answer, so the grid
 * never has two solutions.
 */
function writeClues(words, entries, rng) {
  const exact = (word) => {
    const index = WORD_INDEX.get(word) + 1;
    if (index > 1 && rng.chance(0.5)) return { type: 'after', word: WORDLIST[index - 2] };
    const b = 1 + rng.below(Math.min(99, index));
    return { type: 'index', a: index - b, b };
  };
  const known = new Map();
  const pin = (entry) =>
    entry.cells.forEach((cell, i) => known.set(cell, words[entry.n][i]));
  const vague = new Set(rng.shuffle(entries).slice(0, Math.floor(words.length * 0.45)));
  const clues = [];
  for (const entry of entries) {
    if (vague.has(entry)) continue;
    clues[entry.n] = exact(words[entry.n]);
    pin(entry);
  }
  for (const entry of vague) {
    const word = words[entry.n];
    const clue = { type: 'start', letters: word.slice(0, 2), length: word.length };
    const fits = candidates(clue).filter((other) =>
      entry.cells.every((cell, i) => !known.has(cell) || known.get(cell) === other[i]),
    );
    clues[entry.n] = fits.length === 1 ? clue : exact(word);
    pin(entry);
  }
  return clues;
}

function crossword(words, rng) {
  let best = null;
  for (let i = 0; i < 10; i++) {
    const next = layOut(words, rng);
    const side = next && Math.max(next.width, next.height);
    if (next && (!best || side < Math.max(best.width, best.height))) best = next;
  }
  if (!best || Math.max(best.width, best.height) > 21) return null;
  const letters = {};
  for (const entry of best.entries)
    entry.cells.forEach((cell, i) => (letters[cell] = words[entry.n][i]));
  return { ...best, letters, clues: writeClues(words, best.entries, rng) };
}

// ---- the flooded grid -------------------------------------------------------

const SIDE = { 12: 11, 15: 12, 18: 13, 21: 14, 24: 15 };
const WAYS = [[0, 1], [1, 0], [1, 1], [1, -1]];

function search(words, rng) {
  const side = SIDE[words.length];
  const grid = Array(side * side).fill(null);
  const spots = [];
  const order = words.map((_, n) => n).sort((a, b) => words[b].length - words[a].length);
  for (const n of order) {
    const word = words[n];
    let spot = null;
    for (let tries = 0; tries < 400 && !spot; tries++) {
      const [dr, dc] = WAYS[rng.below(4)];
      const r = rng.below(side);
      const c = rng.below(side);
      const r2 = r + dr * (word.length - 1);
      const c2 = c + dc * (word.length - 1);
      if (r2 >= side || c2 >= side || c2 < 0) continue;
      const cells = [...word].map((_, i) => (r + dr * i) * side + c + dc * i);
      if (cells.every((cell, i) => !grid[cell] || grid[cell] === word[i])) spot = cells;
    }
    if (!spot) return null;
    spot.forEach((cell, i) => (grid[cell] = word[i]));
    spots[n] = spot;
  }
  // The water is made of the same letters, so none of them gives a word away.
  const pool = words.join('');
  return {
    side,
    spots,
    letters: grid.map((letter) => letter || pool[rng.below(pool.length)]),
  };
}

/** The cells between two, if they make a straight line. */
export function lineOf(side, from, to) {
  const inside = (cell) => Number.isInteger(cell) && cell >= 0 && cell < side * side;
  if (!inside(from) || !inside(to)) return [];
  const [r, c] = [Math.floor(from / side), from % side];
  const dr = Math.floor(to / side) - r;
  const dc = (to % side) - c;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (dr && dc && Math.abs(dr) !== Math.abs(dc)) return [];
  return Array.from(
    { length: steps + 1 },
    (_, i) => (r + Math.sign(dr) * i) * side + c + Math.sign(dc) * i,
  );
}

// ---- the last word ----------------------------------------------------------

const sorted = (word) => [...word].sort().join('');

function anagram(words, rng) {
  const word = words[words.length - 1];
  const twins = WORDLIST.filter((other) => sorted(other) === sorted(word));
  if (word.length < 5 || twins.length > 1) return null;
  let bank = rng.shuffle([...word]);
  while (bank.join('') === word) bank = rng.shuffle(bank);
  // A last word carries the checksum: this many of the 2048 would pass it.
  return { word, bank, fits: 2 ** (11 - words.length / 3) };
}

// ---- the intercepted note ---------------------------------------------------

/** Letters only: accents go, words stay words. */
export const plain = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter(Boolean);

function cipher(words, rng, note) {
  const said = plain(note);
  const alphabet = [...'abcdefghijklmnopqrstuvwxyz'];
  const numbers = rng.shuffle(alphabet.map((_, i) => i + 1));
  const code = Object.fromEntries(alphabet.map((letter, i) => [letter, numbers[i]]));
  const tally = {};
  for (const letter of said.join('')) tally[letter] = (tally[letter] || 0) + 1;
  const used = [...new Set(said.join('') + words.join(''))];
  // Letters the note never uses cannot be worked out from it, so they are given.
  const given = used.filter((letter) => !tally[letter]);
  given.push(
    ...Object.keys(tally)
      .sort((a, b) => tally[b] - tally[a] || (a < b ? -1 : 1))
      .slice(0, 4),
  );
  const write = (list) => list.map((word) => [...word].map((letter) => code[letter]));
  return {
    note: write(said),
    phrase: write(words),
    letters: Object.fromEntries(used.map((letter) => [code[letter], letter])),
    given: given.map((letter) => code[letter]),
  };
}

// ---- the boat ---------------------------------------------------------------

export const BOAT_SIDE = 9;
export const HEADINGS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };

/** A boat in the flooded streets keeps going until a wall stops it. */
export function slide(roofs, from, heading) {
  const [dr, dc] = HEADINGS[heading];
  let r = Math.floor(from / BOAT_SIDE);
  let c = from % BOAT_SIDE;
  for (;;) {
    const y = r + dr;
    const x = c + dc;
    if (y < 0 || x < 0 || y >= BOAT_SIDE || x >= BOAT_SIDE) break;
    if (roofs.has(y * BOAT_SIDE + x)) break;
    r = y;
    c = x;
  }
  return r * BOAT_SIDE + c;
}

const reach = (from, next) => {
  const seen = new Set([from]);
  for (const cell of seen) for (const to of next(cell)) seen.add(to);
  return seen;
};

/** The shortest way to stop at everything left, as headings. */
export function route(board, from, left) {
  const all = Object.keys(HEADINGS);
  const goal = (1 << board.stops.length) - 1;
  const bit = (cell) => {
    const at = board.stops.indexOf(cell);
    return at < 0 ? 0 : 1 << at;
  };
  let mask = goal;
  for (const cell of left) mask &= ~bit(cell);
  const start = from * 256 + mask;
  const came = new Map([[start, null]]);
  const queue = [start];
  for (const state of queue) {
    if (state % 256 === goal) {
      const out = [];
      for (let at = state; came.get(at); at = came.get(at)[0]) out.unshift(came.get(at)[1]);
      return out;
    }
    const cell = Math.floor(state / 256);
    for (const heading of all) {
      const to = slide(board.roofs, cell, heading);
      const next = to * 256 + ((state % 256) | bit(to));
      if (came.has(next)) continue;
      came.set(next, [state, heading]);
      queue.push(next);
    }
  }
  return null;
}

function boat(words, rng) {
  const wanted = words.length / 3;
  const cells = Array.from({ length: BOAT_SIDE * BOAT_SIDE }, (_, i) => i);
  for (let tries = 0; tries < 200; tries++) {
    const mixed = rng.shuffle(cells);
    const start = mixed[0];
    const roofs = new Set(mixed.slice(1, 14 + rng.below(4)));
    const next = (cell) => Object.keys(HEADINGS).map((h) => slide(roofs, cell, h));
    const calls = [...reach(start, next)];
    if (calls.length < wanted + 5) continue;
    // From wherever it can stop it can come back: the boat is never stranded.
    if (!calls.every((cell) => reach(cell, next).has(start))) continue;
    const others = calls.filter((cell) => cell !== start);
    const board = { start, roofs, stops: rng.shuffle(others).slice(0, wanted) };
    const way = route(board, start, board.stops);
    if (way && way.length >= wanted + 3) return { ...board, par: way.length };
  }
  return null;
}

// ---- any of them ------------------------------------------------------------

const MAKERS = { crossword, search, anagram, cipher, boat };

/** The puzzle `kind` of `count` words named by `seed`; the first that works. */
export function makeGame(kind, count, seed, note = '') {
  for (let turn = 0; turn < 500; turn++) {
    const name = `enigma-game:1:${kind}:${count}:${seed}:${turn}`;
    const words = phraseFor(name, count);
    if (!distinct(words)) continue;
    const board = MAKERS[kind](words, dice(`${name}:board`), note);
    if (board) return { kind, count, words, ...board };
  }
  throw new Error(`no ${kind} for ${seed}`);
}
