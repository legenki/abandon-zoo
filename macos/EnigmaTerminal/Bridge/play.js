// What the Mac app adds around the game: the desk, the line, the drafts.
//
// The rules stay in docs/js. This file decides nothing about them; it remembers
// what the native surfaces need between launches — which words were typed into
// a case, who said what on the line, which beats arrived — and answers the
// questions those surfaces ask: what can I do right now, and who is waiting.

import {
  CAMPAIGN_CASES,
  CLIENTS,
  caseById,
  caseForMnemonic,
  caseload,
  caseState,
  casesForClient,
  contractsLoaded,
  META,
  pick,
} from '../../../docs/js/core.js';
import {
  ALIBI,
  actaFiled,
  alibiLines,
  alibiWanted,
  chainTip,
  currentAct,
  errandOut,
  errandStatus,
  errandsFor,
  finaleStage,
  floodLeft,
  isUnread,
  markRead as markPaperRead,
  paperById,
  paperLines,
  papers,
  STORY,
  say,
  topicsOf,
  witnessIds,
} from '../../../docs/js/story.js';
import { WORDLIST } from '../../../docs/js/wordlist.js';
import { Arcade, OFFERS, POCKET } from './arcade.js';
import {
  deliver,
  enqueue,
  markRead,
  onBlock,
  readBeats,
  unread,
} from './beats.js';
import { CHAT, TOPICS } from './chat.js';
import {
  ASIDES,
  CALLED,
  DOOR,
  DRAWN_UP,
  doorLines,
  emptyDoor,
  forTrainee,
  GLOSS,
  knock,
  looksLikeSeed,
  NAMES,
  radio,
  readFinding,
  retell,
  sameWord,
  TRAINEE,
  tokens,
  understand,
  wantsSolution,
} from './scenes.js';
import { readTrails, Trails } from './trails.js';
import { CITY, CLOSED, count, FACES, fill, PEOPLE, TEXT } from './voices.js';

const KEY = 'enigma-terminal/mac/play/v1';
//: Every phrase in the game is twelve words.
export const SLOTS = 12;
const THREAD_LIMIT = 60;
const KNOWN = new Set(WORDLIST);
const PLACE = new Map(WORDLIST.map((word, i) => [word, i]));
//: Blocks before a street goes under when the toolbar starts to say so.
const WATER_NEAR = 3;

//: Spanish and Portuguese keys that an Italian sheet uses for something else.
//: English terms of the trade: shown only while no plainer word was seen.
const JARGON = new Set(['native', 'legacy', 'nested', 'txlog']);
const FALSE_FRIENDS = new Set(['guarda', 'pago', 'parte', 'partes', 'par']);

const object = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};

function readDoor(value) {
  const door = object(value);
  return {
    ...emptyDoor(),
    score: Number.isInteger(door.score) ? door.score : 0,
    used: object(door.used),
    open: door.open === true,
    shut: Number.isInteger(door.shut) ? door.shut : null,
  };
}

/**
 * The windows. Every word of the list is one, and a closed case lights its own.
 * Kept as one unordered pile over all cases, with the cases it was made from:
 * no phrase can be read back out of it.
 */
function readLit(value) {
  const lit = object(value);
  const whole = (list, limit) =>
    Array.isArray(list)
      ? [...new Set(list)].filter(
          (n) => Number.isInteger(n) && n >= 0 && n < limit,
        )
      : [];
  return {
    cases: whole(lit.cases, Number.POSITIVE_INFINITY),
    windows: whole(lit.windows, WORDLIST.length),
  };
}

/** A row of a sheet as it was typed: short strings, whatever they say. */
const readRow = (row) =>
  Object.fromEntries(
    Object.entries(object(row))
      .filter(([, value]) => typeof value === 'string')
      .map(([field, value]) => [field, value.slice(0, 40)]),
  );

function readState() {
  let saved = {};
  try {
    saved = object(JSON.parse(localStorage.getItem(KEY) || '{}'));
  } catch {
    // A save that is not JSON is no save.
  }
  const drafts = {};
  for (const [id, words] of Object.entries(object(saved.drafts))) {
    if (Array.isArray(words)) {
      drafts[id] = Array.from({ length: SLOTS }, (_, i) =>
        typeof words[i] === 'string' ? words[i] : '',
      );
    }
  }
  const threads = {};
  for (const [who, lines] of Object.entries(object(saved.threads))) {
    if (Array.isArray(lines)) {
      threads[who] = lines.filter((line) => line && typeof line === 'object');
    }
  }
  return {
    beats: readBeats(saved.beats),
    drafts,
    threads,
    sheets: Object.fromEntries(
      Object.entries(object(saved.sheets)).map(([id, row]) => [
        id,
        readRow(row),
      ]),
    ),
    words: Array.isArray(saved.words)
      ? saved.words.filter((word) => STORY.word_labels[word])
      : [],
    last: Number.isInteger(saved.last) ? saved.last : null,
    trainee: Array.isArray(saved.trainee)
      ? saved.trainee.filter(
          (item) =>
            item && Number.isInteger(item.note) && TRAINEE.kinds[item.kind],
        )
      : [],
    door: readDoor(saved.door),
    lit: readLit(saved.lit),
    trails: readTrails(saved.trails),
  };
}

export class Play {
  constructor(progress) {
    this.progress = progress;
    this.state = readState();
    this.arcade = new Arcade();
    this.trails = new Trails(this);
  }

  /**
   * Keep it. A draft goes to disk without its twelfth word: a whole phrase the
   * game has not recognised is never written down, here as in the journal.
   */
  save() {
    const drafts = {};
    for (const [id, words] of Object.entries(this.state.drafts)) {
      const full = words.every(Boolean);
      drafts[id] = full ? [...words.slice(0, SLOTS - 1), ''] : words;
    }
    localStorage.setItem(KEY, JSON.stringify({ ...this.state, drafts }));
  }

  // ---- drafts ---------------------------------------------------------------

  draft(id) {
    return this.state.drafts[id] || Array(SLOTS).fill('');
  }

  setDraft(id, words) {
    const clean = Array.from({ length: SLOTS }, (_, i) =>
      String(words?.[i] ?? '')
        .trim()
        .toLowerCase(),
    );
    if (clean.some(Boolean)) this.state.drafts[id] = clean;
    else delete this.state.drafts[id];
    this.state.last = Number(id);
    this.save();
    return this.filled(id);
  }

