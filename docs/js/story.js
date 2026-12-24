// The case file: what the riddles open onto.
//
// A closed wallet used to be the end of the thought. Here it is the start of
// one: the wallet's words are lines in a book, the book's lines are people, and
// the wet papers that arrive as cases close say what was done in their names.
// The player writes down what they think happened and files it. Filing answers
// yes or no for all three rows at once, because a count of wrong rows would be
// a stronger oracle than the batch is worth.
//
// Both front-ends call this module, and it is the only place outside the store
// that closes a case. Two copies of that logic is how the Decrypt panel came to
// recognise a phrase without closing the case it opened.

import { CAMPAIGN_CASES, CLIENTS, META, pick } from './core.js';
import { sha256, toHex } from './crypto/hash.js';
import { STORY } from './story-data.js';
import { WORDLIST } from './wordlist.js';

const {
  acts: ACTS,
  acta_rules: RULES,
  finale: FINALE,
  //: The fourth act: people and not wallets, between the name and the decision.
  retiro: RETIRO,
} = STORY;
//: A block is about ten minutes, which is what the registry falls back on when
//: there is no chain to read.
const BLOCK_MS = RULES.offline_window_ms;
const NOISE_LIMIT = 3;
const LINES_PER_PAGE = 16;
const WORD_NUMBER = new Map(WORDLIST.map((word, i) => [word, i + 1]));
const encoder = new TextEncoder();
//: Where the player's filings fall in the registry's numbering, after the wet papers.
const FIRST_INCOMING = 416;

export { STORY };

/** Every wallet the case file covers: hints on these are the informant's. */
export const ACTA_WALLETS = ACTS.flatMap((act) => act.wallets);

/** A line of text with its `{fields}` filled in. */
const fill = (line, fields) =>
  Object.entries(fields).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    line,
  );

/** A line of interface text, in any language, with its fields filled in. */
export const say = (key, lang, fields = {}) =>
  fill(pick(STORY.ui[key], lang), fields);

// --------------------------------------------------------------------------
// The chain's clock
// --------------------------------------------------------------------------

let tip = null;

//: The heartbeat is the only thing that reads the tip; everything else asks here.
export const setChainTip = (height) => {
  tip = Number.isInteger(height) ? height : null;
};
export const chainTip = () => tip;

// --------------------------------------------------------------------------
// The book
// --------------------------------------------------------------------------

/**
 * One line of the book, found by number, by `page:line`, or by its word.
 * Answers null for something the book cannot contain. A line that exists but
 * was never written comes back with `row: null`: the page got wet.
 */
export function bookLookup(query) {
  const text = String(query).trim().toLowerCase();
  let number = null;
  const place = text.match(/^(\d+):(\d+)$/);
  if (place) {
    const page = Number(place[1]);
    const line = Number(place[2]);
    if (line >= 1 && line <= LINES_PER_PAGE && page >= 1) {
      number = (page - 1) * LINES_PER_PAGE + line;
    }
  } else if (/^\d+$/.test(text)) {
    number = Number(text);
  } else {
    number = WORD_NUMBER.get(text) ?? null;
  }
  if (number === null || number < 1 || number > WORDLIST.length) return null;
  return {
    number,
    page: Math.floor((number - 1) / LINES_PER_PAGE) + 1,
    line: ((number - 1) % LINES_PER_PAGE) + 1,
    word: WORDLIST[number - 1],
    row: STORY.book[number] || null,
  };
}

// --------------------------------------------------------------------------
// Acts, and the folder they fill
// --------------------------------------------------------------------------

export const filedActs = (progress) => [...progress.story.filedActs];
export const actaFiled = (progress, id = 1) =>
  progress.story.filedActs.includes(id);

/** The act being worked on, or null once the written ones are all filed. */
export const currentAct = (progress) =>
  ACTS.find((act) => !actaFiled(progress, act.id)) || null;

const closedIn = (progress, act) =>
  act.wallets.filter((id) => progress.isSolved(id)).length;

const actById = (id) => ACTS.find((act) => act.id === id);

/** The name is written and it held. What the fourth act waits for. */
const isProved = (progress) => progress.story.proved >= ACTS.length;

/** Whether something belongs to the fourth act, by what it waits for. */
const isLast = ({ after_proof, after_alibi, after_ninth }) =>
  Boolean(after_proof || after_alibi || after_ninth);

/**
 * Whether a witness, a topic or an errand is part of the story yet: once an act
 * is filed, once a paper is in the folder, or from the start. The fourth act has
 * gates of its own, and all of them stand behind the name.
 */
const isOpen = (progress, entry) =>
  (!entry.after_act || actaFiled(progress, entry.after_act)) &&
  (!entry.after_paper || progress.story.arrived.includes(entry.after_paper)) &&
  (!isLast(entry) || isProved(progress)) &&
  (!entry.after_alibi || progress.story.alibi) &&
  (!entry.after_ninth || progress.story.ninth);

const eligible = (progress, paper) => {
  if (progress.story.granted.includes(paper.id)) return true;
  // What nobody was sent for comes by itself once its act is filed.
  if (paper.after_act && actaFiled(progress, paper.after_act)) return true;
  if (paper.after === null) return isLast(paper) && isOpen(progress, paper);
  const act = actById(paper.act);
  const previous = actById(paper.act - 1);
  if (previous && !actaFiled(progress, previous.id)) return false;
  return paper.after <= closedIn(progress, act);
};

