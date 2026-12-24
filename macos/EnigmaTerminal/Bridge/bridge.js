// The native app's view of the game: the web GUI's controller, minus the DOM.
//
// docs/js/gui/app.js builds panels out of elements. This file makes the same
// decisions over the same modules and hands back plain data instead, which the
// SwiftUI views draw. Anything app.js decides — when a contract is taken, what
// a closed case reports, which phrase may be journalled in full — is decided
// here the same way, usually by the same line of code, so the two front-ends
// cannot drift apart on the rules.
//
// Swift calls `EnigmaBridge.call(name, argsJson)` and always gets a JSON
// string back (or a Promise of one). Failures come back as `{ "__error": … }`
// rather than as exceptions, so the host never has to unwind a JS throw.

import { ChainClient, formatBtc, PROVIDERS } from '../../../docs/js/chain.js';
import {
  CAMPAIGN_CASES,
  CLIENTS,
  caseById,
  caseForMnemonic,
  caseload,
  caseState,
  casesForClient,
  clientBySlug,
  completeMnemonic,
  contractsLoaded,
  fingerprint,
  LANG_ENDONYMS,
  LANG_NAMES,
  loadContracts,
  META,
  MnemonicError,
  missingRequirements,
  ProgressStore,
  pick,
  randomMnemonic,
  searchCases,
  searchWordlist,
} from '../../../docs/js/core.js';
import {
  entropyToMnemonic,
  indexOf,
  mnemonicToEntropy,
  wordAt,
} from '../../../docs/js/crypto/bip39.js';
import { fromHex, toHex } from '../../../docs/js/crypto/hash.js';
import { readHeader } from '../../../docs/js/crypto/header.js';
import { deriveWallet } from '../../../docs/js/crypto/wallet.js';
import { Engine } from '../../../docs/js/engine.js';
import { ago, clock, fmtRate, group, stamp } from '../../../docs/js/format.js';
import { ABOUT, T, t, tf } from '../../../docs/js/gui/text.js';
import { Heartbeat } from '../../../docs/js/heartbeat.js';
import {
  Journal,
  maskAddress,
  maskMnemonic,
  passphraseEntry,
  TOOLS,
} from '../../../docs/js/journal.js';
import { btc, classify, ExplorerClient } from '../../../docs/js/mempool.js';
import {
  estimate as nfEstimate,
  humanise as nfHumanise,
  MAX_LENGTH as nfMaxLength,
  preview as nfPreview,
  validate as nfValidate,
  workerCount as nfWorkerCount,
} from '../../../docs/js/nameforge.js';
import {
  words as guideWords,
  Onboarding,
  Training,
} from '../../../docs/js/onboarding.js';
import {
  blockReward,
  formatHashrate,
  formatSpan,
  hashrate,
  untilHalving,
  untilRetarget,
} from '../../../docs/js/pow.js';
import {
  accuse,
  actaFiled,
  addNote,
  ask,
  bookLookup,
  chainTip,
  cite,
  closeCase,
  collectErrand,
  collectNow,
  currentAct,
  debt,
  debtCall,
  debtLetter,
  decide,
  draft,
  ending,
  errandOut,
  errandStatus,
  errandsFor,
  fileActa,
  filedLine,
  fileRetiro,
  filingLine,
  finaleStage,
  floodLeft,
  hurryErrand,
  isUnread,
  moreActaHints,
  notes,
  openNinth,
  paperById,
  paperLines,
  papers,
  passphraseWanted,
  predecessorLog,
  RETIRO_MOVEMENTS,
  RETIRO_ROWS,
  repay,
  retiroDraft,
  retiroPeople,
  STORY,
  say,
  sendErrand,
  setChainTip,
  setRetiroRow,
  setRow,
  sheetAct,
  shownActaHints,
  suspects,
  useActaHint,
  VERDICTS,
  witnessIds,
} from '../../../docs/js/story.js';
import { HURRY_BLOCKS } from './arcade.js';
import { unread } from './beats.js';
import { topicOf } from './chat.js';
import { face, Play, SLOTS } from './play.js';
import { AWAY_MS, EMPLOYERS, FORMS, tacticOf } from './scenes.js';
import { TRAILS } from './trails.js';

//: The web build speaks five; the Mac app is written and checked in three.
const MAC_LANGS = ['en', 'es', 'it'];

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

const emit = (channel, payload) =>
  __nativeEmit(channel, JSON.stringify(payload ?? null));

/** One callout, the shape every notice in app.js has. */
const note = (kind, title = '', ...lines) => ({
  kind,
  title: title || '',
  lines: lines
    .filter((line) => line !== null && line !== undefined && line !== '')
    .map(String),
});

//: The seeds app.js hands to minidenticon, so a sigil drawn natively is the
//: same picture the browser draws for the same thing.
const sigils = {
  forCase: (caseFile) =>
    `enigma-case-${caseFile.id}-${caseFile.fingerprint.slice(0, 12)}`,
  forMnemonic: (mnemonic) => `enigma-seed-${fingerprint(mnemonic)}`,
  forAddress: (address) => `enigma-addr-${address}`,
  forClient: (slug) => `enigma-client-${slug}`,
};

const errorText = (error) => String(error?.message || error || 'ERROR');

// ---------------------------------------------------------------------------
// State — what app.js keeps on `this`
// ---------------------------------------------------------------------------

const progress = new ProgressStore();
const journal = new Journal();
// Before anything here can write a save: it is how a newcomer is told apart.
const onboarding = new Onboarding({ progress, journal });
const play = new Play(progress);
const chain = new ChainClient();
//: The GUI's explorer client; its rate limit is its own, as in the browser.
const chainExplorer = new ExplorerClient();
//: The one the block clock and the terminal's opening share.
const clockExplorer = new ExplorerClient();

const app = {
  wallet: null,
  btcPrice: null,
  wordTimer: null,
  wordLogged: '',
  archiveTimer: null,
  archiveLogged: '',
  ledger: { target: '', cursor: null, shown: 0, total: 0 },
  forgeRate: null,
};

chainExplorer
  .prices()
  .then((prices) => {
    app.btcPrice = prices?.USD || null;
  })
  .catch(() => {});

const log = (
  tool,
  title,
  { detail = '', status = 'info', payload = {} } = {},
) => {
  const record = journal.push({ tool, title, detail, status, payload });
  emit('changed', { journal: true });
  return record;
};

/** The other half of the app may have written: read before deciding. */
const sync = () => {
  progress.refresh();
  journal.refresh();
};

// ---------------------------------------------------------------------------
// Dictionary, chrome and the desk meter
// ---------------------------------------------------------------------------

function dictionary(lang) {
  const gui = {};
  for (const key of Object.keys(T)) gui[key] = t(key, lang);
  const story = {};
  for (const key of Object.keys(STORY.ui || {})) story[key] = say(key, lang);
  const tools = {};
  for (const [key, tool] of Object.entries(TOOLS)) {
    tools[key] = { glyph: tool.glyph, label: pick(tool.label, lang) };
  }
  return {
    lang,
    gui,
    story,
    tools,
    about: ABOUT[lang] || ABOUT.en,
    guide: guideWords(lang),
  };
}

function meta() {
  return {
    version: META.version,
    operator: META.operator,
    client: META.client,
    seal: META.seal,
    langs: MAC_LANGS,
    endonyms: LANG_ENDONYMS,
    names: LANG_NAMES,
  };
}

function desk(lang = 'en') {
  sync();
  const load = caseload(progress);
  const solved = load
    .filter((entry) => progress.isSolved(entry.id))
    .map((entry) => entry.id);
  const closed = solved.length;
  play.relight(journal.all(), solved);
  return {
    closed,
    total: load.length,
    percent: load.length ? Math.round((closed / load.length) * 100) : 0,
    campaignClosed: CAMPAIGN_CASES.filter((entry) =>
      progress.isSolved(entry.id),
    ).length,
    campaignTotal: CAMPAIGN_CASES.length,
    log: journal.all().length,
    node: chain.nodeName,
    operator: META.operator,
    contractsLoaded: contractsLoaded(),
    tip: chainTip(),
    unread: unread(play.state.beats),
    papers: play.unreadPapers().length,
    water: play.water(),
    score: play.score(solved),
    ahead: play.ahead(lang),
    leading: onboarding.leading(),
  };
}

// ---------------------------------------------------------------------------
// The way in: the film, the training folder, the pencil marks
// ---------------------------------------------------------------------------

let lesson = new Training();

/** The training folder as it stands, or from the beginning. */
function training(afresh, lang) {
  if (afresh) lesson = new Training();
  return lesson.view(lang);
}

function trainingDo(action, value, lang) {
  lesson.do(action, value);
  if (lesson.step === 'done') onboarding.trained();
  return lesson.view(lang);
}

function mark(place, page, lang) {
  sync();
  return onboarding.mark(place, page || {}, lang);
}

/** The map: what is lit, and who keeps each district. */
function city(lang) {
  sync();
  return play.city(lang);
}

// ---------------------------------------------------------------------------
// Wallet views
// ---------------------------------------------------------------------------

function walletView(wallet) {
  return {
    mnemonic: wallet.mnemonic,
    words: wallet.mnemonic.split(' '),
    sigil: sigils.forMnemonic(wallet.mnemonic),
    seed: wallet.seed,
    fingerprint: wallet.fingerprint,
    masterXprv: wallet.masterXprv,
    primary: wallet.primary.address,
    wif: wallet.primary.wif,
    addresses: wallet.addresses.map((entry) => ({
      path: entry.path,
      label: entry.label,
      address: entry.address,
      purpose: entry.purpose,
      publicKey: entry.publicKey,
      sigil: sigils.forAddress(entry.address),
    })),
  };
}