  /** Rows of a sheet by id, with whatever was written over them since. */
  sheet(saved) {
    const out = { ...saved };
    for (const [id, row] of Object.entries(this.state.sheets))
      out[id] = { ...saved[id], ...row };
    return out;
  }

  keepSheet(rows) {
    for (const [id, row] of Object.entries(rows))
      this.state.sheets[id] = readRow(row);
    this.save();
  }

  /** Forget the rows that the terminal has written, or erased, since. */
  dropRows(before, after) {
    const { sheets } = this.state;
    const gone = Object.keys(sheets).filter(
      (id) => JSON.stringify(before[id]) !== JSON.stringify(after[id]),
    );
    for (const id of gone) delete sheets[id];
    if (gone.length) this.save();
  }

  dropDraft(id) {
    delete this.state.drafts[id];
    this.save();
  }

  touch(id) {
    if (this.state.last === Number(id)) return;
    this.state.last = Number(id);
    this.save();
  }

  /**
   * How far a folder is open: slots holding a word of the BIP-39 list. It says
   * nothing about whether the word is the right one, and must not.
   */
  filled(id) {
    return this.draft(id).filter((word) => KNOWN.has(word)).length;
  }

  folder(caseFile) {
    const state = caseState(caseFile, this.progress);
    if (state === 'locked') return 'locked';
    if (state === 'solved') return 'closed';
    const filled = this.filled(caseFile.id);
    if (filled === 0) return 'new';
    return filled < 8 ? 'started' : 'almost';
  }

  /** An act of eight contracts, as one folder. */
  actFolder(cases) {
    const states = cases.map((entry) => caseState(entry, this.progress));
    const solved = states.filter((state) => state === 'solved').length;
    if (cases.length && solved === cases.length) return 'closed';
    if (solved >= 6) return 'almost';
    if (solved > 0 || cases.some((entry) => this.filled(entry.id) > 0))
      return 'started';
    return states.includes('open') ? 'new' : 'locked';
  }

  // ---- beats ----------------------------------------------------------------

  /** A contract closed: its client answers on the next block. */
  closed(caseFile) {
    this.dropDraft(caseFile.id);
    this.trails.forget(caseFile.id);
    if (caseFile.client) {
      enqueue(this.state.beats, {
        kind: 'client',
        who: FACES[caseFile.client],
        // A walk is thanked for in its own words.
        key: this.trails.has(caseFile.id)
          ? `closed:${caseFile.client}:${caseFile.id}`
          : `closed:${caseFile.client}`,
      });
    }
    this.save();
  }

  // ---- the windows ----------------------------------------------------------

  wordAt(place) {
    return WORDLIST[place];
  }

  /** A phrase's windows in its own order, each once. */
  phraseWindows(mnemonic) {
    return [...new Set(mnemonic.split(' ').map((word) => PLACE.get(word)))];
  }

  /** Light a closed case's words. Once a case; a word already lit stays lit. */
  light(id, mnemonic) {
    const { lit } = this.state;
    const key = Number(id);
    if (!this.progress.isSolved(key) || lit.cases.includes(key)) return;
    const windows = new Set(lit.windows);
    for (const word of mnemonic.split(' ')) windows.add(PLACE.get(word));
    lit.windows = [...windows].sort((a, b) => a - b);
    lit.cases.push(key);
    this.save();
  }

  /**
   * Cases closed before windows were counted, or in the terminal: their phrases
   * are in the journal, which keeps those the game recognised. A case whose
   * entry is gone stays dark until its phrase is derived again.
   */
  relight(entries, closed) {
    const { lit } = this.state;
    if (lit.cases.some((id) => !this.progress.isSolved(id))) {
      // The progress was erased, and the windows were part of it.
      this.state.lit = readLit(null);
      this.save();
    }
    const dark = closed.filter((id) => !this.state.lit.cases.includes(id));
    if (!dark.length) return;
    const phrases = new Set(
      entries.map((entry) => entry.payload?.mnemonic).filter(Boolean),
    );
    const key = `${dark.join()}/${phrases.size}`;
    if (this.searched === key) return;
    this.searched = key;
    for (const phrase of phrases) {
      const owner = caseForMnemonic(phrase);
      if (owner) this.light(owner.id, phrase);
    }
  }

  score(closed) {
    const { lit } = this.state;
    return {
      windows: lit.windows.length,
      of: WORDLIST.length,
      closed: closed.length,
      clean: closed.filter((id) => !this.progress.hintsUsed(id)).length,
      dark: closed.filter((id) => !lit.cases.includes(id)).length,
      favours: this.arcade.state.favours,
      pocket: POCKET,
    };
  }

  /**
   * The city: the lit windows by their place on the list, and whoever keeps each
   * district. The word is given only for a window that is lit.
   */
  city(lang) {
    const lit = this.state.lit.windows;
    const at = (errand) =>
      CLIENTS.findIndex((client) => client.district.en === errand.district.en);
    const out = errandOut(this.progress);
    const { courier, sinking } = this.ahead(lang);
    const wet = sinking && this.sinkingErrand();
    const { scout } = this.trails.state;
    // An errand comes first: he has the one bicycle.
    const where = out ? at(out) : scout ? scout.street >> 4 : -1;
    return {
      trail: this.trails.current(),
      offers: this.trails.offers(lang),
      // Two errands lead out of the eight districts, and he goes there too.
      outside:
        courier && where < 0
          ? { name: pick(out.district, lang), courier }
          : null,
      windows: lit.map((place) => ({ place, word: WORDLIST[place] })),
      districts: CLIENTS.map((client, i) => {
        const cases = casesForClient(client.slug);
        return {
          slug: client.slug,
          client: pick(client.name, lang),
          ...face(client.slug, lang),
          ...this.lately(client.slug, lang),
          lit: lit.filter((place) => place >> 8 === i).length,
          solved: cases.filter((entry) => this.progress.isSolved(entry.id))
            .length,
          total: cases.length,
          onLine:
            this.reachable(client.slug) && !this.silent(FACES[client.slug]),
          courier: courier && where === i ? courier : null,
          sinking: wet && at(wet) === i ? sinking : null,
        };
      }),
    };
  }

  /** Nobody picks up any more. */
  silent(who) {
    return who === 'levene' && Boolean(this.progress.story.leveneFound);
  }

