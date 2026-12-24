// Cases walked on the map, checked under Node.
//
// Two halves. The first holds the clues to the ground: what a stop gives away
// is where its word really is, the riddles about streets are true of the map
// the app ships, and the last street has one window that fits. The second plays
// a trail through the app's own bundle, wrong turns included.

import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

globalThis.localStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};
const { TRAILS, crossedOut } = await import(
  '../macos/EnigmaTerminal/Bridge/trails.js'
);
const { WORDLIST } = await import('../docs/js/wordlist.js');
const { mnemonicToEntropy } = await import('../docs/js/crypto/bip39.js');

const check = (condition, message) => {
  if (!condition) {
    console.error(`FAIL: ${message}`);
    process.exit(1);
  }
  console.log(`ok   ${message}`);
};

const contracts = JSON.parse(read('data/contracts.json')).cases;
const map = JSON.parse(
  read('macos/EnigmaTerminal/Resources/city/buenos-aires.json'),
);
const place = (word) => WORDLIST.indexOf(word);
const streetOf = (n) => map.districts[n >> 8].streets[(n >> 4) & 15];
const phraseOf = (id) =>
  contracts
    .find((entry) => entry.id === Number(id))
    .solution.steps.map((step) => step.word);
const sound = (words) => {
  try {
    mnemonicToEntropy(words.join(' '));
    return true;
  } catch {
    return false;
  }
};

// ---- the clues --------------------------------------------------------------

for (const [id, trail] of Object.entries(TRAILS)) {
  const words = phraseOf(id);
  check(
    trail.stops.length === 12 && words.length === 12,
    `${id}: twelve stops for twelve words`,
  );
  check(
    trail.stops.every(({ at }, n) => {
      const spot = place(words[n]);
      const real = [spot >> 8, (spot >> 4) & 15, spot & 15];
      return at.length > 0 && at.every((part, i) => part === real[i]);
    }),
    `${id}: every clue points where its word is`,
  );
  check(
    trail.stops.slice(1).some(({ at }) => at.length === 1) &&
      trail.stops[0].at.length === 3 &&
      trail.stops[11].at.length === 2,
    `${id}: it opens with a whole address and ends on a street`,
  );
  check(
    [trail.evidence, trail.ending].every(
      (lines) =>
        lines.es.length === lines.en.length &&
        lines.it.length === lines.en.length &&
        [...lines.en, ...lines.es, ...lines.it].every(Boolean),
    ),
    `${id}: its beginning and its end are told line for line in every language`,
  );
  const texts = [
    trail.hint,
    trail.thanks,
    ...trail.stops.map((stop) => stop.text),
    ...[0, 1].map((i) => ({
      en: trail.evidence.en[i],
      es: trail.evidence.es[i],
      it: trail.evidence.it[i],
    })),
  ];
  check(
    texts.every((text) => ['en', 'es', 'it'].every((lang) => text[lang])),
    `${id}: told in every language of the app`,
  );
  check(
    trail.stops.every(
      (stop, n) =>
        !new RegExp(`\\b${words[n]}\\b`, 'i').test(
          Object.values(stop.text).join(' '),
        ),
    ),
    `${id}: no clue says its own word`,
  );
  const last = place(words[11]) & ~15;
  const fits = Array.from({ length: 16 }, (_, door) => last + door).filter(
    (n) => sound([...words.slice(0, 11), WORDLIST[n]]),
  );
  check(
    fits.length === 1 && WORDLIST[fits[0]] === words[11],
    `${id}: one window of the last street fits, and it is the right one`,
  );
  check(
    words.every((word, n) => {
      const answer = place(word);
      const out = crossedOut(Number(id), n, answer);
      return (
        out.length === 8 &&
        new Set(out).size === 8 &&
        !out.includes(answer) &&
        out.every((other) => other >> 4 === answer >> 4)
      );
    }),
    `${id}: Lalo crosses out eight windows and never the right one`,
  );
}

{
  const stops = phraseOf(73).map((word) => place(word));
  const length = ({ line }) => {
    let sum = 0;
    for (let i = 2; i < line.length; i += 2)
      sum += Math.hypot(line[i] - line[i - 2], line[i + 1] - line[i - 1]);
    return sum;
  };
  const north = ({ line }) => {
    const ys = line.filter((_, i) => i % 2);
    return ys.reduce((a, b) => a + b, 0) / ys.length;
  };
  const named = (district, name) =>
    map.districts[district].streets.find((street) => street.name === name);
  check(streetOf(stops[4]).name === 'Chile', '73: stop 5 is on Chile');
  check(
    streetOf(stops[6]).name.startsWith('Combate') &&
      map.districts[5].streets.filter((s) => /combate/i.test(s.name)).length ===
        1,
    '73: stop 7 is on the one street named after a combat',
  );
  const shortest = [...map.districts[6].streets].sort(
    (a, b) => length(a) - length(b),
  )[0];
  check(
    streetOf(stops[9]) === shortest,
    `73: stop 10 is on the shortest street (${shortest.name})`,
  );
  const between = map.districts[3].streets.filter(
    (street) =>
      north(street) > north(named(3, 'Adolfo Alsina')) &&
      north(street) < north(named(3, 'Avenida Belgrano')),
  );
  check(
    between.includes(streetOf(stops[10])) &&
      between.filter((s) => length(s) > 1000).length === 1,
    `73: stop 11 is on the one street between the two (${between.map((s) => s.name)})`,
  );
  check(
    streetOf(stops[11]).name === 'Avenida Don Pedro de Mendoza',
    '73: the last stop is on the waterfront',
  );
}