function recordDecrypt(wallet, owner, lang) {
  const storable = Boolean(owner);
  const title = storable
    ? wallet.primary.address
    : maskAddress(wallet.primary.address);
  log('decrypt', title, {
    status: owner ? 'ok' : 'info',
    detail: storable
      ? wallet.mnemonic
      : `${maskMnemonic(wallet.mnemonic)} — ${t('maskedNote', lang)}`,
    payload: storable ? { mnemonic: wallet.mnemonic } : { masked: true },
  });
}

/** Close a case and say so: the notices closeAndReport builds in app.js. */
function closeAndReport(caseFile, wallet, lang, { blind = false } = {}) {
  const closed = closeCase(progress, caseFile, {
    height: chainTip(),
    lang,
    blind,
  });
  if (closed.first) {
    play.closed(caseFile);
    play.light(caseFile.id, wallet.mnemonic);
    if (closed.leveneCalls) play.leveneRings();
    log(
      'case',
      `${t('caseWord', lang)} ${caseFile.id} — ${pick(caseFile.codename, lang)}`,
      {
        detail: wallet.primary.address,
        status: 'ok',
        payload: { caseId: caseFile.id, mnemonic: wallet.mnemonic },
      },
    );
  }
  const employer = caseFile.client ? clientBySlug(caseFile.client) : null;
  const out = [
    note(
      'ok',
      tf('caseClosed', lang, { id: caseFile.id }),
      ...(closed.filing ? [filingLine(closed.filing, lang)] : []),
      ...(closed.incoming ? [filedLine(progress, closed.incoming, lang)] : []),
      ...(employer
        ? [tf('filedWith', lang, { client: pick(employer.name, lang) })]
        : []),
      ...pick(caseFile.epilogue, lang),
    ),
  ];
  if (closed.first && closed.campaignDone)
    out.push(note('ok', t('allEightClosed', lang)));
  for (const id of closed.newPapers) {
    out.push(
      note(
        'info',
        say('newPaper', lang, { title: pick(paperById(id).title, lang) }),
      ),
    );
  }
  if (closed.actaReady) out.push(note('info', say('actaReady', lang)));
  if (closed.leveneCalls) out.push(note('info', say('leveneRings', lang)));
  if (closed.event) out.push(note('warn', '', ...closed.event.lines));
  emit('changed', { progress: true });
  return out;
}

// ---------------------------------------------------------------------------
// Case files and the board
// ---------------------------------------------------------------------------

function caseRow(caseFile, lang, { droppable = false } = {}) {
  const state = caseState(caseFile, progress);
  const client = caseFile.client ? clientBySlug(caseFile.client) : null;
  return {
    id: caseFile.id,
    number: String(caseFile.id).padStart(caseFile.client ? 3 : 2, '0'),
    codename: pick(caseFile.codename, lang),
    client: client ? pick(client.name, lang) : null,
    archetype: caseFile.archetype ? caseFile.archetype.replace('_', ' ') : null,
    difficulty: caseFile.difficulty,
    state,
    sigil: sigils.forCase(caseFile),
    droppable: droppable && state !== 'solved',
    folder: play.folder(caseFile),
    filled: play.filled(caseFile.id),
    slots: SLOTS,
  };
}

function caseList(lang) {
  sync();
  const load = caseload(progress).filter((entry) => entry.client);
  return {
    campaign: CAMPAIGN_CASES.map((entry) => caseRow(entry, lang)),
    campaignSolved: CAMPAIGN_CASES.filter((entry) =>
      progress.isSolved(entry.id),
    ).length,
    taken: load.map((entry) => caseRow(entry, lang, { droppable: true })),
    takenSolved: load.filter((entry) => progress.isSolved(entry.id)).length,
  };
}

function dropCase(id) {
  progress.drop(Number(id));
  play.trails.forget(id);
  emit('changed', { progress: true });
  return true;
}

async function contracts() {
  const loaded = await loadContracts();
  emit('changed', { progress: true });
  return loaded.length;
}

function board(lang) {
  sync();
  return {
    loaded: contractsLoaded(),
    clients: CLIENTS.map((client) => {
      const cases = casesForClient(client.slug);
      const solved = cases.filter((entry) =>
        progress.isSolved(entry.id),
      ).length;
      return {
        slug: client.slug,
        name: pick(client.name, lang),
        kind: pick(client.kind, lang),
        district: pick(client.district, lang),
        solved,
        total: cases.length,
        percent: cases.length ? Math.round((solved / cases.length) * 100) : 0,
        sigil: sigils.forClient(client.slug),
        ...face(client.slug, lang),
        acts: [1, 2, 3, 4].map((act) =>
          play.actFolder(cases.filter((entry) => entry.act === act)),
        ),
      };
    }),
  };
}

function clientBoard(slug, lang) {
  sync();
  const client = clientBySlug(slug);
  if (!client) throw new Error(`NO SUCH CLIENT: ${slug}`);
  const cases = casesForClient(slug);
  return {
    slug,
    name: pick(client.name, lang),
    kind: pick(client.kind, lang),
    district: pick(client.district, lang),
    creed: pick(client.creed, lang) || [],
    dialect: pick(client.dialect, lang) || '',
    sigil: sigils.forClient(slug),
    ...face(slug, lang),
    onLine: play.reachable(slug),
    acts: [1, 2, 3, 4].map((act) => {
      const inAct = cases.filter((entry) => entry.act === act);
      return {
        act,
        title: `${act}. ${client.acts[lang]?.[act - 1] ?? client.acts.en[act - 1]}`,
        solved: inAct.filter((entry) => progress.isSolved(entry.id)).length,
        total: inAct.length,
        folder: play.actFolder(inAct),
        cases: inAct.map((entry) => caseRow(entry, lang)),
      };
    }),
  };
}

/** A case walked on the map has no rows to count: its first hint is its own. */
function hintsOf(caseFile, lang) {
  const hints = pick(caseFile.hints, lang) || [];
  const trail = TRAILS[caseFile.id];
  return trail ? [pick(trail.hint, lang), ...hints.slice(1)] : hints;
}

function hintView(caseFile, lang) {
  const hints = hintsOf(caseFile, lang);
  const shown = progress.hintsUsed(caseFile.id);
  return {
    shown: hints
      .slice(0, shown)
      .map((hint, i) => note('info', `${i + 1}/${hints.length}`, hint)),
    total: hints.length,
    more: shown < hints.length,
  };
}

/** Reading a contract is taking it — the rule buildCaseDetail applies. */
function openCase(id, lang) {
  sync();
  const caseFile = caseById(id);
  if (!caseFile) throw new Error(`NO SUCH CASE: ${id}`);
  const state = caseState(caseFile, progress);
  if (caseFile.client && state !== 'locked' && progress.take(caseFile.id)) {
    log('case', `${t('takenLog', lang)}: ${pick(caseFile.codename, lang)}`, {
      detail: pick(clientBySlug(caseFile.client).name, lang),
      payload: { caseId: caseFile.id },
    });
    emit('changed', { progress: true });
  }
  if (state === 'open') play.touch(caseFile.id);
  const view = {
    ...caseRow(caseFile, lang),
    title: `${String(caseFile.id).padStart(2, '0')} · ${pick(caseFile.codename, lang)}`,
    kind: caseFile.kind,
    locked: state === 'locked' ? missingRequirements(caseFile, progress) : null,
    brief: [],
    evidence: [],
    clues: [],
    hints: { shown: [], total: 0, more: false },
    draft: play.draft(caseFile.id),
    trail: play.trails.has(caseFile.id),
  };
  if (state === 'locked') return view;
  const walked = TRAILS[caseFile.id];
  return {
    ...view,
    brief: pick(caseFile.brief, lang) || [],
    evidence: pick((walked || caseFile).evidence, lang) || [],
    // The stops stand on the map, and trail() gives them to the case page.
    clues: walked ? [] : pick(caseFile.clues, lang) || [],
    hints: hintView(caseFile, lang),
  };
}

function useHint(id, lang) {
  sync();
  const caseFile = caseById(id);
  const hints = hintsOf(caseFile, lang);
  const used = progress.useHint(caseFile.id);
  log(
    'hint',
    `${pick(caseFile.codename, lang)} — hint ${used}/${hints.length}`,
    {
      detail: hints[used - 1],
      payload: { caseId: caseFile.id },
    },
  );
  emit('changed', { progress: true });
  return hintView(caseFile, lang);
}

function submitCase(id, phrase, lang) {
  sync();
  const caseFile = caseById(id);
  try {
    const wallet = deriveWallet(phrase);
    app.wallet = wallet;
    const owner = caseForMnemonic(wallet.mnemonic);
    const out = [note('ok', t('checksumOk', lang), wallet.primary.address)];
    let lit = [];
    if (owner && owner.id === caseFile.id) {
      const before = new Set(play.state.lit.windows);
      out.push(...closeAndReport(caseFile, wallet, lang));
      lit = play.phraseWindows(wallet.mnemonic).filter((n) => !before.has(n));
    } else if (owner) {
      out.push(note('warn', tf('keyToOtherCase', lang, { id: owner.id })));
    } else {
      out.push(note('warn', t('validNotThisCase', lang)));
    }
    recordDecrypt(wallet, owner, lang);
    return {
      notices: out,
      wallet: walletView(wallet),
      state: caseState(caseFile, progress),
      lit,
    };
  } catch (error) {
    log('decrypt', errorText(error), { status: 'danger' });
    return {
      notices: [
        note(
          'danger',
          error instanceof MnemonicError ? 'DECRYPTION FAILED' : 'ERROR',
          errorText(error),
        ),
      ],
      wallet: null,
      lit: [],
      state: caseState(caseFile, progress),
    };
  }
}