  /**
   * What a client last said to the player, which is what they are known by from
   * then on; their usual line until they have said anything.
   */
  lately(slug, lang) {
    const who = FACES[slug];
    if (this.silent(who)) return { silent: true, quote: '' };
    const beat = this.state.beats.feed.find(
      (item) =>
        item.who === who &&
        /^(closed|letter|city):/.test(item.key) &&
        this.beatLines(item, lang).length === 1,
    );
    // Thanks for a walk are on their way: the map need not wait a block for them.
    const thanks = this.state.beats.queue.find(
      (item) => item.who === who && /^closed:[^:]+:/.test(item.key),
    );
    const last = thanks || beat;
    return {
      silent: false,
      ...(last && { quote: this.beatLines(last, lang)[0] }),
    };
  }

  // ---- what to wait for -----------------------------------------------------

  /** Blocks until the courier is home, or null while he is. */
  courierLeft() {
    const errand = errandOut(this.progress);
    if (!errand) return this.trails.left();
    const height = chainTip();
    const due = this.progress.story.errand.height;
    return height !== null && due !== null
      ? Math.max(0, due - height)
      : errand.blocks;
  }

  /** The street the water is coming for, while an errand there is still open. */
  sinkingErrand() {
    if (!actaFiled(this.progress) || !this.progress.story.actTwoStart)
      return null;
    const height = chainTip();
    return (
      STORY.errands.find(
        (entry) =>
          entry.closes_after !== null &&
          errandStatus(this.progress, entry, { height }) === 'open',
      ) ?? null
    );
  }

  sinking(lang) {
    const errand = this.sinkingErrand();
    if (!errand) return null;
    const blocks = floodLeft(this.progress, errand, { height: chainTip() });
    return {
      district: pick(errand.district, lang),
      blocks,
      inBlocks: count('block', blocks, lang),
      near: blocks <= WATER_NEAR,
    };
  }

  ahead(lang) {
    const left = this.courierLeft();
    return {
      courier:
        left === null
          ? null
          : {
              inBlocks: count('block', left, lang),
              hurry: this.arcade.state.favours > 0,
            },
      sinking: this.sinking(lang),
    };
  }

  leveneRings() {
    enqueue(this.state.beats, {
      kind: 'story',
      who: 'levene',
      key: 'levene',
    });
    this.save();
  }

  /** Lalo is back, whoever noticed it first: the block, the desk or a favour. */
  returned(outcome, { read = true } = {}) {
    const errand = STORY.errands.find((entry) => entry.id === outcome.id);
    const later =
      errand?.lalo_back_after_found &&
      pick(errand.lalo_back_after_found, 'en').length > 0 &&
      this.progress.story.leveneFound;
    const beat = deliver(
      this.state.beats,
      {
        kind: 'errand',
        who: 'lalo',
        key: `errand:${outcome.id}:${later ? 'later' : 'back'}`,
        papers: outcome.newPapers || [],
        reveal: Boolean(outcome.reveal),
        found: outcome.event?.variant ?? null,
      },
      { height: chainTip(), read },
    );
    this.save();
    return beat;
  }

  /** The letter an employer sends when the Acta names them. */
  letter(slug) {
    deliver(
      this.state.beats,
      { kind: 'client', who: FACES[slug], key: `letter:${slug}` },
      { height: chainTip(), read: true },
    );
    this.save();
  }

  block(height, collect) {
    const dead = this.progress.story.leveneFound;
    const { beats } = this.state;
    // Nobody rings from a flooded room.
    if (dead) beats.queue = beats.queue.filter((item) => item.who !== 'levene');
    const puzzle = this.arcade.send(height, actaFiled(this.progress));
    if (puzzle) enqueue(beats, puzzle);
    const outcome = onBlock(beats, height, {
      errand: () => collect(),
      city: (n) => {
        const lines = CITY.map(([slug], i) => ({ slug, i })).filter(
          ({ slug }) => !dead || slug !== 'martillero',
        );
        // Nobody repeats what can still be read in their chat.
        const said = new Set(beats.feed.map((beat) => beat.key));
        const fresh = [...lines.slice(n % lines.length), ...lines].find(
          (line) => !said.has(`city:${line.i}`),
        );
        if (!fresh) return null;
        const { slug, i } = fresh;
        return { kind: 'city', who: FACES[slug], key: `city:${i}` };
      },
    });
    this.save();
    return outcome;
  }

  beatLines(beat, lang) {
    const [kind, id, variant] = beat.key.split(':');
    if (kind === 'levene') return [pick(TEXT.levene, lang)];
    if (kind === 'scout') return this.trails.said(beat.key, lang);
    if (kind === 'closed') {
      const own = variant && this.trails.thanks(variant, lang);
      return own ? [own] : CLOSED[id] ? [pick(CLOSED[id], lang)] : [];
    }
    if (kind === 'game') {
      const offers = OFFERS[beat.who];
      return [pick(offers[beat.key.split(':')[3]] || offers[0], lang)];
    }
    if (kind === 'letter') return pick(STORY.noise[id], lang) || [];
    if (kind === 'city') return CITY[id] ? [pick(CITY[id][1], lang)] : [];
    if (kind === 'errand') {
      const errand = STORY.errands.find((entry) => entry.id === id);
      if (!errand) return [];
      return pick(
        variant === 'later' ? errand.lalo_back_after_found : errand.lalo_back,
        lang,
      );
    }
    return [];
  }

  /**
   * What came in with the courier and is too long for a banner: the statute's
   * turn, or the news about the auctioneer. Shown whole, on paper, at once.
   */
  letterLines(beat, lang) {
    const out = [];
    if (beat.reveal) out.push(...pick(STORY.tontine_reveal, lang));
    if (beat.found && STORY.levene_found[beat.found]) {
      const first = Object.values(this.progress.story.filings).sort(
        (a, b) => a.number - b.number,
      )[0] || { number: 1, height: null };
      if (out.length) out.push('');
      for (const text of pick(STORY.levene_found[beat.found], lang)) {
        out.push(
          fill(text, {
            n: String(first.number).padStart(4, '0'),
            height: String(first.height ?? '—'),
            operator: META.operator,
          }),
        );
      }
    }
    return out;
  }

  paperRefs(ids, lang) {
    return (ids || [])
      .map((id) => paperById(id))
      .filter(Boolean)
      .map((paper) => ({ id: paper.id, title: pick(paper.title, lang) }));
  }