/**
 * Bring the folder up to date, and answer what is new in it.
 *
 * The folder keeps arrival order so that `PAPERS 3` is the same paper tomorrow,
 * whatever arrives in between. Within one arrival, the order the story wrote.
 */
const syncFolder = (progress) => {
  const { arrived } = progress.story;
  const fresh = [];
  // In the order the story wrote, so one sheet can bring the next with it.
  for (const paper of STORY.papers) {
    if (arrived.includes(paper.id) || !eligible(progress, paper)) continue;
    arrived.push(paper.id);
    fresh.push(paper.id);
  }
  if (fresh.length) progress.save();
  return fresh;
};

export const paperById = (id) =>
  STORY.papers.find((paper) => paper.id === id) || null;

export const papers = (progress) => {
  syncFolder(progress);
  return progress.story.arrived.map(paperById).filter(Boolean);
};

export const isUnread = (progress, paper) =>
  !progress.story.read.includes(paper.id);

export const markRead = (progress, paper) => {
  if (!isUnread(progress, paper)) return;
  progress.story.read.push(paper.id);
  progress.save();
};

const redactionActive = (progress) => {
  const { rejected, cleanAt, debtBorrowed } = progress.story;
  return (
    debtBorrowed ||
    (rejected.length >= NOISE_LIMIT && cleanAt < rejected.length)
  );
};

/**
 * A paper as the player's copy now reads. At high noise the special folder takes
 * one word from each, always from a line with no number in it, so the method is
 * felt without the deduction being taken away.
 */
export const paperLines = (progress, paper, lang) => {
  const lines = pick(paper.body, lang);
  if (!redactionActive(progress)) return lines;
  const target = lines.findIndex(
    (line) => line && !/\d/.test(line) && !line.includes('██'),
  );
  if (target < 0) return lines;
  const longest = lines[target]
    .split(/[^\p{L}]+/u)
    .reduce((best, word) => (word.length > best.length ? word : best), '');
  if (longest.length < 5) return lines;
  return lines.map((line, i) =>
    i === target ? line.replace(longest, '██████') : line,
  );
};

/** Put a paper in the folder. The statute also carries the act's turn. */
const grant = (progress, id, lang) => {
  const { story } = progress;
  if (!story.granted.includes(id)) story.granted.push(id);
  // Somebody else handed over what he went to fetch. He can stop rowing.
  const out = story.errand ? errandById(story.errand.id) : null;
  if (out?.gives === id) {
    story.errand = null;
    story.errandsDone.push(out.id);
  }
  const newPapers = syncFolder(progress);
  let reveal = null;
  if (id === 'statute' && !story.tontineShown) {
    story.tontineShown = true;
    reveal = pick(STORY.tontine_reveal, lang);
  }
  progress.save();
  return { newPapers, reveal };
};

// --------------------------------------------------------------------------
// Closing a case
// --------------------------------------------------------------------------

/** The opinion line a closed case prints, in either front-end. */
export const filingLine = (filing, lang) =>
  say('filing', lang, {
    n: String(filing.number).padStart(4, '0'),
    height: filing.height ?? '—',
    operator: META.operator,
  });

/**
 * The registry's mark under a filing: an incoming number and nothing more. Whose
 * window it went through is the player's doing, once the case has ended.
 */
export const filedLine = (progress, number, lang) =>
  pick(verdictOf(progress)?.stamp ?? STORY.ui.filedBy, lang).replace(
    '{n}',
    String(number).padStart(4, '0'),
  );

/**
 * The auctioneer is found once. What lies in his file depends on what the player
 * did; that he is dead does not.
 *
 * A death lands on someone the player has met, so it waits: two wallets closed
 * and a conversation had, or all three closed for a player who never picked up
 * the telephone. It only ever happens between things, never in the middle of a
 * call, so `ask` does not check.
 */
const leveneEvent = (progress, lang) => {
  const { story } = progress;
  const act = actById(2);
  if (story.leveneFound || !actaFiled(progress, 1)) return null;
  const closed = closedIn(progress, act);
  const met = closed >= 2 && story.leveneSpoke >= 2;
  if (!met && closed < act.wallets.length) return null;
  const named = story.rejected.some(
    (entry) => entry.act === 1 && entry.employers?.includes('martillero'),
  );
  const variant = named ? 'a' : 'b';
  story.leveneFound = variant;
  progress.save();
  const filing = Object.values(story.filings).sort(
    (a, b) => a.number - b.number,
  )[0] || { number: 1, height: null };
  const fields = {
    n: String(filing.number).padStart(4, '0'),
    height: filing.height ?? '—',
    operator: META.operator,
  };
  return {
    variant,
    lines: pick(STORY.levene_found[variant], lang).map((line) =>
      fill(line, fields),
    ),
  };
};

const actaIsReady = (progress) => {
  const act = currentAct(progress);
  return Boolean(act) && closedIn(progress, act) === act.wallets.length;
};

/** The last line of the case took a number too, so later filings step over it. */
const incomingNumber = (story, filing) =>
  FIRST_INCOMING +
  filing +
  (story.verdict && filing > story.verdict.after ? 1 : 0);

/**
 * Close a case. The one way anything is marked solved.
 *
 * `filing` is the player's opinion on record: numbered in the order they signed
 * them, against the height of the chain when they did. A case closed before
 * filings existed has none, and a second close does not make one.
 */