// ---------------------------------------------------------------------------
// Decrypt, randomizer
// ---------------------------------------------------------------------------

function decrypt(phrase, lang) {
  sync();
  try {
    const wallet = deriveWallet(phrase);
    app.wallet = wallet;
    const owner = caseForMnemonic(wallet.mnemonic);
    recordDecrypt(wallet, owner, lang);
    const closes =
      owner &&
      !progress.isSolved(owner.id) &&
      caseState(owner, progress) === 'open';
    return {
      notices: [
        note('ok', t('checksumOk', lang)),
        ...(owner
          ? [
              note(
                'info',
                tf('seedOfCase', lang, { id: owner.id }),
                pick(owner.codename, lang),
              ),
            ]
          : []),
        ...(closes ? closeAndReport(owner, wallet, lang, { blind: true }) : []),
      ],
      entropy: toHex(mnemonicToEntropy(wallet.mnemonic)),
      wallet: walletView(wallet),
      passphrase: passphraseWanted(progress),
    };
  } catch (error) {
    log('decrypt', errorText(error), { status: 'danger' });
    return {
      notices: [note('danger', 'DECRYPTION FAILED', errorText(error))],
      entropy: null,
      wallet: null,
      passphrase: false,
    };
  }
}

/** One more word on top of a phrase that is open. No word is refused. */
function passphrase(phrase, word, lang) {
  sync();
  const typed = String(word).trim();
  const wallet = deriveWallet(phrase, { passphrase: typed });
  app.wallet = wallet;
  const opened = openNinth(progress, wallet);
  log(...passphraseEntry(wallet, typed, Boolean(opened)));
  if (opened) emit('changed', { progress: true });
  return {
    notices: [
      note(
        opened ? 'ok' : 'info',
        say(opened ? 'passSeal' : 'passOther', lang),
        `${say('passPrint', lang)}: ${wallet.fingerprint}`,
      ),
      ...handover(opened || {}, lang),
    ],
    wallet: walletView(wallet),
  };
}

function fromEntropy(hex) {
  return { mnemonic: entropyToMnemonic(fromHex(String(hex).trim())) };
}

function random(count, lang) {
  const { mnemonic, entropy } = randomMnemonic(Number(count));
  const words = mnemonic.split(' ');
  const wallet = deriveWallet(mnemonic);
  app.wallet = wallet;
  log(
    'random',
    `${words.length * 11 - Math.floor(words.length / 3)}-bit phrase`,
    {
      detail: `${maskMnemonic(mnemonic)} — ${t('maskedNote', lang)}`,
      payload: { masked: true },
    },
  );
  return {
    mnemonic,
    words,
    bits: entropy.length * 8,
    entropy: toHex(entropy),
    wallet: walletView(wallet),
  };
}

function currentWallet() {
  return app.wallet ? walletView(app.wallet) : null;
}

// ---------------------------------------------------------------------------
// Ledger
// ---------------------------------------------------------------------------

function providers() {
  return Object.entries(PROVIDERS).map(([key, provider]) => ({
    key,
    name: provider.name,
    active: chain.order[0] === key,
  }));
}

function setProvider(key) {
  if (PROVIDERS[key]) chain.preferred = key;
  return providers();
}

const txRow = (tx, lang) => {
  const delta = tx.valueDeltaSats ?? 0n;
  const incoming = delta >= 0n;
  return {
    txid: tx.txid,
    short: `${tx.txid.slice(0, 8)}…${tx.txid.slice(-8)}`,
    incoming,
    amount: `${incoming ? '+' : '−'}${btc(delta < 0n ? -delta : delta)}`,
    height: tx.blockHeight ? `#${group(tx.blockHeight)}` : t('mempool', lang),
    when: tx.blockTime
      ? new Date(tx.blockTime * 1000)
          .toISOString()
          .replace('T', ' ')
          .slice(0, 16)
      : t('pending', lang),
    fee: `${t('fee', lang)} ${group(tx.feeSats)} sat`,
    flow: `${tx.inputs}→${tx.outputs}`,
    url: `https://mempool.space/tx/${encodeURIComponent(tx.txid)}`,
  };
};

async function ledgerRead(address, lang) {
  sync();
  const target = String(address || '').trim();
  if (!target) return { notices: [note('warn', t('noWallet', lang))] };
  app.ledger = { target, cursor: null, shown: 0, total: 0 };
  let stats;
  try {
    stats = await chain.addressStats(target);
  } catch (error) {
    return { notices: [note('danger', t('netDown', lang), errorText(error))] };
  }
  app.ledger.total = stats.txCount;
  log('ledger', target, {
    status: stats.confirmedSats > 0n ? 'warn' : 'info',
    detail: `${formatBtc(stats.confirmedSats)} BTC · ${stats.txCount} tx · ${stats.provider}`,
    payload: { address: target },
  });
  const fiat = app.btcPrice
    ? `≈ $${Math.round((Number(stats.confirmedSats) / 1e8) * app.btcPrice).toLocaleString('en-US')}`
    : '';

  let paths = null;
  if (app.wallet) {
    paths = [];
    for (const entry of app.wallet.addresses) {
      let line;
      try {
        const each = await chain.addressStats(entry.address);
        line = {
          balance: `${btc(each.confirmedSats)} BTC`,
          txs: group(each.txCount),
          used: each.txCount > 0 || each.totalReceivedSats > 0n,
        };
      } catch {
        line = { balance: '—', txs: '—', used: false };
      }
      paths.push({
        path: entry.path,
        // The papers say Nested and Native, never m/49.
        label: entry.label,
        address: entry.address,
        sigil: sigils.forAddress(entry.address),
        ...line,
      });
    }
    log('sweep', app.wallet.primary.address, {
      detail: tf('pathsRead', lang, { n: paths.length }),
      payload: { address: app.wallet.primary.address },
    });
  }

  return {
    notices: [],
    card: {
      address: target,
      sigil: sigils.forAddress(target),
      btc: btc(stats.confirmedSats),
      fiat,
      pending:
        stats.unconfirmedSats !== 0n
          ? `${btc(stats.unconfirmedSats)} BTC`
          : null,
      rows: [
        [t('received', lang), `${btc(stats.totalReceivedSats)} BTC`],
        [t('sent', lang), `${btc(stats.totalSentSats)} BTC`],
        [t('transactions', lang), group(stats.txCount)],
        [t('unspentOutputs', lang), group(stats.utxoCount)],
        [t('source', lang), stats.provider],
      ],
    },
    paths,
  };
}

async function ledgerMore(lang) {
  const state = app.ledger;
  if (!state.target) return { txs: [], more: false, label: '' };
  try {
    const page = await chain.transactionPage(state.target, state.cursor);
    state.shown += page.transactions.length;
    state.cursor = page.more;
    log('txlog', state.target, {
      detail: tf('showingOf', lang, {
        shown: group(state.shown),
        total: group(state.total),
      }),
      payload: { address: state.target },
    });
    return {
      txs: page.transactions.map((tx) => txRow(tx, lang)),
      more: Boolean(state.cursor),
      label: tf('showingOf', lang, {
        shown: group(state.shown),
        total: group(state.total),
      }),
    };
  } catch (error) {
    return {
      txs: [],
      more: Boolean(state.cursor),
      label: '',
      notice: note('warn', t('netDown', lang), errorText(error)),
    };
  }
}

// ---------------------------------------------------------------------------
// Explorer
// ---------------------------------------------------------------------------

function blockView(block, lang, { seek = false } = {}) {
  const extras = block.extras || {};
  let header = null;
  try {
    if (extras.header) header = readHeader(extras.header);
  } catch {
    header = null;
  }
  const agrees = header && header.hash === block.id;
  const pool = extras.pool?.name;
  return {
    kind: 'block',
    title: seek ? t('blockTitle', lang) : t('chainTip', lang),
    height: Number(block.height),
    heightLabel: `#${group(block.height)}`,
    id: block.id,
    sigil: sigils.forAddress(block.id),
    rows: [
      [
        t('mined', lang),
        `${stamp(block.timestamp)} · ${ago(block.timestamp, lang)}`,
      ],
      pool ? [t('minedBy', lang), pool] : null,
      [t('transactionsIn', lang), group(block.tx_count)],
      [
        t('sizeWeight', lang),
        `${(block.size / 1000000).toFixed(2)} MB · ${group(block.weight)} WU`,
      ],
      [
        t('blockRewardLabel', lang),
        `${btc(extras.reward || 0)} BTC · ${btc(extras.totalFees || 0)} ${t('feePaid', lang).toLowerCase()}`,
      ],
      [t('difficulty', lang), group(Math.round(block.difficulty))],
      [t('nonce', lang), group(block.nonce)],
      [t('merkleRoot', lang), block.merkle_root],
      [t('previousBlock', lang), block.previousblockhash],
    ].filter(Boolean),
    verified: header
      ? note(
          agrees ? 'ok' : 'danger',
          agrees ? t('hashVerified', lang) : t('hashMismatch', lang),
          `sha256d(header) = ${header.hash}`,
        )
      : null,
    timestamp: Number(block.timestamp),
  };
}

