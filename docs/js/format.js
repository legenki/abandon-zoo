// How the interface writes chain figures — heights, fee rates, times and ages.
//
// Shared by the web GUI and the macOS app's bridge, which cannot import
// gui/app.js (it builds DOM) but must print the same numbers the same way.

//: A fee rate as people quote it: whole numbers over ten, one decimal under.
export const fmtRate = (rate) => {
  const value = Number(rate);
  if (!Number.isFinite(value)) return '—';
  return value >= 10 ? value.toFixed(0) : value.toFixed(1);
};

//: UTC, to the second, the way a chain writes its times.
export const stamp = (seconds) =>
  `${new Date(Number(seconds) * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC`;

//: 964 238 rather than 964,238 — the way a chain height is usually set.
export const group = (value) =>
  Number(value).toLocaleString('en-US').replace(/,/g, ' ');

export const AGO = {
  en: ['just now', 'm ago', 'h ago', 'd ago'],
  ru: ['только что', ' мин назад', ' ч назад', ' дн назад'],
  it: ['adesso', ' min fa', ' h fa', ' g fa'],
  es: ['ahora', ' min', ' h', ' d'],
  pt: ['agora', ' min', ' h', ' d'],
};

/** How long ago, in the coarsest unit that still says something. */
export const ago = (seconds, lang) => {
  const words = AGO[lang] || AGO.en;
  const delta = Math.max(0, Math.floor(Date.now() / 1000) - Number(seconds));
  if (delta < 60) return words[0];
  if (delta < 3600) return `${Math.floor(delta / 60)}${words[1]}`;
  if (delta < 86400) return `${Math.floor(delta / 3600)}${words[2]}`;
  return `${Math.floor(delta / 86400)}${words[3]}`;
};

//: A wall-clock time, HH:MM:SS, for the journal.
export const clock = (at) => new Date(at).toTimeString().slice(0, 8);