// ---- walking it, through the app's bundle -----------------------------------

const storage = new Map();
const errors = [];
const beats = [];
const blocks = [];
let height = 981_400;
const context = {
  __nativeLog: (level, message) => level === 'error' && errors.push(message),
  __nativeNow: () => performance.now(),
  __nativeTimer: (id, ms) =>
    setTimeout(() => context.__fireTimer(id), Math.min(ms, 20)).unref(),
  __nativeRandom: (n) => Array.from(randomBytes(n)),
  __nativeStorageGet: (key) => storage.get(key) ?? null,
  __nativeStorageSet: (key, value) => storage.set(key, value),
  __nativeStorageRemove: (key) => storage.delete(key),
  __nativeFetch: (id, url) => {
    setImmediate(() => {
      const local = 'enigma-resource:';
      if (url.startsWith(local)) {
        context.__fetchDone(id, 200, read(url.slice(local.length)), null);
      } else if (url.endsWith('/v1/blocks')) {
        const tip = {
          height,
          id: `block-${height}`,
          timestamp: 1,
          tx_count: 1,
        };
        context.__fetchDone(id, 200, JSON.stringify([tip]), null);
      } else if (/tip\/height|blocks\/tip|latestblock|\/blocks/.test(url)) {
        context.__fetchDone(id, 200, String(height), null);
      } else {
        context.__fetchDone(id, 0, '', 'offline');
      }
    });
  },
  __nativeFetchCancel: () => {},
  __nativeEmit: (channel, json) => {
    if (channel === 'beat') beats.push(JSON.parse(json));
    if (channel === 'block') blocks.push(JSON.parse(json).height);
  },
  __nativeCopy: () => {},
  __nativeOpen: () => {},
  __nativeWorkerSpawn: () => {},
  __nativeWorkerPost: () => {},
  __nativeWorkerTerminate: () => {},
  __nativeCores: 2,
};
context.globalThis = context;
vm.createContext(context);
vm.runInContext(
  read('macos/EnigmaTerminal/Resources/enigma_engine.js'),
  context,
);
const call = async (name, ...args) => {
  const value = JSON.parse(
    await context.EnigmaBridge.call(name, JSON.stringify(args)),
  );
  if (value?.__error) throw new Error(`${name}: ${value.__error}`);
  return value;
};

const words = phraseOf(73);
const right = words.map(place);
await call('contracts');
const page = await call('openCase', 73, 'en');
check(
  page.trail && page.clues.length === 0 && /porter/.test(page.evidence[0]),
  'the case page leaves the stops to the map',
);
check(
  !JSON.stringify(page).includes('column'),
  'the rows and columns are not shown beside the riddles',
);
check((await call('openCase', 10, 'en')).trail === false, 'other cases stay');
const calm = await call('city', 'en');
check(
  calm.trail === null && calm.offers.map((offer) => offer.id).join() === '73',
  'the map offers the walk and does not begin it unasked',
);
check(
  /coffee machine/.test(calm.offers[0].brief),
  'and says what the walk is about',
);
const { moves } = await call('today', 'en');
check(
  moves.some((move) => move.kind === 'walk' && move.target === '73') &&
    moves.filter((move) => move.target === '73').length === 1,
  'the desk points to it, once',
);
let trail = await call('trailWalk', 73, 'en');
check(
  trail.brief.some((line) => /delivery sheet/.test(line)),
  'the walk begins with the sheet, not with the first stop',
);
check(
  trail.stops.every((stop) => stop.place === null) && !trail.ready,
  'a new trail is empty',
);
check((await call('city', 'en')).trail === 73, 'the city knows the trail');

let knock = await call('trailKnock', 73, 0, right[0] + 1, 'en');
check(
  knock.answer === 'word' && knock.trail.stops[0].place === null,
  'a window gives its word and is not taken for the stop',
);
knock = await call('trailKnock', 73, 0, right[0], 'en');
check(
  knock.answer === 'set' && knock.trail.stops[0].place === right[0],
  'the window a clue names is the stop at once',
);
await call('trailKnock', 73, 1, right[1], 'en');
await call('trailPut', 73, 1, right[1], 'en');
knock = await call('trailKnock', 73, 2, right[2], 'en');
check(
  knock.answer === 'word' && knock.trail.stops[2].place === null,
  'a riddle is never confirmed by the knock',
);
trail = await call('trailPut', 73, 2, right[2] - 1, 'en');
check(
  trail.stops[2].place === right[2] - 1 && trail.stops[2].wrong.length === 0,
  'a wrong word is taken as readily as a right one',
);
trail = await call('trailPut', 73, 2, null, 'en');
check(trail.stops[2].place === null, 'and can be taken back');