function poolView(mempool, fees, lang) {
  const buckets = (mempool.fee_histogram || [])
    .map(([rate, vsize]) => ({ rate: Number(rate), weight: Number(vsize) }))
    .filter((bucket) => Number.isFinite(bucket.rate))
    .slice(0, 32)
    .reverse();
  const peak = Math.max(1, ...buckets.map((bucket) => bucket.weight));
  return {
    title: t('poolStats', lang),
    meta: `${group(mempool.count || 0)} ${t('pending', lang)}`,
    count: group(mempool.count || 0),
    rate: fmtRate(fees?.halfHourFee),
    feesLine: fees
      ? `${t('fastest', lang)} ${fmtRate(fees.fastestFee)} · 1h ${fmtRate(fees.hourFee)} · ${t('economy', lang)} ${fmtRate(fees.economyFee)}`
      : '',
    rows: [
      [
        t('sizeLabel', lang),
        `${((mempool.vsize || 0) / 1000000).toFixed(2)} MB vB`,
      ],
      [t('feePaid', lang), `${btc(mempool.total_fee || 0)} BTC`],
    ],
    spreadTitle: t('feeRateSpread', lang),
    bars: buckets.map((bucket) => ({
      share: Math.max(0.03, bucket.weight / peak),
      label: `${bucket.rate.toFixed(1)} sat/vB · ${group(bucket.weight)} vB`,
    })),
    scale: buckets.length
      ? [
          `${buckets[0].rate.toFixed(1)} sat/vB`,
          `${buckets[buckets.length - 1].rate.toFixed(1)} sat/vB`,
        ]
      : null,
  };
}

async function powView(block, lang) {
  const height = Number(block.height);
  const halving = untilHalving(height);
  let adjustment = null;
  let pools = null;
  try {
    adjustment = await chainExplorer.difficultyAdjustment();
  } catch {
    adjustment = null;
  }
  try {
    pools = await chainExplorer.pools();
  } catch {
    pools = null;
  }
  const span = (seconds) => {
    const parts = formatSpan(seconds);
    return `${parts.major} ${t(parts.majorUnit, lang)} ${parts.minor} ${t(parts.minorUnit, lang)}`;
  };
  const top = pools?.pools ? pools.pools.slice(0, 8) : [];
  const totalBlocks = pools ? pools.blockCount || 0 : 0;
  return {
    title: t('powTitle', lang),
    meta: t('lastDay', lang),
    headline: pools
      ? formatHashrate(pools.lastEstimatedHashrate)
      : formatHashrate(hashrate(block.difficulty)),
    rows: [
      [t('difficulty', lang), group(Math.round(block.difficulty))],
      adjustment
        ? [
            t('nextDifficultyLabel', lang),
            `${adjustment.difficultyChange >= 0 ? '+' : ''}${adjustment.difficultyChange.toFixed(2)}% · ${adjustment.progressPercent.toFixed(1)}%`,
          ]
        : null,
      [
        t('retargetIn', lang),
        adjustment
          ? `${group(adjustment.remainingBlocks)} · ${span(adjustment.remainingTime / 1000)}`
          : `${group(untilRetarget(height).blocks)} · ${span(untilRetarget(height).seconds)}`,
      ],
      adjustment
        ? [
            t('averageBlockTime', lang),
            span(Math.round(adjustment.timeAvg / 1000)),
          ]
        : null,
      [t('blockRewardLabel', lang), `${btc(blockReward(height))} BTC`],
      [
        t('halvingIn', lang),
        `${group(halving.blocks)} · ${span(halving.seconds)}`,
      ],
    ].filter(Boolean),
    poolsTitle: top.length
      ? `${t('minerPools', lang)} · ${group(totalBlocks)} ${t('blocksWord', lang)}`
      : '',
    pools: top.map((pool) => ({
      name: pool.name,
      share: totalBlocks ? pool.blockCount / totalBlocks : 0,
      label: `${totalBlocks ? ((pool.blockCount / totalBlocks) * 100).toFixed(1) : '0'}%`,
    })),
  };
}

function txView(tx, lang) {
  const ins = Object.values(tx.vIn || {});
  const outs = Object.values(tx.vOut || {});
  const side = (entries, coinbase) =>
    entries.slice(0, 24).map((entry) => ({
      address: entry.address || null,
      label: entry.address || (coinbase ? 'COINBASE' : '—'),
      sigil: entry.address ? sigils.forAddress(entry.address) : null,
      amount: btc(entry.value ?? entry.amount ?? 0),
    }));
  return {
    kind: 'tx',
    title: t('txTitle', lang),
    meta: tx.coinbase ? t('coinbaseTx', lang) : '',
    id: tx.txId,
    sigil: sigils.forAddress(tx.txId),
    rows: [
      [
        t('confirmations', lang),
        tx.confirmations
          ? `${tx.confirmations.toLocaleString('en-US')} · #${tx.blockHeight}`
          : t('unconfirmed', lang),
      ],
      [
        t('mined', lang),
        tx.time
          ? `${new Date(tx.time * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC · ${ago(tx.time, lang)}`
          : '—',
      ],
      [
        t('feePaid', lang),
        `${btc(tx.fee || 0)} BTC · ${fmtRate(tx.feeRate)} sat/vB`,
      ],
      [
        t('sizeWeight', lang),
        `${tx.size} B · ${tx.vSize} vB · ${tx.weight} WU`,
      ],
      [
        t('rbfSegwit', lang),
        `${tx.rbf ? 'RBF' : '—'} / ${tx.segwit ? 'SegWit' : '—'}`,
      ],
    ],
    inputsTitle: `${t('inputs', lang)} · ${ins.length}`,
    outputsTitle: `${t('outputs', lang)} · ${outs.length}`,
    inputs: side(ins, tx.coinbase),
    outputs: side(outs, false),
    moreInputs: Math.max(0, ins.length - 24),
    moreOutputs: Math.max(0, outs.length - 24),
  };
}

async function addressView(address, lang) {
  const state = await chainExplorer.addressState(address);
  return {
    kind: 'address',
    title: t('addressTitle', lang),
    address,
    sigil: sigils.forAddress(address),
    btc: btc(state.balance),
    rows: [
      [t('received', lang), `${btc(state.received)} BTC`],
      [t('sent', lang), `${btc(state.sent)} BTC`],
      [
        t('transactions', lang),
        state.pendingTxCount
          ? `${state.confirmedTxCount} + ${state.pendingTxCount} ${t('pending', lang)}`
          : String(state.confirmedTxCount),
      ],
      [t('unspentOutputs', lang), String(state.utxoCount)],
    ],
    url: `https://mempool.space/address/${encodeURIComponent(address)}`,
  };
}

async function explorerTip(lang) {
  return blockView(await chainExplorer.tip(), lang);
}

async function explorerPool(lang) {
  const [pool, fees] = await Promise.all([
    chainExplorer.mempool(),
    chainExplorer.fees().catch(() => null),
  ]);
  return poolView(pool, fees, lang);
}

async function explorerPow(lang) {
  return powView(await chainExplorer.tip(), lang);
}

async function explorerLookup(query, lang) {
  const { kind, value } = classify(String(query || ''));
  if (!value) return { kind: 'empty' };
  if (!kind)
    return {
      kind: 'invalid',
      notice: note('warn', t('explorerTitle', lang), t('nothingLikeIt', lang)),
    };
  try {
    if (kind === 'height')
      return blockView(await chainExplorer.block(value), lang, { seek: true });
    if (kind === 'address') {
      const view = await addressView(value, lang);
      log('ledger', value, {
        detail: t('explorerTitle', lang),
        payload: { address: value },
      });
      return view;
    }
    let block = null;
    try {
      block = await chainExplorer.block(value);
    } catch (error) {
      if (error.status !== 404) throw error;
    }
    return block
      ? blockView(block, lang, { seek: true })
      : txView(await chainExplorer.transaction(value), lang);
  } catch (error) {
    return {
      kind: 'invalid',
      notice: note('danger', t('explorerTitle', lang), errorText(error)),
    };
  }
}

// ---------------------------------------------------------------------------
// Archive and the rail
// ---------------------------------------------------------------------------

function archive(query, lang) {
  sync();
  const needle = String(query || '').trim();
  if (!needle) return { results: [] };
  const results = searchCases(needle, lang, progress);
  clearTimeout(app.archiveTimer);
  app.archiveTimer = setTimeout(() => {
    if (needle === app.archiveLogged) return;
    app.archiveLogged = needle;
    log('archive', needle, {
      detail: `${results.length} ${t('casesCount', lang)}`,
      payload: { query: needle },
    });
  }, 900);
  return {
    results: results.map((result) => ({
      ...caseRow(result.case, lang),
      count: result.hits.length,
      hits: result.hits.slice(0, 4).map((hit) => hit.line),
    })),
  };
}

function words(query, lang) {
  const needle = String(query || '').trim();
  if (!needle) return { items: [], label: '' };
  const asNumber = Number(needle);
  let items;
  if (Number.isInteger(asNumber) && asNumber >= 1 && asNumber <= 2048) {
    items = [{ index: asNumber, word: wordAt(asNumber) }];
  } else {
    items = searchWordlist(needle);
  }
  clearTimeout(app.wordTimer);
  app.wordTimer = setTimeout(() => {
    if (needle === app.wordLogged) return;
    app.wordLogged = needle;
    const hits = searchWordlist(needle);
    log('search', needle, {
      detail: `${hits.length} ${t('matches', lang)}`,
      payload: { query: needle },
    });
  }, 900);
  return {
    items,
    label: items.length > 1 ? `${items.length} ${t('matches', lang)}` : '',
  };
}