export function closeCase(
  progress,
  caseFile,
  { height = null, lang = 'en', blind = false } = {},
) {
  syncFolder(progress);
  const first = progress.markSolved(caseFile.id);
  const { story } = progress;
  const { filings } = story;
  if (first) {
    filings[caseFile.id] = {
      number: Object.keys(filings).length + 1,
      height,
    };
    if (blind && ACTA_WALLETS.includes(caseFile.id)) story.blindCloses += 1;
    progress.save();
  }
  const act = currentAct(progress);
  const inSecond = actById(2).wallets.includes(caseFile.id);
  return {
    first,
    incoming: filings[caseFile.id]
      ? incomingNumber(story, filings[caseFile.id].number)
      : null,
    filing: filings[caseFile.id] || null,
    newPapers: first ? syncFolder(progress) : [],
    // A contract closed after the eighth case does not end the campaign again.
    campaignDone:
      CAMPAIGN_CASES.some((entry) => entry.id === caseFile.id) &&
      CAMPAIGN_CASES.every((entry) => progress.isSolved(entry.id)),
    actaReady:
      first &&
      Boolean(act) &&
      act.wallets.includes(caseFile.id) &&
      actaIsReady(progress),
    leveneCalls:
      first &&
      inSecond &&
      actaFiled(progress, 1) &&
      closedIn(progress, actById(2)) === 1 &&
      !story.leveneFound,
    event: first ? leveneEvent(progress, lang) : null,
  };
}

// --------------------------------------------------------------------------
// Favours
// --------------------------------------------------------------------------

/**
 * What the player owes the informant: her hints on these wallets, her hints on
 * the Acta, and any line they paid her to jump. Other cases' hints are not hers.
 * Favours earned elsewhere and spent on this are taken off.
 */
export const debt = (progress) =>
  Math.max(
    0,
    ACTA_WALLETS.reduce((sum, id) => sum + progress.hintsUsed(id), 0) +
      Object.values(progress.story.actaHints).reduce((sum, n) => sum + n, 0) +
      progress.story.favours -
      progress.story.repaid,
  );

/** Strike one off, if anything is owed. */
export function repay(progress) {
  if (!debt(progress)) return false;
  progress.story.repaid += 1;
  progress.save();
  return true;
}

const hintsShownIn = (progress, act) => progress.story.actaHints[act.id] || 0;

/** What the informant can still talk about: a sheet, or the accusation. */
const hintsFor = (progress) =>
  currentAct(progress) ||
  { accuse: FINALE, retiro: RETIRO }[finaleStage(progress)] ||
  null;

export const shownActaHints = (progress) => {
  const act = hintsFor(progress);
  return act ? act.hints.slice(0, hintsShownIn(progress, act)) : [];
};

/**
 * The first favour that comes due. Once, at the third: the informant takes a word
 * from each of the player's copies, and the courier or the next filed act brings
 * them back. Whichever front-end spent the favour asks here afterwards.
 */
export function debtCall(progress, { lang = 'en' } = {}) {
  const { story } = progress;
  if (story.debtCalled || debt(progress) < RULES.debt_call_at) return null;
  story.debtCalled = true;
  story.debtBorrowed = true;
  progress.save();
  return pick(STORY.debt_call, lang);
}

/** That letter, for as long as she has the words: a page may be drawn twice. */
export const debtLetter = (progress, lang) =>
  progress.story.debtBorrowed ? pick(STORY.debt_call, lang) : null;

export const moreActaHints = (progress) => {
  const act = hintsFor(progress);
  return Boolean(act) && hintsShownIn(progress, act) < act.hints.length;
};

/** The next hint on the Acta, or null when she has nothing left to say. */
export function useActaHint(progress) {
  const act = hintsFor(progress);
  if (!act) return null;
  const shown = hintsShownIn(progress, act);
  const next = act.hints[shown];
  if (!next) return null;
  progress.story.actaHints[act.id] = shown + 1;
  progress.save();
  return next;
}

// --------------------------------------------------------------------------
// The Acta
// --------------------------------------------------------------------------

const findById = (list, value, idOf) => {
  const wanted = String(value ?? '').toLowerCase();
  if (!wanted) return null;
  return (
    list.find((item) => idOf(item) === wanted) ||
    list.find((item) => idOf(item).startsWith(wanted)) ||
    null
  );
};

export const employerFor = (value) =>
  findById(CLIENTS, value, (client) => client.slug);

export const draft = (progress) => progress.story.draft;

/** The act whose rows are on the sheet: the current one, or the last one filed. */
export const sheetAct = (progress) =>
  currentAct(progress) || ACTS[ACTS.length - 1];

/** Write one row. Says which field is wrong, not whether the row is right. */
export function setRow(progress, wallet, row) {
  const id = Number(wallet);
  const act = currentAct(progress);
  if (!act?.wallets.includes(id)) {
    return { status: 'invalid', field: 'wallet' };
  }
  const employer = employerFor(row.employer);
  if (!employer) return { status: 'invalid', field: 'employer' };
  const form = findById(act.forms, row.form, (entry) => entry.id);
  if (!form) return { status: 'invalid', field: 'form' };
  // However the player found them: the book answers to all three spellings.
  const member = bookLookup(row.member ?? '')?.number;
  if (!member) return { status: 'invalid', field: 'member' };
  const year = Number(row.year);
  if (!Number.isInteger(year) || year < 1000 || year > 9999) {
    return { status: 'invalid', field: 'year' };
  }
  if (!progress.isSolved(id)) return { status: 'closed-first' };
  progress.story.draft[id] = {
    employer: employer.slug,
    form: form.id,
    member,
    year,
  };
  progress.save();
  return { status: 'saved' };
}