  /** Whether the puzzle a message brought can still be opened. */
  beatGame(beat) {
    const [kind, , seed] = beat.key.split(':');
    return kind === 'game' ? this.arcade.offered(seed) : null;
  }

  beatView(beat, lang) {
    return {
      id: beat.id,
      papers: this.paperRefs(beat.papers, lang),
      letter: this.letterLines(beat, lang),
      kind: beat.kind,
      who: beat.who,
      name: pick(PEOPLE[beat.who]?.name, lang) || '',
      lines: this.beatLines(beat, lang),
      height: beat.height,
      read: Boolean(beat.read),
      game: this.beatGame(beat),
    };
  }

  // ---- papers ---------------------------------------------------------------

  unreadPapers() {
    return papers(this.progress).filter((paper) =>
      isUnread(this.progress, paper),
    );
  }

  paper(id, lang) {
    const paper = papers(this.progress).find((entry) => entry.id === id);
    if (!paper) return null;
    const fresh = isUnread(this.progress, paper);
    markPaperRead(this.progress, paper);
    return {
      id,
      title: pick(paper.title, lang),
      lines: paperLines(this.progress, paper, lang),
      fresh,
    };
  }

  // ---- the line -------------------------------------------------------------

  learn(word) {
    if (word && !this.state.words.includes(word)) {
      this.state.words.push(word);
      this.save();
    }
  }

  /**
   * Words the player can say because they have seen them: on a sheet they
   * opened, or given to them by a witness. The list is the same for everybody
   * on the line — whom to ask is still the player's to work out.
   */
  words(lang) {
    return this.vocabulary(lang).map((entry) => entry.word);
  }

  /** Every token on the sheets the player has opened, in their language. */
  seen(lang) {
    const seen = new Set();
    for (const paper of papers(this.progress)) {
      if (isUnread(this.progress, paper)) continue;
      const text = [
        pick(paper.title, lang),
        ...paperLines(this.progress, paper, lang),
      ].join(' ');
      for (const token of text.toLowerCase().split(/[^\p{L}\p{N}]+/u)) {
        if (token.length > 2) seen.add(token);
      }
    }
    return seen;
  }

  /**
   * How a topic can be put into words the player has met: the word to show and
   * the other spellings seen. Null while they have met none of them.
   */
  spelling(topic, seen, lang) {
    const learned = this.state.words.find((word) => topic.keys[0] === word);
    if (learned) {
      const word = String(pick(STORY.word_labels[learned], lang));
      return { word: word.toLowerCase(), also: [] };
    }
    const inScript = (key) =>
      /\p{Script=Cyrillic}/u.test(key) === (lang === 'ru');
    const found = topic.keys.filter(
      (key) =>
        seen.has(key.toLowerCase()) &&
        !(lang === 'it' && FALSE_FRIENDS.has(key)),
    );
    // The keys of every language share one list; Italian ones come last.
    const italian = (key) =>
      lang === 'it' && topic.keys.indexOf(key) >= topic.it_from;
    const native =
      (NAMES.has(topic.keys[0]) && found.find((key) => NAMES.has(key))) ||
      found.find(italian) ||
      found.find((key) => inScript(key) && !JARGON.has(key)) ||
      found.find(inScript) ||
      found[0];
    if (!native) return null;
    // Russian bends its nouns: `карандашом` on the sheet, `карандаш` here.
    const plain =
      lang === 'ru' && inScript(native)
        ? topic.keys.find((key) => inScript(key) && sameWord(key, native)) ||
          native
        : native;
    return {
      word: plain.toLowerCase(),
      also: found.filter((key) => key !== native),
    };
  }

  /** The same words, with the other spellings already seen. */
  vocabulary(lang) {
    if (!actaFiled(this.progress)) return [];
    const seen = this.seen(lang);
    const out = this.state.words.map((word) => ({
      word: String(pick(STORY.word_labels[word], lang)).toLowerCase(),
      also: [],
    }));
    for (const id of witnessIds(this.progress)) {
      for (const topic of topicsOf(this.progress, id)) {
        const entry = this.spelling(topic, seen, lang);
        if (entry) out.push(entry);
      }
    }
    const kept = [];
    for (const entry of out) {
      const twin = kept.find(
        ({ word }) => word === entry.word || sameWord(word, entry.word),
      );
      if (twin) twin.also = [...new Set([...twin.also, ...entry.also])];
      else kept.push(entry);
    }
    return kept;
  }