function complete(pattern, lang) {
  const text = String(pattern || '').trim();
  if (!text) return { notices: [], candidates: [] };
  try {
    const { position, candidates } = completeMnemonic(text);
    const hit = candidates.find((candidate) => candidate.case);
    log('complete', `? @ ${position + 1}`, {
      status: hit ? 'ok' : 'info',
      detail: hit
        ? `${candidates.length} ${t('candidates', lang)} · ${hit.word} → case ${hit.case.id}`
        : `${candidates.length} ${t('candidates', lang)}`,
      payload: { pattern: text },
    });
    return {
      notices: [
        note(
          'info',
          tf('positionCandidates', lang, {
            position: position + 1,
            count: candidates.length,
          }),
          t('checksumCuts', lang),
        ),
        ...(hit
          ? [
              note(
                'ok',
                tf('oneOpensCase', lang, { id: hit.case.id }),
                hit.word,
              ),
            ]
          : []),
      ],
      candidates: candidates.map((candidate) => ({
        word: candidate.word,
        index: indexOf(candidate.word),
        mnemonic: candidate.mnemonic,
        caseId: candidate.case ? candidate.case.id : null,
      })),
    };
  } catch (error) {
    log('complete', errorText(error), { status: 'danger' });
    return {
      notices: [note('danger', 'SEARCH REFUSED', errorText(error))],
      candidates: [],
    };
  }
}

// ---------------------------------------------------------------------------
// Nameforge
// ---------------------------------------------------------------------------

const forge = {
  workers: [],
  attempts: 0,
  started: 0,
  best: { score: -1, address: '' },
  ticker: null,
  status: 'idle',
  stamp: '',
  anyCase: false,
  guess: null,
  result: null,
  lang: 'en',
};

const rateNow = () => app.forgeRate || 120;

function forgeEstimate(name, anyCase, lang) {
  const checked = nfValidate(String(name || ''), Boolean(anyCase));
  if (checked.error === 'length') {
    return {
      stamp: null,
      hint: t('forgeLength', lang),
      maxLength: nfMaxLength,
    };
  }
  if (checked.error === 'alphabet') {
    return {
      stamp: null,
      maxLength: nfMaxLength,
      notice: note(
        'warn',
        t('forgeAlphabetTitle', lang),
        tf(anyCase ? 'forgeAlphabetAnyBody' : 'forgeAlphabetBody', lang, {
          chars: checked.bad.join(' '),
        }),
      ),
    };
  }
  const guess = nfEstimate(checked.stamp, rateNow(), Boolean(anyCase));
  const other = nfEstimate(checked.stamp, rateNow(), !anyCase);
  const ratio = other.attempts > 0 ? guess.attempts / other.attempts : 1;
  return {
    stamp: checked.stamp,
    maxLength: nfMaxLength,
    rows: [
      [
        t('forgeStamp', lang),
        anyCase
          ? `1${checked.stamp}… (${t('forgeCaseAny', lang)})`
          : `1${checked.stamp}…`,
      ],
      [t('forgeRarity', lang), guess.tier],
      [
        t('forgeExpected', lang),
        `${group(Math.round(guess.attempts))} ${t('forgeCandidates', lang)}`,
      ],
      [t('forgeSearched', lang), `${guess.bits.toFixed(1)} bits`],
      [t('forgeOnThis', lang), nfHumanise(guess.seconds)],
    ],
    tier: guess.tier,
    cheaper:
      ratio >= 10
        ? tf(anyCase ? 'forgeCheaperExact' : 'forgeCheaperAny', lang, {
            times: group(Math.round(ratio)),
            time: nfHumanise(other.seconds),
          })
        : null,
    notice:
      guess.seconds > 900
        ? note(
            'warn',
            t('forgeLongTitle', lang),
            tf('forgeLongBody', lang, { time: nfHumanise(guess.seconds) }),
          )
        : null,
  };
}

function forgeStopAll() {
  for (const worker of forge.workers) {
    worker.postMessage({ type: 'stop' });
    worker.terminate();
  }
  forge.workers = [];
  if (forge.ticker) clearInterval(forge.ticker);
  forge.ticker = null;
}

function stampView(stampText, data, attempts, seconds, anyCase, lang) {
  const wallet = deriveWallet(data.mnemonic);
  app.wallet = wallet;
  const guess = nfEstimate(stampText, 1, anyCase);
  log('forge', data.address, {
    status: 'ok',
    detail: `1${stampText} · ${guess.tier} · ${group(attempts)} attempts`,
    payload: { address: data.address, stamp: stampText },
  });
  return {
    notice: note(
      'ok',
      t('forgeStruck', lang),
      nfPreview(data.address, stampText),
    ),
    caseNote: anyCase ? t('forgeCaseStruck', lang) : null,
    rows: [
      [t('forgeAddress', lang), data.address],
      [t('forgePath', lang), data.path],
      [t('forgeRarity', lang), guess.tier],
      [
        t('forgeAttemptsTaken', lang),
        `${group(attempts)} · ${seconds.toFixed(1)}s`,
      ],
      [t('forgeSearched', lang), `${guess.bits.toFixed(1)} bits`],
    ],
    address: data.address,
    sigil: sigils.forAddress(data.address),
    wif: wallet.primary.wif,
    mnemonic: data.mnemonic,
    words: data.mnemonic.split(' '),
  };
}

function forgeStart(name, anyCase, lang) {
  const checked = forgeEstimate(name, anyCase, lang);
  if (!checked.stamp) return forgeStatus(lang);
  forgeStopAll();
  const searching = Boolean(anyCase);
  Object.assign(forge, {
    attempts: 0,
    started: performance.now(),
    best: { score: -1, address: '' },
    status: 'running',
    stamp: checked.stamp,
    anyCase: searching,
    guess: nfEstimate(checked.stamp, rateNow(), searching),
    result: null,
    lang,
  });
  const count = nfWorkerCount();
  for (let i = 0; i < count; i++) {
    const worker = new Worker('js/nameforge-worker.js', { type: 'module' });
    worker.onmessage = (event) => {
      const data = event.data;
      if (data.type === 'progress') {
        forge.attempts += data.batchAttempts;
        if (data.closestScore > forge.best.score) {
          forge.best = { score: data.closestScore, address: data.closest };
        }
      } else if (data.type === 'hit' && forge.status === 'running') {
        forge.attempts += data.batchAttempts;
        forgeStopAll();
        forge.status = 'struck';
        forge.result = stampView(
          forge.stamp,
          data,
          forge.attempts,
          (performance.now() - forge.started) / 1000,
          searching,
          forge.lang,
        );
        emit('forge', { status: 'struck' });
      }
    };
    worker.postMessage({
      type: 'search',
      stamp: checked.stamp,
      anyCase: searching,
    });
    forge.workers.push(worker);
  }
  forge.ticker = setInterval(() => {
    const elapsed = (performance.now() - forge.started) / 1000;
    if (elapsed > 2 && forge.attempts > 0)
      app.forgeRate = forge.attempts / elapsed;
  }, 400);
  return forgeStatus(lang);
}

function forgeStop(lang) {
  forgeStopAll();
  if (forge.status === 'running') forge.status = 'stopped';
  return forgeStatus(lang);
}

function forgeStatus(lang) {
  const guess = forge.guess;
  const share = guess ? Math.min(0.999, forge.attempts / guess.attempts) : 0;
  const left = guess
    ? Math.max(0, guess.attempts - forge.attempts) / Math.max(rateNow(), 1)
    : 0;
  return {
    status: forge.status,
    workers: tf('forgeWorkers', lang, {
      n: forge.workers.length || nfWorkerCount(),
    }),
    share,
    line:
      forge.status === 'stopped'
        ? t('forgeStopped', lang)
        : guess
          ? tf('forgeProgress', lang, {
              tried: group(forge.attempts),
              percent: (share * 100).toFixed(1),
              left: nfHumanise(left),
              closest: forge.best.address
                ? forge.best.address.slice(0, 10)
                : '—',
            })
          : '',
    result: forge.result,
  };
}

// ---------------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------------

function entrySigil(entry) {
  const payload = entry.payload || {};
  if (payload.mnemonic) return sigils.forMnemonic(payload.mnemonic);
  if (payload.address) return sigils.forAddress(payload.address);
  if (payload.caseId) {
    const caseFile = caseById(payload.caseId);
    if (caseFile) return sigils.forCase(caseFile);
  }
  return `enigma-${entry.tool}-${entry.title}`;
}

/** Where RECALL takes the player — the routing app.js's recall() does. */
function recallTarget(entry) {
  const { tool, payload = {} } = entry;
  if (tool === 'case' || tool === 'hint')
    return { panel: 'cases', caseId: payload.caseId ?? null };
  if (['book', 'acta', 'ask', 'send', 'note'].includes(tool))
    return { panel: 'acta' };
  if (tool === 'decrypt' || tool === 'random') {
    return payload.mnemonic
      ? { panel: 'decrypt', value: payload.mnemonic }
      : { panel: 'decrypt', masked: true };
  }
  if (tool === 'ledger' || tool === 'sweep' || tool === 'txlog')
    return { panel: 'ledger', value: payload.address || '' };
  if (tool === 'archive')
    return { panel: 'archive', value: payload.query || '' };
  if (tool === 'forge') return { panel: 'forge', value: payload.stamp || '' };
  if (tool === 'search') return { panel: 'words', value: payload.query || '' };
  if (tool === 'complete')
    return { panel: 'complete', value: payload.pattern || '' };
  return null;
}