const typed = [...words.slice(0, 5), ...Array(7).fill('')];
await call('caseDraft', 73, typed);
trail = await call('trail', 73, 'en');
check(
  trail.stops[4].place === right[4],
  'a word typed on the case page is on the map',
);

// Lalo.
const wrongStreet = (right[4] >> 4) - 1;
let ask = await call('trailAsk', 73, 4, wrongStreet, 'en');
check(
  ask.trail.scout.inBlocks === '1 block' && !ask.trail.free,
  'Lalo goes for a block',
);
let city = await call('city', 'en');
check(
  city.districts[wrongStreet >> 4].courier !== null &&
    city.districts.filter((d) => d.courier).length === 1,
  'and is on the map where he went',
);
ask = await call('trailAsk', 73, 5, right[5] >> 4, 'en');
check(/bicycle/.test(ask.line), 'he cannot be in two places');
const later = Date.now() + 11 * 60 * 1000;
const clock = vm.runInContext('Date', context);
const now = clock.now;
clock.now = () => later;
trail = await call('trail', 73, 'en');
check(
  trail.scout === null &&
    trail.stops[4].wrong[0] === wrongStreet &&
    trail.stops[4].crossed.length === 0,
  'a wrong street is said to be wrong',
);
await call('trailAsk', 73, 5, right[5] >> 4, 'en');
clock.now = () => later * 2;
trail = await call('trail', 73, 'en');
clock.now = now;
check(
  trail.stops[5].crossed.length === 8 &&
    !trail.stops[5].crossed.includes(right[5]),
  'on the right one eight windows are crossed out',
);
const heard = await call('today', 'es');
check(
  heard.feed.some((beat) => beat.who === 'lalo' && /tach/.test(beat.lines[0])),
  'his answer is a message, in the language being read',
);

// The last street.
knock = await call('trailKnock', 73, 11, right[11] - 1, 'en');
check(knock.answer === 'early', 'the last window waits for eleven words');
const eleven = [...words.slice(0, 11), ''];
const slip = [...eleven];
slip[6] = 'robot';
await call('caseDraft', 73, slip);
const street = Array.from({ length: 16 }, (_, d) => (right[11] & ~15) + d);
const answersOn = async () => {
  const out = [];
  for (const door of street) {
    const { answer, ending } = await call('trailKnock', 73, 11, door, 'en');
    out.push(answer);
    told.push(ending.length);
    if (answer === 'lit') break;
  }
  return out;
};
const told = [];
let heardThere = await answersOn();
check(
  heardThere.filter((a) => a === 'wrong').length === 1 &&
    heardThere.filter((a) => a === 'dark').length === 15,
  'with a slip among the eleven one window answers, and it is not ours',
);
check(
  (await call('trail', 73, 'en')).dark.filter((n) => street.includes(n))
    .length === 15,
  'the dark ones stay marked',
);
await call('caseDraft', 73, eleven);
check(
  ![...storage.values()].some((value) => value.includes(words.join('","'))),
  'no whole phrase is on the disk before the case is closed',
);
heardThere = await answersOn();
check(
  heardThere.at(-1) === 'lit' &&
    heardThere.slice(0, -1).every((a) => a === 'dark') &&
    heardThere.length === (right[11] & 15) + 1,
  'with the right eleven the right window closes the case',
);
check(
  told.at(-1) === 3 && told.slice(0, -1).every((lines) => lines === 0),
  'the last window tells how it ended, and no window before it does',
);
const closed = await call('openCase', 73, 'en');
city = await call('city', 'en');
check(
  closed.state === 'solved' &&
    city.trail === null &&
    city.offers.length === 0 &&
    city.windows.length === 12,
  'the case is closed, its windows lit and the map is free again',
);
const omar = () => city.districts.find((d) => d.slug === 'bajofondo').quote;
check(
  /dives for coffee/.test(omar()),
  'the client answers for this very case, before the next block',
);
/** Ten minutes later, by the clock the app itself keeps. */
const nextBlock = async () => {
  height += 1;
  vm.runInContext(
    `{ const at = Date.now() + 600_000; Date.now = () => at; }`,
    context,
  );
  for (let i = 0; i < 200 && blocks.at(-1) !== height; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  check(blocks.at(-1) === height, `block ${height} is heard`);
};
await call('startClock');
for (let i = 0; i < 3; i++) await nextBlock();
check(
  (await call('today', 'it')).feed.some((beat) =>
    beat.lines.some((line) => /caffè/.test(line)),
  ),
  'his own words come with a block',
);
city = await call('city', 'it');
check(/caffè/.test(omar()), 'and after it, in the language being read');
check(
  !(await call('today', 'en')).moves.some((move) => move.kind === 'walk'),
  'a walk that is over leaves the desk',
);
check(
  !Object.keys(
    JSON.parse(storage.get('enigma-terminal/mac/play/v1')).trails.doors,
  ).length,
  'nothing of the walk is kept',
);
check(errors.length === 0, `no errors (${errors.join('; ')})`);
console.log('trails check passed');
process.exit(0);
