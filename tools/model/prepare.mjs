// Turns phrases.tsv into the questions the app itself would put to the model.
//
// What spelling settles never reaches the model, here as in the app: those rows
// carry their answer already. The player is one who has found every sheet, so
// the lists are as long as they ever get.

import { readFileSync } from 'node:fs';

const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, String(value)),
  removeItem: (key) => storage.delete(key),
};
const { Play } = await import('../../macos/EnigmaTerminal/Bridge/play.js');
const { DOOR, EMPLOYERS, FORMS, tacticOf, TRAINEE } = await import(
  '../../macos/EnigmaTerminal/Bridge/scenes.js'
);
const { CAMPAIGN_CASES, pick, ProgressStore } = await import(
  '../../docs/js/core.js'
);
const story = await import('../../docs/js/story.js');

const progress = new ProgressStore();
for (const entry of CAMPAIGN_CASES) progress.markSolved(entry.id);
progress.story.filedActs.push(1, 2);
progress.story.granted.push(...story.STORY.papers.map((paper) => paper.id));
const play = new Play(progress);
for (const sheet of story.papers(progress)) play.paper(sheet.id, 'en');

const about = (record) =>
  Object.entries(record).map(([id, value]) => ({
    id,
    about: typeof value === 'string' ? value : value.about,
  }));
const allForms = story.STORY.acts.flatMap((act) => act.forms);
/** Which of the witness's topics a word opens; null for none. */
const topic = (who, word) => {
  const { topics } = story.STORY.witnesses[who];
  const answer = story.ask(progress, who, word, { lang: 'en' });
  if (answer.status !== 'answer') return null;
  const at = topics.findIndex(
    (entry) => pick(entry.text, 'en').join() === answer.lines.join(),
  );
  return at < 0 ? null : at;
};

const out = [];
const add = (row) => out.push({ settled: null, choices: [], ...row });
const lines = readFileSync(new URL('phrases.tsv', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line && !line.startsWith('#'));
for (const line of lines) {
  const [job, who, expected, ...texts] = line.split('\t');
  ['en', 'es', 'it'].forEach((lang, i) => {
    const text = texts[i];
    if (job === 'topic') {
      const heard = play.hear(who, text, lang);
      const wants = expected
        .split('/')
        .map((key) => (key === 'none' ? null : topic(who, key)));
      const right = (word) => wants.includes(topic(who, word));
      add({
        job,
        lang,
        text,
        fallback: heard.word,
        settled: heard.kind === 'choose' ? null : heard.word || heard.kind,
        choices: heard.choices.map(({ word, about }) => ({ id: word, about })),
        accept: [
          ...new Set(
            [heard.word, ...heard.choices.map((c) => c.word)].filter(
              (word) => word && right(word),
            ),
          ),
          ...(wants.includes(null) ? ['none'] : []),
        ],
      });
    } else if (job === 'acta') {
      const [employer, form] = expected.split('/');
      const [row] = play.finding(text, lang, {
        wallets: [],
        opened: [],
        forms: allForms.map((entry) => ({
          id: entry.id,
          label: pick(entry.label, lang),
        })),
      });
      for (const [field, want, record] of [
        ['employer', employer, EMPLOYERS],
        ['form', form, FORMS],
      ])
        add({
          job: field,
          lang,
          text,
          settled: row[field] || null,
          choices: about(record),
          accept: want.split('|'),
        });
    } else {
      add({
        job,
        lang,
        text,
        settled: job === 'tactic' ? tacticOf(text) : null,
        choices: about(job === 'tactic' ? DOOR.tactics : TRAINEE.kinds),
        accept: expected.split('/'),
      });
    }
  });
}
console.log(JSON.stringify(out));