function journalView(filter, lang) {
  sync();
  const entries = journal.byTool(filter || '');
  const counts = journal.counts();
  return {
    total: journal.all().length,
    // Whoever had this number before: read only, and never counted.
    before:
      predecessorLog(progress, lang)?.map(({ height, text }, id) => ({
        id,
        height: height === null ? null : String(height),
        text,
      })) ?? null,
    filters: Object.keys(TOOLS)
      .filter((key) => counts[key])
      .map((key) => ({
        tool: key,
        glyph: TOOLS[key].glyph,
        label: pick(TOOLS[key].label, lang),
        count: counts[key],
      })),
    entries: entries.map((entry, index) => {
      const tool = TOOLS[entry.tool] || {
        glyph: '·',
        label: { en: entry.tool },
      };
      return {
        id: entry.id,
        n: index + 1,
        tool: entry.tool,
        glyph: tool.glyph,
        title: entry.title,
        detail: entry.detail || '',
        status: entry.status || 'info',
        meta: `${clock(entry.at)} · ${pick(tool.label, lang)}`,
        at: entry.at,
        pinned: Boolean(entry.pinned),
        sigil: entrySigil(entry),
        recall: recallTarget(entry),
      };
    }),
  };
}

function journalPin(id) {
  journal.togglePin(Number(id));
  emit('changed', { journal: true });
  return true;
}

function journalRemove(id) {
  journal.remove(Number(id));
  emit('changed', { journal: true });
  return true;
}

function journalClear(keepPinned) {
  journal.clear({ keepPinned: Boolean(keepPinned) });
  emit('changed', { journal: true });
  return true;
}

function journalText(lang) {
  sync();
  return journal.toText(lang);
}

// ---------------------------------------------------------------------------
// The Acta: folder, book, sheet, witnesses, errands, notes
// ---------------------------------------------------------------------------

/** What a witness or an errand handed over, as notices above the answer. */
function handover(outcome, lang) {
  const out = (outcome.newPapers || []).map((id) =>
    note(
      'info',
      say('newPaper', lang, { title: pick(paperById(id).title, lang) }),
    ),
  );
  if (outcome.reveal) out.push(note('warn', '', ...outcome.reveal));
  if (outcome.event) out.push(note('warn', '', ...outcome.event.lines));
  if (outcome.word) {
    out.push(
      note(
        'info',
        say('newWord', lang, {
          word: pick(STORY.word_labels[outcome.word], lang),
        }),
      ),
    );
  }
  return out;
}

function errandsView(lang, notice = null) {
  if (!actaFiled(progress))
    return { open: false, items: [], out: false, notices: [] };
  const height = chainTip();
  const returned = collectErrand(progress, { height, lang });
  const notices = notice ? [...notice] : [];
  if (returned?.id) notices.push(...reportReturn(returned, lang));
  const out = errandOut(progress);
  return {
    open: true,
    out: Boolean(out),
    items: errandsFor(progress).map((errand) => {
      const status = errandStatus(progress, errand, { height });
      const left = floodLeft(progress, errand, { height });
      const label = {
        open: 'statusOpen',
        done: 'statusDone',
        out: 'statusOut',
        flooded: 'statusFlooded',
      }[status];
      return {
        id: errand.id,
        status,
        canSend: status === 'open' && !out && play.trails.free(),
        line: `${pick(errand.district, lang)} · ${pick(errand.label, lang)} · ${say(label, lang)}${
          left !== null && status === 'open'
            ? ` · ${say('floodLeft', lang, { blocks: left })}`
            : ''
        }`,
      };
    }),
    notices,
  };
}

function reportReturn(outcome, lang) {
  if (!outcome?.id) return [];
  play.returned(outcome);
  log('send', outcome.id, { status: 'ok', payload: { id: outcome.id } });
  return [
    note(
      'ok',
      say('sendBack', lang),
      ...(outcome.rushed ? [say('rushCost', lang)] : []),
      ...outcome.lines,
    ),
    ...handover(outcome, lang),
  ];
}

function actaHintsView(lang) {
  // The page is read again whenever anything changes, so the letter is not a one-off.
  debtCall(progress, { lang });
  const called = debtLetter(progress, lang);
  return {
    called: called ? note('warn', '', ...called) : null,
    lines: shownActaHints(progress).flatMap((hint) => pick(hint.text, lang)),
    debt: say('actaDebt', lang, { debt: debt(progress) }),
    more: Boolean(moreActaHints(progress)),
  };
}

function acta(lang) {
  sync();
  const act = sheetAct(progress);
  const saved = play.sheet(draft(progress));
  const filed = actaFiled(progress);
  return {
    folder: papers(progress).map((paper) => ({
      id: paper.id,
      title: pick(paper.title, lang),
      lines: paperLines(progress, paper, lang),
      unread: isUnread(progress, paper),
    })),
    rows: act.wallets.map((id) => ({
      id,
      label: `${say('actaWallet', lang, { id })} · ${pick(caseById(id).codename, lang)}`,
      closed: progress.isSolved(id),
      note: progress.isSolved(id) ? null : say('actaNotClosed', lang),
      saved: {
        employer: saved[id]?.employer || '',
        form: saved[id]?.form || '',
        member: saved[id]?.member != null ? String(saved[id].member) : '',
        year: saved[id]?.year != null ? String(saved[id].year) : '',
      },
    })),
    forms: act.forms.map((entry) => ({
      id: entry.id,
      label: pick(entry.label, lang),
    })),
    clients: CLIENTS.map((client) => ({
      slug: client.slug,
      name: pick(client.name, lang),
    })),
    hints: actaHintsView(lang),
    witnesses: filed
      ? {
          open: true,
          people: witnessIds(progress).map((id) => ({
            id,
            name: pick(STORY.witnesses[id].name, lang),
          })),
          papers: papers(progress).map((entry) => ({
            id: entry.id,
            title: pick(entry.title, lang),
          })),
        }
      : { open: false, people: [], papers: [] },
    errands: errandsView(lang),
    notes: notes(progress),
    finale: finaleView(lang),
  };
}

/** The end of the case: a name to write, then a decision, then what it did. */
function finaleView(lang) {
  const stage = finaleStage(progress);
  const end = stage === 'done' ? ending(progress, lang) : null;
  const known = { accuse: suspects, retiro: retiroPeople }[stage];
  const saved = play.sheet(retiroDraft(progress));
  return {
    stage,
    names: known ? known(progress).map(({ id, name }) => ({ id, name })) : [],
    rows:
      stage === 'retiro'
        ? RETIRO_ROWS.map(({ id, label }) => ({
            id,
            label: pick(label, lang),
            saved: {
              who: saved[id]?.who || '',
              paper: saved[id]?.paper || '',
              movement: saved[id] ? String(saved[id].movement) : '',
            },
          }))
        : [],
    movements: RETIRO_MOVEMENTS,
    unread:
      Boolean(known) &&
      papers(progress).some((paper) => isUnread(progress, paper)),
    verdicts:
      stage === 'decide'
        ? VERDICTS.map((verdict) => ({
            id: verdict.id,
            label: pick(verdict.label, lang),
            detail: pick(verdict.detail, lang),
          }))
        : [],
    ending: end
      ? note(
          'ok',
          say('decideDone', lang, { label: end.label }),
          // An empty line is a pause in the scene, so it keeps its height.
          ...end.lines.map((line) => line || '\u00a0'),
        )
      : null,
  };
}

function actaAccuse(who, paper, line, lang) {
  sync();
  const outcome = accuse(progress, { who, paper, line }, { lang });
  const field = { who: 'accuseWho', paper: 'accusePaper', line: 'accuseLine' };
  const views = {
    invalid: () =>
      note(
        'warn',
        say('accuseInvalid', lang, { field: say(field[outcome.field], lang) }),
      ),
    rejected: () =>
      note(
        'danger',
        say('accuseRejected', lang, { who: outcome.who.toUpperCase() }),
      ),
    accepted: () => note('ok', say('accuseAccepted', lang), ...outcome.lines),
    already: () => note('info', say('accuseAlready', lang)),
    closed: () => note('warn', say('accuseClosed', lang)),
  };
  if (outcome.status === 'accepted' || outcome.status === 'rejected') {
    log('acta', outcome.status === 'accepted' ? 'proved' : 'accused', {
      status: outcome.status === 'accepted' ? 'ok' : 'danger',
    });
    emit('changed', { progress: true });
  }
  return {
    status: outcome.status,
    notices: [views[outcome.status](), ...handover(outcome, lang)],
  };
}

/** What the window says to a sheet that is not right, or too early. */
const refusal = (outcome, lang) => ({
  rejected: () => [
    note('danger', say('actaRejected', lang, { left: outcome.left })),
    ...(outcome.reactions.length
      ? [note('info', say('reactionsHead', lang))]
      : []),
    ...outcome.reactions.map((item) =>
      note(
        'info',
        pick(CLIENTS.find((c) => c.slug === item.employer).name, lang),
        ...item.lines,
      ),
    ),
    ...(outcome.unnamed ? [note('info', say('retiroUnnamed', lang))] : []),
    ...(outcome.noiseHigh ? [note('warn', '', ...outcome.noiseHigh)] : []),
  ],
  wait: () => [note('warn', say('actaWait', lang))],
});