const digest = (salt, body) => toHex(sha256(encoder.encode(`${salt}|${body}`)));

const digestOf = (act, rows) =>
  digest(
    act.salt,
    act.wallets
      .map((id) => {
        const row = rows[id];
        return `${id}:${row.employer}:${row.form}:${row.member}:${row.year}`;
      })
      .join('|'),
  );

/**
 * The window a filing counts against: this block, or, with no chain to read,
 * the ten minutes a block would have taken. The height is the better clock
 * because moving the system date does not move it.
 */
const openWindow = (progress, height, now) => {
  const { window } = progress.story;
  const stale =
    height !== null
      ? window.key !== `h${height}`
      : window.key === null ||
        window.key.startsWith('h') ||
        now - window.at >= BLOCK_MS;
  if (stale) {
    window.key = height !== null ? `h${height}` : 't';
    window.at = now;
    window.count = 0;
  }
  return window;
};

/** One try at the registry, or null while it is shut and nobody has paid. */
const attempt = (progress, { height, now, payFavour }) => {
  const window = openWindow(progress, height, now);
  if (window.count >= RULES.attempts_per_block) {
    if (!payFavour) return null;
    progress.story.favours += 1;
  }
  return window;
};

/**
 * A rejected filing stays on file. Every employer it names hears about it, right
 * or wrong: a letter only from the wrong ones would be the oracle the batch exists
 * to deny.
 */
const recordRejection = (progress, act, lang) => {
  const { story } = progress;
  // The last sheet names no client, so nobody writes in about it.
  const employers = [
    ...new Set((act.wallets || []).map((id) => story.draft[id].employer)),
  ];
  story.rejected.push({ act: act.id, employers });
  const reactions = employers
    .filter((slug) => !story.reacted.includes(slug))
    .map((slug) => {
      story.reacted.push(slug);
      return { employer: slug, lines: pick(STORY.noise[slug], lang) };
    });
  let noiseHigh = null;
  if (story.rejected.length >= NOISE_LIMIT && !story.noiseWarned) {
    story.noiseWarned = true;
    noiseHigh = pick(STORY.noise_high, lang);
  }
  return { reactions, noiseHigh };
};

/**
 * File the Acta. Answers only yes or no, for all the rows together, and at most
 * twice a block. Past that the registry is shut until the next one, unless the
 * player spends a favour: thinking is never on a timer, guessing is.
 */
export function fileActa(
  progress,
  { height = null, now = Date.now(), payFavour = false, lang = 'en' } = {},
) {
  const { story } = progress;
  const act = currentAct(progress);
  if (!act) return { status: 'already' };
  const ready = act.wallets.every(
    (id) => progress.isSolved(id) && story.draft[id],
  );
  if (!ready) return { status: 'incomplete' };
  if (
    act.requires_paper &&
    !papers(progress).some((paper) => paper.id === act.requires_paper)
  ) {
    return { status: 'needs-statute', dead: Boolean(story.leveneFound) };
  }
  const window = attempt(progress, { height, now, payFavour });
  if (!window) return { status: 'wait' };
  if (digestOf(act, story.draft) === act.answer) {
    story.filedActs.push(act.id);
    story.debtBorrowed = false;
    if (act.id === 1) story.actTwoStart = { height, at: now };
    progress.save();
    return {
      status: 'accepted',
      act: act.id,
      newPapers: syncFolder(progress),
      event: leveneEvent(progress, lang),
      actaReady: actaIsReady(progress),
      last: !currentAct(progress),
      knewIt: act.id === 2 && story.blindCloses > 0,
    };
  }
  window.count += 1;
  const { reactions, noiseHigh } = recordRejection(progress, act, lang);
  progress.save();
  return {
    status: 'rejected',
    left: Math.max(0, RULES.attempts_per_block - window.count),
    reactions,
    noiseHigh,
  };
}

// --------------------------------------------------------------------------
// The end: a name, and what to do with it
// --------------------------------------------------------------------------

/**
 * How far the end has got: a name, then the platform at Retiro, then a decision.
 * A case decided before the fourth act was written is open again, and a name
 * that was proved stays proved.
 */
export const finaleStage = (progress) => {
  const { verdict } = progress.story;
  if (currentAct(progress)) return 'shut';
  if (!isProved(progress)) return 'accuse';
  if (!actaFiled(progress, RETIRO.id)) return 'retiro';
  if (verdictById(verdict?.id) && verdict.acts >= RETIRO.id) return 'done';
  return 'decide';
};

const verdictById = (id) =>
  FINALE.verdicts.find((entry) => entry.id === id) || null;

/** The decision in force, or null while there is none. */
const verdictOf = (progress) => verdictById(progress.story.verdict?.id);

export const VERDICTS = FINALE.verdicts;

/** Everybody the player has read of. A name nobody has seen is not on the list. */
export const suspects = (progress) => haveBeenRead(progress, FINALE.suspects);