  /**
   * What a sentence said to a witness is about. One word goes through as it
   * always has. A longer one comes back as the topics it could be, each under a
   * word the player has found; `word` is the best guess spelling alone allows.
   */
  hear(who, text, lang) {
    const said = String(text ?? '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 280);
    if (looksLikeSeed(said, (word) => KNOWN.has(word)))
      return { kind: 'seed', word: null, choices: [] };
    // A room nobody answers from: the sentence rings out, and that is all.
    if (who === 'levene' && this.progress.story.leveneFound)
      return { kind: 'choose', word: null, choices: [] };
    const topics = topicsOf(this.progress, who);
    const own = topics.flatMap((topic, i) =>
      topic.keys.map((key) => ({ word: key.toLowerCase(), topic: i })),
    );
    const owner = (word) =>
      own.find((entry) => entry.word === word)?.topic ??
      own.find((entry) => sameWord(entry.word, word))?.topic ??
      null;
    const low = said.toLowerCase();
    if (!low.includes(' ') || own.some((entry) => entry.word === low))
      return { kind: 'word', word: low, choices: [] };
    const found = this.vocabulary(lang).map((entry) => ({
      ...entry,
      topic: owner(entry.word),
    }));
    const word = understand(said, { who, found, own });
    // Said outright, and nothing to them: guessing at another topic would put
    // a question in the player's mouth.
    const spelled = new Set(tokens(said));
    const stranger = found.some(
      (entry) =>
        entry.word === word &&
        entry.topic === null &&
        [entry.word, ...entry.also].some((key) => spelled.has(tokens(key)[0])),
    );
    if (stranger) return { kind: 'choose', word, choices: [] };
    // Naming a thing is asking about it, whatever else the sentence wants.
    if (!word && wantsSolution(said))
      return { kind: 'solution', word: null, choices: [] };
    const seen = actaFiled(this.progress) ? this.seen(lang) : new Set();
    const choices = [];
    for (const [i, topic] of topics.entries()) {
      const entry = this.spelling(topic, seen, lang);
      if (!entry) continue;
      // The word offered must lead back to this topic, not to a neighbour's.
      const lead = [entry.word, ...entry.also].find((key) => owner(key) === i);
      if (lead) choices.push({ word: lead, about: GLOSS[who][topic.keys[0]] });
    }
    return { kind: 'choose', word, choices };
  }

  /** Something said that nobody answers: kept, unless it was a phrase. */
  aside(who, said, kind) {
    this.state.threads[who] ||= [];
    const thread = this.state.threads[who];
    const height = chainTip();
    const kept = kind === 'seed' ? '…' : String(said).trim().slice(0, 280);
    thread.push({ me: true, word: null, said: kept, height });
    thread.push({ ref: `aside.${kind}`, lines: null, papers: [], height });
    this.trimThread(thread);
    this.save();
  }

  trimThread(thread) {
    if (thread.length > THREAD_LIMIT)
      thread.splice(0, thread.length - THREAD_LIMIT);
  }

  // ---- a finding in a sentence ----------------------------------------------

  /** Draft rows out of prose. `opened` are the lines of the book looked up. */
  finding(text, lang, { wallets, forms, opened }) {
    const heard = this.people(lang).filter((person) => person.client);
    return readFinding(text, {
      wallets,
      clients: CLIENTS.map((client) => ({
        id: client.slug,
        names: [
          pick(client.name, lang),
          ...CALLED[client.slug].split(','),
          ...heard
            .filter((person) => FACES[client.slug] === person.id)
            .map((person) => person.name.split(' ').pop()),
        ],
      })),
      forms: forms.map((form) => ({
        id: form.id,
        names: [form.label, ...DRAWN_UP[form.id].split(',')],
      })),
      members: opened
        .filter((number) => STORY.book[number]?.name)
        .map((number) => ({ number, name: STORY.book[number].name })),
    });
  }

  // ---- the trainee ----------------------------------------------------------

  trainee(notes, lang) {
    const done = new Set(this.state.trainee.map((item) => item.note));
    const left = notes
      .map((text, id) => ({ id, text }))
      .filter(
        ({ id, text }) =>
          !done.has(id) && forTrainee(text, (word) => KNOWN.has(word)),
      )
      .slice(-12);
    const last = this.state.trainee[this.state.trainee.length - 1];
    return {
      name: pick(TRAINEE.name, lang),
      intro: pick(TRAINEE.intro, lang),
      status: left.length
        ? null
        : pick(notes.length && last ? TRAINEE.done : TRAINEE.empty, lang),
      notes: left,
      kinds: Object.entries(TRAINEE.kinds).map(([id, kind]) => ({
        id,
        about: kind.about,
      })),
      said:
        last && notes[last.note] !== undefined
          ? {
              note: notes[last.note],
              lines: pick(TRAINEE.kinds[last.kind].line, lang),
            }
          : null,
    };
  }

  /** Nico reads one. Without a model, the newest note and the next idea. */
  misread(notes, note, kind, lang) {
    const { notes: left, kinds } = this.trainee(notes, lang);
    if (!left.length) return this.trainee(notes, lang);
    const chosen = left.find((entry) => entry.id === note) || left.at(-1);
    const idea = kinds.some((entry) => entry.id === kind)
      ? kind
      : kinds[this.state.trainee.length % kinds.length].id;
    this.state.trainee.push({ note: chosen.id, kind: idea });
    this.save();
    return this.trainee(notes, lang);
  }

  // ---- the doorman ----------------------------------------------------------

  doorman(tactic, said) {
    this.state.threads.doorman ||= [];
    const thread = this.state.threads.doorman;
    const height = chainTip();
    const chip = said ? null : tactic;
    const kept = looksLikeSeed(said || '', (word) => KNOWN.has(word))
      ? '…'
      : String(said || '')
          .trim()
          .slice(0, 280);
    // Once the roof is open there is nothing left to say, only the key.
    if (said || !this.state.door.open)
      thread.push({ me: true, word: null, said: kept, chip, height });
    for (const ref of knock(this.state.door, tactic, height)) {
      thread.push({ ref: `door.${ref}`, lines: null, papers: [], height });
    }
    this.trimThread(thread);
    this.save();
  }

  // ---- writing back to a client ---------------------------------------------

  /** Something said to a client, taken for `topic`; the answer comes at once. */
  chat(who, topic, said) {
    if (!CHAT[who]) return;
    this.state.threads[who] ||= [];
    const thread = this.state.threads[who];
    const height = chainTip();
    const kept = said ? String(said).trim().slice(0, 280) : null;
    if (looksLikeSeed(kept || '', (word) => KNOWN.has(word))) {
      this.aside(who, said, 'seed');
      return;
    }
    const about = TOPICS[topic] ? topic : 'other';
    thread.push({
      me: true,
      word: null,
      said: kept,
      chip: kept ? null : about,
      height,
    });
    let turn = '';
    if (about === 'work') turn = this.offer(who)?.id ?? '';
    if (about === 'other') {
      const before = thread.filter((e) => e.ref?.startsWith('chat.other'));
      turn = before.length % CHAT[who].other.length;
    }
    thread.push({
      ref: `chat.${about}.${turn}`,
      lines: null,
      papers: [],
      height,
    });
    this.trimThread(thread);
    this.save();
  }

  /** The contract a client would name if asked for work. */
  offer(who) {
    if (!contractsLoaded()) return null;
    const slug = Object.keys(FACES).find((key) => FACES[key] === who);
    return casesForClient(slug).find(
      (entry) => caseState(entry, this.progress) === 'open',
    );
  }

  chatLines(who, ref, lang) {
    const [topic, turn] = ref.split('.');
    const lines = CHAT[who];
    if (topic === 'other') return [pick(lines.other[turn], lang)];
    if (topic !== 'work') return [pick(lines[topic], lang)];
    const entry = turn && caseById(Number(turn));
    return entry
      ? [fill(pick(lines.work, lang), { name: pick(entry.codename, lang) })]
      : [pick(lines.idle, lang)];
  }

  // ---- previously, and the radio --------------------------------------------

  previously(entries, lang) {
    return retell(
      entries,
      {
        caseName: (id) => {
          const entry = caseById(id);
          return entry ? pick(entry.codename, lang) : null;
        },
        person: (id) => (PEOPLE[id] ? pick(PEOPLE[id].name, lang) : null),
        errand: (id) => {
          const errand = STORY.errands.find((entry) => entry.id === id);
          return errand ? pick(errand.label, lang) : null;
        },
      },
      lang,
    );
  }

  radio(lang, now = new Date()) {
    return radio(
      {
        height: chainTip(),
        cm: this.water().cm,
        closed: this.progress.data.solved.size,
        hour: now.getHours(),
      },
      lang,
    );
  }

  /** Which story line an answer was, so that it can be read in any language. */
  locate(who, lines, lang) {
    const same = (entry) =>
      entry && pick(entry, lang)?.join('\n') === lines.join('\n');
    const witness = STORY.witnesses[who];
    if (!witness) return null;
    if (same(witness.intro)) return 'intro';
    if (same(witness.cite_nudge)) return 'nudge';
    if (same(witness.before_alibi)) return 'first';
    for (const [id, last] of Object.entries(witness.after_end || {}))
      if (same(last.text)) return `end.${id}`;
    for (const list of ['fallback', 'after_death']) {
      const i = (witness[list] || []).findIndex(same);
      if (i >= 0) return `${list}.${i}`;
    }
    for (const [i, topic] of witness.topics.entries()) {
      if (same(topic.text)) return `topic.${i}`;
      if (same(topic.after_found)) return `later.${i}`;
    }
    const cited = STORY.cites.findIndex(
      (entry) => entry.witness === who && same(entry.text),
    );
    return cited >= 0 ? `cite.${cited}` : null;
  }

  spoken(who, ref, lang) {
    if (ref.startsWith('door.'))
      return doorLines(ref.slice(5), lang, { cm: String(this.water().cm) });
    if (ref.startsWith('chat.')) return this.chatLines(who, ref.slice(5), lang);
    if (ref === 'aside.seed') return pick(ASIDES.seed, lang);
    if (ref === 'aside.solution')
      return pick(ASIDES.solution[who] || ASIDES.solution.lalo, lang);
    const witness = STORY.witnesses[who];
    const [kind, i, date] = String(ref).split('.');
    if (kind === 'alibi')
      return alibiLines({ block: i ? Number(i) : null, date }, lang);
    const entry = {
      intro: () => witness?.intro,
      nudge: () => witness?.cite_nudge,
      first: () => witness?.before_alibi,
      fallback: () => witness?.fallback?.[i],
      after_death: () => witness?.after_death?.[i],
      topic: () => witness?.topics[i]?.text,
      later: () => witness?.topics[i]?.after_found,
      end: () => witness?.after_end?.[i]?.text,
      cite: () => STORY.cites[i]?.text,
    }[kind]?.();
    return entry ? pick(entry, lang) : [];
  }

  /** Remember an exchange: what the player put to them, and what came back. */
  exchange(who, { word = null, paper = null, said = null }, outcome, lang) {
    if (!Array.isArray(outcome.lines)) return;
    this.state.threads[who] ||= [];
    const thread = this.state.threads[who];
    const height = chainTip();
    if (word || paper || said)
      thread.push({ me: true, word, paper, said, height });
    const { alibi } = outcome;
    const ref = alibi
      ? `alibi.${alibi.block ?? ''}.${alibi.date}`
      : this.locate(who, outcome.lines, lang);
    thread.push({
      ref,
      lines: ref ? null : outcome.lines,
      papers: outcome.newPapers || [],
      word: outcome.word || null,
      height,
    });
    this.trimThread(thread);
    this.learn(outcome.word);
    this.save();
  }

  /** The same, typed in the terminal: one conversation, however it was had. */
  overheard(who, { word = null, paper = null }, outcome, lang) {
    const said = word?.trim().toLowerCase() ?? null;
    if (said && looksLikeSeed(said, (token) => KNOWN.has(token))) return;
    this.exchange(who.toLowerCase(), { word: said, paper }, outcome, lang);
  }

  known(word) {
    return KNOWN.has(String(word).trim().toLowerCase());
  }

  /** Whether an employer can be rung: a witness, once the line is open. */
  reachable(slug) {
    return (
      actaFiled(this.progress) &&
      witnessIds(this.progress).includes(FACES[slug])
    );
  }

  /** Everybody the player has heard from, and those who take questions. */
  people(lang) {
    const open = actaFiled(this.progress);
    const heard = new Set(this.state.beats.feed.map((beat) => beat.who));
    const witnesses = witnessIds(this.progress);
    const ids = open
      ? [...witnesses, ...[...heard].filter((id) => !witnesses.includes(id))]
      : [...heard];
    const callers = ids
      .filter((id) => PEOPLE[id])
      .map((id) => {
        const slug = Object.keys(FACES).find((key) => FACES[key] === id);
        const client = CLIENTS.find((entry) => entry.slug === slug);
        const messages = this.thread(id, lang);
        const last = messages[messages.length - 1];
        const waiting = this.state.beats.feed.find((beat) => beat.who === id);
        return {
          id,
          name: pick(PEOPLE[id].name, lang),
          client: client ? pick(client.name, lang) : null,
          place: client ? pick(client.district, lang) : null,
          preview:
            last?.lines?.[last.lines.length - 1] ||
            pick(PEOPLE[id].quote, lang),
          askable: open && witnesses.includes(id),
          door: false,
          chat: !(open && witnesses.includes(id)) && Boolean(CHAT[id]),
          silent: this.silent(id),
          unread: unread(this.state.beats, id),
          height: last?.height ?? waiting?.height ?? null,
        };
      });
    return open ? [...callers, this.doorPerson(lang)] : callers;
  }

  doorPerson(lang) {
    const messages = this.thread('doorman', lang);
    const last = messages[messages.length - 1];
    return {
      id: 'doorman',
      name: pick(DOOR.name, lang),
      client: null,
      place: pick(DOOR.place, lang),
      preview:
        messages.length > 1
          ? last.lines[last.lines.length - 1]
          : pick(DOOR.quote, lang),
      askable: false,
      door: true,
      chat: false,
      silent: false,
      unread: 0,
      height: last?.height ?? null,
    };
  }

  thread(who, lang) {
    const said = (this.state.threads[who] || []).map((entry, i) => ({
      id: `t${i}`,
      me: Boolean(entry.me),
      ask: entry.me
        ? entry.said ||
          entry.word ||
          (entry.chip
            ? pick((DOOR.tactics[entry.chip] ?? TOPICS[entry.chip])?.said, lang)
            : null) ||
          (entry.paper === ALIBI ? say('alibiButton', lang) : null)
        : null,
      // The word a sentence was taken for, shown so it can be put another way.
      heard: entry.me && entry.said && entry.word ? entry.word : null,
      own: Boolean(
        entry.me && (entry.said || entry.chip || entry.paper === ALIBI),
      ),
      cite: entry.paper ? pick(paperById(entry.paper)?.title, lang) : null,
      lines: entry.me
        ? []
        : entry.ref
          ? this.spoken(who, entry.ref, lang)
          : entry.lines || [],
      papers: this.paperRefs(entry.papers, lang),
      word:
        entry.word && !entry.me
          ? pick(STORY.word_labels[entry.word], lang)
          : null,
      // Where to go on, when what was said leads to another screen.
      note: entry.ref?.startsWith('alibi.') ? say('logOpenPanel', lang) : null,
      height: entry.height ?? null,
      game: null,
    }));
    const heard = this.state.beats.feed
      .filter((beat) => beat.who === who)
      .map((beat) => ({
        id: `b${beat.id}`,
        me: false,
        ask: null,
        heard: null,
        own: false,
        cite: null,
        lines: [...this.beatLines(beat, lang), ...this.letterLines(beat, lang)],
        papers: this.paperRefs(beat.papers, lang),
        word: null,
        height: beat.height,
        game: this.beatGame(beat),
      }))
      .reverse();
    if (who === 'doorman') {
      said.unshift({
        id: 'door',
        me: false,
        ask: null,
        heard: null,
        own: false,
        cite: null,
        lines: pick(DOOR.intro, lang),
        papers: [],
        word: null,
        height: null,
        game: null,
      });
    }
    // Two histories, each in order; the chain says how they interleave.
    const out = [];
    while (said.length || heard.length) {
      const beatFirst =
        !said.length ||
        (heard.length && (heard[0].height ?? 0) <= (said[0].height ?? 0));
      out.push(beatFirst ? heard.shift() : said.shift());
    }
    return out;
  }

  /** What has already been put to this person, so the screen can dim it. */
  asked(who) {
    const thread = this.state.threads[who] || [];
    return {
      words: thread
        .filter((entry) => entry.me && entry.word)
        .map((e) => e.word),
      papers: thread
        .filter((entry) => entry.me && entry.paper)
        .map((e) => e.paper),
    };
  }

  line(who, lang) {
    const people = this.people(lang);
    const person =
      people.find((entry) => entry.id === who) || people[0] || null;
    if (person && markRead(this.state.beats, person.id)) this.save();
    const asked = person ? this.asked(person.id) : { words: [], papers: [] };
    return {
      open: actaFiled(this.progress),
      people: people.map((entry) =>
        entry.id === person?.id ? { ...entry, unread: 0 } : entry,
      ),
      who: person?.id ?? null,
      tactics: person?.chat
        ? Object.entries(TOPICS).map(([id, topic]) => ({
            id,
            about: topic.about,
            label: pick(topic.said, lang),
          }))
        : person?.door && !this.state.door.open
          ? Object.entries(DOOR.tactics).map(([id, tactic]) => ({
              id,
              about: tactic.about,
              label: tactic.label ? pick(tactic.label, lang) : null,
            }))
          : [],
      messages: person ? this.thread(person.id, lang) : [],
      // Somebody who will not talk before they are shown where you were.
      alibi:
        person && alibiWanted(this.progress, person.id)
          ? say('alibiButton', lang)
          : null,
      words: this.words(lang).map((word) => ({
        word,
        asked: asked.words.includes(word),
      })),
      papers: actaFiled(this.progress)
        ? papers(this.progress).map((paper) => ({
            id: paper.id,
            title: pick(paper.title, lang),
            unread: isUnread(this.progress, paper),
            shown: asked.papers.includes(paper.id),
          }))
        : [],
    };
  }

  // ---- the desk -------------------------------------------------------------

  /**
   * The water in the basements: a centimetre a block from the start of the
   * second act, and more for every sluice opened to hurry the boat. The last
   * centimetre is the one that takes the street the errands list warns about.
   */
  water() {
    const errand = STORY.errands.find((entry) => entry.closes_after !== null);
    if (!errand || !actaFiled(this.progress)) return { cm: 0, share: 0 };
    const left = floodLeft(this.progress, errand, { height: chainTip() });
    const risen = Math.max(0, errand.closes_after - left);
    return {
      cm: risen,
      share: Math.min(1, risen / errand.closes_after),
    };
  }

  heroCase() {
    const open = (entry) =>
      entry && caseState(entry, this.progress) === 'open' ? entry : null;
    const last = this.state.last === null ? null : caseById(this.state.last);
    return (
      open(last) ||
      CAMPAIGN_CASES.find((entry) => open(entry)) ||
      caseload(this.progress).find((entry) => open(entry)) ||
      null
    );
  }

  hero(lang) {
    const text = (key, fields) => fill(pick(TEXT[key], lang), fields);
    const act = currentAct(this.progress);
    const kicker = act ? text('act', { n: act.id }) : '';
    const sheet = act?.wallets.every((id) => this.progress.isSolved(id))
      ? 'heroActa'
      : {
          accuse: 'heroAccuse',
          retiro: 'heroRetiro',
          decide: 'heroDecide',
        }[finaleStage(this.progress)];
    if (sheet) {
      return {
        kind: 'acta',
        kicker,
        title: text(sheet),
        detail: text(`${sheet}Detail`),
        caseId: null,
        filled: 0,
        slots: SLOTS,
      };
    }
    const entry = this.heroCase();
    if (!entry) {
      return {
        kind: 'done',
        kicker,
        title: text('heroDone'),
        detail: text('heroDoneDetail'),
        caseId: null,
        filled: 0,
        slots: SLOTS,
      };
    }
    const name = pick(entry.codename, lang);
    const filled = this.filled(entry.id);
    const key =
      filled === 0 ? 'heroNew' : filled < SLOTS ? 'heroStarted' : 'heroFull';
    return {
      kind: 'case',
      kicker: entry.client
        ? pick(CLIENTS.find((c) => c.slug === entry.client).name, lang)
        : kicker,
      title: text(key, { name, words: count('word', filled, lang) }),
      detail: text(`${key}Detail`, {
        left: count('word', SLOTS - filled, lang),
      }),
      caseId: entry.id,
      filled,
      slots: SLOTS,
    };
  }

  /** Open contracts the player could take now, in the board's order. */
  takeable() {
    if (!contractsLoaded()) return [];
    return CLIENTS.flatMap((client) =>
      casesForClient(client.slug).filter(
        (entry) =>
          caseState(entry, this.progress) === 'open' &&
          !this.progress.isTaken(entry.id),
      ),
    );
  }

  /** The day's pick: one of those contracts, the same one until midnight. */
  daily(lang, now = new Date()) {
    const open = CLIENTS.map((client) =>
      casesForClient(client.slug).find(
        (entry) => caseState(entry, this.progress) === 'open',
      ),
    ).filter(Boolean);
    if (!open.length) return null;
    const day = Math.floor(
      (now.getTime() - now.getTimezoneOffset() * 60000) / 86400000,
    );
    const entry = open[day % open.length];
    const client = CLIENTS.find((c) => c.slug === entry.client);
    return {
      caseId: entry.id,
      codename: pick(entry.codename, lang),
      client: pick(client.name, lang),
      folder: this.folder(entry),
      taken: this.progress.isTaken(entry.id),
    };
  }

  /** Things to do without waiting for anybody. Three, whenever there are. */
  moves(lang) {
    const text = (key, fields) => fill(pick(TEXT[key], lang), fields);
    const out = [];
    const move = (kind, who, title, detail, target) =>
      out.push({
        kind,
        who,
        name: pick(PEOPLE[who]?.name, lang) || '',
        title,
        detail,
        target: String(target ?? ''),
      });

    const fresh = this.unreadPapers();
    if (fresh.length) {
      move(
        'read',
        'folder',
        text('readTitle', { sheets: count('sheet', fresh.length, lang) }),
        pick(fresh[0].title, lang),
        fresh[0].id,
      );
    }
    if (actaFiled(this.progress)) {
      this.askMove(lang, text, move);
      this.sendMove(lang, text, move);
    }
    const act = currentAct(this.progress);
    const hero = this.hero(lang);
    // A case that is walked is found on the map and nowhere else.
    const [walk] = this.trails.offers(lang);
    if (walk) {
      move(
        'walk',
        FACES[walk.client],
        text('walkTitle', { name: walk.codename }),
        walk.brief,
        walk.id,
      );
    }
    // Then cases: the campaign before the board, never the one in the hero.
    const spare = [
      ...CAMPAIGN_CASES.filter(
        (entry) => caseState(entry, this.progress) === 'open',
      ),
      ...caseload(this.progress).filter(
        (entry) => entry.client && caseState(entry, this.progress) === 'open',
      ),
      ...this.takeable().slice(0, 3),
    ].filter((entry) => entry.id !== hero.caseId && entry.id !== walk?.id);
    for (const entry of spare) {
      if (out.length >= 3) break;
      const client = CLIENTS.find((c) => c.slug === entry.client);
      move(
        entry.client ? 'contract' : 'case',
        entry.client ? FACES[entry.client] : 'folder',
        text(entry.client ? 'contractTitle' : 'caseTitle', {
          name: pick(entry.codename, lang),
        }),
        client ? pick(client.name, lang) : text('act', { n: act?.id ?? 1 }),
        entry.id,
      );
    }
    return out.slice(0, 3);
  }

  /** Somebody who has not yet heard a word, or seen a sheet, the player has. */
  askMove(lang, text, move) {
    const words = this.words(lang);
    const folder = papers(this.progress).filter(
      (paper) => !isUnread(this.progress, paper),
    );
    const alive = witnessIds(this.progress).filter(
      (id) => id !== 'levene' || !this.progress.story.leveneFound,
    );
    // Whoever has been asked least is the one worth ringing.
    const order = [...alive].sort(
      (a, b) =>
        (this.state.threads[a]?.length || 0) -
        (this.state.threads[b]?.length || 0),
    );
    const waiting = alive.find((id) => alibiWanted(this.progress, id));
    if (waiting) {
      move(
        'ask',
        waiting,
        text('askTitle', { name: pick(PEOPLE[waiting].name, lang) }),
        say('alibiButton', lang),
        waiting,
      );
      return;
    }
    for (const id of order) {
      const asked = this.asked(id);
      const word = words.find((entry) => !asked.words.includes(entry));
      const paper = folder.find((entry) => !asked.papers.includes(entry.id));
      if (!word && !paper) continue;
      move(
        'ask',
        id,
        text('askTitle', { name: pick(PEOPLE[id].name, lang) }),
        word
          ? text('askWord', { word })
          : text('askShow', { title: pick(paper.title, lang) }),
        id,
      );
      return;
    }
  }

  sendMove(lang, text, move) {
    const height = chainTip();
    if (!this.trails.free()) return;
    const errand = errandsFor(this.progress).find(
      (entry) => errandStatus(this.progress, entry, { height }) === 'open',
    );
    if (!errand) return;
    move(
      'send',
      'lalo',
      text('sendTitle'),
      text('sendDetail', {
        what: `${pick(errand.district, lang)}: ${pick(errand.label, lang)}`,
        blocks: count('block', errand.blocks, lang),
      }),
      errand.id,
    );
  }

  /** The errand under way, and how long the boat still needs. */
  courier(lang) {
    const errand = errandOut(this.progress);
    const what = errand ? pick(errand.label, lang) : this.trails.what(lang);
    if (!what) return null;
    return {
      title: pick(TEXT.outTitle, lang),
      detail: fill(pick(TEXT.outDetail, lang), {
        what,
        blocks: count('block', this.courierLeft(), lang),
      }),
      hurry: this.arcade.state.favours > 0,
    };
  }

  today(lang) {
    return {
      hero: this.hero(lang),
      moves: this.moves(lang),
      courier: this.courier(lang),
      daily: this.daily(lang),
      games: this.arcade.lobby(lang),
      feed: this.state.beats.feed
        .slice(0, 6)
        .map((beat) => this.beatView(beat, lang)),
      act: currentAct(this.progress)?.id ?? null,
      radio: this.radio(lang),
    };
  }

  readAll() {
    if (markRead(this.state.beats)) this.save();
    return true;
  }
}

/** The person, and the line, an employer is known by. */
export const face = (slug, lang) => ({
  who: FACES[slug],
  person: pick(PEOPLE[FACES[slug]].name, lang),
  quote: pick(PEOPLE[FACES[slug]].quote, lang),
});
