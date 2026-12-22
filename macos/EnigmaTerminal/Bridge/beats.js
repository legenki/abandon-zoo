// One block, one beat.
//
// The Mac app paces the city by the chain: each new block lets exactly one
// thing reach the player. What is waiting is kept in a queue and the most
// important goes first — the story, then an errand coming home, then a client,
// then the noise of the city. After an absence the blocks have piled up, so the
// first poll hands over a short digest instead: three beats at the most.
//
// Beats are stored by reference (who, which line), never as text, so a player
// who changes language reads yesterday's messages in the new one.

export const PRIORITY = ['story', 'errand', 'client', 'city'];
export const DIGEST_LIMIT = 3;
const FEED_LIMIT = 40;

const rank = (kind) => {
  const at = PRIORITY.indexOf(kind);
  return at < 0 ? PRIORITY.length : at;
};

export const emptyBeats = () => ({
  height: null,
  serial: 0,
  queue: [],
  feed: [],
  city: 0,
});

/** The newest of each piece of noise: a chat where a line is said once. */
const unrepeated = (feed) =>
  feed.filter(
    (item, i) =>
      item.kind !== 'city' ||
      feed.findIndex((other) => other.key === item.key) === i,
  );

/** A hand-edited save is a fresh one, as everywhere else in the game. */
export function readBeats(value) {
  const base = emptyBeats();
  if (!value || typeof value !== 'object') return base;
  const list = (items) =>
    Array.isArray(items)
      ? items.filter((item) => item && typeof item.key === 'string')
      : [];
  return {
    height: Number.isInteger(value.height) ? value.height : null,
    serial: Number.isInteger(value.serial) ? value.serial : 0,
    queue: list(value.queue),
    feed: unrepeated(list(value.feed)),
    city: Number.isInteger(value.city) ? value.city : 0,
  };
}

/** Put a beat in line. The same beat never waits twice. */
export function enqueue(state, beat) {
  if (state.queue.some((item) => item.key === beat.key)) return false;
  state.queue.push(beat);
  return true;
}

/** Show a beat now: at the top of the feed, numbered, unread unless told. */
export function deliver(state, beat, { height = null, read = false } = {}) {
  state.serial += 1;
  const shown = { ...beat, id: state.serial, height, read };
  state.feed.unshift(shown);
  state.feed.length = Math.min(state.feed.length, FEED_LIMIT);
  return shown;
}

/** Take the most important beat; the oldest of equals. */
function next(state) {
  let best = -1;
  state.queue.forEach((item, i) => {
    if (best < 0 || rank(item.kind) < rank(state.queue[best].kind)) best = i;
  });
  return best < 0 ? null : state.queue.splice(best, 1)[0];
}

/**
 * The chain stands at `height`. Answers what reaches the player.
 *
 * `errand()` brings the courier home if his blocks are up and answers the beat
 * he already delivered, or null. `city(n)` answers the n-th line of city noise.
 * The very first height only sets the clock: nothing happened "while you were
 * away" to somebody who has just arrived.
 */
export function onBlock(state, height, { errand, city }) {
  if (state.height === null) {
    state.height = height;
    return { beats: [], missed: 0 };
  }
  const missed = height - state.height;
  if (missed <= 0) return { beats: [], missed: 0 };
  state.height = height;
  const beats = [];
  const room = Math.min(missed, DIGEST_LIMIT);
  let quiet = false;
  while (beats.length < room && !quiet) {
    const story = state.queue.some((item) => item.kind === 'story');
    const home = story ? null : errand();
    if (home) {
      beats.push(home);
      continue;
    }
    const waiting = next(state);
    if (waiting) {
      beats.push(deliver(state, waiting, { height }));
      continue;
    }
    // Noise fills a silence once. Three rumours in a row are not a digest.
    const noise = city(state.city);
    if (noise) {
      state.city += 1;
      beats.push(deliver(state, noise, { height }));
    }
    quiet = true;
  }
  return { beats, missed };
}

export const unread = (state, who = null) =>
  state.feed.filter((item) => !item.read && (!who || item.who === who)).length;

export function markRead(state, who = null) {
  let changed = false;
  for (const item of state.feed) {
    if (!item.read && (!who || item.who === who)) {
      item.read = true;
      changed = true;
    }
  }
  return changed;
}