const haveBeenRead = (progress, people) =>
  people.filter((person) =>
    person.papers.some((id) => progress.story.read.includes(id)),
  );

/** A name is a name with or without its accents: not every keyboard has them. */
const nameParts = (text) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

/** Everybody whose name has all of these words in it. */
const calledSo = (people, words) =>
  words.length
    ? people.filter((person) => {
        const parts = nameParts(person.name);
        return words.every((word) => parts.includes(word));
      })
    : [];

/**
 * Whom a player means: an id, or any part of the name as it is printed. Two of
 * them share a surname, and a guess would stay on file, so then it is `which`.
 */
const personIn = (people, who) => {
  const byId = people.find((entry) => entry.id === who);
  if (byId) return { person: byId };
  const found = calledSo(people, nameParts(who));
  return found.length > 1
    ? { which: found.map((person) => person.name) }
    : { person: found[0] ?? null };
};

/**
 * The same out of a typed line, where a name may be one word or two and the rest
 * of the line follows it. `{ id, used }`, or `{ names }` when it could be several,
 * or null. An id is not enough here: `ferro` is an id and also two people.
 */
export function whoIs(people, words) {
  let used = 0;
  let found = [];
  for (let n = 1; n <= words.length; n += 1) {
    const next = calledSo(people, nameParts(words.slice(0, n).join(' ')));
    if (!next.length) break;
    used = n;
    found = next;
  }
  if (found.length > 1) return { names: found.map((person) => person.name) };
  if (found.length) return { id: found[0].id, used };
  const byId = people.find((entry) => entry.id === words[0]?.toLowerCase());
  return byId ? { id: byId.id, used: 1 } : null;
}

/** A paper by the number it has in the folder, or by its id. */
const inFolder = (progress, reference) => {
  const folder = papers(progress);
  const wanted = String(reference ?? '').trim();
  return (
    (/^\d+$/.test(wanted)
      ? folder[Number(wanted) - 1]
      : folder.find((entry) => entry.id === wanted)) || null
  );
};

/**
 * Accuse somebody: who, proved by which sheet, for which line of the book. Judged
 * whole, like the Acta. A wrong name can be taken back; it cannot be unfiled.
 */
export function accuse(
  progress,
  { who, paper, line } = {},
  { lang = 'en' } = {},
) {
  const stage = finaleStage(progress);
  if (stage === 'shut') return { status: 'closed' };
  if (stage !== 'accuse') return { status: 'already' };
  const { person: suspect, which } = personIn(suspects(progress), who);
  if (which) return { status: 'which', names: which };
  if (!suspect) return { status: 'invalid', field: 'who' };
  const sheet = inFolder(progress, paper);
  if (!sheet) return { status: 'invalid', field: 'paper' };
  const member = bookLookup(line ?? '')?.number;
  if (!member) return { status: 'invalid', field: 'line' };
  const { story } = progress;
  const said = `${suspect.id}:${sheet.id}:${member}`;
  if (digest(FINALE.salt, said) !== FINALE.answer) {
    if (!story.accused.includes(suspect.id)) story.accused.push(suspect.id);
    progress.save();
    return { status: 'rejected', who: suspect.name };
  }
  story.proved = ACTS.length;
  progress.save();
  return {
    status: 'accepted',
    lines: pick(FINALE.accepted, lang),
    newPapers: syncFolder(progress),
  };
}

// --------------------------------------------------------------------------
// The fourth act: whoever sat here before you
// --------------------------------------------------------------------------

/** Her brother's block. Whoever signed after it was not on that platform. */
const RETIRO_HEIGHT = STORY.anchors.w6_native.height;

/**
 * The player's own first filing, held up against the block of the platform. It is
 * a different number in every save, which is what makes it worth anything. Cases
 * closed with no chain to read carry no height, and then a date has to do.
 */
const showAlibi = (progress, { height, now, lang }) => {
  const { story } = progress;
  const own = Object.values(story.filings)
    .sort((a, b) => a.number - b.number)
    .find((filing) => Number.isInteger(filing.height));
  const block = own?.height ?? height;
  story.alibi = true;
  progress.save();
  const shown = { block, date: new Date(now).toISOString().slice(0, 10) };
  return {
    status: 'answer',
    lines: alibiLines(shown, lang),
    alibi: shown,
    newPapers: syncFolder(progress),
    reveal: null,
    word: null,
  };
};

/** The scene again, from what was shown: a conversation is read in any language. */
export const alibiLines = ({ block, date }, lang) =>
  pick(RETIRO.alibi[block === null ? 'dated' : 'block'], lang).map((line) =>
    fill(line, { height: block, retiro: RETIRO_HEIGHT, date }),
  );

/** What a player holds up to be believed, where a paper number would go. */
export const ALIBI = 'filing';

/** Whether this witness is still waiting for it. */
export const alibiWanted = (progress, who) =>
  Boolean(STORY.witnesses[String(who).toLowerCase()]?.wants_alibi) &&
  isProved(progress) &&
  !progress.story.alibi;

/**
 * The journal of the operator who had this number before, or null while nobody
 * has a reason to look. It is not the player's, so nothing here can purge it.
 * Whoever stays at the desk, or walks away from it, is the last entry.
 */
