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

const errors = events.filter((event) => event.channel === 'error');
check(
  errors.length === 0,
  `no errors reported by the bundle${errors.length ? `: ${errors[0].message}` : ''}`,
);
console.log('engine bundle smoke test passed');
