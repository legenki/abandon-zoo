// The way in, on the page: the film and the training folder in one dialog, and
// the pencil marks that stand in the margin of the pages themselves.
//
// What is said and when is onboarding.js's. This draws it.

import { LANG_ENDONYMS, LANG_NAMES, LANGS } from '../core.js';
import { Training, words } from '../onboarding.js';
import { el, replace } from './dom.js';
import { drawFrame } from './film.js';

const still = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A note in the margin, with a way to be rid of it. */
export const pencilMark = (mark, lang, { onDone, onGo }) =>
  el(
    'aside',
    { class: 'pencil', role: 'note' },
    el('p', { text: mark.text }),
    mark.go
      ? el('button', {
          class: 'pencil__done',
          type: 'button',
          text: words(lang).show,
          onClick: onGo,
        })
      : null,
    el('button', {
      class: 'pencil__done',
      type: 'button',
      text: words(lang).gotIt,
      onClick: onDone,
    }),
  );

export class Guide {
  /**
   * @param {object} spec
   * @param {Onboarding} spec.onboarding
   * @param {string} spec.lang
   * @param {() => boolean} spec.firstOpen  is there a first case to go to
   * @param {(toCase: boolean) => void} spec.onLeave  where a newcomer goes next
   * @param {(code: string) => void} spec.onLang
   */
  constructor({ onboarding, lang, firstOpen, onLeave, onLang }) {
    this.onboarding = onboarding;
    this.lang = lang;
    this.firstOpen = firstOpen;
    this.onLeave = onLeave;
    this.onLang = onLang;
    this.mode = null;
    this.frame = 0;
    this.second = 0;
    this.arriving = false;
    this.training = null;
    this.tick = this.tick.bind(this);
    this.body = el('div', { class: 'guide__body' });
    this.dialog = el('dialog', { class: 'guide' }, this.body);
    // The page listens for digits and arrows; none of these are for it.
    this.dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      // In the list of languages the arrows are the list's.
      if (this.mode !== 'film' || event.target.localName === 'select') return;
      if (event.key === 'ArrowRight') this.step(1);
      if (event.key === 'ArrowLeft') this.step(-1);
      if (event.key === 'Enter' && event.target === this.ui.say) {
        event.preventDefault();
        this.ui.next.click();
      }
    });
    this.dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.leave(false);
    });
    this.resized = () => {
      if (this.mode === 'film') this.draw();
    };
    document.body.append(this.dialog);
  }

  setLang(lang) {
    this.lang = lang;
    if (this.mode === 'film') {
      this.paintFilm();
      this.draw();
    }
    if (this.mode === 'training') this.paintTraining();
  }

  open(mode) {
    this.mode = mode;
    this.dialog.classList.toggle('is-film', mode === 'film');
    if (this.dialog.open) return;
    this.dialog.showModal();
    window.addEventListener('resize', this.resized);
  }

  /** Close, and send a newcomer on to where the game begins. */
  leave(toCase) {
    const wasArriving = this.arriving;
    if (this.mode === 'film') this.onboarding.filmDone();
    this.mode = null;
    this.arriving = false;
    window.removeEventListener('resize', this.resized);
    this.dialog.close();
    replace(this.body);
    if (wasArriving || toCase) this.onLeave(toCase);
  }

  // ---- the film -------------------------------------------------------------

  /** `arriving` is the first time; later it is only being watched again. */
  openFilm({ arriving = false } = {}) {
    this.arriving = arriving;
    this.frame = 0;
    this.open('film');
    this.buildFilm();
    this.paintFilm();
    // On the words, not the button: a ring there would be the first thing seen.
    this.ui.say.focus();
    this.play();
  }

  /** Draw the frame as it goes; then it stays, and waits for the player. */
  play() {
    cancelAnimationFrame(this.ticking);
    this.second = still() ? this.film.frames[this.frame].seconds : 0;
    this.last = null;
    this.draw();
    if (!still()) this.ticking = requestAnimationFrame(this.tick);
  }

  tick(now) {
    if (this.mode !== 'film') return;
    // A tab left in the background comes back where it was, not at the end.
    const passed = this.last ? Math.min(0.25, (now - this.last) / 1000) : 0;
    this.last = now;
    const { seconds } = this.film.frames[this.frame];
    this.second = Math.min(seconds, this.second + passed);
    this.draw();
    if (this.second < seconds) this.ticking = requestAnimationFrame(this.tick);
  }

  step(by) {
    const to = this.frame + by;
    if (to < 0 || to >= this.film.frames.length) return;
    this.frame = to;
    this.paintFilm();
    this.play();
  }

  draw() {
    drawFrame(
      this.ui.stage,
      this.film,
      this.film.frames[this.frame],
      this.second,
    );
  }

  /** Put up once: only what is said changes, so nothing moves under a hand. */
  buildFilm() {
    const quiet = (act, onClick) =>
      el('button', {
        class: 'film__quiet',
        type: 'button',
        dataset: { act },
        onClick,
      });
    const ui = {
      steps: el('div', { class: 'film__steps', 'aria-hidden': 'true' }),
      count: el('span', {}),
      say: el('div', {
        class: 'film__say',
        tabindex: '-1',
        'aria-live': 'polite',
      }),
      title: el('h2', { class: 'film__title' }),
      caption: el('p', { class: 'film__caption' }),
      next: el('button', {
        class: 'btn btn--primary film__next',
        type: 'button',
        onClick: () => (this.lastFrame() ? this.openTraining() : this.step(1)),
      }),
      back: quiet('back', () => this.step(-1)),
      skip: quiet('skip', () =>
        this.leave(this.lastFrame() && this.firstOpen()),
      ),
      stage: el('canvas', { class: 'film__stage', 'aria-hidden': 'true' }),
      langs: el('div', { class: 'film__langs' }),
    };
    ui.say.append(ui.title, ui.caption);
    this.ui = ui;
    replace(
      this.body,
      el(
        'div',
        { class: 'film' },
        el(
          'div',
          { class: 'film__text' },
          el('div', { class: 'film__count' }, ui.steps, ui.count),
          ui.say,
          ui.next,
          el('div', { class: 'film__row' }, ui.back, ui.skip),
        ),
        el('div', { class: 'film__panel' }, ui.stage, ui.langs),
      ),
    );
  }

  lastFrame() {
    return this.frame === this.film.frames.length - 1;
  }

  paintFilm() {
    const { ui } = this;
    const say = words(this.lang);
    this.film = this.onboarding.film(this.lang, 'web');
    const { frames } = this.film;
    const frame = frames[this.frame];
    const last = this.lastFrame();
    this.dialog.setAttribute('aria-label', say.howTo);
    replace(
      ui.steps,
      ...frames.map((_, i) =>
        el('span', { class: i <= this.frame ? 'is-past' : '' }),
      ),
    );
    ui.count.textContent = `${this.frame + 1} ${say.of} ${frames.length}`;
    ui.title.textContent = frame.title;
    ui.caption.textContent = frame.caption;
    ui.next.textContent = last ? say.tryIt : say.next;
    ui.next.dataset.act = last ? 'try' : 'next';
    ui.back.textContent = say.back;
    ui.skip.textContent = !last
      ? say.skip
      : this.firstOpen()
        ? say.toCase
        : say.close;
    if (!this.frame && document.activeElement === ui.back) ui.next.focus();
    ui.back.hidden = !this.frame;
    const chosen = ui.langs.contains(document.activeElement);
    replace(ui.langs, this.langs());
    if (chosen) ui.langs.querySelector('select').focus();
  }

  /** The dialog covers the page's own switch, so it carries one. */
  langs() {
    const select = el(
      'select',
      {
        class: 'guide__lang',
        'aria-label': words(this.lang).lang,
        onChange: () => this.onLang(select.value),
      },
      ...LANGS.map((code) =>
        el('option', {
          value: code,
          title: LANG_ENDONYMS[code],
          text: LANG_NAMES[code],
        }),
      ),
    );
    select.value = this.lang;
    return select;
  }

  // ---- the training folder --------------------------------------------------

  openTraining() {
    if (this.mode === 'film') this.onboarding.filmDone();
    this.training = new Training();
    this.open('training');
    this.paintTraining();
  }

  act(action, value) {
    this.training.do(action, value);
    if (this.training.step === 'done') this.onboarding.trained();
    this.paintTraining();
  }

  paintTraining() {
    const say = words(this.lang);
    const now = this.training.view(this.lang);
    this.dialog.setAttribute('aria-label', say.training);
    const typed = this.body.querySelector('.guide__input')?.value || '';
    const said = this.body.querySelector('.pencil--said')?.textContent;
    replace(
      this.body,
      el(
        'div',
        { class: 'guide__top' },
        el('strong', { text: say.training }),
        el(
          'div',
          { class: 'guide__steps', 'aria-hidden': 'true' },
          ...Array.from({ length: now.total }, (_, i) =>
            el('span', {
              class: `guide__step ${i < now.index ? 'is-past' : ''}`,
            }),
          ),
        ),
        this.langs(),
        el('button', {
          class: 'win__collapse',
          type: 'button',
          title: say.close,
          'aria-label': say.close,
          text: '×',
          onClick: () => this.leave(false),
        }),
      ),
      el(
        'div',
        { class: 'train' },
        el(
          'div',
          { class: 'train__desk' },
          ...now.wallets.map((wallet) => this.wallet(wallet, now)),
          now.paper ? this.paper(now) : null,
        ),
        el(
          'div',
          { class: 'train__hand' },
          el('p', {
            class: `pencil pencil--said ${said === now.pencil ? 'is-same' : ''}`,
            tabindex: '-1',
            text: now.pencil,
          }),
          this.control(now, say),
          el(
            'div',
            { 'aria-live': 'polite' },
            now.reply
              ? el('p', {
                  class: `train__reply is-${now.reply.kind}`,
                  text: now.reply.text,
                })
              : null,
          ),
        ),
      ),
    );
    const input = this.body.querySelector('.guide__input');
    if (input && now.reply && now.reply.kind !== 'ok') {
      input.value = typed;
      input.select();
    }
    // Never on the first of several answers: a ring there reads as a hint.
    (input || this.body.querySelector('.pencil--said')).focus();
  }

  wallet(wallet, now) {
    return el(
      'section',
      { class: 'train__wallet' },
      el('h4', { text: wallet.name }),
      el(
        'ol',
        { class: 'train__words' },
        ...wallet.words.map(({ word, hit }) =>
          el('li', {
            class: hit ? 'is-hit' : word ? '' : 'is-missing',
            text: word || now.shape,
          }),
        ),
      ),
      now.step === 'word'
        ? el('div', { class: 'evidence', text: now.clue })
        : null,
    );
  }

  paper(now) {
    return el(
      'section',
      { class: 'train__paper' },
      el('h4', { text: now.paper.title }),
      ...now.paper.lines.map(({ text, pen }) =>
        el('p', {}, el('span', { class: pen ? 'is-penned' : '', text })),
      ),
    );
  }

  /** What there is to do at this step. */
  control(now, say) {
    const ask = (label, button, action, placeholder) => {
      const input = el('input', {
        class: 'field guide__input',
        type: 'text',
        spellcheck: 'false',
        autocapitalize: 'none',
        autocomplete: 'off',
        placeholder,
        'aria-label': label,
      });
      return el(
        'form',
        {
          class: 'train__form',
          onSubmit: (event) => {
            event.preventDefault();
            this.act(action, input.value);
          },
        },
        el('span', { class: 'hint-text', text: label }),
        input,
        el('button', {
          class: 'btn btn--primary',
          type: 'submit',
          text: button,
        }),
      );
    };
    const choose = (label, options, chosen, action) =>
      el(
        'div',
        { class: 'train__choice', role: 'group', 'aria-label': label },
        el('span', { class: 'hint-text', text: label }),
        ...options.map(({ id, text }) =>
          el('button', {
            class: 'btn',
            type: 'button',
            'aria-pressed': String(id === chosen),
            text,
            onClick: () => this.act(action, id),
          }),
        ),
      );

    if (now.step === 'word') {
      return ask(say.missing, say.check, 'word', now.shape);
    }
    if (now.step === 'book') return ask(say.book, say.lookUp, 'book', '1:1');
    if (now.step === 'owner') {
      return choose(
        say.whose,
        now.wallets.map(({ id, name }) => ({ id, text: name })),
        null,
        'owner',
      );
    }
    if (now.step === 'row') {
      return el(
        'div',
        { class: 'train__form' },
        choose(
          say.form,
          now.forms.map(({ id, label }) => ({ id, text: label })),
          now.form,
          'form',
        ),
        choose(
          say.payments,
          now.payments.map(({ year, day, amount }) => ({
            id: year,
            text: `${day} · ₿${amount}`,
          })),
          now.year,
          'year',
        ),
        el('button', {
          class: 'btn btn--primary',
          type: 'button',
          text: say.file,
          onClick: () => this.act('file'),
        }),
      );
    }
    return el(
      'div',
      { class: 'guide__row' },
      this.firstOpen()
        ? el('button', {
            class: 'btn btn--primary',
            type: 'button',
            text: say.begin,
            onClick: () => this.leave(true),
          })
        : el('button', {
            class: 'btn btn--primary',
            type: 'button',
            text: say.close,
            onClick: () => this.leave(false),
          }),
      el('button', {
        class: 'btn',
        type: 'button',
        text: say.again,
        onClick: () => this.act('again'),
      }),
    );
  }
}