export function predecessorLog(progress, lang) {
  if (!isProved(progress) || !progress.story.alibi) return null;
  const entries = RETIRO.log.map((entry) => ({
    height: entry.height,
    text: pick(entry.text, lang),
  }));
  const { verdict } = progress.story;
  const mine = RETIRO.own_entry[verdict?.id];
  if (finaleStage(progress) === 'done' && mine) {
    const last = Object.values(progress.story.filings).reduce(
      (top, filing) => Math.max(top, filing.height ?? 0),
      0,
    );
    entries.push({ height: last || null, text: pick(mine, lang) });
  }
  return entries;
}

/** Whether she has said where the last page is. */
export const passphraseWanted = (progress) =>
  progress.story.arrived.includes('nora-page');

/**
 * Compare a wallet with the seal the terminal has printed since the first line of
 * the first session. There is no answer stored to check against: a passphrase is
 * never wrong, it only opens somebody else's empty wallet.
 */
export function openNinth(progress, wallet) {
  if (wallet.fingerprint !== META.seal) return null;
  const first = !progress.story.ninth;
  progress.story.ninth = true;
  progress.save();
  return { first, newPapers: syncFolder(progress) };
}

export const RETIRO_ROWS = RETIRO.rows;
export const RETIRO_MOVEMENTS = RETIRO.movements;

/** Everybody read of so far, the platform included. */
export const retiroPeople = (progress) =>
  haveBeenRead(progress, [...FINALE.suspects, ...RETIRO.people]);

export const retiroDraft = (progress) => progress.story.retiro;

/** Write one row of the last sheet: who, by which paper, on which movement. */
export function setRetiroRow(progress, reference, { who, paper, movement }) {
  const wanted = String(reference ?? '')
    .trim()
    .toLowerCase();
  const row = RETIRO.rows.find(
    (entry, i) => entry.id === wanted || String(i + 1) === wanted,
  );
  if (!row) return { status: 'invalid', field: 'row' };
  const { person, which } = personIn(retiroPeople(progress), who);
  if (which) return { status: 'which', names: which };
  if (!person) return { status: 'invalid', field: 'who' };
  const sheet = inFolder(progress, paper);
  if (!sheet) return { status: 'invalid', field: 'paper' };
  const at = Number(movement);
  if (!Number.isInteger(at) || at < 1 || at > RETIRO.movements) {
    return { status: 'invalid', field: 'movement' };
  }
  progress.story.retiro[row.id] = {
    who: person.id,
    paper: sheet.id,
    movement: at,
  };
  progress.save();
  return { status: 'saved', row: row.id };
}

/** File it: three rows judged together, under the rules of every other Acta. */
export function fileRetiro(
  progress,
  { height = null, now = Date.now(), payFavour = false, lang = 'en' } = {},
) {
  const { story } = progress;
  if (actaFiled(progress, RETIRO.id)) return { status: 'already' };
  if (finaleStage(progress) !== 'retiro') return { status: 'closed' };
  if (!RETIRO.rows.every(({ id }) => story.retiro[id])) {
    return { status: 'incomplete' };
  }
  const window = attempt(progress, { height, now, payFavour });
  if (!window) return { status: 'wait' };
  const told = RETIRO.rows
    .map(({ id }) => {
      const row = story.retiro[id];
      return `${id}:${row.who}:${row.paper}:${row.movement}`;
    })
    .join('|');
  if (digest(RETIRO.salt, told) !== RETIRO.answer) {
    window.count += 1;
    const { reactions, noiseHigh } = recordRejection(progress, RETIRO, lang);
    progress.save();
    return {
      status: 'rejected',
      left: Math.max(0, RULES.attempts_per_block - window.count),
      reactions,
      noiseHigh,
      // Whether somebody who was there has not been read about yet.
      unnamed:
        haveBeenRead(progress, RETIRO.people).length < RETIRO.people.length,
    };
  }
  story.filedActs.push(RETIRO.id);
  story.debtBorrowed = false;
  progress.save();
  return {
    status: 'accepted',
    lines: pick(RETIRO.accepted, lang),
    newPapers: syncFolder(progress),
  };
}

// --------------------------------------------------------------------------
// The end
// --------------------------------------------------------------------------

/**
 * The end as it was decided, to be read again: the scene, whoever was accused for
 * nothing, and the line the case closes on.
 */
export function ending(progress, lang) {
  const verdict = verdictOf(progress);
  if (!verdict) return null;
  const { after } = progress.story.verdict;
  const wronged = FINALE.suspects.filter((suspect) =>
    progress.story.accused.includes(suspect.id),
  );
  return {
    id: verdict.id,
    label: pick(verdict.label, lang),
    lines: [
      ...pick(verdict.scene, lang),
      ...wronged.flatMap((suspect, i) => [
        ...(i ? [] : ['', pick(FINALE.on_file, lang)]),
        ...pick(suspect.remembers, lang),
      ]),
      '',
      ...pick(verdict.last, lang),
      filedLine(progress, FIRST_INCOMING + after + 1, lang),
    ],
  };
}

/** Decide what happens to it. Once: the desk takes one answer. */
export function decide(progress, id, { lang = 'en' } = {}) {
  const stage = finaleStage(progress);
  if (stage === 'done') return { status: 'already' };
  if (stage !== 'decide') return { status: 'closed' };
  const verdict = verdictById(String(id ?? '').toLowerCase());
  if (!verdict) return { status: 'unknown' };
  const { story } = progress;
  story.verdict = {
    id: verdict.id,
    acts: RETIRO.id,
    // An earlier decision keeps the number it was filed under.
    after: story.verdict?.after ?? Object.keys(story.filings).length,
  };
  progress.save();
  return { status: 'decided', ...ending(progress, lang) };
}