/** The last sheet: about people, and judged in one go like the others. */
function actaRetiro(rows, payFavour, lang) {
  sync();
  // What is on the screen is what gets judged, not a row saved before it.
  const written = RETIRO_ROWS.map(({ id }) =>
    setRetiroRow(progress, id, rows?.[id] || {}),
  );
  const outcome = written.every(({ status }) => status === 'saved')
    ? fileRetiro(progress, {
        height: chainTip(),
        payFavour: Boolean(payFavour),
        lang,
      })
    : { status: 'incomplete' };
  for (const item of outcome.reactions || []) play.letter(item.employer);
  if (outcome.status === 'accepted' || outcome.status === 'rejected') {
    log('acta', outcome.status, {
      status: outcome.status === 'accepted' ? 'ok' : 'danger',
    });
  }
  const views = {
    accepted: () => [
      note('ok', say('actaAccepted', lang), ...outcome.lines),
      ...handover(outcome, lang),
    ],
    already: () => [note('ok', say('actaAlready', lang))],
    incomplete: () => [note('warn', say('retiroIncomplete', lang))],
    ...refusal(outcome, lang),
  };
  emit('changed', { progress: true });
  return {
    status: outcome.status,
    notices: (views[outcome.status] || (() => []))(),
    canPay: outcome.status === 'wait',
  };
}

function actaDecide(id, lang) {
  sync();
  const outcome = decide(progress, id, { lang });
  if (outcome.status === 'decided') {
    log('acta', 'decided', { status: 'ok' });
    emit('changed', { progress: true });
  }
  return finaleView(lang);
}

function actaBook(query, lang) {
  const text = String(query || '').trim();
  if (!text) return null;
  const entry = bookLookup(text);
  if (!entry) return note('warn', say('bookMissing', lang, { query: text }));
  log('book', `${entry.number} — ${entry.word}`, { payload: { query: text } });
  return note(
    'info',
    say('bookLabel', lang, entry),
    ...(entry.row
      ? [
          `${entry.row.name} · ${pick(entry.row.trade, lang)}`,
          pick(entry.row.note, lang),
        ]
      : [say('bookFlooded', lang)]),
  );
}

function actaFile(rows, payFavour, lang) {
  sync();
  const act = currentAct(progress);
  if (act) {
    for (const id of act.wallets) {
      if (!progress.isSolved(id)) continue;
      const values = rows?.[id] || rows?.[String(id)];
      if (!values) continue;
      const row = {
        employer: values.employer || '',
        form: values.form || '',
        member: values.member || '',
        year: values.year || '',
      };
      if (Object.values(row).every((value) => value)) setRow(progress, id, row);
    }
  }
  const outcome = fileActa(progress, {
    height: chainTip(),
    payFavour: Boolean(payFavour),
    lang,
  });
  for (const item of outcome.reactions || []) play.letter(item.employer);
  if (outcome.status === 'accepted' || outcome.status === 'rejected') {
    log('acta', outcome.status, {
      status: outcome.status === 'accepted' ? 'ok' : 'danger',
    });
  }
  const views = {
    accepted: () => [
      note(
        'ok',
        say('actaAccepted', lang),
        filedLine(progress, act.id * 500, lang),
        ...pick(act.accepted, lang),
      ),
      ...(act.id === 1
        ? [note('info', '', ...pick(STORY.cold_open, lang))]
        : []),
      ...handover(outcome, lang),
      ...(outcome.actaReady ? [note('info', say('actaReady', lang))] : []),
      ...(outcome.knewIt ? [note('info', say('knewIt', lang))] : []),
      ...(outcome.last ? [note('info', say('accuseOpen', lang))] : []),
    ],
    already: () => [note('ok', say('actaAlready', lang))],
    incomplete: () => [note('warn', say('actaIncomplete', lang))],
    'needs-statute': () => [
      note(
        'warn',
        say(outcome.dead ? 'actaNeedsStatuteDead' : 'actaNeedsStatute', lang),
      ),
    ],
    ...refusal(outcome, lang),
  };
  emit('changed', { progress: true });
  return {
    status: outcome.status,
    notices: (views[outcome.status] || (() => []))(),
    canPay: outcome.status === 'wait',
  };
}

/** What is written on a sheet so far, right or not, kept until it is filed. */
function actaKeep(rows, retiro) {
  play.keepSheet({ ...rows, ...retiro });
}

function actaHint(lang) {
  useActaHint(progress);
  emit('changed', { progress: true });
  return actaHintsView(lang);
}

/** What a sentence is about: see Play.hear. */
function hear(who, text, lang) {
  sync();
  return play.hear(who, text, lang);
}

/** Turned away before anybody is asked: the solution, or a wallet phrase. */
function lineAside(who, said, kind) {
  play.aside(who, said, kind === 'seed' ? 'seed' : 'solution');
  return true;
}

/** A client, written to; `topic` is what it was taken for. */
function chatSay(who, topic, said) {
  play.chat(who, topic, said);
  return true;
}

/** The doorman, told something; `tactic` is what it was taken for. */
function doorSay(tactic, said) {
  play.doorman(tactic, said);
  emit('changed', { progress: true });
  return true;
}

function actaRead(text, lang) {
  sync();
  const act = sheetAct(progress);
  const opened = journal
    .byTool('book')
    .map((entry) => Number.parseInt(entry.title, 10))
    .filter(Boolean);
  const rows = play.finding(text, lang, {
    opened,
    wallets: act.wallets.map((id) => ({
      id,
      name: pick(caseById(id).codename, lang),
    })),
    forms: act.forms.map((entry) => ({
      id: entry.id,
      label: pick(entry.label, lang),
    })),
  });
  return {
    rows,
    // What is left to choose from, for the fields a row has open.
    employers: CLIENTS.map(({ slug }) => ({
      id: slug,
      about: EMPLOYERS[slug],
    })),
    forms: act.forms.map(({ id }) => ({ id, about: FORMS[id] || id })),
  };
}

const trainee = (lang) => {
  sync();
  return play.trainee(notes(progress), lang);
};

const traineeRead = (note, kind, lang) =>
  play.misread(notes(progress), note, kind, lang);

//: Settled at launch: the first thing done today must not end the recap.
const before = journal.all().slice();
const wasAway = before.length > 0 && Date.now() - before[0].at >= AWAY_MS;

/** What happened before a break. Fewer than three things is no story. */
function previously(lang) {
  const events = wasAway ? play.previously(before, lang) : [];
  return events.length >= 3 ? events : [];
}

function actaAsk(who, word, lang, said = null) {
  const outcome = ask(progress, who, word || '—', { lang });
  play.exchange(
    who,
    {
      said: said || null,
      word: word ? String(word).trim().toLowerCase() : null,
    },
    outcome,
    lang,
  );
  log('ask', `${who} — ${word || said}`, {
    status: outcome.status === 'answer' ? 'ok' : 'info',
    payload: word ? { who, word } : {},
  });
  emit('changed', { progress: true });
  return witnessAnswer(outcome, lang);
}

function actaCite(who, paper, lang) {
  const outcome = cite(progress, who, paper, { lang, height: chainTip() });
  play.exchange(who, { paper }, outcome, lang);
  emit('changed', { progress: true });
  return witnessAnswer(outcome, lang);
}

function witnessAnswer(outcome, lang) {
  if (outcome.status === 'no-paper') return [];
  if (outcome.status === 'nothing') {
    return [
      note(
        'info',
        say('citeNothing', lang, { who: outcome.name }),
        ...outcome.lines,
      ),
    ];
  }
  return [
    note(outcome.status === 'answer' ? 'ok' : 'info', '', ...outcome.lines),
    ...handover(outcome, lang),
  ];
}

function actaSend(id, lang) {
  if (play.trails.state.scout) {
    return errandsView(lang, [
      note('info', '', play.trails.line('busy', lang)),
    ]);
  }
  const sent = sendErrand(progress, id, { height: chainTip(), lang });
  let notices = [];
  if (sent.status === 'sent') {
    log('send', id, { payload: { id } });
    notices = [note('info', '', ...sent.lines)];
  }
  emit('changed', { progress: true });
  return errandsView(lang, notices);
}

function actaPayNow(lang) {
  const notices = reportReturn(collectNow(progress, { lang }), lang);
  emit('changed', { progress: true });
  return errandsView(lang, notices);
}

function actaCheck(lang) {
  return errandsView(lang);
}

function actaNote(text) {
  const line = String(text || '').trim();
  if (!addNote(progress, line)) return notes(progress);
  log('note', line.slice(0, 60), { payload: {} });
  return notes(progress);
}

// ---------------------------------------------------------------------------
// The terminal: the web Engine over a line sink instead of a canvas
// ---------------------------------------------------------------------------

const sink = {
  locked: false,
  animating: false,
  busy: false,
  cols: 72,
  print(text = '', style = 'green') {
    const segments = Array.isArray(text)
      ? text.map((segment) => ({
          text: String(segment.text),
          style: segment.style || style,
        }))
      : [{ text: String(text), style }];
    emit('term', { op: 'line', segments });
    return this;
  },
  type(text = '', style = 'green') {
    return this.print(text, style);
  },
  blank(count = 1) {
    for (let i = 0; i < count; i++) this.print('', 'green');
    return this;
  },
  printLines(lines, style = 'green') {
    for (const line of lines) this.print(line, style);
    return this;
  },
  typeLines(lines, style = 'green') {
    return this.printLines(lines, style);
  },
  rule(char = '-', style = 'dark') {
    return this.print(char.repeat(66), style);
  },
  keyValue(key, value, keyStyle = 'grey', valueStyle = 'green', width = 18) {
    return this.print([
      { text: `${String(key).padEnd(width)}: `, style: keyStyle },
      { text: String(value), style: valueStyle },
    ]);
  },
  clear() {
    emit('term', { op: 'clear' });
    return this;
  },
};