// --------------------------------------------------------------------------
// Witnesses
// --------------------------------------------------------------------------

/** Who can be asked: everybody the story has, or only who has turned up. */
export const witnessIds = (progress = null) =>
  Object.keys(STORY.witnesses).filter(
    (id) => !progress || isOpen(progress, STORY.witnesses[id]),
  );

/** What a witness will talk about at this point of the story. */
export const topicsOf = (progress, who) => {
  const open = (STORY.witnesses[who]?.topics || []).filter((topic) =>
    isOpen(progress, topic),
  );
  // What they have only just agreed to talk about comes before the old answer.
  const rank = (topic) =>
    isLast(topic) ? 2 : Number(Boolean(topic.after_act || topic.after_paper));
  return open.sort((a, b) => rank(b) - rank(a));
};

const secondActOpen = (progress) => actaFiled(progress, 1);

/**
 * What a witness says once the case is decided. Everybody has heard: they bring
 * it up first, and whoever the ending silenced says nothing else after it.
 */
const afterwards = (progress, key, lang) => {
  // An ending from before the last sheet was written is not one yet.
  const verdict = finaleStage(progress) === 'done' && verdictOf(progress);
  const last = verdict && STORY.witnesses[key].after_end?.[verdict.id];
  const { story } = progress;
  if (!last || (!last.shut && story.endHeard.includes(key))) return null;
  if (!story.endHeard.includes(key)) {
    story.endHeard.push(key);
    progress.save();
  }
  return { status: 'answer', lines: pick(last.text, lang) };
};

const rotated = (progress, list, lang) => {
  const entry = list[progress.story.askCount % list.length];
  progress.story.askCount += 1;
  progress.save();
  return pick(entry, lang);
};

/** What a witness's `gives` hands over: a paper, or a new word to ask about. */
const handOver = (progress, gives, lang) => {
  if (!gives) return { newPapers: [], reveal: null, word: null };
  if (paperById(gives)) {
    return { ...grant(progress, gives, lang), word: null };
  }
  return { newPapers: [], reveal: null, word: gives };
};

const witnessFor = (progress, who, lang) => {
  if (!secondActOpen(progress)) return { failed: { status: 'closed' } };
  const key = String(who ?? '').toLowerCase();
  const witness = STORY.witnesses[key];
  if (!witness || !isOpen(progress, witness))
    return { failed: { status: 'unknown' } };
  if (witness.after_death && progress.story.leveneFound) {
    return {
      failed: {
        status: 'dead',
        lines: rotated(progress, witness.after_death, lang),
      },
    };
  }
  const failed = afterwards(progress, key, lang);
  return failed ? { failed } : { witness };
};

/**
 * Whether two words are one word in different clothes. Russian bends its nouns,
 * and a witness who answers `откачка` but not `откачке` is only being obtuse.
 */
const sameWord = (a, b) => {
  let common = 0;
  while (common < a.length && a[common] === b[common]) common += 1;
  return common >= Math.max(4, Math.min(a.length, b.length) - 2);
};

/** Ask a witness about a word the player has found. */
export function ask(progress, who, word, { lang = 'en' } = {}) {
  const { witness, failed } = witnessFor(progress, who, lang);
  if (failed) return failed;
  const text = String(word ?? '')
    .trim()
    .toLowerCase();
  if (!text) return { status: 'intro', lines: pick(witness.intro, lang) };
  const key = String(who).toLowerCase();
  if (key === 'levene') {
    progress.story.leveneSpoke += 1;
    progress.save();
  }
  if (witness.wants_alibi && !progress.story.alibi) {
    return { status: 'fallback', lines: pick(witness.before_alibi, lang) };
  }
  const has = (matches) => (entry) =>
    entry.keys.some((candidate) => matches(candidate.toLowerCase(), text));
  const topics = topicsOf(progress, key);
  const topic =
    topics.find(has((candidate, word) => candidate === word)) ||
    topics.find(has(sameWord));
  if (!topic) {
    return {
      status: 'fallback',
      lines: rotated(progress, witness.fallback, lang),
    };
  }
  const later = progress.story.leveneFound && topic.after_found;
  return {
    status: 'answer',
    lines: pick(later ? topic.after_found : topic.text, lang),
    ...handOver(progress, topic.gives, lang),
  };
}

/**
 * Show a witness a paper from the folder, by its number there or its id. One of
 * them wants to see something else first: the player's own first filing.
 */
export function cite(
  progress,
  who,
  reference,
  { lang = 'en', height = null, now = Date.now() } = {},
) {
  const { witness, failed } = witnessFor(progress, who, lang);
  if (failed) return failed;
  if (
    witness.wants_alibi &&
    String(reference ?? '')
      .trim()
      .toLowerCase() === ALIBI
  ) {
    return showAlibi(progress, { height, now, lang });
  }
  if (witness.wants_alibi && !progress.story.alibi) {
    return { status: 'nudge', lines: pick(witness.before_alibi, lang) };
  }
  const paper = inFolder(progress, reference);
  if (!String(reference ?? '').trim())
    return { status: 'nudge', lines: pick(witness.cite_nudge, lang) };
  if (!paper) return { status: 'no-paper' };
  const key = String(who).toLowerCase();
  const nudge = pick(witness.cite_nudge, lang);
  const hit = STORY.cites.find(
    (entry) => entry.witness === key && entry.paper === paper.id,
  );
  if (!hit) {
    return { status: 'nothing', name: pick(witness.name, lang), lines: nudge };
  }
  return {
    status: 'answer',
    lines: pick(hit.text, lang),
    ...handOver(progress, hit.gives, lang),
  };
}

// --------------------------------------------------------------------------
// Errands
// --------------------------------------------------------------------------

export const errandById = (id) =>
  STORY.errands.find((entry) => entry.id === id) || null;

/** The errands there are to run at this point of the story. */
export const errandsFor = (progress) =>
  STORY.errands.filter((errand) => isOpen(progress, errand));

/**
 * Blocks until the water reaches a district, or null where it never will. The
 * clock runs from the start of the act, and every rushed errand moves it on: a
 * favour opens a sluice to let the boat through, and the water goes downstream.
 */
export const floodLeft = (
  progress,
  errand,
  { height = null, now = Date.now() } = {},
) => {
  if (errand.closes_after === null) return null;
  const { actTwoStart: start, floodAdvance } = progress.story;
  if (!start) return errand.closes_after - floodAdvance;
  const elapsed =
    height !== null && start.height !== null
      ? height - start.height
      : Math.floor((now - start.at) / BLOCK_MS);
  return errand.closes_after - elapsed - floodAdvance;
};

const flooded = (progress, errand, height, now) => {
  const left = floodLeft(progress, errand, { height, now });
  return left !== null && left <= 0;
};

/** Where one errand stands, for a list of them. */
export const errandStatus = (
  progress,
  errand,
  { height = null, now = Date.now() } = {},
) => {
  const { story } = progress;
  if (story.errandsDone.includes(errand.id)) return 'done';
  if (story.granted.includes(errand.gives)) return 'done';
  if (story.errand?.id === errand.id) return 'out';
  if (flooded(progress, errand, height, now)) return 'flooded';
  return 'open';
};

/** The errand under way, with its label. */
export const errandOut = (progress) =>
  progress.story.errand ? errandById(progress.story.errand.id) : null;

/** Send Lalo. One errand at a time; he has the one bicycle. */
export function sendErrand(
  progress,
  id,
  { height = null, now = Date.now(), lang = 'en' } = {},
) {
  if (!secondActOpen(progress)) return { status: 'closed' };
  const errand = errandById(String(id ?? '').toLowerCase());
  if (!errand || !isOpen(progress, errand)) return { status: 'unknown' };
  const { story } = progress;
  if (story.errand) return { status: 'busy', errand: errandOut(progress) };
  if (
    story.errandsDone.includes(errand.id) ||
    story.granted.includes(errand.gives)
  ) {
    return { status: 'done', errand };
  }
  if (!story.actTwoStart) story.actTwoStart = { height, at: now };
  if (flooded(progress, errand, height, now)) {
    return { status: 'flooded', errand };
  }
  story.errand = {
    id: errand.id,
    height: height === null ? null : height + errand.blocks,
    at: now + errand.blocks * BLOCK_MS,
  };
  progress.save();
  return { status: 'sent', errand, lines: pick(errand.lalo_out, lang) };
}

const bringBack = (progress, lang) => {
  const { story } = progress;
  const errand = errandOut(progress);
  story.errand = null;
  story.errandsDone.push(errand.id);
  // He brings clean copies with him; that is what the warning promised.
  story.cleanAt = story.rejected.length;
  story.debtBorrowed = false;
  const later = story.leveneFound && errand.lalo_back_after_found;
  const handed = grant(progress, errand.gives, lang);
  return {
    id: errand.id,
    lines: pick(later ? errand.lalo_back_after_found : errand.lalo_back, lang),
    ...handed,
    event: leveneEvent(progress, lang),
  };
};

/** Lalo, if his blocks are up. Blocks keep passing while nobody is looking. */
export function collectErrand(
  progress,
  { height = null, now = Date.now(), lang = 'en' } = {},
) {
  const { errand } = progress.story;
  if (!errand) return null;
  const due =
    height !== null && errand.height !== null
      ? height >= errand.height
      : now >= errand.at;
  return due ? bringBack(progress, lang) : null;
}

/** Bring him home `blocks` sooner. No sluice is opened, so no water rises. */
export function hurryErrand(progress, blocks) {
  const { errand } = progress.story;
  if (!errand) return false;
  if (errand.height !== null) errand.height -= blocks;
  errand.at -= blocks * BLOCK_MS;
  progress.save();
  return true;
}

/** Bring him back now, for a favour. */
export function collectNow(progress, { lang = 'en' } = {}) {
  if (!progress.story.errand) return { status: 'idle' };
  progress.story.favours += 1;
  progress.story.floodAdvance += RULES.rush_blocks;
  return { status: 'back', rushed: true, ...bringBack(progress, lang) };
}

// --------------------------------------------------------------------------
// Notes
// --------------------------------------------------------------------------

export const notes = (progress) => [...progress.story.notes];

/** Keep a line. Answers how many there are, or null for an empty one. */
export function addNote(progress, text) {
  const line = String(text ?? '').trim();
  if (!line) return null;
  progress.story.notes.push(line.slice(0, 280));
  progress.save();
  return progress.story.notes.length;
}