const engine = new Engine(sink, {
  lang: 'en',
  langs: MAC_LANGS,
  explorer: clockExplorer,
  heard: (who, asked, outcome, lang) =>
    play.overheard(who, asked, outcome, lang),
});
let booted = false;

async function termBoot(lang) {
  engine.lang = lang;
  if (booted) return false;
  booted = true;
  await engine.boot();
  return true;
}

async function termRun(line, lang) {
  engine.lang = lang;
  const rows = () => ({ ...draft(progress), ...retiroDraft(progress) });
  sync();
  const before = rows();
  await engine.run(String(line || ''));
  sync();
  play.dropRows(before, rows());
  emit('changed', { progress: true, journal: true, lang: engine.lang });
  return { lang: engine.lang };
}

// ---------------------------------------------------------------------------
// The block clock
// ---------------------------------------------------------------------------

/**
 * What this block brings the player. The errand is collected here only when
 * its turn has come, so a death or a summons is never crowded by a bicycle.
 */
function beat(height) {
  sync();
  let fetched = null;
  const outcome = play.block(height, () => {
    const back = collectErrand(progress, { height, lang: 'en' });
    if (!back?.id) {
      const said = play.trails.collect({ height });
      if (said) fetched = said;
      return said;
    }
    fetched = back;
    log('send', back.id, { status: 'ok', payload: { id: back.id } });
    return play.returned(back, { read: false });
  });
  if (fetched) emit('changed', { progress: true });
  if (!outcome.beats.length) return null;
  return { missed: outcome.missed, ids: outcome.beats.map((item) => item.id) };
}

/** Beats by id, in the language being read now. */
function beats(ids, lang) {
  return play.state.beats.feed
    .filter((item) => ids.includes(item.id))
    .map((item) => play.beatView(item, lang));
}

function today(lang) {
  sync();
  return play.today(lang);
}

// ---- the puzzles ------------------------------------------------------------

function games(lang) {
  sync();
  return {
    ...play.arcade.lobby(lang),
    owed: debt(progress),
    courier: Boolean(errandOut(progress)),
    sooner: HURRY_BLOCKS,
  };
}

const gameStart = (slot, count, again, lang) =>
  play.arcade.start(slot, count, lang, { again });

function gamePlay(slot, action, value, lang) {
  const before = play.arcade.state.games[slot]?.done;
  const view = play.arcade.play(slot, action, value, lang);
  if (view?.done && !before) emit('changed', { progress: true });
  return view;
}

/** Spend a favour. Nothing is taken when there is nothing to spend it on. */
function favour(what, lang) {
  sync();
  const { arcade } = play;
  if (arcade.state.favours) {
    const used =
      what === 'debt'
        ? repay(progress)
        : hurryErrand(progress, HURRY_BLOCKS) ||
          play.trails.hurry(HURRY_BLOCKS);
    if (used) arcade.spend();
    if (used && what !== 'debt') {
      errandsView(lang);
      play.trails.collect({ read: true });
    }
    if (used) emit('changed', { progress: true });
  }
  return games(lang);
}

function line(who, lang) {
  sync();
  return play.line(who, lang);
}

function paper(id, lang) {
  sync();
  const view = play.paper(id, lang);
  if (view?.fresh) emit('changed', { progress: true });
  return view;
}

function caseDraft(id, words) {
  return play.setDraft(Number(id), words);
}

/** Which of these are dictionary words. Says nothing about the right ones. */
function inWordlist(list) {
  return (list || []).map((word) => play.known(word));
}

function readBeats() {
  return play.readAll();
}

// ---- a case walked on the map -----------------------------------------------

/** Eleven words and a window: does the phrase they make check out? */
function sound(words, place) {
  try {
    mnemonicToEntropy([...words, play.wordAt(place)].join(' '));
    return true;
  } catch {
    return false;
  }
}

function trail(id, lang) {
  sync();
  // He may have come back while nobody was counting blocks.
  if (play.trails.collect({ read: true })) emit('changed', { progress: true });
  const words = play.trails.eleven(id);
  return play.trails.view(id, lang, (place) => !sound(words, place));
}

/** Put a trail on the map, or take it off with a null. */
function trailWalk(id, lang) {
  play.trails.walk(id);
  if (id !== null) play.touch(Number(id));
  return id === null ? null : trail(id, lang);
}

/**
 * A knock on a window. It answers with its word. At the last stop, with eleven
 * words in place, it answers for the whole phrase.
 */
function trailKnock(id, stop, place, lang) {
  sync();
  const { trails } = play;
  const word = trails.open(id, place);
  const last = stop === SLOTS - 1;
  const words = last ? trails.eleven(id) : null;
  let answer = 'word';
  let result = null;
  if (trails.named(id, stop, place)) {
    trails.put(id, stop, place);
    answer = 'set';
  } else if (words && !sound(words, place)) {
    answer = 'dark';
  } else if (words) {
    result = submitCase(id, [...words, word].join(' '), lang);
    answer = result.state === 'solved' ? 'lit' : 'wrong';
  } else if (last) {
    answer = 'early';
  }
  return {
    answer,
    word,
    place,
    result,
    ending: answer === 'lit' ? trails.ending(id, lang) : [],
    trail: trail(id, lang),
  };
}

function trailPut(id, stop, place, lang) {
  play.trails.put(id, stop, place);
  return trail(id, lang);
}

/** Send Lalo to ask on a street, by its place among the 128. */
function trailAsk(id, stop, street, lang) {
  sync();
  const sent = play.trails.ask(id, stop, street);
  if (sent) {
    log('send', play.trails.what(lang), { payload: { caseId: Number(id) } });
    emit('changed', { progress: true });
  }
  return {
    line: play.trails.line(sent ? 'out' : 'busy', lang),
    trail: trail(id, lang),
  };
}

const heartbeat = new Heartbeat(clockExplorer, {
  onBlock: (block, { first, changed }) => {
    setChainTip(block.height);
    const news = beat(block.height);
    emit('block', {
      height: block.height,
      timestamp: block.timestamp,
      hash: block.hash,
      first,
      changed,
    });
    if (news) emit('beat', news);
  },
});

function startClock() {
  heartbeat.start();
  return true;
}

function status() {
  const view = desk();
  return {
    node: view.node,
    closed: view.closed,
    total: view.total,
    log: view.log,
  };
}

// ---------------------------------------------------------------------------
// The one door Swift knocks on
// ---------------------------------------------------------------------------

const API = {
  meta,
  dictionary,
  desk,
  filmWanted: () => onboarding.wantsFilm(),
  film: (lang) => onboarding.film(lang, 'mac'),
  filmDone: () => onboarding.filmDone(),
  training,
  trainingDo,
  mark,
  markSeen: (id) => onboarding.seen(id),
  marksAgain: () => onboarding.again(),
  city,
  status,
  startClock,
  today,
  line,
  paper,
  beats,
  readBeats,
  games,
  gameStart,
  gamePlay,
  favour,
  caseDraft,
  trail,
  trailWalk,
  trailKnock,
  trailPut,
  trailAsk,
  inWordlist,
  contracts,
  caseList,
  dropCase,
  board,
  clientBoard,
  openCase,
  useHint,
  submitCase,
  decrypt,
  passphrase,
  passphraseWanted: () => {
    sync();
    return passphraseWanted(progress);
  },
  fromEntropy,
  random,
  currentWallet,
  providers,
  setProvider,
  ledgerRead,
  ledgerMore,
  explorerTip,
  explorerPool,
  explorerPow,
  explorerLookup,
  archive,
  words,
  complete,
  forgeEstimate,
  forgeStart,
  forgeStop,
  forgeStatus,
  journal: journalView,
  journalPin,
  journalRemove,
  journalClear,
  journalText,
  acta,
  actaBook,
  actaFile,
  actaHint,
  actaKeep,
  actaAccuse,
  actaDecide,
  actaRetiro,
  hear,
  lineAside,
  chatHear: topicOf,
  chatSay,
  doorHear: tacticOf,
  doorSay,
  actaRead,
  trainee,
  traineeRead,
  previously,
  actaAsk,
  actaCite,
  actaSend,
  actaPayNow,
  actaCheck,
  actaNote,
  termBoot,
  termRun,
};

const encode = (value) =>
  JSON.stringify(value === undefined ? null : value, (_key, item) =>
    typeof item === 'bigint' ? item.toString() : item,
  );

const failure = (error) => {
  __reportError(error);
  return JSON.stringify({ __error: errorText(error) });
};

globalThis.EnigmaBridge = {
  call(name, argsJson) {
    try {
      const handler = API[name];
      if (!handler) throw new Error(`no bridge call named "${name}"`);
      const args = argsJson ? JSON.parse(argsJson) : [];
      const result = handler(...args);
      if (result && typeof result.then === 'function') {
        return result.then(encode, failure);
      }
      return encode(result);
    } catch (error) {
      return failure(error);
    }
  },
};
