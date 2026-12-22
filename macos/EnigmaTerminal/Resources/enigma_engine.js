// GENERATED FILE — run tools/build_engine_bundle.mjs instead of editing.

// The browser, as far as the game core needs one.
//
// JavaScriptCore is a language, not a browser: it has Promises and BigInt but
// no timers, no fetch, no storage and no workers. Each of those is answered
// here by a native function the Swift host installs before this script runs
// (every `__native*` name below), so the web modules run unmodified.
//
// Plain script, evaluated once, before the module runtime.

((g) => {
  const report = (error) => {
    try {
      __nativeLog('error', String(error?.stack || error));
    } catch {
      /* the host is gone; nothing to tell */
    }
  };
  g.__reportError = report;

  g.console = {
    log: (...args) => __nativeLog('log', args.map(String).join(' ')),
    info: (...args) => __nativeLog('log', args.map(String).join(' ')),
    warn: (...args) => __nativeLog('warn', args.map(String).join(' ')),
    error: (...args) => __nativeLog('error', args.map(String).join(' ')),
    debug: () => {},
  };

  // ---- timers -------------------------------------------------------------

  let nextTimer = 1;
  const timers = new Map();
  g.setTimeout = (fn, ms = 0, ...args) => {
    const id = nextTimer++;
    timers.set(id, { fn, args, every: null });
    __nativeTimer(id, Math.max(0, Number(ms) || 0));
    return id;
  };
  g.setInterval = (fn, ms = 0, ...args) => {
    const id = nextTimer++;
    const every = Math.max(4, Number(ms) || 0);
    timers.set(id, { fn, args, every });
    __nativeTimer(id, every);
    return id;
  };
  g.clearTimeout = (id) => {
    timers.delete(id);
  };
  g.clearInterval = g.clearTimeout;
  g.__fireTimer = (id) => {
    const timer = timers.get(id);
    if (!timer) return;
    if (timer.every === null) timers.delete(id);
    else __nativeTimer(id, timer.every);
    if (typeof timer.fn !== 'function') return;
    try {
      timer.fn(...timer.args);
    } catch (error) {
      report(error);
    }
  };
  if (typeof g.queueMicrotask !== 'function') {
    g.queueMicrotask = (fn) => {
      Promise.resolve().then(fn);
    };
  }

  g.performance = { now: () => __nativeNow() };

  // ---- text ---------------------------------------------------------------

  if (typeof g.TextEncoder === 'undefined') {
    g.TextEncoder = class TextEncoder {
      encode(text) {
        const bytes = [];
        const str = String(text);
        for (let i = 0; i < str.length; i++) {
          let code = str.charCodeAt(i);
          if (code < 0x80) {
            bytes.push(code);
          } else if (code < 0x800) {
            bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
          } else if (code < 0xd800 || code >= 0xe000) {
            bytes.push(
              0xe0 | (code >> 12),
              0x80 | ((code >> 6) & 0x3f),
              0x80 | (code & 0x3f),
            );
          } else {
            i++;
            code =
              0x10000 + (((code & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
            bytes.push(
              0xf0 | (code >> 18),
              0x80 | ((code >> 12) & 0x3f),
              0x80 | ((code >> 6) & 0x3f),
              0x80 | (code & 0x3f),
            );
          }
        }
        return new Uint8Array(bytes);
      }
    };
  }
  if (typeof g.TextDecoder === 'undefined') {
    g.TextDecoder = class TextDecoder {
      decode(input) {
        const bytes =
          input instanceof Uint8Array ? input : new Uint8Array(input);
        let text = '';
        for (let i = 0; i < bytes.length; i++)
          text += String.fromCharCode(bytes[i]);
        return decodeURIComponent(escape(text));
      }
    };
  }

  // ---- randomness ---------------------------------------------------------

  g.crypto = {
    getRandomValues(array) {
      const view = new Uint8Array(
        array.buffer,
        array.byteOffset,
        array.byteLength,
      );
      const bytes = __nativeRandom(view.length);
      for (let i = 0; i < view.length; i++) view[i] = bytes[i];
      return array;
    },
  };

  // ---- storage ------------------------------------------------------------
  // UserDefaults on the other side, so progress survives a relaunch exactly
  // the way localStorage survives a reload.

  g.localStorage = {
    getItem(key) {
      const value = __nativeStorageGet(String(key));
      return value === undefined || value === null ? null : String(value);
    },
    setItem(key, value) {
      __nativeStorageSet(String(key), String(value));
    },
    removeItem(key) {
      __nativeStorageRemove(String(key));
    },
  };

  // ---- network ------------------------------------------------------------

  const abortError = () => {
    const error = new Error('The operation was aborted.');
    error.name = 'AbortError';
    return error;
  };

  class AbortSignal {
    constructor() {
      this.aborted = false;
      this.listeners = [];
    }
    addEventListener(type, listener) {
      if (type === 'abort') this.listeners.push(listener);
    }
    removeEventListener(_type, listener) {
      this.listeners = this.listeners.filter((entry) => entry !== listener);
    }
  }

  g.AbortController = class AbortController {
    constructor() {
      this.signal = new AbortSignal();
    }
    abort() {
      if (this.signal.aborted) return;
      this.signal.aborted = true;
      for (const listener of this.signal.listeners.splice(0)) {
        try {
          listener({ type: 'abort' });
        } catch (error) {
          report(error);
        }
      }
    }
  };

  class Headers {
    constructor(init = {}) {
      this.map = new Map();
      for (const [key, value] of Object.entries(init || {})) {
        this.map.set(key.toLowerCase(), String(value));
      }
    }
    get(key) {
      return this.map.get(String(key).toLowerCase()) ?? null;
    }
  }

  class Response {
    constructor(status, body, url) {
      this.status = status;
      this.ok = status >= 200 && status < 300;
      this.url = url;
      this.headers = new Headers();
      this.body = body;
    }
    text() {
      return Promise.resolve(this.body);
    }
    json() {
      return Promise.resolve().then(() => JSON.parse(this.body));
    }
  }

  let nextFetch = 1;
  const inFlight = new Map();
  g.fetch = (input, options = {}) =>
    new Promise((resolve, reject) => {
      const url = String(input);
      const signal = options.signal;
      if (signal?.aborted) {
        reject(abortError());
        return;
      }
      const id = nextFetch++;
      inFlight.set(id, { resolve, reject, url });
      if (signal) {
        signal.addEventListener('abort', () => {
          if (!inFlight.delete(id)) return;
          __nativeFetchCancel(id);
          reject(abortError());
        });
      }
      __nativeFetch(
        id,
        url,
        String(options.method || 'GET'),
        JSON.stringify(options.headers || {}),
      );
    });
  g.__fetchDone = (id, status, body, failure) => {
    const request = inFlight.get(id);
    if (!request) return;
    inFlight.delete(id);
    if (failure) request.reject(new TypeError(String(failure)));
    else request.resolve(new Response(status, String(body ?? ''), request.url));
  };

  // ---- workers ------------------------------------------------------------
  // Each worker is a native thread with its own JavaScriptCore VM running
  // enigma_forge_worker.js. Messages cross as JSON, which is all the forge
  // ever sends.

  let nextWorker = 1;
  const workers = new Map();
  g.Worker = class Worker {
    constructor(url) {
      this.id = nextWorker++;
      this.url = String(url);
      this.onmessage = null;
      workers.set(this.id, this);
      __nativeWorkerSpawn(this.id);
    }
    postMessage(message) {
      __nativeWorkerPost(this.id, JSON.stringify(message ?? null));
    }
    terminate() {
      workers.delete(this.id);
      __nativeWorkerTerminate(this.id);
    }
    addEventListener(type, listener) {
      if (type === 'message') this.onmessage = listener;
    }
  };
  g.__workerMessage = (id, json) => {
    const worker = workers.get(id);
    if (!worker || typeof worker.onmessage !== 'function') return;
    try {
      worker.onmessage({ data: JSON.parse(json) });
    } catch (error) {
      report(error);
    }
  };

  // ---- the rest of the page -----------------------------------------------

  g.navigator = {
    hardwareConcurrency: __nativeCores,
    language: 'en',
    languages: ['en'],
    clipboard: {
      writeText(text) {
        __nativeCopy(String(text));
        return Promise.resolve();
      },
    },
  };
  g.document = {
    hidden: false,
    addEventListener() {},
    removeEventListener() {},
  };
  g.window = g;
  g.open = (url) => {
    __nativeOpen(String(url));
    return null;
  };
})(globalThis);


// ---- module runtime --------------------------------------------------------
(function (global) {
  const definitions = new Map();
  const instances = new Map();
  global.__define = (id, factory) => definitions.set(id, factory);
  const resolveUrl = (spec, from) => {
    const parts = from.split('/').slice(0, -1);
    for (const piece of String(spec).split('/')) {
      if (piece === '..') parts.pop();
      else if (piece !== '.' && piece !== '') parts.push(piece);
    }
    return 'enigma-resource:' + parts.join('/');
  };
  const require = (id) => {
    if (instances.has(id)) return instances.get(id);
    const factory = definitions.get(id);
    if (!factory) throw new Error('module not bundled: ' + id);
    const exports = {};
    instances.set(id, exports);
    factory(exports, require, resolveUrl);
    return exports;
  };
  global.__require = require;
})(globalThis);

// ---- docs/js/chain.js ----
__define("docs/js/chain.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Live Bitcoin queries from the browser. All three explorers send
// Access-Control-Allow-Origin: *, so GitHub Pages can call them directly with
// no backend and no API key.

const SATS_PER_BTC = 100000000n;

class ChainError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ChainError';
  }
}

const esploraStats = (name, data) => ({
  address: data.address,
  confirmedSats:
    BigInt(data.chain_stats.funded_txo_sum) -
    BigInt(data.chain_stats.spent_txo_sum),
  unconfirmedSats:
    BigInt(data.mempool_stats.funded_txo_sum) -
    BigInt(data.mempool_stats.spent_txo_sum),
  totalReceivedSats: BigInt(data.chain_stats.funded_txo_sum),
  totalSentSats: BigInt(data.chain_stats.spent_txo_sum),
  txCount: data.chain_stats.tx_count + data.mempool_stats.tx_count,
  utxoCount:
    data.chain_stats.funded_txo_count - data.chain_stats.spent_txo_count,
  provider: name,
});

const esploraTxs = (data, address) =>
  data.map((tx) => {
    const received = (tx.vout || [])
      .filter((v) => v.scriptpubkey_address === address)
      .reduce((sum, v) => sum + BigInt(v.value), 0n);
    const spent = (tx.vin || [])
      .filter((v) => v.prevout && v.prevout.scriptpubkey_address === address)
      .reduce((sum, v) => sum + BigInt(v.prevout.value), 0n);
    return {
      txid: tx.txid,
      confirmed: Boolean(tx.status?.confirmed),
      blockHeight: tx.status ? tx.status.block_height : null,
      blockTime: tx.status ? tx.status.block_time : null,
      valueDeltaSats: received - spent,
      // The ledger shows these; esplora serves them on the same call, so
      // reading them costs nothing and asking twice would cost a round trip.
      feeSats: BigInt(tx.fee || 0),
      size: tx.size || 0,
      weight: tx.weight || 0,
      inputs: (tx.vin || []).length,
      outputs: (tx.vout || []).length,
    };
  });

/**
 * Percent-encode an address before it becomes part of a URL path.
 *
 * SYNC_LEDGER, TXLOG and EXPLORER take an address straight from what the
 * player typed, and it was interpolated into the path as-is — so a slash or a
 * question mark in it addressed a different endpoint than the one intended,
 * and the explorer link built from it pointed somewhere else again. A real
 * base58 or bech32 address is unreserved throughout, so valid input is
 * untouched.
 */
const pathSafe = (address) => encodeURIComponent(address);

const PROVIDERS = {
  blockstream: {
    name: 'BLOCKSTREAM',
    base: 'https://blockstream.info/api',
    addressPath: (a) => `/address/${pathSafe(a)}`,
    parseAddress: (d) => esploraStats('BLOCKSTREAM', d),
    txsPath: (a) => `/address/${pathSafe(a)}/txs`,
    parseTxs: esploraTxs,
    explorer: (a) => `https://blockstream.info/address/${pathSafe(a)}`,
  },
  mempool: {
    name: 'MEMPOOL.SPACE',
    base: 'https://mempool.space/api',
    addressPath: (a) => `/address/${pathSafe(a)}`,
    parseAddress: (d) => esploraStats('MEMPOOL.SPACE', d),
    txsPath: (a) => `/address/${pathSafe(a)}/txs`,
    parseTxs: esploraTxs,
    explorer: (a) => `https://mempool.space/address/${pathSafe(a)}`,
  },
  blockchain: {
    name: 'BLOCKCHAIN.COM',
    base: 'https://blockchain.info',
    addressPath: (a) => `/rawaddr/${pathSafe(a)}?limit=0&cors=true`,
    parseAddress: (d) => ({
      address: d.address,
      confirmedSats: BigInt(d.final_balance),
      unconfirmedSats: 0n,
      totalReceivedSats: BigInt(d.total_received),
      totalSentSats: BigInt(d.total_sent),
      txCount: d.n_tx,
      utxoCount: d.n_unredeemed || 0,
      provider: 'BLOCKCHAIN.COM',
    }),
    txsPath: null,
    parseTxs: null,
    explorer: (a) =>
      `https://www.blockchain.com/explorer/addresses/btc/${pathSafe(a)}`,
  },
};

const DEFAULT_ORDER = ['blockstream', 'mempool', 'blockchain'];

/** Format satoshis the way the terminal prints them: 8 decimal places. */
function formatBtc(sats) {
  const value = BigInt(sats);
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  const whole = absolute / SATS_PER_BTC;
  const fraction = (absolute % SATS_PER_BTC).toString().padStart(8, '0');
  return `${negative ? '-' : ''}${whole}.${fraction}`;
}

class ChainClient {
  constructor({ preferred = null, timeout = 12000 } = {}) {
    this.preferred = preferred;
    this.timeout = timeout;
    this.offline = false;
  }

  get order() {
    if (this.preferred && PROVIDERS[this.preferred]) {
      return [
        this.preferred,
        ...DEFAULT_ORDER.filter((key) => key !== this.preferred),
      ];
    }
    return DEFAULT_ORDER;
  }

  get nodeName() {
    return PROVIDERS[this.order[0]].name;
  }

  explorerUrl(address) {
    return PROVIDERS[this.order[0]].explorer(address);
  }

  async fetchJson(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeout);
    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (response.status === 429)
        throw new Error('HTTP 429 TOO MANY REQUESTS');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async addressStats(address) {
    if (this.offline)
      throw new ChainError('OFFLINE MODE ACTIVE — NETWORK CALLS DISABLED');
    const errors = [];
    for (const key of this.order) {
      const provider = PROVIDERS[key];
      try {
        const data = await this.fetchJson(
          provider.base + provider.addressPath(address),
        );
        return provider.parseAddress(data);
      } catch (error) {
        errors.push(`${provider.name}: ${error.message || error.name}`);
      }
    }
    throw new ChainError(errors.join(' | '));
  }

  /**
   * One page of history, and the txid to continue from.
   *
   * Esplora answers 25 at a time and continues from the last txid seen, which
   * is the only way to read an address with hundreds of transactions. `limit`
   * on the older `transactions` cut the first page and called it the history;
   * this returns the page plus whether there is more, so the caller can page
   * rather than pretend.
   */
  async transactionPage(address, after = null) {
    if (this.offline)
      throw new ChainError('OFFLINE MODE ACTIVE — NETWORK CALLS DISABLED');
    const errors = [];
    for (const key of this.order) {
      const provider = PROVIDERS[key];
      if (!provider.txsPath) continue;
      const path = after
        ? `${provider.txsPath(address)}/chain/${encodeURIComponent(after)}`
        : provider.txsPath(address);
      try {
        const data = await this.fetchJson(provider.base + path);
        const rows = provider.parseTxs(data, address);
        return {
          transactions: rows,
          // Esplora pages at 25; a short page is the end of the history.
          more: rows.length >= 25 ? rows[rows.length - 1].txid : null,
          provider: provider.name,
        };
      } catch (error) {
        errors.push(`${provider.name}: ${error.message || error.name}`);
      }
    }
    throw new ChainError(
      errors.join(' | ') || 'NO PROVIDER EXPOSES A TX ENDPOINT',
    );
  }

  async transactions(address, limit = 8) {
    if (this.offline)
      throw new ChainError('OFFLINE MODE ACTIVE — NETWORK CALLS DISABLED');
    const errors = [];
    for (const key of this.order) {
      const provider = PROVIDERS[key];
      if (!provider.txsPath) continue;
      try {
        const data = await this.fetchJson(
          provider.base + provider.txsPath(address),
        );
        return provider.parseTxs(data, address).slice(0, limit);
      } catch (error) {
        errors.push(`${provider.name}: ${error.message || error.name}`);
      }
    }
    throw new ChainError(
      errors.join(' | ') || 'NO PROVIDER EXPOSES A TX ENDPOINT',
    );
  }

  /** Probe every provider; resolves to { blockstream: 'OK 120ms', mempool: 'DOWN ...', ... } */
  async netinfo() {
    // The genesis coinbase address, in full. It was truncated by two
    // characters here, and an invalid address is an HTTP 400 at every
    // explorer — so NETINFO called all three nodes down regardless.
    const PROBE = '1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa';
    const results = {};
    await Promise.all(
      Object.entries(PROVIDERS).map(async ([key, provider]) => {
        const t0 = performance.now();
        try {
          await this.fetchJson(provider.base + provider.addressPath(PROBE));
          results[key] = `OK ${Math.round(performance.now() - t0)}ms`;
        } catch (error) {
          results[key] = `DOWN (${error.message || error.name})`;
        }
      }),
    );
    return results;
  }
}

  Object.defineProperties(__exports, {
    SATS_PER_BTC: { get: () => SATS_PER_BTC, enumerable: true },
    ChainError: { get: () => ChainError, enumerable: true },
    PROVIDERS: { get: () => PROVIDERS, enumerable: true },
    formatBtc: { get: () => formatBtc, enumerable: true },
    ChainClient: { get: () => ChainClient, enumerable: true },
  });
});

// ---- docs/js/campaign.js ----
__define("docs/js/campaign.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/cases.json and run tools/build_web_data.py instead.

const CAMPAIGN = {
  "meta": {
    "title": "ENIGMA TERMINAL",
    "subtitle": {
      "ru": "СИМУЛЯТОР ЦИФРОВОГО ДЕТЕКТИВА // REAL NET BUILD",
      "en": "DIGITAL DETECTIVE SIMULATOR // REAL NET BUILD",
      "es": "SIMULADOR DE DETECTIVE DIGITAL // RED REAL",
      "pt": "SIMULADOR DE DETETIVE DIGITAL // REDE REAL"
    },
    "version": "3.1.0",
    "operator": "NULLSEC",
    "client": "ESCRIBANÍA CERO",
    "seal": "e8ee3d8a"
  },
  "cases": [
    {
      "id": 1,
      "codename": {
        "ru": "НУЛЕВОЕ ХРАНИЛИЩЕ",
        "en": "ZERO VAULT",
        "es": "BÓVEDA CERO",
        "pt": "COFRE ZERO"
      },
      "difficulty": 1,
      "fingerprint": "c557eec878dfd852ba3f88087c4f350f09c55537ab5e549c3cd14320ec3cef38",
      "kind": "words",
      "brief": {
        "ru": [
          "Первый кошелёк ORACLE называл «нулевым хранилищем».",
          "В его блокноте — только одна строка и ни одного слова целиком."
        ],
        "en": [
          "ORACLE called the first wallet his 'zero vault'.",
          "His notebook holds one line and not a single complete word."
        ],
        "es": [
          "ORACLE llamó a la primera billetera su 'bóveda cero'.",
          "Su libreta contiene una línea y ni una sola palabra completa."
        ],
        "pt": [
          "ORACLE chamou a primeira carteira de seu 'cofre zero'.",
          "Seu caderno contém uma linha e nem uma única palavra completa."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ #1 (обрывок ленты принтера):",
          "   \"энтропия — это шум. я начал с тишины.\"",
          "ФРАГМЕНТ #2 (маркер на стекле серверной):",
          "   \"одиннадцать раз отрекись от всего.\"",
          "ФРАГМЕНТ #3 (голосовое сообщение, 3 секунды):",
          "   \"...а двенадцатое слово — просто предлог. О том, что осталось.\""
        ],
        "en": [
          "FRAGMENT #1 (torn printer tape):",
          "   \"entropy is noise. i started from silence.\"",
          "FRAGMENT #2 (marker on the server-room glass):",
          "   \"eleven times, renounce everything.\"",
          "FRAGMENT #3 (voice message, 3 seconds):",
          "   \"...and the twelfth word is just a preposition. About what is left.\""
        ],
        "es": [
          "FRAGMENTO #1 (cinta de impresora rasgada):",
          "   \"la entropía es ruido. empecé desde el silencio.\"",
          "FRAGMENTO #2 (marcador en el cristal de la sala de servidores):",
          "   \"once veces, renuncia a todo.\"",
          "FRAGMENTO #3 (mensaje de voz, 3 segundos):",
          "   \"...y la duodécima palabra es solo una preposición. Sobre lo que queda.\""
        ],
        "pt": [
          "FRAGMENTO #1 (fita de impressora rasgada):",
          "   \"entropia é ruído. comecei do silêncio.\"",
          "FRAGMENTO #2 (marcador no vidro da sala de servidores):",
          "   \"onze vezes, renuncie a tudo.\"",
          "FRAGMENTO #3 (mensagem de voz, 3 segundos):",
          "   \"...e a décima segunda palavra é apenas uma preposição. Sobre o que restou.\""
        ]
      },
      "clues": {
        "ru": [
          "1-11. Слово №1 словаря BIP-39. Проверь: WORD 1",
          "12.   Предлог из пяти букв. Тот, что стоит в словаре рядом.",
          "",
          "Подсказка механики: контрольная сумма сама отсеет неверный вариант."
        ],
        "en": [
          "1-11. Word #1 of the BIP-39 wordlist. Verify with: WORD 1",
          "12.   A five-letter preposition standing next to it in the list.",
          "",
          "Mechanic hint: the checksum will reject any wrong candidate."
        ],
        "es": [
          "1-11. Palabra #1 de la lista BIP-39. Verifica con: WORD 1",
          "12.   Una preposición de cinco letras situada junto a ella en la lista.",
          "",
          "Pista de mecánica: la suma de comprobación rechazará cualquier candidato incorrecto."
        ],
        "pt": [
          "1-11. Palavra #1 da lista BIP-39. Verifique com: WORD 1",
          "12.   Uma preposição de cinco letras ao lado dela na lista.",
          "",
          "Dica de mecânica: o checksum rejeitará qualquer candidato incorreto."
        ]
      },
      "hints": {
        "ru": [
          "энтропия этого кошелька — 128 нулевых битов. попробуй ENTROPY 00000000000000000000000000000000",
          "первое слово словаря — abandon. оно повторяется одиннадцать раз.",
          "двенадцатое слово: about."
        ],
        "en": [
          "this wallet's entropy is 128 zero bits. try ENTROPY 00000000000000000000000000000000",
          "the first word of the list is abandon. it repeats eleven times.",
          "the twelfth word is: about."
        ],
        "es": [
          "la entropía de esta billetera es de 128 bits cero. prueba ENTROPY 00000000000000000000000000000000",
          "la primera palabra de la lista es abandon. se repite once veces.",
          "la duodécima palabra es: about."
        ],
        "pt": [
          "a entropia desta carteira é de 128 bits zero. tente ENTROPY 00000000000000000000000000000000",
          "a primeira palavra da lista é abandon. ela se repete onze vezes.",
          "a décima segunda palavra é: about."
        ]
      },
      "epilogue": {
        "ru": [
          "Хранилище открыто. Адрес живёт в основной сети Bitcoin с ноября 2014 года,",
          "и по нему прошли десятки настоящих транзакций — запусти SYNC_LEDGER и посмотри сам.",
          "Баланс нулевой. ORACLE вынес отсюда всё задолго до того, как ты сел за этот терминал."
        ],
        "en": [
          "The vault is open. The address has lived on Bitcoin mainnet since November 2014",
          "and carries dozens of genuine transactions — run SYNC_LEDGER and see for yourself.",
          "The balance is zero. ORACLE emptied it long before you sat down at this terminal."
        ],
        "es": [
          "La bóveda está abierta. La dirección ha vivido en la red principal de Bitcoin desde noviembre de 2014",
          "y contiene docenas de transacciones genuinas; ejecuta SYNC_LEDGER y compruébalo tú mismo.",
          "El saldo es cero. ORACLE la vació mucho antes de que te sentaras frente a esta terminal."
        ],
        "pt": [
          "O cofre está aberto. O endereço vive na mainnet do Bitcoin desde novembro de 2014",
          "e carrega dezenas de transações genuínas — execute SYNC_LEDGER e veja por si mesmo.",
          "O saldo é zero. ORACLE o esvaziou muito antes de você se sentar neste terminal."
        ]
      }
    },
    {
      "id": 2,
      "codename": {
        "ru": "СЕМЬ-ЭФ",
        "en": "SEVEN-EFF",
        "es": "SIETE-EFF",
        "pt": "SETE-EFF"
      },
      "difficulty": 2,
      "fingerprint": "ecb0e7ba498c5920991f0b3483e91f7abafa9ecc6bd82a9a51494589592b1a8f",
      "kind": "entropy",
      "brief": {
        "ru": [
          "Второй кошелёк ORACLE держал на старом ноутбуке с наклейкой «7F».",
          "Сид он не записывал — записывал энтропию. Шестнадцать байт, все одинаковые."
        ],
        "en": [
          "ORACLE kept the second wallet on an old laptop with a '7F' sticker.",
          "He never wrote the seed — he wrote the entropy. Sixteen bytes, all identical."
        ],
        "es": [
          "ORACLE guardaba la segunda billetera en un portátil viejo con una pegatina de '7F'.",
          "Nunca escribió la semilla; escribió la entropía. Dieciséis bytes, todos idénticos."
        ],
        "pt": [
          "ORACLE mantinha a segunda carteira num laptop velho com um adesivo '7F'.",
          "Ele nunca anotou a seed — ele anotou a entropia. Dezesseis bytes, todos idênticos."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ #1 (наклейка на крышке ноутбука):",
          "   \"7F — и так шестнадцать раз подряд.\"",
          "ФРАГМЕНТ #2 (комментарий в исходнике):",
          "   // максимум, который влезает в знаковый байт",
          "ФРАГМЕНТ #3:",
          "   \"старший бит я оставил выключенным. я не люблю отрицательные числа.\""
        ],
        "en": [
          "FRAGMENT #1 (sticker on the laptop lid):",
          "   \"7F — sixteen times in a row.\"",
          "FRAGMENT #2 (source comment):",
          "   // the maximum that fits in a signed byte",
          "FRAGMENT #3:",
          "   \"i left the high bit off. i dislike negative numbers.\""
        ],
        "es": [
          "FRAGMENTO #1 (pegatina en la tapa del portátil):",
          "   \"7F — dieciséis veces seguidas.\"",
          "FRAGMENTO #2 (comentario de la fuente):",
          "   // el máximo que cabe en un byte con signo",
          "FRAGMENTO #3:",
          "   \"dejé el bit de mayor peso desactivado. odio los números negativos.\""
        ],
        "pt": [
          "FRAGMENTO #1 (adesivo na tampa do laptop):",
          "   \"7F — dezesseis vezes seguidas.\"",
          "FRAGMENTO #2 (comentário na fonte):",
          "   // o máximo que cabe em um byte com sinal",
          "FRAGMENTO #3:",
          "   \"deixei o bit de sinal desligado. não gosto de números negativos.\""
        ]
      },
      "clues": {
        "ru": [
          "Энтропия: один байт, повторённый шестнадцать раз.",
          "Байт — максимальное положительное значение знакового байта (127).",
          "",
          "Собери 32 hex-символа и скорми их команде: ENTROPY <hex>"
        ],
        "en": [
          "Entropy: one byte repeated sixteen times.",
          "The byte is the largest positive value of a signed byte (127).",
          "",
          "Assemble 32 hex characters and feed them to: ENTROPY <hex>"
        ],
        "es": [
          "Entropía: un byte repetido dieciséis veces.",
          "El byte es el valor positivo más grande de un byte con signo (127).",
          "",
          "Ensambla 32 caracteres hexadecimales e introdúcelos en: ENTROPY <hex>"
        ],
        "pt": [
          "Entropia: um byte repetido dezesseis vezes.",
          "O byte é o maior valor positivo de um byte com sinal (127).",
          "",
          "Monte 32 caracteres hexadecimais e envie-os para: ENTROPY <hex>"
        ]
      },
      "hints": {
        "ru": [
          "127 в шестнадцатеричной системе — это 0x7f.",
          "шестнадцать байт 0x7f подряд дают 32 символа.",
          "ENTROPY 7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f"
        ],
        "en": [
          "127 in hexadecimal is 0x7f.",
          "sixteen 0x7f bytes in a row give you 32 characters.",
          "ENTROPY 7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f"
        ],
        "es": [
          "127 en hexadecimal es 0x7f.",
          "dieciséis bytes 0x7f seguidos te dan 32 caracteres.",
          "ENTROPY 7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f"
        ],
        "pt": [
          "127 em hexadecimal é 0x7f.",
          "dezesseis bytes 0x7f em sequência te dão 32 caracteres.",
          "ENTROPY 7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f7f"
        ]
      },
      "epilogue": {
        "ru": [
          "Ноутбук отдал ключ. Обрати внимание: слова повторяются парами —",
          "«legal winner thank» звучит дважды. Это не совпадение, это структура энтропии.",
          "Одинаковые байты дают одинаковые 11-битные группы."
        ],
        "en": [
          "The laptop gave up its key. Note how the words repeat in pairs —",
          "'legal winner thank' appears twice. That is not a coincidence, it is the entropy structure.",
          "Identical bytes produce identical 11-bit groups."
        ],
        "es": [
          "El portátil reveló su clave. Observa cómo las palabras se repiten en pares —",
          "'legal winner thank' aparece dos veces. No es una coincidencia, es la estructura de entropía.",
          "Bytes idénticos producen grupos de 11 bits idénticos."
        ],
        "pt": [
          "O laptop entregou sua chave. Note como as palavras se repetem em pares —",
          "'legal winner thank' aparece duas vezes. Isso não é coincidência, é a estrutura de entropia.",
          "Bytes idênticos produzem grupos de 11 bits idênticos."
        ]
      }
    },
    {
      "id": 3,
      "codename": {
        "ru": "СТАРШИЙ БИТ",
        "en": "HIGH BIT",
        "es": "BIT ALTO",
        "pt": "BIT ALTO"
      },
      "difficulty": 2,
      "fingerprint": "3a64bcd9cea43c0aba67ba0bf2ddff8137a492bccbc672107fcbf7381086f698",
      "kind": "entropy",
      "brief": {
        "ru": [
          "Третий кошелёк — зеркало второго. ORACLE перевернул своё правило.",
          "«Если в прошлый раз я гасил старший бит, — писал он, — теперь я поднимаю только его.»"
        ],
        "en": [
          "The third wallet mirrors the second. ORACLE inverted his own rule.",
          "'Last time I kept the high bit down,' he wrote, 'now I raise only that one.'"
        ],
        "es": [
          "La tercera cartera refleja la segunda. ORACLE invirtió su propia regla.",
          "'La última vez mantuve el bit alto abajo', escribió, 'ahora solo levanto ese'."
        ],
        "pt": [
          "A terceira carteira espelha a segunda. ORACLE inverteu sua própria regra.",
          "'Da última vez mantive o bit alto baixo', ele escreveu, 'agora levanto apenas esse'."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ #1 (записка, приклеенная к монитору):",
          "   \"один бит наверху, семь внизу молчат.\"",
          "ФРАГМЕНТ #2 (дамп памяти, повторяющийся паттерн):",
          "   80 80 80 80 80 80 80 80 ...",
          "ФРАГМЕНТ #3:",
          "   \"128. ровно половина от 256. ровно начало второй половины.\""
        ],
        "en": [
          "FRAGMENT #1 (note taped to the monitor):",
          "   \"one bit up top, seven silent below.\"",
          "FRAGMENT #2 (memory dump, repeating pattern):",
          "   80 80 80 80 80 80 80 80 ...",
          "FRAGMENT #3:",
          "   \"128. exactly half of 256. exactly the start of the second half.\""
        ],
        "es": [
          "FRAGMENTO #1 (nota pegada al monitor):",
          "   \"un bit arriba, siete silenciosos abajo.\"",
          "FRAGMENTO #2 (volcado de memoria, patrón repetitivo):",
          "   80 80 80 80 80 80 80 80 ...",
          "FRAGMENTO #3:",
          "   \"128. exactamente la mitad de 256. exactamente el inicio de la segunda mitad.\""
        ],
        "pt": [
          "FRAGMENTO #1 (nota colada no monitor):",
          "   \"um bit no topo, sete silenciosos abaixo.\"",
          "FRAGMENTO #2 (dump de memória, padrão repetitivo):",
          "   80 80 80 80 80 80 80 80 ...",
          "FRAGMENTO #3:",
          "   \"128. exatamente a metade de 256. exatamente o início da segunda metade.\""
        ]
      },
      "clues": {
        "ru": [
          "Байт: 1000 0000 в двоичном виде.",
          "Повтори его шестнадцать раз и передай в ENTROPY.",
          "",
          "Первое слово результата начинается на 'let'."
        ],
        "en": [
          "The byte: 1000 0000 in binary.",
          "Repeat it sixteen times and pass it to ENTROPY.",
          "",
          "The first word of the result starts with 'let'."
        ],
        "es": [
          "El byte: 1000 0000 en binario.",
          "Repítelo dieciséis veces y pásalo a ENTROPY.",
          "",
          "La primera palabra del resultado comienza con 'let'."
        ],
        "pt": [
          "O byte: 1000 0000 em binário.",
          "Repita dezesseis vezes e passe para ENTROPY.",
          "",
          "A primeira palavra do resultado começa com 'let'."
        ]
      },
      "hints": {
        "ru": [
          "1000 0000 = 0x80.",
          "нужно шестнадцать байт: 80, повторённый 16 раз.",
          "ENTROPY 80808080808080808080808080808080"
        ],
        "en": [
          "1000 0000 = 0x80.",
          "you need sixteen bytes: 80 repeated 16 times.",
          "ENTROPY 80808080808080808080808080808080"
        ],
        "es": [
          "1000 0000 = 0x80.",
          "necesitas dieciséis bytes: 80 repetido 16 veces.",
          "ENTROPY 80808080808080808080808080808080"
        ],
        "pt": [
          "1000 0000 = 0x80.",
          "você precisa de dezesseis bytes: 80 repetido 16 vezes.",
          "ENTROPY 80808080808080808080808080808080"
        ]
      },
      "epilogue": {
        "ru": [
          "В логах ORACLE появляется новое имя — «КУРАТОР».",
          "Кто-то платил ему за то, чтобы кошельки оставались нетронутыми."
        ],
        "en": [
          "A new name shows up in ORACLE's logs — 'THE CURATOR'.",
          "Someone was paying him to keep these wallets untouched."
        ],
        "es": [
          "Un nombre nuevo aparece en los registros de ORACLE: EL CURADOR.",
          "Alguien le pagaba para mantener estas billeteras intactas."
        ],
        "pt": [
          "Um novo nome aparece nos registros de ORACLE: 'O CURADOR'.",
          "Alguém pagava a ele para manter estas carteiras intocadas."
        ]
      }
    },
    {
      "id": 4,
      "codename": {
        "ru": "ВСЕ ЕДИНИЦЫ",
        "en": "ALL ONES",
        "es": "TODO UNOS",
        "pt": "TODOS UNS"
      },
      "difficulty": 2,
      "fingerprint": "3c0949435a7e4277fac2fbe27975cdd9f5b5abf94d282112eaf4cebbb8560984",
      "kind": "entropy",
      "brief": {
        "ru": [
          "Четвёртый кошелёк ORACLE называл «потолком».",
          "Энтропия, дальше которой не бывает: все 128 битов подняты."
        ],
        "en": [
          "ORACLE called the fourth wallet 'the ceiling'.",
          "Entropy beyond which nothing exists: all 128 bits raised."
        ],
        "es": [
          "ORACLE llamó a la cuarta billetera 'el techo'.",
          "Entropía más allá de la cual nada existe: todos los 128 bits elevados."
        ],
        "pt": [
          "ORACLE chamou a quarta carteira de 'o teto'.",
          "Entropia além da qual nada existe: todos os 128 bits elevados."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ #1 (граффити в подземном дата-центре):",
          "   \"МАКСИМУМ. НИ ОДНОГО НУЛЯ.\"",
          "ФРАГМЕНТ #2 (строка из его дневника):",
          "   \"первое слово — последнее в словаре. животное из клетки.\"",
          "ФРАГМЕНТ #3:",
          "   \"а вот двенадцатое слово словарь выбрал сам. я был не согласен.\""
        ],
        "en": [
          "FRAGMENT #1 (graffiti in an underground data center):",
          "   \"MAXIMUM. NOT A SINGLE ZERO.\"",
          "FRAGMENT #2 (a line from his diary):",
          "   \"the first word is the last one in the list. the animal in a cage.\"",
          "FRAGMENT #3:",
          "   \"and the twelfth word the list chose by itself. i disagreed.\""
        ],
        "es": [
          "FRAGMENTO #1 (grafiti en un centro de datos subterráneo):",
          "   \"MÁXIMO. NI UN SOLO CERO.\"",
          "FRAGMENTO #2 (una línea de su diario):",
          "   \"la primera palabra es la última de la lista. el animal en una jaula.\"",
          "FRAGMENTO #3:",
          "   \"y la duodécima palabra la lista la eligió por sí misma. no estuve de acuerdo.\""
        ],
        "pt": [
          "FRAGMENTO #1 (pichação em um centro de dados subterrâneo):",
          "   \"MÁXIMO. NEM UM ÚNICO ZERO.\"",
          "FRAGMENTO #2 (uma linha do diário dele):",
          "   \"a primeira palavra é a última da lista. o animal em uma jaula.\"",
          "FRAGMENTO #3:",
          "   \"e a décima segunda palavra a lista escolheu por si só. eu discordei.\""
        ]
      },
      "clues": {
        "ru": [
          "Энтропия: 128 единичных битов.",
          "В hex это символ 'f', повторённый 32 раза.",
          "",
          "Проверь себя: WORD 2048 покажет последнее слово словаря."
        ],
        "en": [
          "Entropy: 128 bits, all set.",
          "In hex that is the character 'f' repeated 32 times.",
          "",
          "Check yourself: WORD 2048 shows the last word of the list."
        ],
        "es": [
          "Entropía: 128 bits, todo listo.",
          "En hexadecimal, eso es el carácter 'f' repetido 32 veces.",
          "",
          "Compruébalo: WORD 2048 muestra la última palabra de la lista."
        ],
        "pt": [
          "Entropia: 128 bits, tudo pronto.",
          "Em hexadecimal, isso é o caractere 'f' repetido 32 vezes.",
          "",
          "Verifique você mesmo: WORD 2048 mostra a última palavra da lista."
        ]
      },
      "hints": {
        "ru": [
          "Все биты подняты — значит каждый ниббл равен f.",
          "128 битов = 32 hex-символа.",
          "ENTROPY ffffffffffffffffffffffffffffffff"
        ],
        "en": [
          "All bits set means every nibble equals f.",
          "128 bits = 32 hex characters.",
          "ENTROPY ffffffffffffffffffffffffffffffff"
        ],
        "es": [
          "Todos los bits activos significan que cada nibble es igual a f.",
          "128 bits = 32 caracteres hexadecimales.",
          "ENTROPY ffffffffffffffffffffffffffffffff"
        ],
        "pt": [
          "Todos os bits definidos significam que cada nibble é igual a f.",
          "128 bits = 32 caracteres hexadecimais.",
          "ENTROPY ffffffffffffffffffffffffffffffff"
        ]
      },
      "epilogue": {
        "ru": [
          "«Потолок» вскрыт. Одиннадцать раз последнее слово словаря",
          "и двенадцатое, которое словарь выбрал сам: wrong. Дневник был не согласен. Сумма согласна.",
          "Если читать строками книги, эта фраза состоит из одного человека и ночного сторожа.",
          "Положи её рядом с фразой первого кошелька. SWEEP: её Native и Legacy двигались, оба.",
          "Никто в этом деле этих движений не делал. Цепь здесь только показывает время."
        ],
        "en": [
          "The 'ceiling' is open. Eleven times the last word on the list,",
          "and a twelfth that the list chose for itself: 'wrong'. The diary disagreed.",
          "The sum did not.",
          "Read as lines of the book, this phrase is one person and a night watchman.",
          "Put it beside the first wallet's phrase.",
          "SWEEP: its Native and Legacy addresses have both moved.",
          "Nobody in this file made those movements. Here the chain only tells the time."
        ],
        "es": [
          "El 'techo' está abierto. Once veces la última palabra de la lista,",
          "y una duodécima que la lista eligió sola: 'wrong'. El diario no estaba de acuerdo.",
          "La suma, sí.",
          "Leída como líneas del libro, esta frase es una persona y un sereno.",
          "Ponela al lado de la frase de la primera billetera.",
          "SWEEP: sus direcciones Native y Legacy se movieron las dos.",
          "Nadie en este expediente hizo esos movimientos. Acá la cadena solo da la hora."
        ],
        "pt": [
          "O 'teto' está aberto. Onze vezes a última palavra da lista,",
          "e uma décima segunda que a lista escolheu sozinha: 'wrong'. O diário discordou.",
          "A soma não.",
          "Lida como linhas do livro, esta frase é uma pessoa e um vigia noturno.",
          "Ponha ao lado da frase da primeira carteira.",
          "SWEEP: os endereços Native e Legacy dela se moveram, os dois.",
          "Ninguém neste arquivo fez esses movimentos. Aqui a cadeia só marca a hora."
        ]
      }
    },
    {
      "id": 5,
      "codename": {
        "ru": "ПРОТОКОЛ ОЗОН",
        "en": "OZONE PROTOCOL",
        "es": "PROTOCOLO OZONO",
        "pt": "PROTOCOLO OZÔNIO"
      },
      "difficulty": 3,
      "fingerprint": "d6da54d12db9eac818868b841c1c9cc7c39f5294c8620ad24b7715b7820febc0",
      "kind": "words",
      "brief": {
        "ru": [
          "С пятого кошелька ORACLE перестал доверять числам.",
          "Он зашифровал каждое слово определением — двенадцать строк, двенадцать слов.",
          "Порядок строк — это порядок слов. Все слова есть в словаре BIP-39."
        ],
        "en": [
          "From the fifth wallet on, ORACLE stopped trusting numbers.",
          "He encoded every word as a definition — twelve lines, twelve words.",
          "Line order is word order. Every word exists in the BIP-39 list."
        ],
        "es": [
          "A partir de la quinta cartera, ORACLE dejó de confiar en los números.",
          "Codificó cada palabra como una definición: doce líneas, doce palabras.",
          "El orden de las líneas es el orden de las palabras. Cada palabra existe en la lista BIP-39."
        ],
        "pt": [
          "A partir da quinta carteira, o ORACLE parou de confiar em números.",
          "Ele codificou cada palavra como uma definição — doze linhas, doze palavras.",
          "A ordem das linhas é a ordem das palavras. Cada palavra existe na lista BIP-39."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ (лист из блокнота, заголовок «ПРОТОКОЛ ОЗОН»):",
          "   Двенадцать определений, написанных от руки.",
          "   Внизу приписка: «SEARCH тебе в помощь, детектив».",
          "",
          "Команда SEARCH <префикс> ищет слова словаря по началу."
        ],
        "en": [
          "FRAGMENT (notebook page titled 'OZONE PROTOCOL'):",
          "   Twelve handwritten definitions.",
          "   At the bottom: 'SEARCH is your friend, detective'.",
          "",
          "The SEARCH <prefix> command looks up wordlist entries by prefix."
        ],
        "es": [
          "FRAGMENTO (página de cuaderno titulada 'PROTOCOLO OZONO'):",
          "   Doce definiciones escritas a mano.",
          "   En la parte inferior: 'SEARCH es tu aliado, detective'.",
          "",
          "El comando SEARCH <prefix> busca entradas en la lista de palabras por prefijo."
        ],
        "pt": [
          "FRAGMENTO (página de caderno intitulada 'PROTOCOLO OZÔNIO'):",
          "   Doze definições manuscritas.",
          "   No rodapé: 'SEARCH é seu aliado, detetive'.",
          "",
          "O comando SEARCH <prefix> busca entradas na lista de palavras por prefixo."
        ]
      },
      "clues": {
        "ru": [
          " 1. o____  Слой, что держит ультрафиолет за дверью.",
          " 2. d____  Инструмент, делающий дыру в стене — и в дисциплине солдата.",
          " 3. g___  Схватить рукой, быстро и без спроса.",
          " 4. f____  Стеклянная нить, по которой свет несёт деньги.",
          " 5. c______  То, что падает в конце спектакля.",
          " 6. g____  Плавность движения и милость свыше в одном слове.",
          " 7. p______  Английский десерт, в котором ищут доказательство.",
          " 8. t____  Первое слово вежливого человека после услуги.",
          " 9. c_____  Неспешный ход корабля — и ракета с тем же именем.",
          "10. e____  Старший в общине; и куст, чьи ягоды идут в вино.",
          "11. e____  Бесконечность, поставленная на ноги.",
          "12. p_____  Обед на траве; на сленге — «пустяковое дело».",
          "",
          "Рядом с каждой строкой: первая буква и длина слова. SEARCH <буква> покажет варианты."
        ],
        "en": [
          " 1. o____  The layer that keeps ultraviolet outside.",
          " 2. d____  A tool that bores through a wall — and through a soldier's discipline.",
          " 3. g___  To seize with the hand, fast and without asking.",
          " 4. f____  A glass thread where light carries money.",
          " 5. c______  The thing that falls at the end of the play.",
          " 6. g____  Smoothness of motion and mercy from above, in one word.",
          " 7. p______  The English dessert where the proof is said to be.",
          " 8. t____  A polite person's first word after a favour.",
          " 9. c_____  A ship's unhurried voyage — and a missile of the same name.",
          "10. e____  The senior of a community; also the shrub whose berries make wine.",
          "11. e____  Infinity standing on its feet.",
          "12. p_____  Lunch on the grass; slang for 'an easy job'.",
          "",
          "Beside each line: the word's first letter and length. SEARCH <letter> lists the options."
        ],
        "es": [
          " 1. o____  La capa que mantiene los rayos ultravioleta fuera.",
          " 2. d____  Una herramienta que perfora un muro, y la disciplina de un soldado.",
          " 3. g___  Agarrar con la mano, rápido y sin pedir permiso.",
          " 4. f____  Un hilo de vidrio donde la luz transporta dinero.",
          " 5. c______  Lo que cae al final de la función.",
          " 6. g____  Fluidez de movimiento y misericordia desde arriba, en una sola palabra.",
          " 7. p______  El postre inglés donde dicen que está la prueba.",
          " 8. t____  La primera palabra de alguien educado tras un favor.",
          " 9. c_____  El viaje pausado de un barco, y un misil del mismo nombre.",
          "10. e____  El mayor de una comunidad; también el arbusto cuyas bayas hacen vino.",
          "11. e____  El infinito puesto en pie.",
          "12. p_____  Almuerzo sobre la hierba; jerga para 'un trabajo fácil'.",
          "",
          "Junto a cada línea: la primera letra y el largo de la palabra. SEARCH <letra> lista las opciones."
        ],
        "pt": [
          " 1. o____  A camada que mantém o ultravioleta do lado de fora.",
          " 2. d____  Uma ferramenta que perfura uma parede — e a disciplina de um soldado.",
          " 3. g___  Agarrar com a mão, rápido e sem pedir licença.",
          " 4. f____  Um fio de vidro onde a luz transporta dinheiro.",
          " 5. c______  A coisa que cai ao final da peça.",
          " 6. g____  Suavidade de movimento e misericórdia do alto, em uma palavra.",
          " 7. p______  A sobremesa inglesa onde dizem estar a prova.",
          " 8. t____  A primeira palavra de uma pessoa educada após um favor.",
          " 9. c_____  A viagem sem pressa de um navio — e um míssil de mesmo nome.",
          "10. e____  O ancião de uma comunidade; também o arbusto cujas bagas fazem vinho.",
          "11. e____  O infinito em pé sobre seus próprios pés.",
          "12. p_____  Almoço na grama; gíria para 'um trabalho fácil'.",
          "",
          "Ao lado de cada linha: a primeira letra e o tamanho da palavra. SEARCH <letra> lista as opções."
        ]
      },
      "hints": {
        "ru": [
          "Первые три слова: ozone, drill, grab.",
          "Строки 4-8: fiber, curtain, grace, pudding, thank.",
          "Строки 9-12: cruise, elder, eight, picnic."
        ],
        "en": [
          "First three words: ozone, drill, grab.",
          "Lines 4-8: fiber, curtain, grace, pudding, thank.",
          "Lines 9-12: cruise, elder, eight, picnic."
        ],
        "es": [
          "Primeras tres palabras: ozone, drill, grab.",
          "Líneas 4-8: fiber, curtain, grace, pudding, thank.",
          "Líneas 9-12: cruise, elder, eight, picnic."
        ],
        "pt": [
          "Primeiras três palavras: ozone, drill, grab.",
          "Linhas 4-8: fiber, curtain, grace, pudding, thank.",
          "Linhas 9-12: cruise, elder, eight, picnic."
        ]
      },
      "epilogue": {
        "ru": [
          "Двенадцать определений отдали свои слова. В блокноте адрес встречи",
          "и дата, которая уже прошла. ORACLE кого-то ждал. Кто-то пришёл раньше.",
          "Запусти SWEEP и запомни высоту: до неё этот сид ни разу не двигался.",
          "Открой в BOOK каждое слово. Правила между номерами нет.",
          "Одно слово есть ещё в одном кошельке."
        ],
        "en": [
          "The twelve definitions give up their words. The notebook holds a meeting address",
          "and a date already past. ORACLE was waiting for someone. Someone arrived early.",
          "Run SWEEP and note the height: up to there, this seed has never moved.",
          "BOOK each word. There is no rule between the numbers.",
          "One word here is in one other wallet."
        ],
        "es": [
          "Las doce definiciones entregan sus palabras. La libreta guarda una dirección de encuentro",
          "y una fecha ya pasada. ORACLE estaba esperando a alguien. Alguien llegó antes de tiempo.",
          "Corré SWEEP y anotá la altura: hasta ahí, esta semilla no se movió nunca.",
          "BOOK con cada palabra. No hay regla entre los números.",
          "Una palabra de acá está en otra billetera, una sola."
        ],
        "pt": [
          "As doze definições entregam suas palavras. O caderno guarda um endereço de encontro",
          "e uma data já passada. ORACLE esperava alguém. Alguém chegou antes.",
          "Rode SWEEP e anote a altura: até ali, esta semente nunca se moveu.",
          "BOOK em cada palavra. Não há regra entre os números.",
          "Uma palavra daqui está em uma outra carteira."
        ]
      }
    },
    {
      "id": 6,
      "codename": {
        "ru": "ОТТОК",
        "en": "CHURN",
        "es": "MAQUINARIA",
        "pt": "MOAGEM"
      },
      "difficulty": 3,
      "fingerprint": "b2e71100d10bee74156b69806498a2e3d90e432160c2e266465ba669a220d50b",
      "kind": "words",
      "brief": {
        "ru": [
          "Шестой кошелёк лежал в депозитной ячейке вокзала.",
          "Внутри — та же схема: двенадцать определений, ни одного прямого слова.",
          "ORACLE подписал лист: «для тех, кто уходит»."
        ],
        "en": [
          "The sixth wallet sat in a railway-station deposit box.",
          "Inside, the same scheme: twelve definitions, not one plain word.",
          "ORACLE signed the page: 'for those who leave'."
        ],
        "es": [
          "La sexta billetera estaba en una taquilla de la estación de tren.",
          "Dentro, el mismo esquema: doce definiciones, ni una sola palabra clara.",
          "ORACLE firmó la página: 'para aquellos que se van'."
        ],
        "pt": [
          "A sexta carteira estava num armário de depósito da estação ferroviária.",
          "Dentro, o mesmo esquema: doze definições, nenhuma palavra clara.",
          "ORACLE assinou a página: 'para aqueles que partem'."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ (лист из ячейки №1147):",
          "   Двенадцать строк, напечатанных на механической машинке.",
          "   На обороте — расписание поездов и одно обведённое слово в конце списка."
        ],
        "en": [
          "FRAGMENT (page from box #1147):",
          "   Twelve lines typed on a mechanical typewriter.",
          "   On the back: a train timetable with one word circled at the end of the list."
        ],
        "es": [
          "FRAGMENTO (página de la caja n.º 1147):",
          "   Doce líneas escritas en una máquina de escribir mecánica.",
          "   Al dorso: un horario de trenes con una palabra rodeada al final de la lista."
        ],
        "pt": [
          "FRAGMENTO (página da caixa nº 1147):",
          "   Doze linhas datilografadas em uma máquina de escrever mecânica.",
          "   No verso: um horário de trem com uma palavra circulada no final da lista."
        ]
      },
      "clues": {
        "ru": [
          " 1. c__  Домашний хищник, который выбрал диван.",
          " 2. s____  Качели во дворе — и джаз в подвале.",
          " 3. f___  Ткань на мачте; и признак, который либо 0, либо 1.",
          " 4. e______  Наука о нехватке; и самый дешёвый класс в самолёте.",
          " 5. s______  Бетонная чаша, где по субботам кричат болельщики.",
          " 6. a____  Без никого: так остаётся узел без пиров.",
          " 7. c____  Взбивать масло — и уходить клиентами из отчёта.",
          " 8. s____  Расстояние, делённое на время.",
          " 9. u_____  Такой, какого во множестве ровно один.",
          "10. p____  Заплата на джинсах — и на ядре системы.",
          "11. r_____  Бумага на столе начальника, которую никто не дочитывает.",
          "12. t____  Состав на рельсах; и то, что делают с нейросетью.",
          "",
          "Рядом с каждой строкой: первая буква и длина слова. SEARCH <буква> покажет варианты."
        ],
        "en": [
          " 1. c__  The house predator that chose the couch.",
          " 2. s____  A seat in the playground — and jazz in the basement.",
          " 3. f___  Cloth on a mast; also a marker that is either 0 or 1.",
          " 4. e______  The science of scarcity; also the cheapest cabin class.",
          " 5. s______  A concrete bowl where the fans shout on Saturdays.",
          " 6. a____  With nobody else: how a node ends up with no peers.",
          " 7. c____  To beat butter — and to lose customers in a report.",
          " 8. s____  Distance divided by time.",
          " 9. u_____  Such that the set contains exactly one.",
          "10. p____  A mend on jeans — and on the system kernel.",
          "11. r_____  The paper on the boss's desk that nobody reads to the end.",
          "12. t____  Cars on rails; also what you do to a neural network.",
          "",
          "Beside each line: the word's first letter and length. SEARCH <letter> lists the options."
        ],
        "es": [
          " 1. c__  El depredador doméstico que eligió el sofá.",
          " 2. s____  Un asiento en el patio de recreo — y jazz en el sótano.",
          " 3. f___  Tela en un mástil; también un marcador que es 0 o 1.",
          " 4. e______  La ciencia de la escasez; también la clase más barata en cabina.",
          " 5. s______  Un cuenco de hormigón donde la hinchada grita los sábados.",
          " 6. a____  Sin nadie más: así queda un nodo sin pares.",
          " 7. c____  Batir mantequilla — y perder clientes en un informe.",
          " 8. s____  Distancia dividida por tiempo.",
          " 9. u_____  Tal que el conjunto contiene exactamente uno.",
          "10. p____  Un remiendo en los vaqueros — y en el núcleo del sistema.",
          "11. r_____  El papel en el escritorio del jefe que nadie lee hasta el final.",
          "12. t____  Coches sobre raíles; también lo que le haces a una red neuronal.",
          "",
          "Junto a cada línea: la primera letra y el largo de la palabra. SEARCH <letra> lista las opciones."
        ],
        "pt": [
          " 1. c__  O predador doméstico que escolheu o sofá.",
          " 2. s____  Um assento no parquinho — e jazz no porão.",
          " 3. f___  Pano em um mastro; também um marcador que é 0 ou 1.",
          " 4. e______  A ciência da escassez; também a classe de cabine mais barata.",
          " 5. s______  Uma tigela de concreto onde a torcida grita aos sábados.",
          " 6. a____  Sem mais ninguém: assim fica um nó sem pares.",
          " 7. c____  Bater manteiga — e perder clientes em um relatório.",
          " 8. s____  Distância dividida pelo tempo.",
          " 9. u_____  Tal que o conjunto contém exatamente um.",
          "10. p____  Um remendo em jeans — e no kernel do sistema.",
          "11. r_____  O papel na mesa do chefe que ninguém lê até o fim.",
          "12. t____  Carros sobre trilhos; também o que você faz com uma rede neural.",
          "",
          "Ao lado de cada linha: a primeira letra e o tamanho da palavra. SEARCH <letra> lista as opções."
        ]
      },
      "hints": {
        "ru": [
          "Первые четыре: cat, swing, flag, economy.",
          "Строки 5-8: stadium, alone, churn, speed.",
          "Строки 9-12: unique, patch, report, train."
        ],
        "en": [
          "First four: cat, swing, flag, economy.",
          "Lines 5-8: stadium, alone, churn, speed.",
          "Lines 9-12: unique, patch, report, train."
        ],
        "es": [
          "Primeros cuatro: cat, swing, flag, economy.",
          "Líneas 5-8: stadium, alone, churn, speed.",
          "Líneas 9-12: unique, patch, report, train."
        ],
        "pt": [
          "Primeiros quatro: cat, swing, flag, economy.",
          "Linhas 5-8: stadium, alone, churn, speed.",
          "Linhas 9-12: unique, patch, report, train."
        ]
      },
      "epilogue": {
        "ru": [
          "Ячейка пуста, кошелёк нет. Legacy-адрес чист, но по ветке Native SegWit",
          "прошли настоящие переводы: запусти SWEEP и сравни все три пути.",
          "Кто-то перегоняет через него мелкие суммы. Кто именно, в этом деле не знает никто.",
          "«Для тех, кто уходит». В отчёте отток это клиенты за дверью. В книге это строка."
        ],
        "en": [
          "The box is empty, the wallet is not. The legacy address is clean, but the",
          "Native SegWit branch carries genuine transfers: run SWEEP to compare all three paths.",
          "Someone keeps moving small amounts through. Nobody in this file knows who.",
          "'For those who leave.' In a report, churn is customers walking out.",
          "In a book, it is a line."
        ],
        "es": [
          "La caja está vacía, la billetera no. La dirección Legacy está limpia, pero la",
          "rama Native SegWit lleva transferencias genuinas:",
          "corré SWEEP para comparar las tres rutas.",
          "Alguien sigue pasando montos chicos por ahí. Nadie en este expediente sabe quién.",
          "'Para los que se van.' En un informe, churn es la clientela que se va.",
          "En un libro, es una línea."
        ],
        "pt": [
          "A caixa está vazia, a carteira não. O endereço legacy está limpo, mas o",
          "ramo Native SegWit traz transferências genuínas: rode SWEEP para comparar os três caminhos.",
          "Alguém segue passando pequenas quantias por ali. Ninguém neste arquivo sabe quem.",
          "'Para os que partem.' Num relatório, churn é cliente indo embora.",
          "Num livro, é uma linha."
        ]
      }
    },
    {
      "id": 7,
      "codename": {
        "ru": "СОСУД",
        "en": "VESSEL",
        "es": "RECIPIENTE",
        "pt": "RECIPIENTE"
      },
      "difficulty": 4,
      "fingerprint": "b1bff22ae077ce1ae482e4dcb01c144ff8a44e97fbb3f3a5f62567f4ac19da7c",
      "kind": "words",
      "brief": {
        "ru": [
          "Седьмой кошелёк ORACLE спрятал в судовом журнале сухогруза «Кассандра».",
          "Двенадцать определений, написанных поверх записей о погоде."
        ],
        "en": [
          "ORACLE hid the seventh wallet in the log book of the freighter 'Cassandra'.",
          "Twelve definitions written over the weather entries."
        ],
        "es": [
          "ORACLE ocultó la séptima billetera en el libro de registro del carguero 'Cassandra'.",
          "Doce definiciones escritas sobre las entradas meteorológicas."
        ],
        "pt": [
          "ORACLE escondeu a sétima carteira no diário de bordo do cargueiro 'Cassandra'.",
          "Doze definições escritas sobre os registros meteorológicos."
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ (судовой журнал, страница вырвана и вклеена обратно):",
          "   Двенадцать строк чужим почерком.",
          "   Сверху приписка ORACLE: «первое слово — про этот корабль и про мою кровь одновременно»."
        ],
        "en": [
          "FRAGMENT (ship's log, a page torn out and glued back):",
          "   Twelve lines in someone else's handwriting.",
          "   ORACLE's note above them: 'the first word means this ship and my blood at once'."
        ],
        "es": [
          "FRAGMENTO (registro de la nave, una página arrancada y pegada de nuevo):",
          "   Doce líneas con la letra de alguien más.",
          "   Nota de ORACLE sobre ellas: 'the first word means this ship and my blood at once'."
        ],
        "pt": [
          "FRAGMENTO (diário de bordo, uma página arrancada e colada de volta):",
          "   Doze linhas na caligrafia de outra pessoa.",
          "   Nota de ORACLE acima delas: 'the first word means this ship and my blood at once'."
        ]
      },
      "clues": {
        "ru": [
          " 1. И сосуд, и корабль, и вена — одно английское слово.",
          " 2. Ступени, которые сами не стоят — их приставляют.",
          " 3. Изменить; от алтаря отличается одной буквой.",
          " 4. То, что ловит try/except.",
          " 5. Уровень власти, стоящий над штатами.",
          " 6. Брат или сестра — одним словом.",
          " 7. Комната, где текст притворяется голосом.",
          " 8. Навык, записанный в личном деле.",
          " 9. Термоядерный реактор в ста пятидесяти миллионах километров.",
          "10. Песок, переживший огонь.",
          "11. Створка, решающая, куда пойдёт поток.",
          "12. Тысяча слов, уместившихся в один файл."
        ],
        "en": [
          " 1. A container, a ship, and a vein — one English word.",
          " 2. Rungs that cannot stand alone — you lean them.",
          " 3. To change; one letter away from an altar.",
          " 4. What try/except catches.",
          " 5. The level of power that stands above the states.",
          " 6. Brother or sister, in a single word.",
          " 7. A room where text pretends to be a voice.",
          " 8. A skill recorded in a personnel file.",
          " 9. A fusion reactor one hundred fifty million kilometres away.",
          "10. Sand that survived fire.",
          "11. The gate that decides where the flow goes.",
          "12. A thousand words that fit into one file."
        ],
        "es": [
          " 1. Un contenedor, un barco y una vena: una sola palabra en inglés.",
          " 2. Peldaños que no se sostienen solos: te apoyas en ellos.",
          " 3. Cambiar; a una letra de distancia de un altar.",
          " 4. Lo que atrapa un try/except.",
          " 5. El nivel de poder que está por encima de los estados.",
          " 6. Hermano o hermana, en una sola palabra.",
          " 7. Una sala donde el texto finge ser una voz.",
          " 8. Una habilidad registrada en un expediente personal.",
          " 9. Un reactor de fusión a ciento cincuenta millones de kilómetros.",
          "10. Arena que sobrevivió al fuego.",
          "11. La compuerta que decide hacia dónde va el flujo.",
          "12. Mil palabras que caben en un solo archivo."
        ],
        "pt": [
          " 1. Um contêiner, um navio e uma veia — uma palavra em inglês.",
          " 2. Degraus que não se sustentam sozinhos — você os encosta.",
          " 3. Mudar; a uma letra de distância de um altar.",
          " 4. O que try/except captura.",
          " 5. O nível de poder que está acima dos estados.",
          " 6. Irmão ou irmã, em uma única palavra.",
          " 7. Uma sala onde o texto finge ser uma voz.",
          " 8. Uma habilidade registrada em um arquivo de pessoal.",
          " 9. Um reator de fusão a cento e cinquenta milhões de quilômetros de distância.",
          "10. Areia que sobreviveu ao fogo.",
          "11. O portão que decide para onde o fluxo vai.",
          "12. Mil palavras que cabem em um único arquivo."
        ]
      },
      "hints": {
        "ru": [
          "Первые четыре: vessel, ladder, alter, error.",
          "Строки 5-8: federal, sibling, chat, ability.",
          "Строки 9-12: sun, glass, valve, picture."
        ],
        "en": [
          "First four: vessel, ladder, alter, error.",
          "Lines 5-8: federal, sibling, chat, ability.",
          "Lines 9-12: sun, glass, valve, picture."
        ],
        "es": [
          "Primeros cuatro: vessel, ladder, alter, error.",
          "Líneas 5-8: federal, sibling, chat, ability.",
          "Líneas 9-12: sun, glass, valve, picture."
        ],
        "pt": [
          "Primeiros quatro: vessel, ladder, alter, error.",
          "Linhas 5-8: federal, sibling, chat, ability.",
          "Linhas 9-12: sun, glass, valve, picture."
        ]
      },
      "epilogue": {
        "ru": [
          "«Кассандра» затонула в прошлом марте. Журнал кто-то вынес до того, как вода дошла до мостика.",
          "Legacy-адрес этого сида не тронут ни разу, зато по Nested SegWit прошли девять транзакций.",
          "Остался один кошелёк. И одно имя, которое ORACLE так и не написал целиком."
        ],
        "en": [
          "The 'Cassandra' sank last March. Someone carried the log out before the water reached the bridge.",
          "This seed's legacy address was never touched, yet its Nested SegWit path saw nine transactions.",
          "One wallet remains. And one name ORACLE never wrote out in full."
        ],
        "es": [
          "El 'Cassandra' se hundió el pasado marzo. Alguien sacó el registro antes de que el agua llegara al puente.",
          "La dirección de legado de esta semilla nunca fue tocada, pero su ruta Nested SegWit registró nueve transacciones.",
          "Solo queda una billetera. Y un nombre que ORACLE nunca escribió por completo."
        ],
        "pt": [
          "O 'Cassandra' afundou em março passado. Alguém levou o registro antes que a água chegasse à ponte.",
          "O endereço legado desta seed nunca foi tocado, mas seu caminho Nested SegWit registrou nove transações.",
          "Uma carteira permanece. E um nome que o ORACLE nunca escreveu por completo."
        ]
      }
    },
    {
      "id": 8,
      "codename": {
        "ru": "ПОСЛЕДНЯЯ СХЕМА",
        "en": "LAST SCHEME",
        "es": "ÚLTIMO ESQUEMA",
        "pt": "ÚLTIMO ESQUEMA"
      },
      "difficulty": 5,
      "fingerprint": "6d828debd306e21a02511899832f7ee5591de0693b2f2bd78967fb1e09bafdbb",
      "kind": "words",
      "requires": [
        1,
        2,
        3,
        4,
        5,
        6,
        7
      ],
      "brief": {
        "ru": [
          "Восьмой кошелёк ORACLE не прятал. Он оставил его на виду — в открытом письме на имя ESCRIBANÍA CERO.",
          "«Если ты читаешь это, детектив, значит семь предыдущих ты уже открыл.",
          " Последние двенадцать слов — про то, как всё началось.»"
        ],
        "en": [
          "ORACLE did not hide the eighth wallet. He left it in plain sight — in an open letter addressed to ESCRIBANÍA CERO.",
          "'If you are reading this, detective, you have already opened the previous seven.",
          " These last twelve words are about how it all began.'"
        ],
        "es": [
          "ORACLE no ocultó la octava billetera. La dejó a la vista, en una carta abierta dirigida a ESCRIBANÍA CERO.",
          "'Si estás leyendo esto, detective, es que ya has abierto las siete anteriores.",
          " Estas últimas doce palabras tratan sobre cómo empezó todo.'"
        ],
        "pt": [
          "ORACLE não escondeu a oitava carteira. Ele a deixou à vista — em uma carta aberta endereçada a ESCRIBANÍA CERO.",
          "'Se você está lendo isto, detetive, você já abriu as sete anteriores.",
          " Estas últimas doze palavras são sobre como tudo começou.'"
        ]
      },
      "evidence": {
        "ru": [
          "ФРАГМЕНТ (письмо, доставлено курьером через два дня после исчезновения):",
          "   Двенадцать строк и подпись: ORACLE.",
          "   В правом нижнем углу — отпечаток пальца, который не совпал ни с кем в базе."
        ],
        "en": [
          "FRAGMENT (letter delivered by courier two days after the disappearance):",
          "   Twelve lines and a signature: ORACLE.",
          "   In the lower right corner, a fingerprint matching nobody in the database."
        ],
        "es": [
          "FRAGMENTO (carta entregada por mensajero dos días después de su partida):",
          "   Doce líneas y una firma: ORACLE.",
          "   En la esquina inferior derecha, una huella dactilar que no coincide con nadie en la base de datos."
        ],
        "pt": [
          "FRAGMENTO (carta entregue por um mensageiro dois dias após a partida):",
          "   Doze linhas e uma assinatura: ORACLE.",
          "   No canto inferior direito, uma impressão digital que não consta em nenhum banco de dados."
        ]
      },
      "clues": {
        "ru": [
          " 1. План с отчётливым запахом аферы.",
          " 2. Пятно на рубашке — и место, где назначают встречу.",
          " 3. Свет, пойманный в соль серебра.",
          " 4. Прямоугольник, открывающий двери и счета.",
          " 5. Самый громкий пассажир в самолёте.",
          " 6. То, что не идёт к Магомету.",
          " 7. Любая коробка с прошивкой внутри.",
          " 8. Удар ногой — и команда, вышвыривающая из канала.",
          " 9. Колыбель — и подставка, куда кладут телефонную трубку.",
          "10. Договор, скреплённый не подписью, а страхом.",
          "11. Оператор SQL, склеивающий две таблицы.",
          "12. Взять с обещанием вернуть."
        ],
        "en": [
          " 1. A plan with a distinct smell of fraud.",
          " 2. A stain on a shirt — and the place where a meeting is set.",
          " 3. Light caught in silver salt.",
          " 4. A rectangle that opens doors and accounts.",
          " 5. The loudest passenger on the plane.",
          " 6. The thing that will not come to Muhammad.",
          " 7. Any box with firmware inside.",
          " 8. A blow with the foot — and the command that throws you off a channel.",
          " 9. A crib — and the rest where a telephone handset lies.",
          "10. An agreement sealed by fear rather than a signature.",
          "11. The SQL operator that glues two tables together.",
          "12. To take with a promise to return."
        ],
        "es": [
          " 1. Un plan con un tufo inconfundible a fraude.",
          " 2. Una mancha en la camisa, y el lugar donde se pactó el encuentro.",
          " 3. Luz atrapada en sales de plata.",
          " 4. Un rectángulo que abre puertas y cuentas.",
          " 5. El pasajero más ruidoso del vuelo.",
          " 6. Aquello que no irá a Mahoma.",
          " 7. Cualquier caja con firmware en su interior.",
          " 8. Un golpe con el pie, y el comando que te expulsa de un canal.",
          " 9. Una cuna, y el soporte donde descansa el auricular del teléfono.",
          "10. Un acuerdo sellado por el miedo más que por una firma.",
          "11. El operador SQL que une dos tablas.",
          "12. Tomar algo con la promesa de devolverlo."
        ],
        "pt": [
          " 1. Um plano com um cheiro inconfundível de fraude.",
          " 2. Uma mancha na camisa — e o local onde a reunião foi marcada.",
          " 3. Luz capturada em sal de prata.",
          " 4. Um retângulo que abre portas e contas.",
          " 5. O passageiro mais barulhento do voo.",
          " 6. Aquilo que não vai até Maomé.",
          " 7. Qualquer caixa com firmware dentro.",
          " 8. Um golpe com o pé — e o comando que te expulsa de um canal.",
          " 9. Um berço — e o descanso onde repousa o fone de um telefone.",
          "10. Um acordo selado pelo medo, e não por uma assinatura.",
          "11. O operador SQL que une duas tabelas.",
          "12. Pegar com a promessa de devolver."
        ]
      },
      "hints": {
        "ru": [
          "Первые четыре: scheme, spot, photo, card.",
          "Строки 5-8: baby, mountain, device, kick.",
          "Строки 9-12: cradle, pact, join, borrow."
        ],
        "en": [
          "First four: scheme, spot, photo, card.",
          "Lines 5-8: baby, mountain, device, kick.",
          "Lines 9-12: cradle, pact, join, borrow."
        ],
        "es": [
          "Primeros cuatro: scheme, spot, photo, card.",
          "Líneas 5-8: baby, mountain, device, kick.",
          "Líneas 9-12: cradle, pact, join, borrow."
        ],
        "pt": [
          "Primeiros quatro: scheme, spot, photo, card.",
          "Linhas 5-8: baby, mountain, device, kick.",
          "Linhas 9-12: cradle, pact, join, borrow."
        ]
      },
      "epilogue": {
        "ru": [
          "Восемь из восьми. Терминал молчит дольше обычного, потом печатает:",
          "",
          "\"ты искал деньги, а нашёл слова. я тоже начинал с денег.",
          " все двадцать четыре адреса настоящие — проверь их в любом эксплорере,",
          " не верь мне на слово. по одним прошли сотни транзакций, другие",
          " не видели ни одной. и ни на одном не лежит ничего. это и есть смысл.\"",
          "",
          "                                                    — ORACLE"
        ],
        "en": [
          "Eight of eight. The terminal stays silent longer than usual, then prints:",
          "",
          "\"you were looking for money and found words. i started with money too.",
          " all twenty-four addresses are real — check them in any explorer,",
          " do not take my word for it. some carry hundreds of transactions, others",
          " have never seen one. and not one of them holds anything. that is the point.\"",
          "",
          "                                                    — ORACLE"
        ],
        "es": [
          "Ocho de ocho. El terminal permanece en silencio más tiempo de lo habitual, luego imprime:",
          "",
          "\"buscabas dinero y encontraste palabras. yo también empecé con dinero.",
          " las veinticuatro direcciones son reales — compruébalas en cualquier explorador,",
          " no te fíes de mi palabra. algunas tienen cientos de transacciones, otras",
          " nunca han visto una. y ninguna de ellas contiene nada. ese es el punto.\"",
          "",
          "                                                    — ORACLE"
        ],
        "pt": [
          "Oito de oito. O terminal permanece em silêncio por mais tempo que o habitual, então imprime:",
          "",
          "\"você estava procurando por dinheiro e encontrou palavras. eu comecei com dinheiro também.",
          " todos os vinte e quatro endereços são reais — verifique-os em qualquer explorador,",
          " não acredite apenas na minha palavra. alguns carregam centenas de transações, outros",
          " nunca viram uma. e nenhum deles contém nada. esse é o ponto.\"",
          "",
          "                                                    — ORÁCULO"
        ]
      }
    }
  ]
};

const CASES = CAMPAIGN.cases;

  Object.defineProperties(__exports, {
    CAMPAIGN: { get: () => CAMPAIGN, enumerable: true },
    CASES: { get: () => CASES, enumerable: true },
  });
});

// ---- docs/js/clients.js ----
__define("docs/js/clients.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/clients.json and run tools/build_web_data.py instead.

const CLIENTS = [
  {
    "slug": "escribania",
    "order": 1,
    "name": {
      "ru": "ESCRIBANÍA CERO",
      "en": "ESCRIBANÍA CERO",
      "es": "ESCRIBANÍA CERO",
      "pt": "ESCRIBANÍA CERO"
    },
    "kind": {
      "ru": "частное бюро криминалистики",
      "en": "private forensic bureau",
      "es": "oficina forense privada",
      "pt": "agência de perícia privada"
    },
    "district": {
      "ru": "Микросентро, La City",
      "en": "Microcentro, La City",
      "es": "Microcentro, La City",
      "pt": "Microcentro, La City"
    },
    "difficulty": [
      1,
      3
    ],
    "creed": {
      "ru": [
        "ESCRIBANÍA CERO не владеет ничем и не хочет владеть. Он находит.",
        "Восемь этажей серверов в переулке за Реконкистой, ни одного окна, и договор,",
        "в котором нет слова «изъятие» — только «восстановление законного доступа».",
        "Платят аккуратно, в срок и по официальному курсу. Это единственный заказчик,",
        "который скажет тебе правду о том, что ты нашёл."
      ],
      "en": [
        "ESCRIBANÍA CERO owns nothing and wants to own nothing. It finds.",
        "Eight floors of servers in a lane off Reconquista, not one window, and a contract",
        "that never says 'seizure' — only 'restoration of lawful access'.",
        "They pay carefully, on time, and at the official rate. This is the one client",
        "who will tell you the truth about what you found."
      ],
      "es": [
        "ESCRIBANÍA CERO no posee nada y no quiere poseer nada. Solo encuentra.",
        "Ocho pisos de servidores en un callejón cerca de Reconquista, ni una sola ventana, y un contrato",
        "que nunca dice 'incautación', solo 'restauración de acceso legal'.",
        "Pagan con cuidado, a tiempo y a la tarifa oficial. Este es el único cliente",
        "que te dirá la verdad sobre lo que encontraste."
      ],
      "pt": [
        "A ESCRIBANÍA CERO não possui nada e não quer possuir nada. Ela encontra.",
        "Oito andares de servidores em um beco perto da Reconquista, nem uma janela sequer, e um contrato",
        "que nunca diz 'apreensão' — apenas 'restauração de acesso legal'.",
        "Eles pagam com cuidado, em dia e na taxa oficial. Este é o único cliente",
        "que lhe dirá a verdade sobre o que você encontrou."
      ]
    },
    "dialect": {
      "ru": "ESCRIBANÍA CERO думает энтропией. Их аналитики восстанавливают не слова, а байты, из которых слова выросли.",
      "en": "ESCRIBANÍA CERO thinks in entropy. Their analysts recover not words but the bytes the words grew from.",
      "es": "ESCRIBANÍA CERO piensa en entropía. Sus analistas no recuperan palabras, sino los bytes de los que nacieron esas palabras.",
      "pt": "A ESCRIBANÍA CERO pensa em entropia. Seus analistas não recuperam palavras, mas os bytes dos quais as palavras brotaram."
    },
    "archetypes": [
      "entropy_pattern",
      "index_math",
      "unique_prefix"
    ],
    "acts": {
      "ru": [
        "ПРОВЕРКА",
        "ПОДРЯД",
        "АУДИТ",
        "ЗАКРЫТЫЙ КОНТУР"
      ],
      "en": [
        "VETTING",
        "CONTRACT",
        "AUDIT",
        "CLOSED LOOP"
      ],
      "es": [
        "VERIFICACIÓN",
        "CONTRATO",
        "AUDITORÍA",
        "BUCLE CERRADO"
      ],
      "pt": [
        "TRIAGEM",
        "CONTRATO",
        "AUDITORIA",
        "CICLO FECHADO"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ХОЛОДНЫЙ",
          "ЧИСТЫЙ",
          "ЗАВЕРЕННЫЙ",
          "НУЛЕВОЙ",
          "ТИХИЙ",
          "ПРЯМОЙ",
          "СУХОЙ",
          "ЗАКРЫТЫЙ"
        ],
        "en": [
          "COLD",
          "CLEAN",
          "CERTIFIED",
          "ZERO",
          "QUIET",
          "DIRECT",
          "DRY",
          "SEALED"
        ],
        "ru_forms": [
          {
            "m": "ХОЛОДНЫЙ",
            "f": "ХОЛОДНАЯ",
            "n": "ХОЛОДНОЕ"
          },
          {
            "m": "ЧИСТЫЙ",
            "f": "ЧИСТАЯ",
            "n": "ЧИСТОЕ"
          },
          {
            "m": "ЗАВЕРЕННЫЙ",
            "f": "ЗАВЕРЕННАЯ",
            "n": "ЗАВЕРЕННОЕ"
          },
          {
            "m": "НУЛЕВОЙ",
            "f": "НУЛЕВАЯ",
            "n": "НУЛЕВОЕ"
          },
          {
            "m": "ТИХИЙ",
            "f": "ТИХАЯ",
            "n": "ТИХОЕ"
          },
          {
            "m": "ПРЯМОЙ",
            "f": "ПРЯМАЯ",
            "n": "ПРЯМОЕ"
          },
          {
            "m": "СУХОЙ",
            "f": "СУХАЯ",
            "n": "СУХОЕ"
          },
          {
            "m": "ЗАКРЫТЫЙ",
            "f": "ЗАКРЫТАЯ",
            "n": "ЗАКРЫТОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "FRÍO",
            "f": "FRÍA"
          },
          {
            "m": "LIMPIO",
            "f": "LIMPIA"
          },
          {
            "m": "CERTIFICADO",
            "f": "CERTIFICADA"
          },
          {
            "m": "CERO",
            "f": "CERO"
          },
          {
            "m": "SILENCIOSO",
            "f": "SILENCIOSA"
          },
          {
            "m": "DIRECTO",
            "f": "DIRECTA"
          },
          {
            "m": "SECO",
            "f": "SECA"
          },
          {
            "m": "SELLADO",
            "f": "SELLADA"
          }
        ],
        "pt_forms": [
          {
            "m": "FRIO",
            "f": "FRIA"
          },
          {
            "m": "LIMPO",
            "f": "LIMPA"
          },
          {
            "m": "CERTIFICADO",
            "f": "CERTIFICADA"
          },
          {
            "m": "ZERO",
            "f": "ZERO"
          },
          {
            "m": "SILENCIOSO",
            "f": "SILENCIOSA"
          },
          {
            "m": "DIRETO",
            "f": "DIRETA"
          },
          {
            "m": "SECO",
            "f": "SECA"
          },
          {
            "m": "SELADO",
            "f": "SELADA"
          }
        ],
        "es": [
          "FRÍO",
          "LIMPIO",
          "CERTIFICADO",
          "CERO",
          "SILENCIOSO",
          "DIRECTO",
          "SECO",
          "SELLADO"
        ],
        "pt": [
          "FRIO",
          "LIMPO",
          "CERTIFICADO",
          "ZERO",
          "SILENCIOSO",
          "DIRETO",
          "SECO",
          "SELADO"
        ]
      },
      "noun": {
        "ru": [
          "ПРОТОКОЛ",
          "РЕЕСТР",
          "ОСТАТОК",
          "ПЕРЕВОД",
          "ДЕПОЗИТ",
          "ОРДЕР",
          "БАЛАНС",
          "ИНДЕКС"
        ],
        "en": [
          "PROTOCOL",
          "LEDGER",
          "REMAINDER",
          "TRANSFER",
          "DEPOSIT",
          "WARRANT",
          "BALANCE",
          "INDEX"
        ],
        "ru_gender": [
          "m",
          "m",
          "m",
          "m",
          "m",
          "m",
          "m",
          "m"
        ],
        "es": [
          "PROTOCOLO",
          "LIBRO MAYOR",
          "RESTO",
          "TRANSFERENCIA",
          "DEPÓSITO",
          "ORDEN",
          "SALDO",
          "ÍNDICE"
        ],
        "pt": [
          "PROTOCOLO",
          "REGISTRO",
          "RESTO",
          "TRANSFERÊNCIA",
          "DEPÓSITO",
          "MANDADO",
          "SALDO",
          "ÍNDICE"
        ],
        "es_gender": [
          "m",
          "m",
          "m",
          "f",
          "m",
          "f",
          "m",
          "m"
        ],
        "pt_gender": [
          "m",
          "m",
          "m",
          "f",
          "m",
          "m",
          "m",
          "m"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "выписка из терминала ESCRIBANÍA CERO",
        "лента аудита, распечатанная на матричном принтере",
        "служебная записка без подписи",
        "дамп памяти рабочей станции"
      ],
      "en": [
        "a ESCRIBANÍA CERO terminal statement",
        "an audit tape off a dot-matrix printer",
        "an unsigned internal memo",
        "a workstation memory dump"
      ],
      "es": [
        "un extracto de terminal ESCRIBANÍA CERO",
        "una cinta de auditoría de una impresora matricial",
        "un memorando interno sin firma",
        "un volcado de memoria de estación de trabajo"
      ],
      "pt": [
        "um extrato de terminal da ESCRIBANÍA CERO",
        "uma fita de auditoria de uma impressora matricial",
        "um memorando interno sem assinatura",
        "um despejo de memória de estação de trabalho"
      ]
    },
    "payoff": {
      "ru": "ESCRIBANÍA CERO переводит гонорар в течение часа и не задаёт вопросов о том, что ещё ты видел.",
      "en": "ESCRIBANÍA CERO wires the fee within the hour and asks nothing about what else you saw.",
      "es": "ESCRIBANÍA CERO transfiere los honorarios en menos de una hora y no pregunta nada sobre qué más viste.",
      "pt": "A ESCRIBANÍA CERO transfere o pagamento dentro de uma hora e não faz perguntas sobre o que mais você viu."
    },
    "board_key": "meridian"
  },
  {
    "slug": "martillero",
    "order": 2,
    "name": {
      "ru": "MARTILLERO",
      "en": "MARTILLERO",
      "es": "MARTILLERO",
      "pt": "MARTILLERO"
    },
    "kind": {
      "ru": "серый фонд, аукционный дом",
      "en": "grey fund, auction house",
      "es": "fondo gris, casa de subastas",
      "pt": "fundo cinza, casa de leilões"
    },
    "district": {
      "ru": "Реколета",
      "en": "Recoleta",
      "es": "Recoleta",
      "pt": "Recoleta"
    },
    "difficulty": [
      2,
      4
    ],
    "creed": {
      "ru": [
        "MARTILLERO продаёт картины, которых никто не видел, людям, которых никто не знает.",
        "Зал на Кинтана, вход со двора, каталог печатают в двенадцати экземплярах.",
        "В их бумагах не встречается слово «деньги» — только «предмет», «оценка» и «переход права»,",
        "а расчёт идёт через cueva на Флориде, где курс называют шёпотом.",
        "Каждый лот уходит по цене, в которой зашит номер. Числа тут важнее холста."
      ],
      "en": [
        "MARTILLERO sells paintings nobody has seen to people nobody knows.",
        "A room on Quintana, entrance through the courtyard, catalogue printed in twelve copies.",
        "Their paperwork never says 'money' — only 'lot', 'appraisal' and 'transfer of title',",
        "and settlement runs through a cueva off Florida where the rate is quoted in a whisper.",
        "Every lot closes at a price with a number sewn into it. The figures matter more than the canvas."
      ],
      "es": [
        "MARTILLERO vende cuadros que nadie ha visto a gente que nadie conoce.",
        "Una habitación en Quintana, entrada por el patio, catálogo impreso en doce copias.",
        "Su papeleo nunca dice 'dinero', solo 'lote', 'tasación' y 'transferencia de título',",
        "y la liquidación se hace en una cueva cerca de Florida donde la tasa se cotiza en un susurro.",
        "Cada lote se cierra a un precio con un número cosido en él. Las cifras importan más que el lienzo."
      ],
      "pt": [
        "A MARTILLERO vende pinturas que ninguém viu para pessoas que ninguém conhece.",
        "Uma sala na Quintana, entrada pelo pátio, catálogo impresso em doze cópias.",
        "A papelada deles nunca diz 'dinheiro' — apenas 'lote', 'avaliação' e 'transferência de título',",
        "e o acerto é feito através de uma cueva perto da Florida, onde a taxa é sussurrada.",
        "Cada lote fecha a um preço com um número costurado nele. Os números importam mais do que a tela."
      ]
    },
    "dialect": {
      "ru": "MARTILLERO прячет слова в суммах. Смотри не на лот, а на последние цифры цены.",
      "en": "MARTILLERO hides words inside amounts. Never mind the lot — read the last digits of the price.",
      "es": "EL MARTILLERO esconde palabras en los importes. Olvida el resto: lee los últimos dígitos del precio.",
      "pt": "O MARTILLERO esconde palavras dentro de quantias. Esqueça o lote — leia os últimos dígitos do preço."
    },
    "archetypes": [
      "ledger_amounts",
      "mirror_index",
      "index_math"
    ],
    "acts": {
      "ru": [
        "ПРЕДПРОСМОТР",
        "ТОРГИ",
        "МОЛОТОК",
        "ЧАСТНАЯ ПРОДАЖА"
      ],
      "en": [
        "PREVIEW",
        "BIDDING",
        "THE HAMMER",
        "PRIVATE SALE"
      ],
      "es": [
        "VISTA PREVIA",
        "PUJA",
        "EL MARTILLO",
        "VENTA PRIVADA"
      ],
      "pt": [
        "PRÉ-VISUALIZAÇÃO",
        "LANCE",
        "O MARTELO",
        "VENDA PRIVADA"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ПОЗДНИЙ",
          "БАРХАТНЫЙ",
          "АНОНИМНЫЙ",
          "ЗАКРЫТЫЙ",
          "ВЕЧЕРНИЙ",
          "ФАЛЬШИВЫЙ",
          "ЗОЛОЧЁНЫЙ",
          "СНЯТЫЙ"
        ],
        "en": [
          "LATE",
          "VELVET",
          "ANONYMOUS",
          "CLOSED",
          "EVENING",
          "FORGED",
          "GILDED",
          "WITHDRAWN"
        ],
        "ru_forms": [
          {
            "m": "ПОЗДНИЙ",
            "f": "ПОЗДНЯЯ",
            "n": "ПОЗДНЕЕ"
          },
          {
            "m": "БАРХАТНЫЙ",
            "f": "БАРХАТНАЯ",
            "n": "БАРХАТНОЕ"
          },
          {
            "m": "АНОНИМНЫЙ",
            "f": "АНОНИМНАЯ",
            "n": "АНОНИМНОЕ"
          },
          {
            "m": "ЗАКРЫТЫЙ",
            "f": "ЗАКРЫТАЯ",
            "n": "ЗАКРЫТОЕ"
          },
          {
            "m": "ВЕЧЕРНИЙ",
            "f": "ВЕЧЕРНЯЯ",
            "n": "ВЕЧЕРНЕЕ"
          },
          {
            "m": "ФАЛЬШИВЫЙ",
            "f": "ФАЛЬШИВАЯ",
            "n": "ФАЛЬШИВОЕ"
          },
          {
            "m": "ЗОЛОЧЁНЫЙ",
            "f": "ЗОЛОЧЁНАЯ",
            "n": "ЗОЛОЧЁНОЕ"
          },
          {
            "m": "СНЯТЫЙ",
            "f": "СНЯТАЯ",
            "n": "СНЯТОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "TARDÍO",
            "f": "TARDÍA"
          },
          {
            "m": "DE TERCIOPELO",
            "f": "DE TERCIOPELO"
          },
          {
            "m": "ANÓNIMO",
            "f": "ANÓNIMA"
          },
          {
            "m": "CERRADO",
            "f": "CERRADA"
          },
          {
            "m": "VESPERTINO",
            "f": "VESPERTINA"
          },
          {
            "m": "FALSIFICADO",
            "f": "FALSIFICADA"
          },
          {
            "m": "DORADO",
            "f": "DORADA"
          },
          {
            "m": "RETIRADO",
            "f": "RETIRADA"
          }
        ],
        "pt_forms": [
          {
            "m": "TARDIO",
            "f": "TARDIA"
          },
          {
            "m": "DE VELUDO",
            "f": "DE VELUDO"
          },
          {
            "m": "ANÔNIMO",
            "f": "ANÔNIMA"
          },
          {
            "m": "FECHADO",
            "f": "FECHADA"
          },
          {
            "m": "VESPERTINO",
            "f": "VESPERTINA"
          },
          {
            "m": "FORJADO",
            "f": "FORJADA"
          },
          {
            "m": "DOURADO",
            "f": "DOURADA"
          },
          {
            "m": "RETIRADO",
            "f": "RETIRADA"
          }
        ],
        "es": [
          "TARDÍO",
          "DE TERCIOPELO",
          "ANÓNIMO",
          "CERRADO",
          "VESPERTINO",
          "FALSIFICADO",
          "DORADO",
          "RETIRADO"
        ],
        "pt": [
          "TARDIO",
          "DE VELUDO",
          "ANÔNIMO",
          "FECHADO",
          "VESPERTINO",
          "FORJADO",
          "DOURADO",
          "RETIRADO"
        ]
      },
      "noun": {
        "ru": [
          "ЛОТ",
          "МОЛОТОК",
          "КАТАЛОГ",
          "ОЦЕНКА",
          "ПОДПИСЬ",
          "РАМА",
          "ЗАЛОГ",
          "КОМИССИЯ"
        ],
        "en": [
          "LOT",
          "HAMMER",
          "CATALOGUE",
          "APPRAISAL",
          "SIGNATURE",
          "FRAME",
          "PLEDGE",
          "COMMISSION"
        ],
        "ru_gender": [
          "m",
          "m",
          "m",
          "f",
          "f",
          "f",
          "m",
          "f"
        ],
        "es": [
          "LOTE",
          "MARTILLO",
          "CATÁLOGO",
          "TASACIÓN",
          "FIRMA",
          "MARCO",
          "PROMESA",
          "COMISIÓN"
        ],
        "pt": [
          "LOTE",
          "MARTELO",
          "CATÁLOGO",
          "AVALIAÇÃO",
          "ASSINATURA",
          "MOLDURA",
          "PROMESSA",
          "COMISSÃO"
        ],
        "es_gender": [
          "m",
          "m",
          "m",
          "f",
          "f",
          "m",
          "f",
          "f"
        ],
        "pt_gender": [
          "m",
          "m",
          "m",
          "f",
          "f",
          "f",
          "f",
          "f"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "страница аукционного каталога",
        "квитанция о переходе права",
        "счёт, выписанный от руки",
        "список отозванных лотов"
      ],
      "en": [
        "a page from the auction catalogue",
        "a transfer-of-title receipt",
        "a hand-written invoice",
        "a list of withdrawn lots"
      ],
      "es": [
        "una página del catálogo de la subasta",
        "un recibo de transferencia de titularidad",
        "una factura escrita a mano",
        "una lista de lotes retirados"
      ],
      "pt": [
        "uma página do catálogo de leilão",
        "um recibo de transferência de propriedade",
        "uma fatura escrita à mão",
        "uma lista de lotes retirados"
      ]
    },
    "payoff": {
      "ru": "MARTILLERO присылает конверт без обратного адреса. Внутри — сумма и ни одного слова.",
      "en": "MARTILLERO sends an envelope with no return address. Inside: a sum, and not one word.",
      "es": "MARTILLERO envía un sobre sin remitente. Dentro: una suma, y ni una sola palabra.",
      "pt": "O MARTILLERO envia um envelope sem remetente. Dentro: uma quantia, e nenhuma palavra."
    },
    "board_key": "seventh-sign"
  },
  {
    "slug": "bajofondo",
    "order": 3,
    "name": {
      "ru": "BAJOFONDO",
      "en": "BAJOFONDO",
      "es": "BAJOFONDO",
      "pt": "BAJOFONDO"
    },
    "kind": {
      "ru": "подводные дата-убежища",
      "en": "subsea data havens",
      "es": "refugios de datos submarinos",
      "pt": "refúgios de dados submarinos"
    },
    "district": {
      "ru": "Дарсена-Сур",
      "en": "Dársena Sur",
      "es": "Dársena Sur",
      "pt": "Doca Sul"
    },
    "difficulty": [
      2,
      4
    ],
    "creed": {
      "ru": [
        "BAJOFONDO выкупила семь списанных буровых и утопила в них по дата-центру.",
        "Ла-Плата для этого слишком мелкая — платформы стоят дальше, за Мар-дель-Платой,",
        "где шельф наконец обрывается. В городе у них только контора в Дарсена-Сур и катер.",
        "Сто девяносто метров воды — лучший фаервол из придуманных: до него не доплывёт ни один ордер.",
        "Всё, что попадает на платформу, они кладут в сетку координат. Даже слова."
      ],
      "en": [
        "BAJOFONDO bought seven decommissioned rigs and sank a data centre into each.",
        "The Plata is far too shallow for that — the platforms sit out past Mar del Plata,",
        "where the shelf finally drops away. In the city they keep an office at Dársena Sur and a launch.",
        "A hundred and ninety metres of water is the finest firewall ever devised: no warrant swims that far.",
        "Everything that reaches a platform gets filed into a coordinate grid. Words included."
      ],
      "es": [
        "BAJOFONDO compró siete plataformas fuera de servicio y hundió un centro de datos en cada una.",
        "El Plata es demasiado poco profundo para eso; las plataformas se asientan más allá de Mar del Plata,",
        "donde la plataforma continental finalmente cae. En la ciudad mantienen una oficina en Dársena Sur y una lancha.",
        "Ciento noventa metros de agua son el mejor firewall jamás diseñado: ninguna orden judicial nada tan profundo.",
        "Todo lo que llega a una plataforma se archiva en una cuadrícula de coordenadas. Palabras incluidas."
      ],
      "pt": [
        "O BAJOFONDO comprou sete plataformas descomissionadas e afundou um centro de dados em cada uma.",
        "O Plata é raso demais para isso — as plataformas ficam além de Mar del Plata,",
        "onde a plataforma continental finalmente despenca. Na cidade, eles mantêm um escritório em Dársena Sur e uma lancha.",
        "Cento e noventa metros de água são o melhor firewall já criado: nenhum mandado nada tão fundo.",
        "Tudo o que chega a uma plataforma é arquivado em uma grade de coordenadas. Palavras incluídas."
      ]
    },
    "dialect": {
      "ru": "BAJOFONDO раскладывает словарь по сетке: 128 рядов на 16 колонок. Слово — это точка на карте.",
      "en": "BAJOFONDO lays the wordlist on a grid: 128 rows by 16 columns. A word is a point on a chart.",
      "es": "BAJOFONDO despliega la lista de palabras en una cuadrícula: 128 filas por 16 columnas. Una palabra es un punto en el mapa.",
      "pt": "BAJOFONDO dispõe a lista de palavras em uma grade: 128 linhas por 16 colunas. Uma palavra é um ponto em um gráfico."
    },
    "archetypes": [
      "grid_coords",
      "neighbour",
      "entropy_pattern"
    ],
    "acts": {
      "ru": [
        "ПОГРУЖЕНИЕ",
        "ДАВЛЕНИЕ",
        "ТЕМНОТА",
        "ДНО"
      ],
      "en": [
        "DESCENT",
        "PRESSURE",
        "DARKNESS",
        "THE FLOOR"
      ],
      "es": [
        "DESCENSO",
        "PRESIÓN",
        "OSCURIDAD",
        "EL SUELO"
      ],
      "pt": [
        "DESCIDA",
        "PRESSÃO",
        "ESCURIDÃO",
        "O CHÃO"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "СОЛЁНЫЙ",
          "ЗАТОПЛЕННЫЙ",
          "ГЛУХОЙ",
          "ПРИДОННЫЙ",
          "ШТОРМОВОЙ",
          "РЖАВЫЙ",
          "ХОЛОДНЫЙ",
          "СЛЕПОЙ"
        ],
        "en": [
          "SALT",
          "FLOODED",
          "MUFFLED",
          "BENTHIC",
          "STORM",
          "RUSTED",
          "COLD",
          "BLIND"
        ],
        "ru_forms": [
          {
            "m": "СОЛЁНЫЙ",
            "f": "СОЛЁНАЯ",
            "n": "СОЛЁНОЕ"
          },
          {
            "m": "ЗАТОПЛЕННЫЙ",
            "f": "ЗАТОПЛЕННАЯ",
            "n": "ЗАТОПЛЕННОЕ"
          },
          {
            "m": "ГЛУХОЙ",
            "f": "ГЛУХАЯ",
            "n": "ГЛУХОЕ"
          },
          {
            "m": "ПРИДОННЫЙ",
            "f": "ПРИДОННАЯ",
            "n": "ПРИДОННОЕ"
          },
          {
            "m": "ШТОРМОВОЙ",
            "f": "ШТОРМОВАЯ",
            "n": "ШТОРМОВОЕ"
          },
          {
            "m": "РЖАВЫЙ",
            "f": "РЖАВАЯ",
            "n": "РЖАВОЕ"
          },
          {
            "m": "ХОЛОДНЫЙ",
            "f": "ХОЛОДНАЯ",
            "n": "ХОЛОДНОЕ"
          },
          {
            "m": "СЛЕПОЙ",
            "f": "СЛЕПАЯ",
            "n": "СЛЕПОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "DE SAL",
            "f": "DE SAL"
          },
          {
            "m": "INUNDADO",
            "f": "INUNDADA"
          },
          {
            "m": "AHOGADO",
            "f": "AHOGADA"
          },
          {
            "m": "BENTÓNICO",
            "f": "BENTÓNICA"
          },
          {
            "m": "DE TORMENTA",
            "f": "DE TORMENTA"
          },
          {
            "m": "OXIDADO",
            "f": "OXIDADA"
          },
          {
            "m": "FRÍO",
            "f": "FRÍA"
          },
          {
            "m": "CIEGO",
            "f": "CIEGA"
          }
        ],
        "pt_forms": [
          {
            "m": "DE SAL",
            "f": "DE SAL"
          },
          {
            "m": "ALAGADO",
            "f": "ALAGADA"
          },
          {
            "m": "ABAFADO",
            "f": "ABAFADA"
          },
          {
            "m": "BÊNTICO",
            "f": "BÊNTICA"
          },
          {
            "m": "DE TEMPESTADE",
            "f": "DE TEMPESTADE"
          },
          {
            "m": "ENFERRUJADO",
            "f": "ENFERRUJADA"
          },
          {
            "m": "FRIO",
            "f": "FRIA"
          },
          {
            "m": "CEGO",
            "f": "CEGA"
          }
        ],
        "es": [
          "DE SAL",
          "INUNDADO",
          "AHOGADO",
          "BENTÓNICO",
          "DE TORMENTA",
          "OXIDADO",
          "FRÍO",
          "CIEGO"
        ],
        "pt": [
          "DE SAL",
          "ALAGADO",
          "ABAFADO",
          "BÊNTICO",
          "DE TEMPESTADE",
          "ENFERRUJADO",
          "FRIO",
          "CEGO"
        ]
      },
      "noun": {
        "ru": [
          "ГОРИЗОНТ",
          "КЕССОН",
          "ЯКОРЬ",
          "ТРЮМ",
          "МАЯК",
          "КИЛЬ",
          "ФАРВАТЕР",
          "БАЛЛАСТ"
        ],
        "en": [
          "HORIZON",
          "CAISSON",
          "ANCHOR",
          "HOLD",
          "BEACON",
          "KEEL",
          "CHANNEL",
          "BALLAST"
        ],
        "ru_gender": [
          "m",
          "m",
          "m",
          "m",
          "m",
          "m",
          "m",
          "m"
        ],
        "es": [
          "HORIZONTE",
          "CÁMARA",
          "ANCLA",
          "BODEGA",
          "BALIZA",
          "QUILLA",
          "CANAL",
          "LASTRE"
        ],
        "pt": [
          "HORIZONTE",
          "CÂMARA",
          "ÂNCORA",
          "PORÃO",
          "FAROL",
          "QUILHA",
          "CANAL",
          "LASTRO"
        ],
        "es_gender": [
          "m",
          "f",
          "f",
          "f",
          "f",
          "f",
          "m",
          "m"
        ],
        "pt_gender": [
          "m",
          "f",
          "f",
          "m",
          "m",
          "f",
          "m",
          "m"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "вахтенный журнал платформы",
        "телеметрия с придонного датчика",
        "радиограмма с борта",
        "карта сектора с пометками карандашом"
      ],
      "en": [
        "a platform watch log",
        "telemetry from a seabed sensor",
        "a radio message from the deck",
        "a sector chart marked in pencil"
      ],
      "es": [
        "un registro de vigilancia de plataforma",
        "telemetría de un sensor en el lecho marino",
        "un mensaje de radio desde la cubierta",
        "una carta de sector marcada a lápiz"
      ],
      "pt": [
        "um registro de vigilância da plataforma",
        "telemetria de um sensor no leito oceânico",
        "uma mensagem de rádio do convés",
        "um mapa de setor marcado a lápis"
      ]
    },
    "payoff": {
      "ru": "BAJOFONDO платит с задержкой в один прилив и никогда не объясняет, почему именно так.",
      "en": "BAJOFONDO pays one tide late and never explains why that particular delay.",
      "es": "BAJOFONDO paga con una marea de retraso y nunca explica el porqué de esa demora en particular.",
      "pt": "O BAJOFONDO paga com uma maré de atraso e nunca explica o porquê dessa demora em particular."
    },
    "board_key": "deephold"
  },
  {
    "slug": "cruz-del-sur",
    "order": 4,
    "name": {
      "ru": "CRUZ DEL SUR",
      "en": "CRUZ DEL SUR",
      "es": "CRUZ DEL SUR",
      "pt": "CRUZ DEL SUR"
    },
    "kind": {
      "ru": "орбитальное хранение ключей",
      "en": "orbital key custody",
      "es": "custodia de llave orbital",
      "pt": "custódia de chave orbital"
    },
    "district": {
      "ru": "Пасео Колон",
      "en": "Paseo Colón",
      "es": "Paseo Colón",
      "pt": "Paseo Colón"
    },
    "difficulty": [
      3,
      5
    ],
    "creed": {
      "ru": [
        "CRUZ DEL SUR держит ключи там, куда не дотянется ни один суд: на высоте четырёхсот километров.",
        "Наземная станция — четыре этажа на Пасео Колон, антенны на крыше, окна заклеены плёнкой.",
        "Их главный продукт — не хранилище, а задержка. Запрос идёт наверх две с половиной секунды,",
        "и за эти секунды успевает умереть большинство плохих идей.",
        "Всё, что они делают, они считают. Даже имена у них — результат арифметики."
      ],
      "en": [
        "CRUZ DEL SUR keeps keys where no court can reach: four hundred kilometres up.",
        "The ground station is four floors on Paseo Colón, antennas on the roof, windows filmed over.",
        "Their real product is not storage but latency. A request climbs for two and a half seconds,",
        "and in those seconds most bad ideas die of natural causes.",
        "Everything they do, they compute. Even their names come out of arithmetic."
      ],
      "es": [
        "CRUZ DEL SUR guarda las llaves donde ningún tribunal puede llegar: a cuatrocientos kilómetros de altura.",
        "La estación terrestre ocupa cuatro pisos en el Paseo Colón, con antenas en la azotea y ventanas polarizadas.",
        "Su verdadero producto no es el almacenamiento, sino la latencia. Una solicitud asciende durante dos segundos y medio,",
        "y en esos segundos, la mayoría de las malas ideas mueren por causas naturales.",
        "Todo lo que hacen, lo calculan. Incluso sus nombres surgen de la aritmética."
      ],
      "pt": [
        "A CRUZ DEL SUR guarda chaves onde nenhum tribunal alcança: a quatrocentos quilômetros de altitude.",
        "A estação terrestre fica em quatro andares no Paseo Colón, antenas no teto, janelas com película.",
        "O produto real deles não é armazenamento, é latência. Uma requisição sobe por dois segundos e meio,",
        "e nesses segundos a maioria das más ideias morre de causas naturais.",
        "Tudo o que fazem, eles computam. Até os nomes deles saem da aritmética."
      ]
    },
    "dialect": {
      "ru": "CRUZ DEL SUR диктует не слова, а номера — и никогда прямо. Индекс придётся вычислить.",
      "en": "CRUZ DEL SUR dictates numbers rather than words, and never plainly. The index has to be computed.",
      "es": "CRUZ DEL SUR dicta números en lugar de palabras, y nunca de forma directa. El índice debe ser calculado.",
      "pt": "CRUZ DEL SUR dita números em vez de palavras, e nunca de forma clara. O índice precisa ser calculado."
    },
    "archetypes": [
      "index_math",
      "mirror_index",
      "grid_coords"
    ],
    "acts": {
      "ru": [
        "ВЫВЕДЕНИЕ",
        "АПОГЕЙ",
        "ТЕНЬ ЗЕМЛИ",
        "СХОД С ОРБИТЫ"
      ],
      "en": [
        "INSERTION",
        "APOGEE",
        "EARTH SHADOW",
        "DEORBIT"
      ],
      "es": [
        "INSERCIÓN",
        "APOGEO",
        "SOMBRA TERRESTRE",
        "DESÓRBITA"
      ],
      "pt": [
        "INSERÇÃO",
        "APOGEU",
        "SOMBRA DA TERRA",
        "DESORBITA"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ВЫСОКИЙ",
          "ЗАДЕРЖАННЫЙ",
          "БЕЗВОЗДУШНЫЙ",
          "СОЛНЕЧНЫЙ",
          "ТЕНЕВОЙ",
          "ГЕОСТАЦИОНАРНЫЙ",
          "СБИТЫЙ",
          "ЯСНЫЙ"
        ],
        "en": [
          "HIGH",
          "DELAYED",
          "AIRLESS",
          "SOLAR",
          "SHADOWED",
          "GEOSTATIONARY",
          "DOWNED",
          "CLEAR"
        ],
        "ru_forms": [
          {
            "m": "ВЫСОКИЙ",
            "f": "ВЫСОКАЯ",
            "n": "ВЫСОКОЕ"
          },
          {
            "m": "ЗАДЕРЖАННЫЙ",
            "f": "ЗАДЕРЖАННАЯ",
            "n": "ЗАДЕРЖАННОЕ"
          },
          {
            "m": "БЕЗВОЗДУШНЫЙ",
            "f": "БЕЗВОЗДУШНАЯ",
            "n": "БЕЗВОЗДУШНОЕ"
          },
          {
            "m": "СОЛНЕЧНЫЙ",
            "f": "СОЛНЕЧНАЯ",
            "n": "СОЛНЕЧНОЕ"
          },
          {
            "m": "ТЕНЕВОЙ",
            "f": "ТЕНЕВАЯ",
            "n": "ТЕНЕВОЕ"
          },
          {
            "m": "ГЕОСТАЦИОНАРНЫЙ",
            "f": "ГЕОСТАЦИОНАРНАЯ",
            "n": "ГЕОСТАЦИОНАРНОЕ"
          },
          {
            "m": "СБИТЫЙ",
            "f": "СБИТАЯ",
            "n": "СБИТОЕ"
          },
          {
            "m": "ЯСНЫЙ",
            "f": "ЯСНАЯ",
            "n": "ЯСНОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "ALTO",
            "f": "ALTA"
          },
          {
            "m": "RETRASADO",
            "f": "RETRASADA"
          },
          {
            "m": "SIN AIRE",
            "f": "SIN AIRE"
          },
          {
            "m": "SOLAR",
            "f": "SOLAR"
          },
          {
            "m": "SOMBRÍO",
            "f": "SOMBRÍA"
          },
          {
            "m": "GEOESTACIONARIO",
            "f": "GEOESTACIONARIA"
          },
          {
            "m": "DERRIBADO",
            "f": "DERRIBADA"
          },
          {
            "m": "DESPEJADO",
            "f": "DESPEJADA"
          }
        ],
        "pt_forms": [
          {
            "m": "ALTO",
            "f": "ALTA"
          },
          {
            "m": "ATRASADO",
            "f": "ATRASADA"
          },
          {
            "m": "SEM AR",
            "f": "SEM AR"
          },
          {
            "m": "SOLAR",
            "f": "SOLAR"
          },
          {
            "m": "SOMBRIO",
            "f": "SOMBRIA"
          },
          {
            "m": "GEOESTACIONÁRIO",
            "f": "GEOESTACIONÁRIA"
          },
          {
            "m": "DERRUBADO",
            "f": "DERRUBADA"
          },
          {
            "m": "LIMPO",
            "f": "LIMPA"
          }
        ],
        "es": [
          "ALTO",
          "RETRASADO",
          "SIN AIRE",
          "SOLAR",
          "SOMBRÍO",
          "GEOESTACIONARIO",
          "DERRIBADO",
          "DESPEJADO"
        ],
        "pt": [
          "ALTO",
          "ATRASADO",
          "SEM AR",
          "SOLAR",
          "SOMBRIO",
          "GEOESTACIONÁRIO",
          "DERRUBADO",
          "LIMPO"
        ]
      },
      "noun": {
        "ru": [
          "АПОГЕЙ",
          "ВИТОК",
          "ТРАНЗИТ",
          "МАЯК",
          "ОКНО",
          "ВЕКТОР",
          "ПЕРИГЕЙ",
          "КАНАЛ"
        ],
        "en": [
          "APOGEE",
          "ORBIT",
          "TRANSIT",
          "BEACON",
          "WINDOW",
          "VECTOR",
          "PERIGEE",
          "DOWNLINK"
        ],
        "ru_gender": [
          "m",
          "m",
          "m",
          "m",
          "n",
          "m",
          "m",
          "m"
        ],
        "es": [
          "APOGEO",
          "ÓRBITA",
          "TRÁNSITO",
          "BALIZA",
          "VENTANA",
          "VECTOR",
          "PERIGEO",
          "ENLACE DESCENDENTE"
        ],
        "pt": [
          "APOGEU",
          "ÓRBITA",
          "TRÂNSITO",
          "FAROL",
          "JANELA",
          "VETOR",
          "PERIGEU",
          "ENLACE DESCENDENTE"
        ],
        "es_gender": [
          "m",
          "f",
          "m",
          "f",
          "f",
          "m",
          "m",
          "m"
        ],
        "pt_gender": [
          "m",
          "f",
          "m",
          "m",
          "f",
          "m",
          "m",
          "m"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "телеметрический пакет с задержкой 2,5 с",
        "расчёт баллистика на полях распечатки",
        "лог наземной станции",
        "снимок с борта, сжатый до неузнаваемости"
      ],
      "en": [
        "a telemetry packet 2.5 s late",
        "a ballistician's working in a printout margin",
        "a ground-station log",
        "an on-board image compressed past recognition"
      ],
      "es": [
        "un paquete de telemetría con 2.5 s de retraso",
        "el trabajo de un balístico en el margen de una impresión",
        "un registro de estación terrestre",
        "una imagen a bordo comprimida hasta ser irreconocible"
      ],
      "pt": [
        "um pacote de telemetria com 2,5 s de atraso",
        "o trabalho de um balístico na margem de uma impressão",
        "um registro de estação terrestre",
        "uma imagem de bordo comprimida além do reconhecimento"
      ]
    },
    "payoff": {
      "ru": "CRUZ DEL SUR подтверждает приём через две с половиной секунды после того, как ты закрыл терминал.",
      "en": "CRUZ DEL SUR acknowledges two and a half seconds after you have already closed the terminal.",
      "es": "CRUZ DEL SUR acusa recibo dos segundos y medio después de que ya has cerrado el terminal.",
      "pt": "CRUZ DEL SUR reconhece dois segundos e meio depois de você já ter fechado o terminal."
    },
    "board_key": "vega-orbital"
  },
  {
    "slug": "sanatorio",
    "order": 5,
    "name": {
      "ru": "SANATORIO NORTE",
      "en": "SANATORIO NORTE",
      "es": "SANATORIO NORTE",
      "pt": "SANATORIO NORTE"
    },
    "kind": {
      "ru": "биотех и клиники аренды тела",
      "en": "biotech and body-lease clinics",
      "es": "clínicas de biotecnología y alquiler de cuerpos",
      "pt": "clínicas de biotecnologia e aluguel de corpos"
    },
    "district": {
      "ru": "Баррио-Норте",
      "en": "Barrio Norte",
      "es": "Barrio Norte",
      "pt": "Barrio Norte"
    },
    "difficulty": [
      3,
      5
    ],
    "creed": {
      "ru": [
        "SANATORIO NORTE разговаривает с тобой голосом медсестры, которая уже всё решила.",
        "Три санатория между Пуэйрредон и Санта-Фе, мрамор в холле, очередь с семи утра.",
        "Они сдают в аренду печень, роговицу и двадцать лет жизни — в рассрочку, под залог кошелька.",
        "Если клиент перестал платить, ключ переходит к ним. Если клиент перестал дышать — тоже.",
        "Их каталог устроен как определитель видов: каждая вещь занимает единственную ветку."
      ],
      "en": [
        "SANATORIO NORTE speaks to you in the voice of a nurse who has already decided.",
        "Three sanatorios between Pueyrredón and Santa Fe, marble in the lobby, a queue from seven.",
        "They lease out livers, corneas and twenty years of life, in instalments, against a wallet.",
        "If the client stops paying, the key becomes theirs. If the client stops breathing, likewise.",
        "Their catalogue works like a species key: every item sits on exactly one branch."
      ],
      "es": [
        "SANATORIO NORTE te habla con la voz de una enfermera que ya ha tomado una decisión.",
        "Tres sanatorios entre Pueyrredón y Santa Fe, mármol en el vestíbulo, una fila desde las siete.",
        "Arriendan hígados, córneas y veinte años de vida, en cuotas, contra una billetera.",
        "Si el cliente deja de pagar, la llave pasa a ser suya. Si el cliente deja de respirar, lo mismo.",
        "Su catálogo funciona como una clave de especie: cada elemento se asienta exactamente en una rama."
      ],
      "pt": [
        "SANATORIO NORTE fala com você com a voz de uma enfermeira que já tomou sua decisão.",
        "Três sanatórios entre Pueyrredón e Santa Fe, mármore no saguão, fila desde as sete.",
        "Eles alugam fígados, córneas e vinte anos de vida, em parcelas, contra uma carteira.",
        "Se o cliente para de pagar, a chave torna-se deles. Se o cliente para de respirar, da mesma forma.",
        "O catálogo deles funciona como uma chave de espécie: cada item repousa exatamente em um ramo."
      ]
    },
    "dialect": {
      "ru": "SANATORIO NORTE описывает слово через его единственность: такая ветка в словаре одна.",
      "en": "SANATORIO NORTE describes a word by its uniqueness: only one branch in the list fits.",
      "es": "SANATORIO NORTE describe una palabra por su singularidad: solo una rama en la lista encaja.",
      "pt": "SANATORIO NORTE descreve uma palavra por sua singularidade: apenas um ramo na lista se encaixa."
    },
    "archetypes": [
      "unique_prefix",
      "neighbour",
      "redacted"
    ],
    "acts": {
      "ru": [
        "ПРИЁМ",
        "АНАМНЕЗ",
        "ОПЕРАЦИЯ",
        "ВЫПИСКА"
      ],
      "en": [
        "ADMISSION",
        "HISTORY",
        "SURGERY",
        "DISCHARGE"
      ],
      "es": [
        "INGRESO",
        "HISTORIAL",
        "CIRUGÍA",
        "ALTA"
      ],
      "pt": [
        "ADMISSÃO",
        "HISTÓRICO",
        "CIRURGIA",
        "ALTA"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "СТЕРИЛЬНЫЙ",
          "ХРОНИЧЕСКИЙ",
          "ДОНОРСКИЙ",
          "ОТСРОЧЕННЫЙ",
          "БЕЛЫЙ",
          "ПОСМЕРТНЫЙ",
          "МЯГКИЙ",
          "ОПЛАЧЕННЫЙ"
        ],
        "en": [
          "STERILE",
          "CHRONIC",
          "DONOR",
          "DEFERRED",
          "WHITE",
          "POSTHUMOUS",
          "SOFT",
          "PREPAID"
        ],
        "ru_forms": [
          {
            "m": "СТЕРИЛЬНЫЙ",
            "f": "СТЕРИЛЬНАЯ",
            "n": "СТЕРИЛЬНОЕ"
          },
          {
            "m": "ХРОНИЧЕСКИЙ",
            "f": "ХРОНИЧЕСКАЯ",
            "n": "ХРОНИЧЕСКОЕ"
          },
          {
            "m": "ДОНОРСКИЙ",
            "f": "ДОНОРСКАЯ",
            "n": "ДОНОРСКОЕ"
          },
          {
            "m": "ОТСРОЧЕННЫЙ",
            "f": "ОТСРОЧЕННАЯ",
            "n": "ОТСРОЧЕННОЕ"
          },
          {
            "m": "БЕЛЫЙ",
            "f": "БЕЛАЯ",
            "n": "БЕЛОЕ"
          },
          {
            "m": "ПОСМЕРТНЫЙ",
            "f": "ПОСМЕРТНАЯ",
            "n": "ПОСМЕРТНОЕ"
          },
          {
            "m": "МЯГКИЙ",
            "f": "МЯГКАЯ",
            "n": "МЯГКОЕ"
          },
          {
            "m": "ОПЛАЧЕННЫЙ",
            "f": "ОПЛАЧЕННАЯ",
            "n": "ОПЛАЧЕННОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "ESTÉRIL",
            "f": "ESTÉRIL"
          },
          {
            "m": "CRÓNICO",
            "f": "CRÓNICA"
          },
          {
            "m": "DONANTE",
            "f": "DONANTE"
          },
          {
            "m": "DIFERIDO",
            "f": "DIFERIDA"
          },
          {
            "m": "BLANCO",
            "f": "BLANCA"
          },
          {
            "m": "PÓSTUMO",
            "f": "PÓSTUMA"
          },
          {
            "m": "SUAVE",
            "f": "SUAVE"
          },
          {
            "m": "PREPAGO",
            "f": "PREPAGA"
          }
        ],
        "pt_forms": [
          {
            "m": "ESTÉRIL",
            "f": "ESTÉRIL"
          },
          {
            "m": "CRÔNICO",
            "f": "CRÔNICA"
          },
          {
            "m": "DOADOR",
            "f": "DOADORA"
          },
          {
            "m": "ADIADO",
            "f": "ADIADA"
          },
          {
            "m": "BRANCO",
            "f": "BRANCA"
          },
          {
            "m": "PÓSTUMO",
            "f": "PÓSTUMA"
          },
          {
            "m": "SUAVE",
            "f": "SUAVE"
          },
          {
            "m": "PRÉ-PAGO",
            "f": "PRÉ-PAGA"
          }
        ],
        "es": [
          "ESTÉRIL",
          "CRÓNICO",
          "DONANTE",
          "DIFERIDO",
          "BLANCO",
          "PÓSTUMO",
          "SUAVE",
          "PREPAGO"
        ],
        "pt": [
          "ESTÉRIL",
          "CRÔNICO",
          "DOADOR",
          "ADIADO",
          "BRANCO",
          "PÓSTUMO",
          "SUAVE",
          "PRÉ-PAGO"
        ]
      },
      "noun": {
        "ru": [
          "КАРТА",
          "ШОВ",
          "ПАЛАТА",
          "ДИАГНОЗ",
          "СОГЛАСИЕ",
          "ПУЛЬС",
          "РЕЦЕПТ",
          "ОБРАЗЕЦ"
        ],
        "en": [
          "CHART",
          "SUTURE",
          "WARD",
          "DIAGNOSIS",
          "CONSENT",
          "PULSE",
          "SCRIPT",
          "SPECIMEN"
        ],
        "ru_gender": [
          "f",
          "m",
          "f",
          "m",
          "n",
          "m",
          "m",
          "m"
        ],
        "es": [
          "HISTORIA",
          "SUTURA",
          "SALA",
          "DIAGNÓSTICO",
          "CONSENTIMIENTO",
          "PULSO",
          "RECETA",
          "ESPÉCIMEN"
        ],
        "pt": [
          "PRONTUÁRIO",
          "SUTURA",
          "ALA",
          "DIAGNÓSTICO",
          "CONSENTIMENTO",
          "PULSO",
          "RECEITA",
          "ESPÉCIME"
        ],
        "es_gender": [
          "f",
          "f",
          "f",
          "m",
          "m",
          "m",
          "f",
          "m"
        ],
        "pt_gender": [
          "m",
          "f",
          "f",
          "m",
          "m",
          "m",
          "f",
          "m"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "страница из истории болезни",
        "бланк информированного согласия",
        "распечатка монитора у койки",
        "опись личных вещей пациента"
      ],
      "en": [
        "a page from a medical history",
        "an informed-consent form",
        "a bedside monitor printout",
        "an inventory of a patient's effects"
      ],
      "es": [
        "una página de un historial médico",
        "un formulario de consentimiento informado",
        "un reporte impreso del monitor de cabecera",
        "un inventario de las pertenencias del paciente"
      ],
      "pt": [
        "uma página de um histórico médico",
        "um termo de consentimento livre e esclarecido",
        "um relatório de monitoramento de leito",
        "um inventário dos pertences de um paciente"
      ]
    },
    "payoff": {
      "ru": "SANATORIO NORTE благодарит и предлагает тебе обследование. Бесплатно. В первый раз.",
      "en": "SANATORIO NORTE thanks you and offers a check-up. Free of charge. The first time.",
      "es": "SANATORIO NORTE te da las gracias y te ofrece un chequeo. Sin coste alguno. La primera vez.",
      "pt": "SANATORIO NORTE agradece e oferece um check-up. Por conta da casa. Só desta vez."
    },
    "board_key": "whitebone"
  },
  {
    "slug": "mesa-entradas",
    "order": 6,
    "name": {
      "ru": "MESA DE ENTRADAS",
      "en": "MESA DE ENTRADAS",
      "es": "MESA DE ENTRADAS",
      "pt": "MESA DE ENTRADAS"
    },
    "kind": {
      "ru": "остаточное ведомство несуществующего государства",
      "en": "residual agency of a state that no longer exists",
      "es": "agencia residual de un estado que ya no existe",
      "pt": "agência residual de um estado que já não existe"
    },
    "district": {
      "ru": "Бальванера",
      "en": "Balvanera",
      "es": "Balvanera",
      "pt": "Balvanera"
    },
    "difficulty": [
      3,
      5
    ],
    "creed": {
      "ru": [
        "Ведомства нет уже девятнадцать лет. Ведомство работает.",
        "Второй этаж над галантерейной лавкой на Ринкон, вывеска снята, номер кабинета остался.",
        "MESA DE ENTRADAS продолжает ставить печати, нумеровать входящие и вымарывать то, что не положено знать.",
        "Зарплату им платит кто-то, кого они называют «правопреемником» и никогда — по имени.",
        "В их бумагах всегда чего-то не хватает. Ровно одного слова. Это не небрежность, это метод."
      ],
      "en": [
        "The department has been gone nineteen years. The department is still working.",
        "First floor above a haberdashery on Rincón, the sign taken down, the room number left up.",
        "MESA DE ENTRADAS goes on stamping, numbering the incoming, and blacking out what must not be known.",
        "Someone pays their salaries — someone they call 'the successor' and never by name.",
        "Their papers are always missing something. Exactly one word. That is not sloppiness, it is method."
      ],
      "es": [
        "El departamento cerró hace diecinueve años. El departamento sigue trabajando.",
        "Primer piso sobre una mercería en Rincón, el letrero retirado, el número de habitación aún en la puerta.",
        "MESA DE ENTRADAS sigue sellando, numerando lo que llega y tachando lo que no debe saberse.",
        "Alguien paga sus salarios; alguien a quien llaman 'el sucesor' y nunca por su nombre.",
        "A sus documentos siempre les falta algo. Exactamente una palabra. No es descuido, es método."
      ],
      "pt": [
        "O departamento acabou há dezenove anos. O departamento ainda está trabalhando.",
        "Primeiro andar acima de uma loja de roupas na Rincón, a placa foi removida, o número da sala continua lá.",
        "MESA DE ENTRADAS continua carimbando, numerando o que chega e apagando o que não deve ser conhecido.",
        "Alguém paga os salários deles — alguém a quem chamam de 'o sucessor' e nunca pelo nome.",
        "Sempre falta algo nos documentos deles. Exatamente uma palavra. Isso não é desleixo, é método."
      ]
    },
    "dialect": {
      "ru": "MESA DE ENTRADAS выдаёт всё, кроме одного слова: оно вымарано. Ищи его контрольной суммой — COMPLETE.",
      "en": "MESA DE ENTRADAS releases everything but one word: that one is redacted. Recover it by checksum — COMPLETE.",
      "es": "MESA DE ENTRADAS lo suelta todo menos una palabra: esa está censurada. Recupérala mediante la suma de comprobación — COMPLETADO.",
      "pt": "A MESA DE ENTRADAS libera tudo, menos uma palavra: essa foi censurada. Recupere-a via checksum — CONCLUÍDO."
    },
    "archetypes": [
      "redacted",
      "unique_prefix",
      "mirror_index"
    ],
    "acts": {
      "ru": [
        "ВХОДЯЩИЙ",
        "СОГЛАСОВАНИЕ",
        "ОСОБАЯ ПАПКА",
        "СПИСАНИЕ"
      ],
      "en": [
        "INCOMING",
        "APPROVAL",
        "SPECIAL FOLDER",
        "WRITE-OFF"
      ],
      "es": [
        "ENTRANTE",
        "APROBACIÓN",
        "CARPETA ESPECIAL",
        "BAJA"
      ],
      "pt": [
        "RECEBIDO",
        "APROVAÇÃO",
        "PASTA ESPECIAL",
        "BAIXA"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ВЫМАРАННЫЙ",
          "ПОДШИТЫЙ",
          "СЕКРЕТНЫЙ",
          "ПРОСРОЧЕННЫЙ",
          "ГЕРБОВЫЙ",
          "УТРАЧЕННЫЙ",
          "ЗАВЕРЕННЫЙ",
          "ЛИШНИЙ"
        ],
        "en": [
          "REDACTED",
          "FILED",
          "CLASSIFIED",
          "EXPIRED",
          "STAMPED",
          "LOST",
          "NOTARISED",
          "SURPLUS"
        ],
        "ru_forms": [
          {
            "m": "ВЫМАРАННЫЙ",
            "f": "ВЫМАРАННАЯ",
            "n": "ВЫМАРАННОЕ"
          },
          {
            "m": "ПОДШИТЫЙ",
            "f": "ПОДШИТАЯ",
            "n": "ПОДШИТОЕ"
          },
          {
            "m": "СЕКРЕТНЫЙ",
            "f": "СЕКРЕТНАЯ",
            "n": "СЕКРЕТНОЕ"
          },
          {
            "m": "ПРОСРОЧЕННЫЙ",
            "f": "ПРОСРОЧЕННАЯ",
            "n": "ПРОСРОЧЕННОЕ"
          },
          {
            "m": "ГЕРБОВЫЙ",
            "f": "ГЕРБОВАЯ",
            "n": "ГЕРБОВОЕ"
          },
          {
            "m": "УТРАЧЕННЫЙ",
            "f": "УТРАЧЕННАЯ",
            "n": "УТРАЧЕННОЕ"
          },
          {
            "m": "ЗАВЕРЕННЫЙ",
            "f": "ЗАВЕРЕННАЯ",
            "n": "ЗАВЕРЕННОЕ"
          },
          {
            "m": "ЛИШНИЙ",
            "f": "ЛИШНЯЯ",
            "n": "ЛИШНЕЕ"
          }
        ],
        "es_forms": [
          {
            "m": "CENSURADO",
            "f": "CENSURADA"
          },
          {
            "m": "ARCHIVADO",
            "f": "ARCHIVADA"
          },
          {
            "m": "CLASIFICADO",
            "f": "CLASIFICADA"
          },
          {
            "m": "CADUCADO",
            "f": "CADUCADA"
          },
          {
            "m": "SELLADO",
            "f": "SELLADA"
          },
          {
            "m": "EXTRAVIADO",
            "f": "EXTRAVIADA"
          },
          {
            "m": "NOTARIADO",
            "f": "NOTARIADA"
          },
          {
            "m": "EXCEDENTE",
            "f": "EXCEDENTE"
          }
        ],
        "pt_forms": [
          {
            "m": "CENSURADO",
            "f": "CENSURADA"
          },
          {
            "m": "ARQUIVADO",
            "f": "ARQUIVADA"
          },
          {
            "m": "CLASSIFICADO",
            "f": "CLASSIFICADA"
          },
          {
            "m": "EXPIRADO",
            "f": "EXPIRADA"
          },
          {
            "m": "CARIMBADO",
            "f": "CARIMBADA"
          },
          {
            "m": "PERDIDO",
            "f": "PERDIDA"
          },
          {
            "m": "AUTENTICADO",
            "f": "AUTENTICADA"
          },
          {
            "m": "EXCEDENTE",
            "f": "EXCEDENTE"
          }
        ],
        "es": [
          "CENSURADO",
          "ARCHIVADO",
          "CLASIFICADO",
          "CADUCADO",
          "SELLADO",
          "EXTRAVIADO",
          "NOTARIADO",
          "EXCEDENTE"
        ],
        "pt": [
          "CENSURADO",
          "ARQUIVADO",
          "CLASSIFICADO",
          "EXPIRADO",
          "CARIMBADO",
          "PERDIDO",
          "AUTENTICADO",
          "EXCEDENTE"
        ]
      },
      "noun": {
        "ru": [
          "ЛИСТ",
          "ПЕЧАТЬ",
          "ОПИСЬ",
          "ЦИРКУЛЯР",
          "ФОРМУЛЯР",
          "ГРИФ",
          "ПРОТОКОЛ",
          "ПОДПИСЬ"
        ],
        "en": [
          "SHEET",
          "SEAL",
          "INVENTORY",
          "CIRCULAR",
          "RECORD",
          "CLASSIFICATION",
          "MINUTES",
          "SIGNATURE"
        ],
        "ru_gender": [
          "m",
          "f",
          "f",
          "m",
          "m",
          "m",
          "m",
          "f"
        ],
        "es": [
          "HOJA",
          "SELLO",
          "INVENTARIO",
          "CIRCULAR",
          "REGISTRO",
          "CLASIFICACIÓN",
          "ACTAS",
          "FIRMA"
        ],
        "pt": [
          "FOLHA",
          "SELO",
          "INVENTÁRIO",
          "CIRCULAR",
          "REGISTRO",
          "CLASSIFICAÇÃO",
          "ATAS",
          "ASSINATURA"
        ],
        "es_gender": [
          "f",
          "m",
          "m",
          "f",
          "m",
          "f",
          "f",
          "f"
        ],
        "pt_gender": [
          "f",
          "m",
          "m",
          "f",
          "m",
          "f",
          "f",
          "f"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "лист из особой папки с вымаранной строкой",
        "опись дел, сданных в архив",
        "циркуляр без адресата",
        "формуляр с оттиском несуществующей печати"
      ],
      "en": [
        "a special-folder sheet with one line blacked out",
        "an inventory of archived files",
        "a circular with no addressee",
        "a form bearing the stamp of a state that ended"
      ],
      "es": [
        "una hoja de carpeta especial con una línea tachada",
        "un inventario de archivos archivados",
        "una circular sin destinatario",
        "un formulario con el sello de un estado que dejó de existir"
      ],
      "pt": [
        "uma folha de pasta especial com uma linha censurada",
        "um inventário de arquivos arquivados",
        "um comunicado sem destinatário",
        "um formulário com o carimbo de um estado que deixou de existir"
      ]
    },
    "payoff": {
      "ru": "MESA DE ENTRADAS присылает уведомление о том, что твоё обращение рассмотрено. Гонорар придёт отдельным письмом. Через полгода.",
      "en": "MESA DE ENTRADAS sends notice that your request has been considered. The fee follows in a separate letter. In six months.",
      "es": "MESA DE ENTRADAS notifica que su solicitud ha sido considerada. Los honorarios llegarán en una carta aparte. En seis meses.",
      "pt": "A MESA DE ENTRADAS envia o aviso de que seu pedido foi analisado. A taxa segue em uma carta separada. Em seis meses."
    },
    "board_key": "gost-9"
  },
  {
    "slug": "salar",
    "order": 7,
    "name": {
      "ru": "SALAR",
      "en": "SALAR",
      "es": "SALAR",
      "pt": "SALAR"
    },
    "kind": {
      "ru": "минеральный и энергетический конгломерат",
      "en": "mineral and energy conglomerate",
      "es": "conglomerado de minerales y energía",
      "pt": "conglomerado de mineração e energia"
    },
    "district": {
      "ru": "Каталинас-Норте",
      "en": "Catalinas Norte",
      "es": "Catalinas Norte",
      "pt": "Catalinas Norte"
    },
    "difficulty": [
      4,
      5
    ],
    "creed": {
      "ru": [
        "SALAR владеет сетью. Не социальной — электрической. Той, без которой не работает ничего.",
        "Башня в Каталинас-Норте, тридцать один этаж, лифт до двадцать восьмого для всех остальных.",
        "Разрезы у них на северо-западе, в Хухуе и Катамарке, за две тысячи километров отсюда.",
        "Они мыслят десятилетиями и говорят так, будто человек — это короткий геологический эпизод.",
        "Каждый их документ симметричен: солончак — это зеркало размером с провинцию,",
        "и то же самое они делают со словами. Смотри с конца."
      ],
      "en": [
        "SALAR owns the grid. Not the social one — the electrical one, without which nothing runs.",
        "A tower in Catalinas Norte, thirty-one floors, the lift stopping at twenty-eight for everyone else.",
        "Their cuts are in the north-west, in Jujuy and Catamarca, two thousand kilometres from here.",
        "They think in decades and speak as though a person were a brief geological episode.",
        "Every document of theirs is symmetrical: a salt flat is a mirror the size of a province,",
        "and they do the same to words. Read from the far end."
      ],
      "es": [
        "SALAR es dueño de la red. No la social, sino la eléctrica; sin ella, nada funciona.",
        "Una torre en Catalinas Norte, treinta y un pisos, el ascensor se detiene en el veintiocho para el resto de los mortales.",
        "Sus tajadas están en el noroeste, en Jujuy y Catamarca, a dos mil kilómetros de aquí.",
        "Piensan en décadas y hablan como si una persona fuera un breve episodio geológico.",
        "Cada uno de sus documentos es simétrico: un salar es un espejo del tamaño de una provincia,",
        "y ellos hacen lo mismo con las palabras. Lee desde el extremo opuesto."
      ],
      "pt": [
        "O SALAR é dono da rede. Não a social — a elétrica, sem a qual nada funciona.",
        "Uma torre em Catalinas Norte, trinta e um andares, o elevador parando no vigésimo oitavo para todos os outros.",
        "Seus cortes ficam no noroeste, em Jujuy e Catamarca, a dois mil quilômetros daqui.",
        "Eles pensam em décadas e falam como se uma pessoa fosse um breve episódio geológico.",
        "Cada documento deles é simétrico: um salar é um espelho do tamanho de uma província,",
        "e eles fazem o mesmo com as palavras. Leia a partir da extremidade oposta."
      ]
    },
    "dialect": {
      "ru": "SALAR зеркалит словарь: слову с номером N отвечает слово с номером 2049 − N.",
      "en": "SALAR mirrors the wordlist: the word at N answers to the word at 2049 − N.",
      "es": "SALAR refleja la lista de palabras: la palabra en la posición N corresponde a la palabra en la posición 2049 − N.",
      "pt": "SALAR espelha a lista de palavras: a palavra em N corresponde à palavra em 2049 − N."
    },
    "archetypes": [
      "mirror_index",
      "grid_coords",
      "ledger_amounts"
    ],
    "acts": {
      "ru": [
        "РАЗВЕДКА",
        "ВСКРЫША",
        "ЖИЛА",
        "ЗАКЛАДКА"
      ],
      "en": [
        "SURVEY",
        "OVERBURDEN",
        "THE SEAM",
        "BACKFILL"
      ],
      "es": [
        "RECONOCIMIENTO",
        "SOBRECARGA",
        "LA GRIETA",
        "RELLENO"
      ],
      "pt": [
        "LEVANTAMENTO",
        "SOBRECARGA",
        "A VETA",
        "ATERRO"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ЗЕРКАЛЬНЫЙ",
          "СЛОИСТЫЙ",
          "ГЛУБИННЫЙ",
          "ОБРАТНЫЙ",
          "КРИСТАЛЛИЧЕСКИЙ",
          "ВЫРАБОТАННЫЙ",
          "ТВЁРДЫЙ",
          "ПОГАШЕННЫЙ"
        ],
        "en": [
          "MIRRORED",
          "LAYERED",
          "DEEP",
          "REVERSED",
          "CRYSTALLINE",
          "EXHAUSTED",
          "HARD",
          "EXTINGUISHED"
        ],
        "ru_forms": [
          {
            "m": "ЗЕРКАЛЬНЫЙ",
            "f": "ЗЕРКАЛЬНАЯ",
            "n": "ЗЕРКАЛЬНОЕ"
          },
          {
            "m": "СЛОИСТЫЙ",
            "f": "СЛОИСТАЯ",
            "n": "СЛОИСТОЕ"
          },
          {
            "m": "ГЛУБИННЫЙ",
            "f": "ГЛУБИННАЯ",
            "n": "ГЛУБИННОЕ"
          },
          {
            "m": "ОБРАТНЫЙ",
            "f": "ОБРАТНАЯ",
            "n": "ОБРАТНОЕ"
          },
          {
            "m": "КРИСТАЛЛИЧЕСКИЙ",
            "f": "КРИСТАЛЛИЧЕСКАЯ",
            "n": "КРИСТАЛЛИЧЕСКОЕ"
          },
          {
            "m": "ВЫРАБОТАННЫЙ",
            "f": "ВЫРАБОТАННАЯ",
            "n": "ВЫРАБОТАННОЕ"
          },
          {
            "m": "ТВЁРДЫЙ",
            "f": "ТВЁРДАЯ",
            "n": "ТВЁРДОЕ"
          },
          {
            "m": "ПОГАШЕННЫЙ",
            "f": "ПОГАШЕННАЯ",
            "n": "ПОГАШЕННОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "ESPEJADO",
            "f": "ESPEJADA"
          },
          {
            "m": "ESTRATIFICADO",
            "f": "ESTRATIFICADA"
          },
          {
            "m": "PROFUNDO",
            "f": "PROFUNDA"
          },
          {
            "m": "INVERTIDO",
            "f": "INVERTIDA"
          },
          {
            "m": "CRISTALINO",
            "f": "CRISTALINA"
          },
          {
            "m": "AGOTADO",
            "f": "AGOTADA"
          },
          {
            "m": "DURO",
            "f": "DURA"
          },
          {
            "m": "EXTINGUIDO",
            "f": "EXTINGUIDA"
          }
        ],
        "pt_forms": [
          {
            "m": "ESPELHADO",
            "f": "ESPELHADA"
          },
          {
            "m": "EM CAMADAS",
            "f": "EM CAMADAS"
          },
          {
            "m": "PROFUNDO",
            "f": "PROFUNDA"
          },
          {
            "m": "INVERTIDO",
            "f": "INVERTIDA"
          },
          {
            "m": "CRISTALINO",
            "f": "CRISTALINA"
          },
          {
            "m": "EXAURIDO",
            "f": "EXAURIDA"
          },
          {
            "m": "RÍGIDO",
            "f": "RÍGIDA"
          },
          {
            "m": "EXTINTO",
            "f": "EXTINTA"
          }
        ],
        "es": [
          "ESPEJADO",
          "ESTRATIFICADO",
          "PROFUNDO",
          "INVERTIDO",
          "CRISTALINO",
          "AGOTADO",
          "DURO",
          "EXTINGUIDO"
        ],
        "pt": [
          "ESPELHADO",
          "EM CAMADAS",
          "PROFUNDO",
          "INVERTIDO",
          "CRISTALINO",
          "EXAURIDO",
          "RÍGIDO",
          "EXTINTO"
        ]
      },
      "noun": {
        "ru": [
          "ЖИЛА",
          "ПЛАСТ",
          "РАЗРЕЗ",
          "КЕРН",
          "ШТОЛЬНЯ",
          "ОТВАЛ",
          "ГРАНЬ",
          "ЗАБОЙ"
        ],
        "en": [
          "SEAM",
          "STRATUM",
          "CUT",
          "CORE",
          "ADIT",
          "SPOIL",
          "FACET",
          "FACE"
        ],
        "ru_gender": [
          "f",
          "m",
          "m",
          "m",
          "f",
          "m",
          "f",
          "m"
        ],
        "es": [
          "VETA",
          "ESTRATO",
          "CORTE",
          "TESTIGO",
          "GALERÍA",
          "ESCOMBRERA",
          "FACETA",
          "FRENTE"
        ],
        "pt": [
          "VEIO",
          "ESTRATO",
          "CORTE",
          "TESTEMUNHO",
          "GALERIA",
          "ENTULHO",
          "FACETA",
          "FRENTE"
        ],
        "es_gender": [
          "f",
          "m",
          "m",
          "m",
          "f",
          "f",
          "f",
          "m"
        ],
        "pt_gender": [
          "m",
          "m",
          "m",
          "m",
          "f",
          "m",
          "f",
          "f"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "описание керна из разведочной скважины",
        "график нагрузки на подстанцию",
        "маркшейдерский план с зеркальной разметкой",
        "акт о погашении выработки"
      ],
      "en": [
        "a core log from an exploration hole",
        "a substation load chart",
        "a surveyor's plan with mirrored notation",
        "a deed extinguishing a working"
      ],
      "es": [
        "un registro central de un pozo de exploración",
        "un gráfico de carga de una subestación",
        "un plano de topógrafo con anotaciones invertidas",
        "una escritura de extinción de una explotación"
      ],
      "pt": [
        "um registro de núcleo de um poço de exploração",
        "um gráfico de carga de subestação",
        "um plano de agrimensor com notação espelhada",
        "uma escritura extinguindo uma operação"
      ]
    },
    "payoff": {
      "ru": "SALAR не благодарит. В следующем месяце счёт за электричество в твоём квартале оказывается чуть меньше.",
      "en": "SALAR does not thank you. Next month the power bill for your block comes in slightly lower.",
      "es": "SALAR no te da las gracias. El mes que viene, la factura de la luz de tu bloque llega un poco más baja.",
      "pt": "SALAR não te agradece. No mês que vem, a conta de luz do seu quarteirão vem um pouco mais baixa."
    },
    "board_key": "mica"
  },
  {
    "slug": "aleph",
    "order": 8,
    "name": {
      "ru": "ALEPH",
      "en": "ALEPH",
      "es": "ALEPH",
      "pt": "ALEPH"
    },
    "kind": {
      "ru": "коллектив архивистов, платит не деньгами",
      "en": "archivist collective, does not pay in money",
      "es": "colectivo de archiveros, no paga con dinero",
      "pt": "coletivo de arquivistas, não paga em dinheiro"
    },
    "district": {
      "ru": "Сан-Тельмо, если верить слухам",
      "en": "San Telmo, if the rumours are true",
      "es": "San Telmo, si los rumores son ciertos",
      "pt": "San Telmo, se os rumores forem verdadeiros"
    },
    "difficulty": [
      4,
      5
    ],
    "creed": {
      "ru": [
        "ALEPH считает, что забытый кошелёк — это забытый человек, и не согласен с этим.",
        "Говорят, они собираются по воскресеньям на Дефенса, среди развалов с открытками и ложками.",
        "У них нет офиса, счёта и юридического лица. Есть двенадцать тысяч зеркал и упрямство.",
        "Они не платят гонораров. Они отдают то, что нашли сами: имя, адрес, дату, чужую ошибку.",
        "Их подсказки идут цепочкой: каждое слово держится за соседа по словарю."
      ],
      "en": [
        "ALEPH holds that a forgotten wallet is a forgotten person, and refuses to accept that.",
        "They are said to meet on Sundays on Defensa, among the stalls of postcards and old spoons.",
        "They have no office, no account and no legal existence. They have twelve thousand mirrors and stubbornness.",
        "They pay no fees. They hand over what they found themselves: a name, an address, a date, someone else's mistake.",
        "Their clues run in a chain: every word holds on to its neighbour in the list."
      ],
      "es": [
        "ALEPH sostiene que una billetera olvidada es una persona olvidada, y se niega a aceptarlo.",
        "Se dice que se reúnen los domingos en Defensa, entre puestos de postales y cucharas viejas.",
        "No tienen oficina, ni cuenta, ni existencia legal. Tienen doce mil espejos y terquedad.",
        "No pagan cuotas. Entregan lo que ellos mismos encontraron: un nombre, una dirección, una fecha, el error de alguien más.",
        "Sus pistas corren en cadena: cada palabra se aferra a su vecina en la lista."
      ],
      "pt": [
        "O ALEPH sustenta que uma carteira esquecida é uma pessoa esquecida, e recusa-se a aceitar isso.",
        "Dizem que se encontram aos domingos na Defensa, entre as bancas de postais e colheres velhas.",
        "Não têm escritório, nem conta, nem existência legal. Têm doze mil espelhos e teimosia.",
        "Não pagam taxas. Entregam o que eles próprios encontraram: um nome, uma morada, uma data, o erro de outra pessoa.",
        "As suas pistas correm numa corrente: cada palavra agarra-se à sua vizinha na lista."
      ]
    },
    "dialect": {
      "ru": "ALEPH ведёт от слова к слову: каждое стоит рядом с известным в словаре BIP-39.",
      "en": "ALEPH leads word to word: each one stands beside a known word in the BIP-39 list.",
      "es": "EL ALEPH guía palabra por palabra: cada una se sitúa junto a una palabra conocida en la lista BIP-39.",
      "pt": "ALEPH leva palavra por palavra: cada uma se posiciona ao lado de uma palavra conhecida na lista BIP-39."
    },
    "archetypes": [
      "neighbour",
      "redacted",
      "unique_prefix"
    ],
    "acts": {
      "ru": [
        "СЛУХ",
        "СЛЕД",
        "ЗЕРКАЛО",
        "ВОЗВРАТ"
      ],
      "en": [
        "RUMOUR",
        "TRAIL",
        "MIRROR",
        "RESTITUTION"
      ],
      "es": [
        "RUMOR",
        "RASTRO",
        "ESPEJO",
        "RESTITUCIÓN"
      ],
      "pt": [
        "RUMOR",
        "RASTRO",
        "ESPELHO",
        "RESTITUIÇÃO"
      ]
    },
    "motifs": {
      "adjective": {
        "ru": [
          "ЗАБЫТЫЙ",
          "УПРЯМЫЙ",
          "ОТКРЫТЫЙ",
          "ЧУЖОЙ",
          "НАЙДЕННЫЙ",
          "ПОСЛЕДНИЙ",
          "ЖИВОЙ",
          "ВОЗВРАЩЁННЫЙ"
        ],
        "en": [
          "FORGOTTEN",
          "STUBBORN",
          "OPEN",
          "BORROWED",
          "FOUND",
          "LAST",
          "LIVING",
          "RETURNED"
        ],
        "ru_forms": [
          {
            "m": "ЗАБЫТЫЙ",
            "f": "ЗАБЫТАЯ",
            "n": "ЗАБЫТОЕ"
          },
          {
            "m": "УПРЯМЫЙ",
            "f": "УПРЯМАЯ",
            "n": "УПРЯМОЕ"
          },
          {
            "m": "ОТКРЫТЫЙ",
            "f": "ОТКРЫТАЯ",
            "n": "ОТКРЫТОЕ"
          },
          {
            "m": "ЧУЖОЙ",
            "f": "ЧУЖАЯ",
            "n": "ЧУЖОЕ"
          },
          {
            "m": "НАЙДЕННЫЙ",
            "f": "НАЙДЕННАЯ",
            "n": "НАЙДЕННОЕ"
          },
          {
            "m": "ПОСЛЕДНИЙ",
            "f": "ПОСЛЕДНЯЯ",
            "n": "ПОСЛЕДНЕЕ"
          },
          {
            "m": "ЖИВОЙ",
            "f": "ЖИВАЯ",
            "n": "ЖИВОЕ"
          },
          {
            "m": "ВОЗВРАЩЁННЫЙ",
            "f": "ВОЗВРАЩЁННАЯ",
            "n": "ВОЗВРАЩЁННОЕ"
          }
        ],
        "es_forms": [
          {
            "m": "OLVIDADO",
            "f": "OLVIDADA"
          },
          {
            "m": "TERCO",
            "f": "TERCA"
          },
          {
            "m": "ABIERTO",
            "f": "ABIERTA"
          },
          {
            "m": "PRESTADO",
            "f": "PRESTADA"
          },
          {
            "m": "ENCONTRADO",
            "f": "ENCONTRADA"
          },
          {
            "m": "ÚLTIMO",
            "f": "ÚLTIMA"
          },
          {
            "m": "VIVO",
            "f": "VIVA"
          },
          {
            "m": "DEVUELTO",
            "f": "DEVUELTA"
          }
        ],
        "pt_forms": [
          {
            "m": "ESQUECIDO",
            "f": "ESQUECIDA"
          },
          {
            "m": "TEIMOSO",
            "f": "TEIMOSA"
          },
          {
            "m": "ABERTO",
            "f": "ABERTA"
          },
          {
            "m": "EMPRESTADO",
            "f": "EMPRESTADA"
          },
          {
            "m": "ENCONTRADO",
            "f": "ENCONTRADA"
          },
          {
            "m": "ÚLTIMO",
            "f": "ÚLTIMA"
          },
          {
            "m": "VIVO",
            "f": "VIVA"
          },
          {
            "m": "DEVOLVIDO",
            "f": "DEVOLVIDA"
          }
        ],
        "es": [
          "OLVIDADO",
          "TERCO",
          "ABIERTO",
          "PRESTADO",
          "ENCONTRADO",
          "ÚLTIMO",
          "VIVO",
          "DEVUELTO"
        ],
        "pt": [
          "ESQUECIDO",
          "TEIMOSO",
          "ABERTO",
          "EMPRESTADO",
          "ENCONTRADO",
          "ÚLTIMO",
          "VIVO",
          "DEVOLVIDO"
        ]
      },
      "noun": {
        "ru": [
          "СЛЕД",
          "ЗЕРКАЛО",
          "ИМЯ",
          "СВИДЕТЕЛЬ",
          "ПАМЯТЬ",
          "УЗЕЛ",
          "КОПИЯ",
          "ДОЛГ"
        ],
        "en": [
          "TRAIL",
          "MIRROR",
          "NAME",
          "WITNESS",
          "MEMORY",
          "NODE",
          "COPY",
          "DEBT"
        ],
        "ru_gender": [
          "m",
          "n",
          "n",
          "m",
          "f",
          "m",
          "f",
          "m"
        ],
        "es": [
          "RASTRO",
          "ESPEJO",
          "NOMBRE",
          "TESTIGO",
          "MEMORIA",
          "NODO",
          "COPIA",
          "DEUDA"
        ],
        "pt": [
          "RASTRO",
          "ESPELHO",
          "NOME",
          "TESTEMUNHA",
          "MEMÓRIA",
          "NÓ",
          "CÓPIA",
          "DÍVIDA"
        ],
        "es_gender": [
          "m",
          "m",
          "m",
          "m",
          "f",
          "m",
          "f",
          "f"
        ],
        "pt_gender": [
          "m",
          "m",
          "m",
          "f",
          "f",
          "m",
          "f",
          "f"
        ]
      }
    },
    "evidence_sources": {
      "ru": [
        "распечатка из зеркала архива",
        "письмо от человека, который уже умер",
        "фрагмент чата без начала и конца",
        "список имён, вычеркнутых по одному"
      ],
      "en": [
        "a printout from an archive mirror",
        "a letter from someone already dead",
        "a chat fragment with no beginning and no end",
        "a list of names crossed off one at a time"
      ],
      "es": [
        "una impresión de un espejo de archivo",
        "una carta de alguien que ya está muerto",
        "un fragmento de chat sin principio ni fin",
        "una lista de nombres tachados uno a uno"
      ],
      "pt": [
        "uma impressão de um espelho de arquivo",
        "uma carta de alguém que já morreu",
        "um fragmento de chat sem começo nem fim",
        "uma lista de nomes riscados um a um"
      ]
    },
    "payoff": {
      "ru": "ALEPH не переводит ничего. Через неделю кто-то незнакомый оплачивает твой счёт в баре.",
      "en": "ALEPH transfers nothing. A week later a stranger settles your bar tab.",
      "es": "EL ALEPH no transfiere nada. Una semana después, un desconocido paga tu cuenta en el bar.",
      "pt": "O ALEPH não transfere nada. Uma semana depois, um estranho paga a sua conta no bar."
    },
    "board_key": "last-archive"
  }
];

  Object.defineProperties(__exports, {
    CLIENTS: { get: () => CLIENTS, enumerable: true },
  });
});

// ---- docs/js/wordlist.js ----
__define("docs/js/wordlist.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/english.txt and run tools/build_web_data.py instead.

const WORDLIST_SHA256 = '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda';

const WORDLIST = [
  'abandon', 'ability', 'able', 'about', 'above', 'absent', 'absorb', 'abstract',
  'absurd', 'abuse', 'access', 'accident', 'account', 'accuse', 'achieve', 'acid',
  'acoustic', 'acquire', 'across', 'act', 'action', 'actor', 'actress', 'actual',
  'adapt', 'add', 'addict', 'address', 'adjust', 'admit', 'adult', 'advance',
  'advice', 'aerobic', 'affair', 'afford', 'afraid', 'again', 'age', 'agent',
  'agree', 'ahead', 'aim', 'air', 'airport', 'aisle', 'alarm', 'album',
  'alcohol', 'alert', 'alien', 'all', 'alley', 'allow', 'almost', 'alone',
  'alpha', 'already', 'also', 'alter', 'always', 'amateur', 'amazing', 'among',
  'amount', 'amused', 'analyst', 'anchor', 'ancient', 'anger', 'angle', 'angry',
  'animal', 'ankle', 'announce', 'annual', 'another', 'answer', 'antenna', 'antique',
  'anxiety', 'any', 'apart', 'apology', 'appear', 'apple', 'approve', 'april',
  'arch', 'arctic', 'area', 'arena', 'argue', 'arm', 'armed', 'armor',
  'army', 'around', 'arrange', 'arrest', 'arrive', 'arrow', 'art', 'artefact',
  'artist', 'artwork', 'ask', 'aspect', 'assault', 'asset', 'assist', 'assume',
  'asthma', 'athlete', 'atom', 'attack', 'attend', 'attitude', 'attract', 'auction',
  'audit', 'august', 'aunt', 'author', 'auto', 'autumn', 'average', 'avocado',
  'avoid', 'awake', 'aware', 'away', 'awesome', 'awful', 'awkward', 'axis',
  'baby', 'bachelor', 'bacon', 'badge', 'bag', 'balance', 'balcony', 'ball',
  'bamboo', 'banana', 'banner', 'bar', 'barely', 'bargain', 'barrel', 'base',
  'basic', 'basket', 'battle', 'beach', 'bean', 'beauty', 'because', 'become',
  'beef', 'before', 'begin', 'behave', 'behind', 'believe', 'below', 'belt',
  'bench', 'benefit', 'best', 'betray', 'better', 'between', 'beyond', 'bicycle',
  'bid', 'bike', 'bind', 'biology', 'bird', 'birth', 'bitter', 'black',
  'blade', 'blame', 'blanket', 'blast', 'bleak', 'bless', 'blind', 'blood',
  'blossom', 'blouse', 'blue', 'blur', 'blush', 'board', 'boat', 'body',
  'boil', 'bomb', 'bone', 'bonus', 'book', 'boost', 'border', 'boring',
  'borrow', 'boss', 'bottom', 'bounce', 'box', 'boy', 'bracket', 'brain',
  'brand', 'brass', 'brave', 'bread', 'breeze', 'brick', 'bridge', 'brief',
  'bright', 'bring', 'brisk', 'broccoli', 'broken', 'bronze', 'broom', 'brother',
  'brown', 'brush', 'bubble', 'buddy', 'budget', 'buffalo', 'build', 'bulb',
  'bulk', 'bullet', 'bundle', 'bunker', 'burden', 'burger', 'burst', 'bus',
  'business', 'busy', 'butter', 'buyer', 'buzz', 'cabbage', 'cabin', 'cable',
  'cactus', 'cage', 'cake', 'call', 'calm', 'camera', 'camp', 'can',
  'canal', 'cancel', 'candy', 'cannon', 'canoe', 'canvas', 'canyon', 'capable',
  'capital', 'captain', 'car', 'carbon', 'card', 'cargo', 'carpet', 'carry',
  'cart', 'case', 'cash', 'casino', 'castle', 'casual', 'cat', 'catalog',
  'catch', 'category', 'cattle', 'caught', 'cause', 'caution', 'cave', 'ceiling',
  'celery', 'cement', 'census', 'century', 'cereal', 'certain', 'chair', 'chalk',
  'champion', 'change', 'chaos', 'chapter', 'charge', 'chase', 'chat', 'cheap',
  'check', 'cheese', 'chef', 'cherry', 'chest', 'chicken', 'chief', 'child',
  'chimney', 'choice', 'choose', 'chronic', 'chuckle', 'chunk', 'churn', 'cigar',
  'cinnamon', 'circle', 'citizen', 'city', 'civil', 'claim', 'clap', 'clarify',
  'claw', 'clay', 'clean', 'clerk', 'clever', 'click', 'client', 'cliff',
  'climb', 'clinic', 'clip', 'clock', 'clog', 'close', 'cloth', 'cloud',
  'clown', 'club', 'clump', 'cluster', 'clutch', 'coach', 'coast', 'coconut',
  'code', 'coffee', 'coil', 'coin', 'collect', 'color', 'column', 'combine',
  'come', 'comfort', 'comic', 'common', 'company', 'concert', 'conduct', 'confirm',
  'congress', 'connect', 'consider', 'control', 'convince', 'cook', 'cool', 'copper',
  'copy', 'coral', 'core', 'corn', 'correct', 'cost', 'cotton', 'couch',
  'country', 'couple', 'course', 'cousin', 'cover', 'coyote', 'crack', 'cradle',
  'craft', 'cram', 'crane', 'crash', 'crater', 'crawl', 'crazy', 'cream',
  'credit', 'creek', 'crew', 'cricket', 'crime', 'crisp', 'critic', 'crop',
  'cross', 'crouch', 'crowd', 'crucial', 'cruel', 'cruise', 'crumble', 'crunch',
  'crush', 'cry', 'crystal', 'cube', 'culture', 'cup', 'cupboard', 'curious',
  'current', 'curtain', 'curve', 'cushion', 'custom', 'cute', 'cycle', 'dad',
  'damage', 'damp', 'dance', 'danger', 'daring', 'dash', 'daughter', 'dawn',
  'day', 'deal', 'debate', 'debris', 'decade', 'december', 'decide', 'decline',
  'decorate', 'decrease', 'deer', 'defense', 'define', 'defy', 'degree', 'delay',
  'deliver', 'demand', 'demise', 'denial', 'dentist', 'deny', 'depart', 'depend',
  'deposit', 'depth', 'deputy', 'derive', 'describe', 'desert', 'design', 'desk',
  'despair', 'destroy', 'detail', 'detect', 'develop', 'device', 'devote', 'diagram',
  'dial', 'diamond', 'diary', 'dice', 'diesel', 'diet', 'differ', 'digital',
  'dignity', 'dilemma', 'dinner', 'dinosaur', 'direct', 'dirt', 'disagree', 'discover',
  'disease', 'dish', 'dismiss', 'disorder', 'display', 'distance', 'divert', 'divide',
  'divorce', 'dizzy', 'doctor', 'document', 'dog', 'doll', 'dolphin', 'domain',
  'donate', 'donkey', 'donor', 'door', 'dose', 'double', 'dove', 'draft',
  'dragon', 'drama', 'drastic', 'draw', 'dream', 'dress', 'drift', 'drill',
  'drink', 'drip', 'drive', 'drop', 'drum', 'dry', 'duck', 'dumb',
  'dune', 'during', 'dust', 'dutch', 'duty', 'dwarf', 'dynamic', 'eager',
  'eagle', 'early', 'earn', 'earth', 'easily', 'east', 'easy', 'echo',
  'ecology', 'economy', 'edge', 'edit', 'educate', 'effort', 'egg', 'eight',
  'either', 'elbow', 'elder', 'electric', 'elegant', 'element', 'elephant', 'elevator',
  'elite', 'else', 'embark', 'embody', 'embrace', 'emerge', 'emotion', 'employ',
  'empower', 'empty', 'enable', 'enact', 'end', 'endless', 'endorse', 'enemy',
  'energy', 'enforce', 'engage', 'engine', 'enhance', 'enjoy', 'enlist', 'enough',
  'enrich', 'enroll', 'ensure', 'enter', 'entire', 'entry', 'envelope', 'episode',
  'equal', 'equip', 'era', 'erase', 'erode', 'erosion', 'error', 'erupt',
  'escape', 'essay', 'essence', 'estate', 'eternal', 'ethics', 'evidence', 'evil',
  'evoke', 'evolve', 'exact', 'example', 'excess', 'exchange', 'excite', 'exclude',
  'excuse', 'execute', 'exercise', 'exhaust', 'exhibit', 'exile', 'exist', 'exit',
  'exotic', 'expand', 'expect', 'expire', 'explain', 'expose', 'express', 'extend',
  'extra', 'eye', 'eyebrow', 'fabric', 'face', 'faculty', 'fade', 'faint',
  'faith', 'fall', 'false', 'fame', 'family', 'famous', 'fan', 'fancy',
  'fantasy', 'farm', 'fashion', 'fat', 'fatal', 'father', 'fatigue', 'fault',
  'favorite', 'feature', 'february', 'federal', 'fee', 'feed', 'feel', 'female',
  'fence', 'festival', 'fetch', 'fever', 'few', 'fiber', 'fiction', 'field',
  'figure', 'file', 'film', 'filter', 'final', 'find', 'fine', 'finger',
  'finish', 'fire', 'firm', 'first', 'fiscal', 'fish', 'fit', 'fitness',
  'fix', 'flag', 'flame', 'flash', 'flat', 'flavor', 'flee', 'flight',
  'flip', 'float', 'flock', 'floor', 'flower', 'fluid', 'flush', 'fly',
  'foam', 'focus', 'fog', 'foil', 'fold', 'follow', 'food', 'foot',
  'force', 'forest', 'forget', 'fork', 'fortune', 'forum', 'forward', 'fossil',
  'foster', 'found', 'fox', 'fragile', 'frame', 'frequent', 'fresh', 'friend',
  'fringe', 'frog', 'front', 'frost', 'frown', 'frozen', 'fruit', 'fuel',
  'fun', 'funny', 'furnace', 'fury', 'future', 'gadget', 'gain', 'galaxy',
  'gallery', 'game', 'gap', 'garage', 'garbage', 'garden', 'garlic', 'garment',
  'gas', 'gasp', 'gate', 'gather', 'gauge', 'gaze', 'general', 'genius',
  'genre', 'gentle', 'genuine', 'gesture', 'ghost', 'giant', 'gift', 'giggle',
  'ginger', 'giraffe', 'girl', 'give', 'glad', 'glance', 'glare', 'glass',
  'glide', 'glimpse', 'globe', 'gloom', 'glory', 'glove', 'glow', 'glue',
  'goat', 'goddess', 'gold', 'good', 'goose', 'gorilla', 'gospel', 'gossip',
  'govern', 'gown', 'grab', 'grace', 'grain', 'grant', 'grape', 'grass',
  'gravity', 'great', 'green', 'grid', 'grief', 'grit', 'grocery', 'group',
  'grow', 'grunt', 'guard', 'guess', 'guide', 'guilt', 'guitar', 'gun',
  'gym', 'habit', 'hair', 'half', 'hammer', 'hamster', 'hand', 'happy',
  'harbor', 'hard', 'harsh', 'harvest', 'hat', 'have', 'hawk', 'hazard',
  'head', 'health', 'heart', 'heavy', 'hedgehog', 'height', 'hello', 'helmet',
  'help', 'hen', 'hero', 'hidden', 'high', 'hill', 'hint', 'hip',
  'hire', 'history', 'hobby', 'hockey', 'hold', 'hole', 'holiday', 'hollow',
  'home', 'honey', 'hood', 'hope', 'horn', 'horror', 'horse', 'hospital',
  'host', 'hotel', 'hour', 'hover', 'hub', 'huge', 'human', 'humble',
  'humor', 'hundred', 'hungry', 'hunt', 'hurdle', 'hurry', 'hurt', 'husband',
  'hybrid', 'ice', 'icon', 'idea', 'identify', 'idle', 'ignore', 'ill',
  'illegal', 'illness', 'image', 'imitate', 'immense', 'immune', 'impact', 'impose',
  'improve', 'impulse', 'inch', 'include', 'income', 'increase', 'index', 'indicate',
  'indoor', 'industry', 'infant', 'inflict', 'inform', 'inhale', 'inherit', 'initial',
  'inject', 'injury', 'inmate', 'inner', 'innocent', 'input', 'inquiry', 'insane',
  'insect', 'inside', 'inspire', 'install', 'intact', 'interest', 'into', 'invest',
  'invite', 'involve', 'iron', 'island', 'isolate', 'issue', 'item', 'ivory',
  'jacket', 'jaguar', 'jar', 'jazz', 'jealous', 'jeans', 'jelly', 'jewel',
  'job', 'join', 'joke', 'journey', 'joy', 'judge', 'juice', 'jump',
  'jungle', 'junior', 'junk', 'just', 'kangaroo', 'keen', 'keep', 'ketchup',
  'key', 'kick', 'kid', 'kidney', 'kind', 'kingdom', 'kiss', 'kit',
  'kitchen', 'kite', 'kitten', 'kiwi', 'knee', 'knife', 'knock', 'know',
  'lab', 'label', 'labor', 'ladder', 'lady', 'lake', 'lamp', 'language',
  'laptop', 'large', 'later', 'latin', 'laugh', 'laundry', 'lava', 'law',
  'lawn', 'lawsuit', 'layer', 'lazy', 'leader', 'leaf', 'learn', 'leave',
  'lecture', 'left', 'leg', 'legal', 'legend', 'leisure', 'lemon', 'lend',
  'length', 'lens', 'leopard', 'lesson', 'letter', 'level', 'liar', 'liberty',
  'library', 'license', 'life', 'lift', 'light', 'like', 'limb', 'limit',
  'link', 'lion', 'liquid', 'list', 'little', 'live', 'lizard', 'load',
  'loan', 'lobster', 'local', 'lock', 'logic', 'lonely', 'long', 'loop',
  'lottery', 'loud', 'lounge', 'love', 'loyal', 'lucky', 'luggage', 'lumber',
  'lunar', 'lunch', 'luxury', 'lyrics', 'machine', 'mad', 'magic', 'magnet',
  'maid', 'mail', 'main', 'major', 'make', 'mammal', 'man', 'manage',
  'mandate', 'mango', 'mansion', 'manual', 'maple', 'marble', 'march', 'margin',
  'marine', 'market', 'marriage', 'mask', 'mass', 'master', 'match', 'material',
  'math', 'matrix', 'matter', 'maximum', 'maze', 'meadow', 'mean', 'measure',
  'meat', 'mechanic', 'medal', 'media', 'melody', 'melt', 'member', 'memory',
  'mention', 'menu', 'mercy', 'merge', 'merit', 'merry', 'mesh', 'message',
  'metal', 'method', 'middle', 'midnight', 'milk', 'million', 'mimic', 'mind',
  'minimum', 'minor', 'minute', 'miracle', 'mirror', 'misery', 'miss', 'mistake',
  'mix', 'mixed', 'mixture', 'mobile', 'model', 'modify', 'mom', 'moment',
  'monitor', 'monkey', 'monster', 'month', 'moon', 'moral', 'more', 'morning',
  'mosquito', 'mother', 'motion', 'motor', 'mountain', 'mouse', 'move', 'movie',
  'much', 'muffin', 'mule', 'multiply', 'muscle', 'museum', 'mushroom', 'music',
  'must', 'mutual', 'myself', 'mystery', 'myth', 'naive', 'name', 'napkin',
  'narrow', 'nasty', 'nation', 'nature', 'near', 'neck', 'need', 'negative',
  'neglect', 'neither', 'nephew', 'nerve', 'nest', 'net', 'network', 'neutral',
  'never', 'news', 'next', 'nice', 'night', 'noble', 'noise', 'nominee',
  'noodle', 'normal', 'north', 'nose', 'notable', 'note', 'nothing', 'notice',
  'novel', 'now', 'nuclear', 'number', 'nurse', 'nut', 'oak', 'obey',
  'object', 'oblige', 'obscure', 'observe', 'obtain', 'obvious', 'occur', 'ocean',
  'october', 'odor', 'off', 'offer', 'office', 'often', 'oil', 'okay',
  'old', 'olive', 'olympic', 'omit', 'once', 'one', 'onion', 'online',
  'only', 'open', 'opera', 'opinion', 'oppose', 'option', 'orange', 'orbit',
  'orchard', 'order', 'ordinary', 'organ', 'orient', 'original', 'orphan', 'ostrich',
  'other', 'outdoor', 'outer', 'output', 'outside', 'oval', 'oven', 'over',
  'own', 'owner', 'oxygen', 'oyster', 'ozone', 'pact', 'paddle', 'page',
  'pair', 'palace', 'palm', 'panda', 'panel', 'panic', 'panther', 'paper',
  'parade', 'parent', 'park', 'parrot', 'party', 'pass', 'patch', 'path',
  'patient', 'patrol', 'pattern', 'pause', 'pave', 'payment', 'peace', 'peanut',
  'pear', 'peasant', 'pelican', 'pen', 'penalty', 'pencil', 'people', 'pepper',
  'perfect', 'permit', 'person', 'pet', 'phone', 'photo', 'phrase', 'physical',
  'piano', 'picnic', 'picture', 'piece', 'pig', 'pigeon', 'pill', 'pilot',
  'pink', 'pioneer', 'pipe', 'pistol', 'pitch', 'pizza', 'place', 'planet',
  'plastic', 'plate', 'play', 'please', 'pledge', 'pluck', 'plug', 'plunge',
  'poem', 'poet', 'point', 'polar', 'pole', 'police', 'pond', 'pony',
  'pool', 'popular', 'portion', 'position', 'possible', 'post', 'potato', 'pottery',
  'poverty', 'powder', 'power', 'practice', 'praise', 'predict', 'prefer', 'prepare',
  'present', 'pretty', 'prevent', 'price', 'pride', 'primary', 'print', 'priority',
  'prison', 'private', 'prize', 'problem', 'process', 'produce', 'profit', 'program',
  'project', 'promote', 'proof', 'property', 'prosper', 'protect', 'proud', 'provide',
  'public', 'pudding', 'pull', 'pulp', 'pulse', 'pumpkin', 'punch', 'pupil',
  'puppy', 'purchase', 'purity', 'purpose', 'purse', 'push', 'put', 'puzzle',
  'pyramid', 'quality', 'quantum', 'quarter', 'question', 'quick', 'quit', 'quiz',
  'quote', 'rabbit', 'raccoon', 'race', 'rack', 'radar', 'radio', 'rail',
  'rain', 'raise', 'rally', 'ramp', 'ranch', 'random', 'range', 'rapid',
  'rare', 'rate', 'rather', 'raven', 'raw', 'razor', 'ready', 'real',
  'reason', 'rebel', 'rebuild', 'recall', 'receive', 'recipe', 'record', 'recycle',
  'reduce', 'reflect', 'reform', 'refuse', 'region', 'regret', 'regular', 'reject',
  'relax', 'release', 'relief', 'rely', 'remain', 'remember', 'remind', 'remove',
  'render', 'renew', 'rent', 'reopen', 'repair', 'repeat', 'replace', 'report',
  'require', 'rescue', 'resemble', 'resist', 'resource', 'response', 'result', 'retire',
  'retreat', 'return', 'reunion', 'reveal', 'review', 'reward', 'rhythm', 'rib',
  'ribbon', 'rice', 'rich', 'ride', 'ridge', 'rifle', 'right', 'rigid',
  'ring', 'riot', 'ripple', 'risk', 'ritual', 'rival', 'river', 'road',
  'roast', 'robot', 'robust', 'rocket', 'romance', 'roof', 'rookie', 'room',
  'rose', 'rotate', 'rough', 'round', 'route', 'royal', 'rubber', 'rude',
  'rug', 'rule', 'run', 'runway', 'rural', 'sad', 'saddle', 'sadness',
  'safe', 'sail', 'salad', 'salmon', 'salon', 'salt', 'salute', 'same',
  'sample', 'sand', 'satisfy', 'satoshi', 'sauce', 'sausage', 'save', 'say',
  'scale', 'scan', 'scare', 'scatter', 'scene', 'scheme', 'school', 'science',
  'scissors', 'scorpion', 'scout', 'scrap', 'screen', 'script', 'scrub', 'sea',
  'search', 'season', 'seat', 'second', 'secret', 'section', 'security', 'seed',
  'seek', 'segment', 'select', 'sell', 'seminar', 'senior', 'sense', 'sentence',
  'series', 'service', 'session', 'settle', 'setup', 'seven', 'shadow', 'shaft',
  'shallow', 'share', 'shed', 'shell', 'sheriff', 'shield', 'shift', 'shine',
  'ship', 'shiver', 'shock', 'shoe', 'shoot', 'shop', 'short', 'shoulder',
  'shove', 'shrimp', 'shrug', 'shuffle', 'shy', 'sibling', 'sick', 'side',
  'siege', 'sight', 'sign', 'silent', 'silk', 'silly', 'silver', 'similar',
  'simple', 'since', 'sing', 'siren', 'sister', 'situate', 'six', 'size',
  'skate', 'sketch', 'ski', 'skill', 'skin', 'skirt', 'skull', 'slab',
  'slam', 'sleep', 'slender', 'slice', 'slide', 'slight', 'slim', 'slogan',
  'slot', 'slow', 'slush', 'small', 'smart', 'smile', 'smoke', 'smooth',
  'snack', 'snake', 'snap', 'sniff', 'snow', 'soap', 'soccer', 'social',
  'sock', 'soda', 'soft', 'solar', 'soldier', 'solid', 'solution', 'solve',
  'someone', 'song', 'soon', 'sorry', 'sort', 'soul', 'sound', 'soup',
  'source', 'south', 'space', 'spare', 'spatial', 'spawn', 'speak', 'special',
  'speed', 'spell', 'spend', 'sphere', 'spice', 'spider', 'spike', 'spin',
  'spirit', 'split', 'spoil', 'sponsor', 'spoon', 'sport', 'spot', 'spray',
  'spread', 'spring', 'spy', 'square', 'squeeze', 'squirrel', 'stable', 'stadium',
  'staff', 'stage', 'stairs', 'stamp', 'stand', 'start', 'state', 'stay',
  'steak', 'steel', 'stem', 'step', 'stereo', 'stick', 'still', 'sting',
  'stock', 'stomach', 'stone', 'stool', 'story', 'stove', 'strategy', 'street',
  'strike', 'strong', 'struggle', 'student', 'stuff', 'stumble', 'style', 'subject',
  'submit', 'subway', 'success', 'such', 'sudden', 'suffer', 'sugar', 'suggest',
  'suit', 'summer', 'sun', 'sunny', 'sunset', 'super', 'supply', 'supreme',
  'sure', 'surface', 'surge', 'surprise', 'surround', 'survey', 'suspect', 'sustain',
  'swallow', 'swamp', 'swap', 'swarm', 'swear', 'sweet', 'swift', 'swim',
  'swing', 'switch', 'sword', 'symbol', 'symptom', 'syrup', 'system', 'table',
  'tackle', 'tag', 'tail', 'talent', 'talk', 'tank', 'tape', 'target',
  'task', 'taste', 'tattoo', 'taxi', 'teach', 'team', 'tell', 'ten',
  'tenant', 'tennis', 'tent', 'term', 'test', 'text', 'thank', 'that',
  'theme', 'then', 'theory', 'there', 'they', 'thing', 'this', 'thought',
  'three', 'thrive', 'throw', 'thumb', 'thunder', 'ticket', 'tide', 'tiger',
  'tilt', 'timber', 'time', 'tiny', 'tip', 'tired', 'tissue', 'title',
  'toast', 'tobacco', 'today', 'toddler', 'toe', 'together', 'toilet', 'token',
  'tomato', 'tomorrow', 'tone', 'tongue', 'tonight', 'tool', 'tooth', 'top',
  'topic', 'topple', 'torch', 'tornado', 'tortoise', 'toss', 'total', 'tourist',
  'toward', 'tower', 'town', 'toy', 'track', 'trade', 'traffic', 'tragic',
  'train', 'transfer', 'trap', 'trash', 'travel', 'tray', 'treat', 'tree',
  'trend', 'trial', 'tribe', 'trick', 'trigger', 'trim', 'trip', 'trophy',
  'trouble', 'truck', 'true', 'truly', 'trumpet', 'trust', 'truth', 'try',
  'tube', 'tuition', 'tumble', 'tuna', 'tunnel', 'turkey', 'turn', 'turtle',
  'twelve', 'twenty', 'twice', 'twin', 'twist', 'two', 'type', 'typical',
  'ugly', 'umbrella', 'unable', 'unaware', 'uncle', 'uncover', 'under', 'undo',
  'unfair', 'unfold', 'unhappy', 'uniform', 'unique', 'unit', 'universe', 'unknown',
  'unlock', 'until', 'unusual', 'unveil', 'update', 'upgrade', 'uphold', 'upon',
  'upper', 'upset', 'urban', 'urge', 'usage', 'use', 'used', 'useful',
  'useless', 'usual', 'utility', 'vacant', 'vacuum', 'vague', 'valid', 'valley',
  'valve', 'van', 'vanish', 'vapor', 'various', 'vast', 'vault', 'vehicle',
  'velvet', 'vendor', 'venture', 'venue', 'verb', 'verify', 'version', 'very',
  'vessel', 'veteran', 'viable', 'vibrant', 'vicious', 'victory', 'video', 'view',
  'village', 'vintage', 'violin', 'virtual', 'virus', 'visa', 'visit', 'visual',
  'vital', 'vivid', 'vocal', 'voice', 'void', 'volcano', 'volume', 'vote',
  'voyage', 'wage', 'wagon', 'wait', 'walk', 'wall', 'walnut', 'want',
  'warfare', 'warm', 'warrior', 'wash', 'wasp', 'waste', 'water', 'wave',
  'way', 'wealth', 'weapon', 'wear', 'weasel', 'weather', 'web', 'wedding',
  'weekend', 'weird', 'welcome', 'west', 'wet', 'whale', 'what', 'wheat',
  'wheel', 'when', 'where', 'whip', 'whisper', 'wide', 'width', 'wife',
  'wild', 'will', 'win', 'window', 'wine', 'wing', 'wink', 'winner',
  'winter', 'wire', 'wisdom', 'wise', 'wish', 'witness', 'wolf', 'woman',
  'wonder', 'wood', 'wool', 'word', 'work', 'world', 'worry', 'worth',
  'wrap', 'wreck', 'wrestle', 'wrist', 'write', 'wrong', 'yard', 'year',
  'yellow', 'you', 'young', 'youth', 'zebra', 'zero', 'zone', 'zoo',
];

  Object.defineProperties(__exports, {
    WORDLIST_SHA256: { get: () => WORDLIST_SHA256, enumerable: true },
    WORDLIST: { get: () => WORDLIST, enumerable: true },
  });
});

// ---- docs/js/crypto/hash.js ----
__define("docs/js/crypto/hash.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Hashing primitives for the browser build: SHA-256, SHA-512, HMAC, PBKDF2 and
// RIPEMD-160. Written by hand rather than on top of WebCrypto so the terminal
// stays synchronous and still runs from file:// where crypto.subtle is absent.

const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256(message) {
  const h = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLength = message.length * 8;
  const padded = new Uint8Array((((message.length + 8) >> 6) + 1) * 64);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 0x100000000));
  view.setUint32(padded.length - 4, bitLength >>> 0);

  const w = new Uint32Array(64);
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(offset + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15];
      const b = w[i - 2];
      const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3);
      const s1 =
        ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 =
        ((e >>> 6) | (e << 26)) ^
        ((e >>> 11) | (e << 21)) ^
        ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 =
        ((a >>> 2) | (a << 30)) ^
        ((a >>> 13) | (a << 19)) ^
        ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }
  const out = new Uint8Array(32);
  new DataView(out.buffer).setUint32(0, h[0]);
  for (let i = 0; i < 8; i++) new DataView(out.buffer).setUint32(i * 4, h[i]);
  return out;
}

// --- SHA-512 ---------------------------------------------------------------
// 64-bit words are carried as (hi, lo) pairs of 32-bit ints.

const K512 = [
  '428a2f98d728ae22',
  '7137449123ef65cd',
  'b5c0fbcfec4d3b2f',
  'e9b5dba58189dbbc',
  '3956c25bf348b538',
  '59f111f1b605d019',
  '923f82a4af194f9b',
  'ab1c5ed5da6d8118',
  'd807aa98a3030242',
  '12835b0145706fbe',
  '243185be4ee4b28c',
  '550c7dc3d5ffb4e2',
  '72be5d74f27b896f',
  '80deb1fe3b1696b1',
  '9bdc06a725c71235',
  'c19bf174cf692694',
  'e49b69c19ef14ad2',
  'efbe4786384f25e3',
  '0fc19dc68b8cd5b5',
  '240ca1cc77ac9c65',
  '2de92c6f592b0275',
  '4a7484aa6ea6e483',
  '5cb0a9dcbd41fbd4',
  '76f988da831153b5',
  '983e5152ee66dfab',
  'a831c66d2db43210',
  'b00327c898fb213f',
  'bf597fc7beef0ee4',
  'c6e00bf33da88fc2',
  'd5a79147930aa725',
  '06ca6351e003826f',
  '142929670a0e6e70',
  '27b70a8546d22ffc',
  '2e1b21385c26c926',
  '4d2c6dfc5ac42aed',
  '53380d139d95b3df',
  '650a73548baf63de',
  '766a0abb3c77b2a8',
  '81c2c92e47edaee6',
  '92722c851482353b',
  'a2bfe8a14cf10364',
  'a81a664bbc423001',
  'c24b8b70d0f89791',
  'c76c51a30654be30',
  'd192e819d6ef5218',
  'd69906245565a910',
  'f40e35855771202a',
  '106aa07032bbd1b8',
  '19a4c116b8d2d0c8',
  '1e376c085141ab53',
  '2748774cdf8eeb99',
  '34b0bcb5e19b48a8',
  '391c0cb3c5c95a63',
  '4ed8aa4ae3418acb',
  '5b9cca4f7763e373',
  '682e6ff3d6b2b8a3',
  '748f82ee5defb2fc',
  '78a5636f43172f60',
  '84c87814a1f0ab72',
  '8cc702081a6439ec',
  '90befffa23631e28',
  'a4506cebde82bde9',
  'bef9a3f7b2c67915',
  'c67178f2e372532b',
  'ca273eceea26619c',
  'd186b8c721c0c207',
  'eada7dd6cde0eb1e',
  'f57d4f7fee6ed178',
  '06f067aa72176fba',
  '0a637dc5a2c898a6',
  '113f9804bef90dae',
  '1b710b35131c471b',
  '28db77f523047d84',
  '32caab7b40c72493',
  '3c9ebe0a15c9bebc',
  '431d67c49c100d4c',
  '4cc5d4becb3e42b6',
  '597f299cfc657e2a',
  '5fcb6fab3ad6faec',
  '6c44198c4a475817',
].map((hex) => [
  parseInt(hex.slice(0, 8), 16) | 0,
  parseInt(hex.slice(8), 16) | 0,
]);

const IV512 = [
  '6a09e667f3bcc908',
  'bb67ae8584caa73b',
  '3c6ef372fe94f82b',
  'a54ff53a5f1d36f1',
  '510e527fade682d1',
  '9b05688c2b3e6c1f',
  '1f83d9abfb41bd6b',
  '5be0cd19137e2179',
].map((hex) => [
  parseInt(hex.slice(0, 8), 16) | 0,
  parseInt(hex.slice(8), 16) | 0,
]);

function sha512(message) {
  const hh = new Int32Array(16);
  for (let i = 0; i < 8; i++) {
    hh[i * 2] = IV512[i][0];
    hh[i * 2 + 1] = IV512[i][1];
  }

  const blocks = (((message.length + 16) >> 7) + 1) * 128;
  const padded = new Uint8Array(blocks);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = message.length * 8;
  view.setUint32(blocks - 8, Math.floor(bits / 0x100000000));
  view.setUint32(blocks - 4, bits >>> 0);

  const wh = new Int32Array(80);
  const wl = new Int32Array(80);

  for (let offset = 0; offset < blocks; offset += 128) {
    for (let i = 0; i < 16; i++) {
      wh[i] = view.getInt32(offset + i * 8);
      wl[i] = view.getInt32(offset + i * 8 + 4);
    }
    for (let i = 16; i < 80; i++) {
      let xh = wh[i - 15],
        xl = wl[i - 15];
      const s0h =
        (((xh >>> 1) | (xl << 31)) ^ ((xh >>> 8) | (xl << 24)) ^ (xh >>> 7)) |
        0;
      const s0l =
        (((xl >>> 1) | (xh << 31)) ^
          ((xl >>> 8) | (xh << 24)) ^
          ((xl >>> 7) | (xh << 25))) |
        0;
      xh = wh[i - 2];
      xl = wl[i - 2];
      const s1h =
        (((xh >>> 19) | (xl << 13)) ^ ((xl >>> 29) | (xh << 3)) ^ (xh >>> 6)) |
        0;
      const s1l =
        (((xl >>> 19) | (xh << 13)) ^
          ((xh >>> 29) | (xl << 3)) ^
          ((xl >>> 6) | (xh << 26))) |
        0;

      let lo = (wl[i - 16] >>> 0) + (s0l >>> 0);
      let hi = (wh[i - 16] + s0h + ((lo / 0x100000000) | 0)) | 0;
      lo = (lo >>> 0) + (wl[i - 7] >>> 0);
      hi = (hi + wh[i - 7] + ((lo / 0x100000000) | 0)) | 0;
      lo = (lo >>> 0) + (s1l >>> 0);
      hi = (hi + s1h + ((lo / 0x100000000) | 0)) | 0;
      wh[i] = hi | 0;
      wl[i] = lo | 0;
    }

    let ah = hh[0],
      al = hh[1],
      bh = hh[2],
      bl = hh[3],
      ch = hh[4],
      cl = hh[5];
    let dh = hh[6],
      dl = hh[7],
      eh = hh[8],
      el = hh[9],
      fh = hh[10],
      fl = hh[11];
    let gh = hh[12],
      gl = hh[13],
      hih = hh[14],
      hil = hh[15];

    for (let i = 0; i < 80; i++) {
      const S1h =
        (((eh >>> 14) | (el << 18)) ^
          ((eh >>> 18) | (el << 14)) ^
          ((el >>> 9) | (eh << 23))) |
        0;
      const S1l =
        (((el >>> 14) | (eh << 18)) ^
          ((el >>> 18) | (eh << 14)) ^
          ((eh >>> 9) | (el << 23))) |
        0;
      const chh = ((eh & fh) ^ (~eh & gh)) | 0;
      const chl = ((el & fl) ^ (~el & gl)) | 0;
      const S0h =
        (((ah >>> 28) | (al << 4)) ^
          ((al >>> 2) | (ah << 30)) ^
          ((al >>> 7) | (ah << 25))) |
        0;
      const S0l =
        (((al >>> 28) | (ah << 4)) ^
          ((ah >>> 2) | (al << 30)) ^
          ((ah >>> 7) | (al << 25))) |
        0;
      const majh = ((ah & bh) ^ (ah & ch) ^ (bh & ch)) | 0;
      const majl = ((al & bl) ^ (al & cl) ^ (bl & cl)) | 0;

      let t1l = (hil >>> 0) + (S1l >>> 0);
      let t1h = (hih + S1h + ((t1l / 0x100000000) | 0)) | 0;
      t1l = (t1l >>> 0) + (chl >>> 0);
      t1h = (t1h + chh + ((t1l / 0x100000000) | 0)) | 0;
      t1l = (t1l >>> 0) + (K512[i][1] >>> 0);
      t1h = (t1h + K512[i][0] + ((t1l / 0x100000000) | 0)) | 0;
      t1l = (t1l >>> 0) + (wl[i] >>> 0);
      t1h = (t1h + wh[i] + ((t1l / 0x100000000) | 0)) | 0;

      const t2l = (S0l >>> 0) + (majl >>> 0);
      const t2h = (S0h + majh + ((t2l / 0x100000000) | 0)) | 0;

      hih = gh;
      hil = gl;
      gh = fh;
      gl = fl;
      fh = eh;
      fl = el;
      let lo = (dl >>> 0) + (t1l >>> 0);
      eh = (dh + t1h + ((lo / 0x100000000) | 0)) | 0;
      el = lo | 0;
      dh = ch;
      dl = cl;
      ch = bh;
      cl = bl;
      bh = ah;
      bl = al;
      lo = (t1l >>> 0) + (t2l >>> 0);
      ah = (t1h + t2h + ((lo / 0x100000000) | 0)) | 0;
      al = lo | 0;
    }

    const add = (index, addHi, addLo) => {
      const lo = (hh[index + 1] >>> 0) + (addLo >>> 0);
      hh[index] = (hh[index] + addHi + ((lo / 0x100000000) | 0)) | 0;
      hh[index + 1] = lo | 0;
    };
    add(0, ah, al);
    add(2, bh, bl);
    add(4, ch, cl);
    add(6, dh, dl);
    add(8, eh, el);
    add(10, fh, fl);
    add(12, gh, gl);
    add(14, hih, hil);
  }

  const out = new Uint8Array(64);
  const outView = new DataView(out.buffer);
  for (let i = 0; i < 16; i++) outView.setInt32(i * 4, hh[i]);
  return out;
}

// --- HMAC / PBKDF2 ---------------------------------------------------------

function hmac(hashFn, blockSize, key, message) {
  let k = key;
  if (k.length > blockSize) k = hashFn(k);
  const pad = new Uint8Array(blockSize);
  pad.set(k);
  const inner = new Uint8Array(blockSize + message.length);
  const outerKey = new Uint8Array(blockSize);
  for (let i = 0; i < blockSize; i++) {
    inner[i] = pad[i] ^ 0x36;
    outerKey[i] = pad[i] ^ 0x5c;
  }
  inner.set(message, blockSize);
  const innerHash = hashFn(inner);
  const outer = new Uint8Array(blockSize + innerHash.length);
  outer.set(outerKey);
  outer.set(innerHash, blockSize);
  return hashFn(outer);
}

const hmacSha512 = (key, message) => hmac(sha512, 128, key, message);
const hmacSha256 = (key, message) => hmac(sha256, 64, key, message);

/** PBKDF2-HMAC-SHA512 — exactly what BIP-39 uses to stretch a mnemonic into a seed. */
function pbkdf2Sha512(password, salt, iterations, keyLength) {
  const out = new Uint8Array(keyLength);
  const blocks = Math.ceil(keyLength / 64);
  for (let block = 1; block <= blocks; block++) {
    const input = new Uint8Array(salt.length + 4);
    input.set(salt);
    new DataView(input.buffer).setUint32(salt.length, block);
    let u = hmacSha512(password, input);
    const acc = u.slice();
    for (let round = 1; round < iterations; round++) {
      u = hmacSha512(password, u);
      for (let i = 0; i < 64; i++) acc[i] ^= u[i];
    }
    out.set(
      acc.subarray(0, Math.min(64, keyLength - (block - 1) * 64)),
      (block - 1) * 64,
    );
  }
  return out;
}

// --- RIPEMD-160 ------------------------------------------------------------

const RL = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8],
  [3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12],
  [1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2],
  [4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13],
];
const RR = [
  [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12],
  [6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2],
  [15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13],
  [8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14],
  [12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11],
];
const SL = [
  [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8],
  [7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12],
  [11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5],
  [11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12],
  [9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6],
];
const SR = [
  [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6],
  [9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11],
  [9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5],
  [15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8],
  [8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11],
];
const KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];

const rmdF = (j, x, y, z) => {
  if (j < 16) return x ^ y ^ z;
  if (j < 32) return (x & y) | (~x & z);
  if (j < 48) return (x | ~y) ^ z;
  if (j < 64) return (x & z) | (y & ~z);
  return x ^ (y | ~z);
};
const rol = (value, bits) => (value << bits) | (value >>> (32 - bits)) | 0;

function ripemd160(message) {
  let h0 = 0x67452301,
    h1 = 0xefcdab89,
    h2 = 0x98badcfe,
    h3 = 0x10325476,
    h4 = 0xc3d2e1f0;
  const blocks = (((message.length + 8) >> 6) + 1) * 64;
  const padded = new Uint8Array(blocks);
  padded.set(message);
  padded[message.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = message.length * 8;
  view.setUint32(blocks - 8, bits >>> 0, true);
  view.setUint32(blocks - 4, Math.floor(bits / 0x100000000), true);

  const x = new Int32Array(16);
  for (let offset = 0; offset < blocks; offset += 64) {
    for (let i = 0; i < 16; i++) x[i] = view.getInt32(offset + i * 4, true);
    let al = h0,
      bl = h1,
      cl = h2,
      dl = h3,
      el = h4;
    let ar = h0,
      br = h1,
      cr = h2,
      dr = h3,
      er = h4;
    for (let j = 0; j < 80; j++) {
      const round = (j / 16) | 0;
      let t = (al + rmdF(j, bl, cl, dl) + x[RL[round][j % 16]] + KL[round]) | 0;
      t = (rol(t, SL[round][j % 16]) + el) | 0;
      al = el;
      el = dl;
      dl = rol(cl, 10);
      cl = bl;
      bl = t;
      t =
        (ar + rmdF(79 - j, br, cr, dr) + x[RR[round][j % 16]] + KR[round]) | 0;
      t = (rol(t, SR[round][j % 16]) + er) | 0;
      ar = er;
      er = dr;
      dr = rol(cr, 10);
      cr = br;
      br = t;
    }
    const t = (h1 + cl + dr) | 0;
    h1 = (h2 + dl + er) | 0;
    h2 = (h3 + el + ar) | 0;
    h3 = (h4 + al + br) | 0;
    h4 = (h0 + bl + cr) | 0;
    h0 = t;
  }
  const out = new Uint8Array(20);
  const outView = new DataView(out.buffer);
  [h0, h1, h2, h3, h4].forEach((value, i) =>
    outView.setInt32(i * 4, value, true),
  );
  return out;
}

/** Bitcoin's HASH160: RIPEMD-160 over SHA-256. */
const hash160 = (data) => ripemd160(sha256(data));
/** Bitcoin's double SHA-256, used by Base58Check. */
const hash256 = (data) => sha256(sha256(data));

const toHex = (bytes) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

function fromHex(hex) {
  const clean = hex.replace(/^0x/i, '').replace(/\s+/g, '');
  if (clean.length % 2) throw new Error('hex string must have an even length');
  if (!/^[0-9a-fA-F]*$/.test(clean)) throw new Error('not hexadecimal');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++)
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

const utf8 = (text) => new TextEncoder().encode(text);

  Object.defineProperties(__exports, {
    sha256: { get: () => sha256, enumerable: true },
    sha512: { get: () => sha512, enumerable: true },
    hmacSha512: { get: () => hmacSha512, enumerable: true },
    hmacSha256: { get: () => hmacSha256, enumerable: true },
    pbkdf2Sha512: { get: () => pbkdf2Sha512, enumerable: true },
    ripemd160: { get: () => ripemd160, enumerable: true },
    hash160: { get: () => hash160, enumerable: true },
    hash256: { get: () => hash256, enumerable: true },
    toHex: { get: () => toHex, enumerable: true },
    fromHex: { get: () => fromHex, enumerable: true },
    utf8: { get: () => utf8, enumerable: true },
  });
});

// ---- docs/js/crypto/bip39.js ----
__define("docs/js/crypto/bip39.js", function (__exports, __require, __resolveUrl) {
'use strict';
// BIP-39: wordlist handling, checksum validation, entropy <-> mnemonic, seed.

const { WORDLIST } = __require("docs/js/wordlist.js");
const { pbkdf2Sha512, sha256, toHex, utf8 } = __require("docs/js/crypto/hash.js");

const WORD_INDEX = new Map(WORDLIST.map((word, i) => [word, i]));

class MnemonicError extends Error {
  constructor(message, kind = 'generic') {
    super(message);
    this.name = 'MnemonicError';
    this.kind = kind;
  }
}

/** NFKD-normalise and collapse whitespace, as the spec requires. */
const normalize = (mnemonic) =>
  mnemonic.toLowerCase().normalize('NFKD').trim().split(/\s+/).join(' ');

const wordAt = (position) => {
  if (!Number.isInteger(position) || position < 1 || position > 2048) {
    throw new RangeError('BIP-39 index must be in 1..2048');
  }
  return WORDLIST[position - 1];
};

const indexOf = (word) => {
  const found = WORD_INDEX.get(word.trim().toLowerCase());
  if (found === undefined)
    throw new Error(`'${word}' is not in the BIP-39 dictionary`);
  return found + 1;
};

const searchWords = (prefix, limit = 40) => {
  const needle = prefix.trim().toLowerCase();
  const hits = [];
  for (let i = 0; i < WORDLIST.length && hits.length < limit; i++) {
    if (WORDLIST[i].startsWith(needle)) hits.push([i + 1, WORDLIST[i]]);
  }
  return hits;
};

const bitsOf = (bytes) =>
  Array.from(bytes, (b) => b.toString(2).padStart(8, '0')).join('');

/** Turn 128..256 bits of entropy into a checksummed mnemonic. */
function entropyToMnemonic(entropy) {
  if (![16, 20, 24, 28, 32].includes(entropy.length)) {
    throw new MnemonicError(
      'ENTROPY MUST BE 16, 20, 24, 28 OR 32 BYTES',
      'entropy_length',
    );
  }
  const checksumBits = (entropy.length * 8) / 32;
  const bits = bitsOf(entropy) + bitsOf(sha256(entropy)).slice(0, checksumBits);
  const words = [];
  for (let i = 0; i < bits.length; i += 11)
    words.push(WORDLIST[parseInt(bits.slice(i, i + 11), 2)]);
  return words.join(' ');
}

/**
 * Validate length, dictionary membership and the SHA-256 checksum carried by
 * the final word. Throws MnemonicError with a machine-readable `kind`.
 */
function validateMnemonic(mnemonic) {
  const words = normalize(mnemonic).split(' ').filter(Boolean);
  if (![12, 15, 18, 21, 24].includes(words.length)) {
    throw new MnemonicError(
      `MNEMONIC LENGTH ${words.length} INVALID. EXPECTED 12/15/18/21/24 WORDS.`,
      'length',
    );
  }
  const unknown = words.filter((word) => !WORD_INDEX.has(word));
  if (unknown.length) {
    throw new MnemonicError(
      `WORD NOT IN BIP-39 DICTIONARY: ${unknown.join(', ')}`,
      'dictionary',
    );
  }
  const bits = words
    .map((word) => WORD_INDEX.get(word).toString(2).padStart(11, '0'))
    .join('');
  const divider = (bits.length * 32) / 33;
  const entropyBits = bits.slice(0, divider);
  const checksumBits = bits.slice(divider);
  const entropy = new Uint8Array(entropyBits.length / 8);
  for (let i = 0; i < entropy.length; i++) {
    entropy[i] = parseInt(entropyBits.slice(i * 8, i * 8 + 8), 2);
  }
  if (bitsOf(sha256(entropy)).slice(0, checksumBits.length) !== checksumBits) {
    throw new MnemonicError(
      'MNEMONIC CHECKSUM INVALID. DECRYPTION FAILED.',
      'checksum',
    );
  }
  return { words, entropy };
}

const mnemonicToEntropy = (mnemonic) =>
  validateMnemonic(mnemonic).entropy;

/** BIP-39 seed: PBKDF2-HMAC-SHA512, 2048 rounds, salt "mnemonic"+passphrase. */
const mnemonicToSeed = (mnemonic, passphrase = '') =>
  pbkdf2Sha512(
    utf8(normalize(mnemonic)),
    utf8(`mnemonic${passphrase}`.normalize('NFKD')),
    2048,
    64,
  );

/** Stable sha256 of a normalised mnemonic — how case answers are stored. */
const fingerprint = (mnemonic) =>
  toHex(sha256(utf8(normalize(mnemonic))));

  Object.defineProperties(__exports, {
    WORD_INDEX: { get: () => WORD_INDEX, enumerable: true },
    MnemonicError: { get: () => MnemonicError, enumerable: true },
    normalize: { get: () => normalize, enumerable: true },
    wordAt: { get: () => wordAt, enumerable: true },
    indexOf: { get: () => indexOf, enumerable: true },
    searchWords: { get: () => searchWords, enumerable: true },
    entropyToMnemonic: { get: () => entropyToMnemonic, enumerable: true },
    validateMnemonic: { get: () => validateMnemonic, enumerable: true },
    mnemonicToEntropy: { get: () => mnemonicToEntropy, enumerable: true },
    mnemonicToSeed: { get: () => mnemonicToSeed, enumerable: true },
    fingerprint: { get: () => fingerprint, enumerable: true },
  });
});

// ---- docs/js/storage.js ----
__define("docs/js/storage.js", function (__exports, __require, __resolveUrl) {
'use strict';
// One place that knows how this page talks to localStorage.
//
// Everything the game remembers goes through here: the progress store, the
// journal, the language and daylight choices, the sound toggle and the folded
// state of the rail. The guard is the point — private browsing and blocked
// site data make the accessor itself throw rather than return nothing, so an
// unguarded read takes the page down instead of costing it a preference.

/** Read `key`, or null where storage is unavailable. */
const read = (key) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/** Write `key`, silently doing nothing where storage is unavailable. */
const write = (key, value) => {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Private browsing, or site data blocked: the game still runs, unsaved.
    return false;
  }
};

  Object.defineProperties(__exports, {
    read: { get: () => read, enumerable: true },
    write: { get: () => write, enumerable: true },
  });
});

// ---- docs/js/core.js ----
__define("docs/js/core.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Headless game core shared by both front-ends.
//
// The command line (engine.js) and the GUI (gui/app.js) are two renderers over
// this one module: progress, case rules and the seed tools live here, so the
// two modes can never drift apart or disagree about what is solved.

const { CAMPAIGN } = __require("docs/js/campaign.js");
const { CLIENTS } = __require("docs/js/clients.js");
const { entropyToMnemonic, fingerprint, MnemonicError, normalize, validateMnemonic, WORD_INDEX } = __require("docs/js/crypto/bip39.js");
const { read, write } = __require("docs/js/storage.js");
const { WORDLIST } = __require("docs/js/wordlist.js");

const STORAGE_KEY = 'enigma-terminal/progress/v1';

//: Every language the game speaks. English is the fallback: a bundle that has
//: not been translated yet still renders rather than showing `undefined`.
//: Menu order, not preference order — the page still opens in whatever the
//: browser asks for. English leads because it is the language the project is
//: written and documented in; Russian sits at the end.
const LANGS = ['en', 'es', 'pt', 'ru'];

const LANG_NAMES = { ru: 'РУС', en: 'ENG', es: 'ESP', pt: 'POR' };

//: The name each language has for itself. A language menu that lists them in
//: the language you are leaving is no help to the person who cannot read it.
const LANG_ENDONYMS = {
  ru: 'Русский',
  en: 'English',
  es: 'Español',
  pt: 'Português',
};

/** Resolve a per-language bundle down to one language. */
const pick = (bundle, lang) =>
  (bundle && (bundle[lang] || bundle.en)) || bundle;

// --------------------------------------------------------------------------
// Progress — one store, shared by both modes through localStorage
// --------------------------------------------------------------------------

/**
 * The case file's state, read field by field for the same reason the rest of
 * the save is: a hand-edited value becomes an empty one, never a crash.
 */
const readStory = (value) => {
  const isRecord = (entry) =>
    Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry);
  const source = isRecord(value) ? value : {};
  const count = (n) => (Number.isInteger(n) && n >= 0 ? n : 0);
  const entries = (object, keep) =>
    Object.fromEntries(
      Object.entries(isRecord(object) ? object : {}).filter(([, entry]) =>
        keep(entry),
      ),
    );
  const strings = (list) =>
    Array.isArray(list)
      ? list.filter((entry) => typeof entry === 'string')
      : [];
  const window = isRecord(source.window) ? source.window : {};
  const clock = (entry) =>
    isRecord(entry) && Number.isFinite(entry.at)
      ? {
          height: Number.isInteger(entry.height) ? entry.height : null,
          at: entry.at,
        }
      : null;
  const errand =
    isRecord(source.errand) &&
    typeof source.errand.id === 'string' &&
    clock(source.errand)
      ? { id: source.errand.id, ...clock(source.errand) }
      : null;
  // A single count and a yes-or-no flag were enough while there was one act.
  const actaHints = isRecord(source.actaHints)
    ? entries(source.actaHints, (n) => Number.isInteger(n) && n >= 0)
    : count(source.actaHints)
      ? { 1: source.actaHints }
      : {};
  const filedActs = Array.isArray(source.filedActs)
    ? source.filedActs.filter(Number.isInteger)
    : source.filed === true
      ? [1]
      : [];
  return {
    filings: entries(source.filings, isRecord),
    draft: entries(source.draft, isRecord),
    favours: count(source.favours),
    actaHints,
    window: {
      key: typeof window.key === 'string' ? window.key : null,
      at: Number.isFinite(window.at) ? window.at : 0,
      count: count(window.count),
    },
    filedActs,
    arrived: strings(source.arrived),
    granted: strings(source.granted),
    rejected: Array.isArray(source.rejected)
      ? source.rejected.filter(isRecord)
      : [],
    reacted: strings(source.reacted),
    noiseWarned: source.noiseWarned === true,
    cleanAt: count(source.cleanAt),
    notes: strings(source.notes),
    errand,
    errandsDone: strings(source.errandsDone),
    actTwoStart: clock(source.actTwoStart),
    leveneFound:
      source.leveneFound === 'a' || source.leveneFound === 'b'
        ? source.leveneFound
        : null,
    tontineShown: source.tontineShown === true,
    askCount: count(source.askCount),
    leveneSpoke: count(source.leveneSpoke),
    blindCloses: count(source.blindCloses),
    read: strings(source.read),
    floodAdvance: count(source.floodAdvance),
    debtCalled: source.debtCalled === true,
    debtBorrowed: source.debtBorrowed === true,
  };
};

class ProgressStore {
  constructor() {
    this.data = ProgressStore.read();
  }

  static read() {
    // Sets in memory, arrays in storage. `solved` and `taken` are membership
    // questions and nothing else — every use is has/add/remove — so a Set says
    // what they are, keeps ids unique without checking, and puts the coercion
    // in one place. `isSolved` used to skip the Number() that `isTaken` did,
    // so a string id could be marked solved and then never look solved.
    const empty = () => ({
      solved: new Set(),
      hints: {},
      taken: new Set(),
      story: readStory(null),
    });
    // A hand-edited save is a fresh save, never a stack trace. Broken JSON was
    // always handled; JSON that parses into the wrong *type* was not, and
    // `{"solved": 5}` reached `solved.includes(...)` and took the game down on
    // the first render. Each field is checked for the shape it is used as.
    const ids = (value) =>
      new Set(
        Array.isArray(value)
          ? value.filter((n) => Number.isFinite(Number(n))).map(Number)
          : [],
      );
    try {
      const raw = read(STORAGE_KEY);
      if (!raw) return empty();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return empty();
      return {
        solved: ids(parsed.solved),
        hints:
          parsed.hints &&
          typeof parsed.hints === 'object' &&
          !Array.isArray(parsed.hints)
            ? parsed.hints
            : {},
        // Contracts the player has picked up off the board. Saves from before
        // the board existed simply have none.
        taken: ids(parsed.taken),
        story: readStory(parsed.story),
      };
    } catch {
      return empty();
    }
  }

  /** Re-read from storage — the other mode may have written while we idled. */
  refresh() {
    this.data = ProgressStore.read();
    return this.data;
  }

  save() {
    // JSON has no Set, and the stored shape is the one every earlier save
    // already used — this change is invisible from outside the object.
    write(
      STORAGE_KEY,
      JSON.stringify({
        solved: [...this.data.solved],
        hints: this.data.hints,
        taken: [...this.data.taken],
        story: this.data.story,
      }),
    );
  }

  get story() {
    return this.data.story;
  }

  get solved() {
    return [...this.data.solved];
  }

  get hints() {
    return this.data.hints;
  }

  get taken() {
    return [...this.data.taken];
  }

  isTaken(id) {
    return this.data.taken.has(Number(id));
  }

  /** Pick a contract up off the board. Returns true the first time. */
  take(id) {
    const key = Number(id);
    if (this.data.taken.has(key)) return false;
    this.data.taken.add(key);
    this.save();
    return true;
  }

  /** Put an unsolved contract back. Solved work stays on the desk. */
  drop(id) {
    const key = Number(id);
    if (this.isSolved(key)) return false;
    if (!this.data.taken.delete(key)) return false;
    this.save();
    return true;
  }

  isSolved(id) {
    return this.data.solved.has(Number(id));
  }

  markSolved(id) {
    const key = Number(id);
    if (this.data.solved.has(key)) return false;
    this.data.solved.add(key);
    this.save();
    return true;
  }

  hintsUsed(id) {
    return this.data.hints[id] || 0;
  }

  useHint(id) {
    this.data.hints[id] = this.hintsUsed(id) + 1;
    this.save();
    return this.data.hints[id];
  }

  reset() {
    this.data = {
      solved: new Set(),
      hints: {},
      taken: new Set(),
      story: readStory(null),
    };
    this.save();
  }
}

// --------------------------------------------------------------------------
// Campaign rules
// --------------------------------------------------------------------------

const CAMPAIGN_CASES = CAMPAIGN.cases;
const META = CAMPAIGN.meta;


//: The 256-case contract board, fetched on demand. The eight-case campaign has
//: to be playable the moment the page opens, and the board is an order of
//: magnitude larger than everything else the page loads combined.
let contracts = [];
let contractsPromise = null;

const CASES = CAMPAIGN_CASES;

/** Campaign plus whatever of the board has arrived. */
const allCases = () =>
  contracts.length ? [...CAMPAIGN_CASES, ...contracts] : CAMPAIGN_CASES;

const contractsLoaded = () => contracts.length > 0;

function loadContracts() {
  if (contractsPromise) return contractsPromise;
  contractsPromise = fetch(__resolveUrl('../data/contracts.json', "docs/js/core.js"))
    .then((response) => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    })
    .then((payload) => {
      contracts = payload.cases || [];
      return contracts;
    })
    .catch((error) => {
      // A missing board must never take the campaign down with it.
      contractsPromise = null;
      console.warn('contract board unavailable:', error.message);
      return [];
    });
  return contractsPromise;
}

/**
 * The detective's desk: the campaign, plus every contract taken off the board
 * or already solved. Solved work counts even if it was never formally taken —
 * a phrase pasted straight into DECRYPT closes a case just the same.
 */
function caseload(progress) {
  const wanted = new Set([...progress.taken, ...progress.solved]);
  return [
    ...CAMPAIGN_CASES,
    ...contracts.filter((entry) => wanted.has(entry.id)),
  ];
}

const clientBySlug = (slug) =>
  CLIENTS.find((client) => client.slug === slug) || null;

const casesForClient = (slug) =>
  contracts.filter((entry) => entry.client === slug);

const caseById = (id) =>
  allCases().find((entry) => entry.id === Number(id)) || null;

const isUnlocked = (caseFile, progress) =>
  (caseFile.requires || []).every((req) => progress.isSolved(req));

const missingRequirements = (caseFile, progress) =>
  (caseFile.requires || []).filter((req) => !progress.isSolved(req));

/** Which case, if any, a mnemonic unlocks. */
const caseForMnemonic = (mnemonic) => {
  const digest = fingerprint(mnemonic);
  return allCases().find((entry) => entry.fingerprint === digest) || null;
};

const caseState = (caseFile, progress) => {
  if (progress.isSolved(caseFile.id)) return 'solved';
  if (!isUnlocked(caseFile, progress)) return 'locked';
  return 'open';
};

// --------------------------------------------------------------------------
// Seed tools: randomisation and search
// --------------------------------------------------------------------------

const WORD_COUNT_TO_ENTROPY_BYTES = { 12: 16, 15: 20, 18: 24, 21: 28, 24: 32 };

/**
 * Generate a fresh mnemonic from cryptographically secure randomness.
 * This is the same procedure any wallet uses to create a new seed.
 */
function randomMnemonic(wordCount = 12) {
  const bytes = WORD_COUNT_TO_ENTROPY_BYTES[wordCount];
  if (!bytes) {
    throw new MnemonicError(
      `WORD COUNT ${wordCount} INVALID. EXPECTED 12/15/18/21/24.`,
      'length',
    );
  }
  const entropy = new Uint8Array(bytes);
  crypto.getRandomValues(entropy);
  return { mnemonic: entropyToMnemonic(entropy), entropy };
}

const UNKNOWN_TOKENS = new Set(['?', '*', '_', '...', '??', '???']);

/**
 * Complete a seed phrase with exactly one unknown word.
 *
 * A 12-word phrase carries 4 checksum bits, so roughly one word in sixteen
 * fits — about 128 of the 2048 candidates survive. That makes this a puzzle
 * aid for a phrase you already almost have, not a search over unknown wallets:
 * two unknown positions would leave hundreds of thousands of answers, which is
 * why the tool deliberately refuses them.
 *
 * Answers `{ position, candidates }`, each candidate `{ word, mnemonic, case }`
 * — the panel marks the one that closes a case, so it needs the phrase and the
 * lookup, not just the word. **Python's `complete_mnemonic` returns less on
 * purpose:** `(position, [word, ...])`, because it is the reference the parity
 * test holds this against, and the words are the part the two builds have to
 * agree on. The extra fields here are this build's presentation, not shared
 * arithmetic; if they ever start deciding which words survive, the divergence
 * has become a bug.
 */
function completeMnemonic(pattern) {
  const words = normalize(String(pattern)).split(' ').filter(Boolean);
  if (
    !Object.keys(WORD_COUNT_TO_ENTROPY_BYTES).map(Number).includes(words.length)
  ) {
    throw new MnemonicError(
      `PHRASE LENGTH ${words.length} INVALID. EXPECTED 12/15/18/21/24 WORDS.`,
      'length',
    );
  }

  const blanks = [];
  words.forEach((word, index) => {
    if (UNKNOWN_TOKENS.has(word)) blanks.push(index);
  });

  if (blanks.length === 0) {
    throw new MnemonicError(
      'NO UNKNOWN POSITION MARKED. USE ? FOR THE MISSING WORD.',
      'no_blank',
    );
  }
  if (blanks.length > 1) {
    throw new MnemonicError(
      `${blanks.length} UNKNOWN POSITIONS. THIS TOOL RESOLVES EXACTLY ONE.`,
      'too_many_blanks',
    );
  }

  const unknown = words.filter(
    (word, index) => index !== blanks[0] && !WORD_INDEX.has(word),
  );
  if (unknown.length) {
    throw new MnemonicError(
      `WORD NOT IN BIP-39 DICTIONARY: ${unknown.join(', ')}`,
      'dictionary',
    );
  }

  const position = blanks[0];
  const attempt = words.slice();
  const candidates = [];
  for (const word of WORDLIST) {
    attempt[position] = word;
    const phrase = attempt.join(' ');
    try {
      validateMnemonic(phrase);
    } catch {
      continue;
    }
    candidates.push({ word, mnemonic: phrase, case: caseForMnemonic(phrase) });
  }
  return { position, candidates };
}

/** Substring/prefix search over the BIP-39 wordlist. */
function searchWordlist(query, limit = 60) {
  const needle = String(query).trim().toLowerCase();
  if (!needle) return [];
  const prefix = [];
  const contains = [];
  WORDLIST.forEach((word, index) => {
    if (word.startsWith(needle)) prefix.push({ index: index + 1, word });
    else if (word.includes(needle)) contains.push({ index: index + 1, word });
  });
  return [...prefix, ...contains].slice(0, limit);
}

//: Narrative only. Clue lines are the puzzle itself: indexing them would turn
//: archive search into a lookup table that answers cases instead of finding them.
const CASE_TEXT_FIELDS = ['brief', 'evidence', 'epilogue'];

/** Full-text search across the case archive, in the active language. */
function searchCases(query, lang = 'en', progress = null) {
  const needle = String(query).trim().toLowerCase();
  if (!needle) return [];
  const results = [];
  for (const caseFile of allCases()) {
    const hits = [];
    const codename = pick(caseFile.codename, lang);
    if (codename.toLowerCase().includes(needle)) {
      hits.push({ field: 'codename', line: codename });
    }
    for (const field of CASE_TEXT_FIELDS) {
      // Epilogues are spoilers: only search them once the case is closed.
      if (field === 'epilogue' && progress && !progress.isSolved(caseFile.id))
        continue;
      for (const line of pick(caseFile[field], lang) || []) {
        if (line.toLowerCase().includes(needle)) hits.push({ field, line });
      }
    }
    if (hits.length) results.push({ case: caseFile, hits });
  }
  return results;
}



  Object.defineProperties(__exports, {
    CLIENTS: { get: () => CLIENTS, enumerable: true },
    fingerprint: { get: () => fingerprint, enumerable: true },
    MnemonicError: { get: () => MnemonicError, enumerable: true },
    normalize: { get: () => normalize, enumerable: true },
    LANGS: { get: () => LANGS, enumerable: true },
    LANG_NAMES: { get: () => LANG_NAMES, enumerable: true },
    LANG_ENDONYMS: { get: () => LANG_ENDONYMS, enumerable: true },
    pick: { get: () => pick, enumerable: true },
    ProgressStore: { get: () => ProgressStore, enumerable: true },
    CAMPAIGN_CASES: { get: () => CAMPAIGN_CASES, enumerable: true },
    META: { get: () => META, enumerable: true },
    CASES: { get: () => CASES, enumerable: true },
    allCases: { get: () => allCases, enumerable: true },
    contractsLoaded: { get: () => contractsLoaded, enumerable: true },
    loadContracts: { get: () => loadContracts, enumerable: true },
    caseload: { get: () => caseload, enumerable: true },
    clientBySlug: { get: () => clientBySlug, enumerable: true },
    casesForClient: { get: () => casesForClient, enumerable: true },
    caseById: { get: () => caseById, enumerable: true },
    isUnlocked: { get: () => isUnlocked, enumerable: true },
    missingRequirements: { get: () => missingRequirements, enumerable: true },
    caseForMnemonic: { get: () => caseForMnemonic, enumerable: true },
    caseState: { get: () => caseState, enumerable: true },
    randomMnemonic: { get: () => randomMnemonic, enumerable: true },
    UNKNOWN_TOKENS: { get: () => UNKNOWN_TOKENS, enumerable: true },
    completeMnemonic: { get: () => completeMnemonic, enumerable: true },
    searchWordlist: { get: () => searchWordlist, enumerable: true },
    searchCases: { get: () => searchCases, enumerable: true },
  });
});

// ---- docs/js/crypto/header.js ----
__define("docs/js/crypto/header.js", function (__exports, __require, __resolveUrl) {
'use strict';
// An 80-byte Bitcoin block header, read.
//
// The explorer's source hands back the raw header and nothing derived from it:
// no difficulty, no target, no confirmation that the hash it reports is the
// hash of what it sent. All three are in those eighty bytes, and this project
// already computes the hard parts elsewhere — so the explorer works them out
// rather than being told, which is the same rule the rest of the game follows.
//
// Layout, little-endian throughout:
//   0..3   version
//   4..35  previous block hash
//   36..67 merkle root
//   68..71 timestamp
//   72..75 bits (the compact target)
//   76..79 nonce
//
// The service appends one varint after those eighty: the number of
// transactions in the block. It has no endpoint that reports that number, so
// this is the only place it can be read from.

const { hash256, toHex } = __require("docs/js/crypto/hash.js");

const HEADER_BYTES = 80;

//: The target at difficulty 1, the number every other difficulty is measured
//: against: 0x00000000FFFF * 2^(8*(0x1d - 3)).
const DIFFICULTY_1 = 0xffffn * 2n ** (8n * (0x1dn - 3n));

const readU32 = (bytes, at) =>
  bytes[at] |
  (bytes[at + 1] << 8) |
  (bytes[at + 2] << 16) |
  (bytes[at + 3] << 24);

/** Base64 to bytes, without leaning on the DOM. */
function fromBase64(text) {
  const binary = atob(String(text));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/**
 * The target a compact `bits` field stands for.
 *
 * Bitcoin writes it as one exponent byte and a three-byte mantissa, so the
 * whole 256-bit number is carried in four.
 */
function targetFromBits(bits) {
  const exponent = BigInt(bits >>> 24);
  const mantissa = BigInt(bits & 0x007fffff);
  if (exponent <= 3n) return mantissa >> (8n * (3n - exponent));
  return mantissa * 2n ** (8n * (exponent - 3n));
}

/** How many times harder than the easiest allowed block this one was. */
function difficultyFromBits(bits) {
  const target = targetFromBits(bits);
  if (target === 0n) return 0;
  // Scaled before dividing, because the ratio is far beyond what a float can
  // hold and the fraction is the interesting part.
  return Number((DIFFICULTY_1 * 100000000n) / target) / 100000000;
}

/**
 * A Bitcoin varint, and how many bytes it took.
 *
 * Under 0xfd it is the byte itself; otherwise the byte says how wide the
 * little-endian number that follows is.
 */
function readVarInt(bytes, at) {
  const first = bytes[at];
  if (first === undefined) return null;
  if (first < 0xfd) return { value: first, size: 1 };
  const widths = { 253: 2, 254: 4, 255: 8 };
  const width = widths[first];
  if (!width || at + 1 + width > bytes.length) return null;
  let value = 0n;
  for (let i = width - 1; i >= 0; i -= 1)
    value = (value << 8n) | BigInt(bytes[at + 1 + i]);
  return { value: Number(value), size: 1 + width };
}

/**
 * Read a header. `source` is base64, hex, or the bytes themselves.
 *
 * Returns the six fields and the block's own hash, computed here rather than
 * taken on trust — `hash` is what the header actually hashes to, so a caller
 * can hold it against what the service claimed.
 */
function readHeader(source) {
  let bytes = source;
  if (typeof source === 'string') {
    bytes =
      /^[0-9a-fA-F]+$/.test(source) && source.length === HEADER_BYTES * 2
        ? Uint8Array.from(
            source.match(/../g).map((pair) => Number.parseInt(pair, 16)),
          )
        : fromBase64(source);
  }
  if (!(bytes instanceof Uint8Array) || bytes.length < HEADER_BYTES) {
    const got = bytes?.length;
    throw new Error(`a block header is ${HEADER_BYTES} bytes, got ${got}`);
  }
  // Anything past the eighty is the transaction count the service tacks on.
  const trailer =
    bytes.length > HEADER_BYTES ? readVarInt(bytes, HEADER_BYTES) : null;
  bytes = bytes.slice(0, HEADER_BYTES);

  const bits = readU32(bytes, 72) >>> 0;
  // Hashes are shown big-endian and stored little-endian, hence the reverse.
  const flip = (from, to) => toHex(bytes.slice(from, to).reverse());

  return {
    version: readU32(bytes, 0) >>> 0,
    previousHash: flip(4, 36),
    merkleRoot: flip(36, 68),
    timestamp: readU32(bytes, 68) >>> 0,
    bits,
    nonce: readU32(bytes, 76) >>> 0,
    hash: toHex(hash256(bytes).reverse()),
    transactionCount: trailer ? trailer.value : null,
    target: targetFromBits(bits).toString(16).padStart(64, '0'),
    difficulty: difficultyFromBits(bits),
  };
}

  Object.defineProperties(__exports, {
    HEADER_BYTES: { get: () => HEADER_BYTES, enumerable: true },
    fromBase64: { get: () => fromBase64, enumerable: true },
    targetFromBits: { get: () => targetFromBits, enumerable: true },
    difficultyFromBits: { get: () => difficultyFromBits, enumerable: true },
    readVarInt: { get: () => readVarInt, enumerable: true },
    readHeader: { get: () => readHeader, enumerable: true },
  });
});

// ---- docs/js/crypto/encoding.js ----
__define("docs/js/crypto/encoding.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Base58Check and Bech32/Bech32m — the two address alphabets Bitcoin uses.

const { hash256 } = __require("docs/js/crypto/hash.js");

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

function base58Encode(bytes) {
  let value = 0n;
  for (const byte of bytes) value = (value << 8n) | BigInt(byte);
  let out = '';
  while (value > 0n) {
    out = B58[Number(value % 58n)] + out;
    value /= 58n;
  }
  let leading = 0;
  while (leading < bytes.length && bytes[leading] === 0) leading++;
  return '1'.repeat(leading) + out;
}

function base58CheckEncode(payload) {
  const checksum = hash256(payload).subarray(0, 4);
  const full = new Uint8Array(payload.length + 4);
  full.set(payload);
  full.set(checksum, payload.length);
  return base58Encode(full);
}

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function polymod(values) {
  let chk = 1;
  for (const value of values) {
    const top = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ value;
    for (let i = 0; i < 5; i++) if ((top >> i) & 1) chk ^= GEN[i];
  }
  return chk;
}

const hrpExpand = (hrp) => [
  ...[...hrp].map((c) => c.charCodeAt(0) >> 5),
  0,
  ...[...hrp].map((c) => c.charCodeAt(0) & 31),
];

function convertBits(data, from, to, pad = true) {
  let acc = 0;
  let bits = 0;
  const out = [];
  const maxv = (1 << to) - 1;
  for (const value of data) {
    acc = (acc << from) | value;
    bits += from;
    while (bits >= to) {
      bits -= to;
      out.push((acc >> bits) & maxv);
    }
  }
  if (pad && bits) out.push((acc << (to - bits)) & maxv);
  return out;
}

/** Segwit address encoder; witness v0 uses bech32, v1+ uses bech32m. */
function segwitAddress(hrp, witnessVersion, program) {
  const data = [witnessVersion, ...convertBits(Array.from(program), 8, 5)];
  const constant = witnessVersion === 0 ? 1 : 0x2bc830a3;
  const mod =
    polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ constant;
  const checksum = [];
  for (let i = 0; i < 6; i++) checksum.push((mod >> (5 * (5 - i))) & 31);
  return `${hrp}1${[...data, ...checksum].map((d) => CHARSET[d]).join('')}`;
}

  Object.defineProperties(__exports, {
    base58Encode: { get: () => base58Encode, enumerable: true },
    base58CheckEncode: { get: () => base58CheckEncode, enumerable: true },
    segwitAddress: { get: () => segwitAddress, enumerable: true },
  });
});

// ---- docs/js/crypto/secp256k1.js ----
__define("docs/js/crypto/secp256k1.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Minimal secp256k1: scalar multiplication in Jacobian coordinates, which keeps
// one modular inversion per public key instead of one per point operation.

const P =
  0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N =
  0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;

const mod = (a, m = P) => ((a % m) + m) % m;

function inverse(a, m = P) {
  let [old_r, r] = [mod(a, m), m];
  let [old_s, s] = [1n, 0n];
  while (r !== 0n) {
    const q = old_r / r;
    [old_r, r] = [r, old_r - q * r];
    [old_s, s] = [s, old_s - q * s];
  }
  if (old_r !== 1n) throw new Error('value is not invertible');
  return mod(old_s, m);
}

// Jacobian point: {x, y, z} representing affine (x/z^2, y/z^3); z === 0n is infinity.
const jacobianDouble = (p) => {
  if (p.y === 0n || p.z === 0n) return { x: 0n, y: 0n, z: 0n };
  const ysq = mod(p.y * p.y);
  const s = mod(4n * p.x * ysq);
  const m = mod(3n * p.x * p.x);
  const nx = mod(m * m - 2n * s);
  const ny = mod(m * (s - nx) - 8n * ysq * ysq);
  const nz = mod(2n * p.y * p.z);
  return { x: nx, y: ny, z: nz };
};

const jacobianAdd = (p, q) => {
  if (p.z === 0n) return q;
  if (q.z === 0n) return p;
  const pz2 = mod(p.z * p.z);
  const qz2 = mod(q.z * q.z);
  const u1 = mod(p.x * qz2);
  const u2 = mod(q.x * pz2);
  const s1 = mod(p.y * qz2 * q.z);
  const s2 = mod(q.y * pz2 * p.z);
  if (u1 === u2) return s1 === s2 ? jacobianDouble(p) : { x: 0n, y: 0n, z: 0n };
  const h = mod(u2 - u1);
  const r = mod(s2 - s1);
  const h2 = mod(h * h);
  const h3 = mod(h * h2);
  const u1h2 = mod(u1 * h2);
  const nx = mod(r * r - h3 - 2n * u1h2);
  const ny = mod(r * (u1h2 - nx) - s1 * h3);
  const nz = mod(h * p.z * q.z);
  return { x: nx, y: ny, z: nz };
};

/** Multiply the generator (or a given affine point) by a scalar. */
function pointMultiply(scalar, base = { x: GX, y: GY }) {
  let result = { x: 0n, y: 0n, z: 0n };
  let addend = { x: base.x, y: base.y, z: 1n };
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) result = jacobianAdd(result, addend);
    addend = jacobianDouble(addend);
    k >>= 1n;
  }
  if (result.z === 0n) throw new Error('point at infinity');
  const zInv = inverse(result.z);
  const zInv2 = mod(zInv * zInv);
  return { x: mod(result.x * zInv2), y: mod(result.y * zInv2 * zInv) };
}

const toBytes32 = (value) => {
  const out = new Uint8Array(32);
  let v = value;
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
};

const bytesToBigInt = (bytes) =>
  bytes.reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n);

const bigIntToBytes32 = toBytes32;

/** Compressed SEC1 public key (33 bytes) for a 32-byte private key. */
function publicKey(privateKeyBytes) {
  const d = bytesToBigInt(privateKeyBytes);
  if (d <= 0n || d >= N) throw new Error('private key out of range');
  const point = pointMultiply(d);
  const out = new Uint8Array(33);
  out[0] = point.y % 2n === 0n ? 0x02 : 0x03;
  out.set(toBytes32(point.x), 1);
  return out;
}

  Object.defineProperties(__exports, {
    P: { get: () => P, enumerable: true },
    N: { get: () => N, enumerable: true },
    pointMultiply: { get: () => pointMultiply, enumerable: true },
    bytesToBigInt: { get: () => bytesToBigInt, enumerable: true },
    bigIntToBytes32: { get: () => bigIntToBytes32, enumerable: true },
    publicKey: { get: () => publicKey, enumerable: true },
  });
});

// ---- docs/js/crypto/wallet.js ----
__define("docs/js/crypto/wallet.js", function (__exports, __require, __resolveUrl) {
'use strict';
// BIP-32 derivation plus the BIP-44/49/84 address grid the terminal prints.

const { mnemonicToSeed, normalize, validateMnemonic } = __require("docs/js/crypto/bip39.js");
const { base58CheckEncode, segwitAddress } = __require("docs/js/crypto/encoding.js");
const { hash160, hmacSha512, sha256, toHex } = __require("docs/js/crypto/hash.js");
const { bigIntToBytes32, bytesToBigInt, N, publicKey } = __require("docs/js/crypto/secp256k1.js");

const concat = (...chunks) => {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
};

const uint32 = (value) => {
  const out = new Uint8Array(4);
  new DataView(out.buffer).setUint32(0, value >>> 0);
  return out;
};

const HARDENED = 0x80000000;

class ExtendedKey {
  constructor(key, chainCode, depth = 0, parent = null, childNumber = 0) {
    this.key = key;
    this.chainCode = chainCode;
    this.depth = depth;
    //: The parent node rather than its fingerprint. Computing the fingerprint
    //: costs a point multiplication, and only toExtended() ever reads it —
    //: deriving an address does not. Held as the parent and resolved on demand,
    //: a path like m/44'/0'/0'/0/0 needs three multiplications instead of six.
    this.parent = parent;
    this.childNumber = childNumber;
  }

  static fromSeed(seed) {
    const digest = hmacSha512(new TextEncoder().encode('Bitcoin seed'), seed);
    return new ExtendedKey(digest.subarray(0, 32), digest.subarray(32));
  }

  get publicKey() {
    if (!this._pub) this._pub = publicKey(this.key);
    return this._pub;
  }

  get fingerprint() {
    if (!this._fingerprint)
      this._fingerprint = hash160(this.publicKey).subarray(0, 4);
    return this._fingerprint;
  }

  get parentFingerprint() {
    return this.parent ? this.parent.fingerprint : new Uint8Array(4);
  }

  child(index) {
    const hardened = index >= HARDENED;
    const payload = hardened
      ? concat(new Uint8Array([0]), this.key)
      : this.publicKey;
    const digest = hmacSha512(this.chainCode, concat(payload, uint32(index)));
    const tweak = bytesToBigInt(digest.subarray(0, 32));
    const childKey = (tweak + bytesToBigInt(this.key)) % N;
    if (tweak >= N || childKey === 0n) return this.child(index + 1);
    return new ExtendedKey(
      bigIntToBytes32(childKey),
      digest.subarray(32),
      this.depth + 1,
      this,
      index,
    );
  }

  derivePath(path) {
    return path
      .split('/')
      .map((part) => part.trim())
      .filter((part) => part && part !== 'm' && part !== 'M')
      .reduce((node, part) => {
        const hardened = /['hH]$/.test(part);
        const number = parseInt(part.replace(/['hH]$/, ''), 10);
        if (!Number.isInteger(number))
          throw new Error(`bad derivation path segment: ${part}`);
        return node.child(hardened ? number + HARDENED : number);
      }, this);
  }

  toExtended(version) {
    return base58CheckEncode(
      concat(
        version,
        new Uint8Array([this.depth]),
        this.parentFingerprint,
        uint32(this.childNumber),
        this.chainCode,
        new Uint8Array([0]),
        this.key,
      ),
    );
  }

  toWif() {
    return base58CheckEncode(
      concat(new Uint8Array([0x80]), this.key, new Uint8Array([1])),
    );
  }
}

const p2pkh = (pub) =>
  base58CheckEncode(concat(new Uint8Array([0x00]), hash160(pub)));
const p2shP2wpkh = (pub) => {
  const redeem = concat(new Uint8Array([0x00, 0x14]), hash160(pub));
  return base58CheckEncode(concat(new Uint8Array([0x05]), hash160(redeem)));
};
const p2wpkh = (pub) => segwitAddress('bc', 0, hash160(pub));

const PURPOSES = [
  {
    purpose: 44,
    label: 'Legacy P2PKH',
    encode: p2pkh,
    version: new Uint8Array([0x04, 0x88, 0xad, 0xe4]),
  },
  {
    purpose: 49,
    label: 'Nested SegWit',
    encode: p2shP2wpkh,
    version: new Uint8Array([0x04, 0x9d, 0x78, 0x78]),
  },
  {
    purpose: 84,
    label: 'Native SegWit',
    encode: p2wpkh,
    version: new Uint8Array([0x04, 0xb2, 0x43, 0x0c]),
  },
];

/** Full chain: mnemonic -> seed -> master xprv -> account keys -> addresses. */
function deriveWallet(
  mnemonic,
  { passphrase = '', account = 0, index = 0 } = {},
) {
  validateMnemonic(mnemonic);
  const seed = mnemonicToSeed(mnemonic, passphrase);
  const master = ExtendedKey.fromSeed(seed);

  const addresses = PURPOSES.map(({ purpose, label, encode, version }) => {
    const path = `m/${purpose}'/0'/${account}'/0/${index}`;
    const node = master.derivePath(path);
    const accountNode = master.derivePath(`m/${purpose}'/0'/${account}'`);
    return {
      purpose,
      label,
      path,
      address: encode(node.publicKey),
      publicKey: toHex(node.publicKey),
      wif: node.toWif(),
      extendedPrivateKey: accountNode.toExtended(version),
    };
  });

  return {
    mnemonic: normalize(mnemonic),
    seed: toHex(seed),
    masterXprv: master.toExtended(new Uint8Array([0x04, 0x88, 0xad, 0xe4])),
    addresses,
    primary: addresses.find((entry) => entry.purpose === 44),
  };
}



  Object.defineProperties(__exports, {
    sha256: { get: () => sha256, enumerable: true },
    ExtendedKey: { get: () => ExtendedKey, enumerable: true },
    PURPOSES: { get: () => PURPOSES, enumerable: true },
    deriveWallet: { get: () => deriveWallet, enumerable: true },
  });
});

// ---- docs/js/mempool.js ----
__define("docs/js/mempool.js", function (__exports, __require, __resolveUrl) {
'use strict';
// The explorer's data source: mempool.space's public API.
//
// It replaced bitaps because of what bitaps could not answer. There was no way
// to list a block's transactions, no hashrate, no difficulty adjustment and no
// miner distribution — and three requests every five seconds to work with. This
// answers all four, sends Access-Control-Allow-Origin: *, and is already one of
// the explorers this game queries for balances, so it is one fewer service to
// trust rather than one more.
//
// The queue stays. The limit here is generous rather than absent, and a page
// that hammers a free service is a page that deserves to be cut off; caching an
// answer that cannot change costs nothing and asks for nothing.

class ExplorerError extends Error {
  constructor(message, { status = 0 } = {}) {
    super(message);
    this.name = 'ExplorerError';
    this.status = status;
  }
}

const BASE = 'https://mempool.space/api/';

//: Well inside anything the service asks for, and far more than a person
//: clicking through blocks will ever need.
const RATE = { calls: 12, windowMs: 10000 };

//: A confirmed block or transaction never changes, so it is kept for the
//: session. The tip, the pool and the mining figures are the live part.
const TTL = { tip: 20000, mining: 120000, settled: 30 * 60 * 1000 };

/** Sats to a BTC string, with no floating point anywhere near it. */
function btc(sats, { places = 8 } = {}) {
  const value =
    typeof sats === 'bigint' ? sats : BigInt(Math.round(Number(sats) || 0));
  const sign = value < 0n ? '-' : '';
  const abs = value < 0n ? -value : value;
  const whole = abs / 100000000n;
  const frac = (abs % 100000000n).toString().padStart(8, '0').slice(0, places);
  return `${sign}${whole}.${frac}`;
}

class ExplorerClient {
  constructor({
    fetcher = null,
    now = () => Date.now(),
    base = BASE,
    timeout = 12000,
  } = {}) {
    this.base = base;
    this.fetcher = fetcher || ((url, options) => fetch(url, options));
    this.now = now;
    this.timeout = timeout;
    this.cache = new Map();
    this.spent = [];
    this.chain = Promise.resolve();
  }

  /** Milliseconds until a token frees up; 0 when one is available now. */
  waitFor() {
    const cutoff = this.now() - RATE.windowMs;
    this.spent = this.spent.filter((at) => at > cutoff);
    if (this.spent.length < RATE.calls) return 0;
    return this.spent[0] + RATE.windowMs - this.now();
  }

  /**
   * One GET, queued behind every other and served from cache when possible.
   *
   * `text` is for the handful of endpoints that answer with a bare string
   * rather than JSON — a block hash for a height, for instance.
   */
  get(path, { ttl = TTL.settled, text = false } = {}) {
    const hit = this.cache.get(path);
    if (hit && hit.until > this.now()) return Promise.resolve(hit.value);

    const run = this.chain.then(async () => {
      const fresh = this.cache.get(path);
      if (fresh && fresh.until > this.now()) return fresh.value;
      const wait = this.waitFor();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      this.spent.push(this.now());

      let response;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeout);
      try {
        const fetchPromise = this.fetcher(this.base + path, {
          signal: controller.signal,
        });
        const abortPromise = new Promise((_, reject) => {
          if (controller.signal.aborted) {
            const err = new Error('The operation was aborted.');
            err.name = 'AbortError';
            reject(err);
            return;
          }
          controller.signal.addEventListener(
            'abort',
            () => {
              const err = new Error('The operation was aborted.');
              err.name = 'AbortError';
              reject(err);
            },
            { once: true },
          );
        });
        response = await Promise.race([fetchPromise, abortPromise]);
      } catch (error) {
        if (error.name === 'AbortError') {
          throw new ExplorerError(
            `NETWORK TIMEOUT — NO RESPONSE AFTER ${this.timeout}ms`,
          );
        }
        throw new ExplorerError(`NETWORK UNREACHABLE — ${error.message}`);
      } finally {
        clearTimeout(timer);
      }
      if (response.status === 404) {
        throw new ExplorerError('NOT FOUND ON CHAIN', { status: 404 });
      }
      if (response.status === 429) {
        throw new ExplorerError('RATE LIMITED — TRY AGAIN IN A MOMENT', {
          status: 429,
        });
      }
      if (!response.ok) {
        throw new ExplorerError(`EXPLORER RETURNED ${response.status}`, {
          status: response.status,
        });
      }
      const value = text
        ? (await response.text()).trim()
        : await response.json();
      this.cache.set(path, { value, until: this.now() + ttl });
      return value;
    });

    // The queue must survive a failure, or one bad call stops every later one.
    this.chain = run.catch(() => {});
    return run;
  }

  /**
   * The last fifteen blocks, each with everything about it.
   *
   * One call answers what used to take several: height, hash, difficulty, the
   * raw header, transaction count, size, weight, the reward, the fees and the
   * pool that mined it.
   */
  recentBlocks() {
    return this.get('v1/blocks', { ttl: TTL.tip });
  }

  async tip() {
    const blocks = await this.recentBlocks();
    if (!blocks?.length) throw new ExplorerError('THE CHAIN ANSWERED EMPTY');
    return blocks[0];
  }

  /** `id` is a height or a block hash; a height is resolved to its hash first. */
  async block(id) {
    const hash = /^\d+$/.test(String(id))
      ? await this.get(`block-height/${encodeURIComponent(id)}`, { text: true })
      : String(id);
    return this.get(`v1/block/${encodeURIComponent(hash)}`);
  }

  /** The transaction ids in a block — the thing the old source could not do. */
  blockTransactionIds(hash) {
    return this.get(`block/${encodeURIComponent(hash)}/txids`);
  }

  transaction(txid) {
    return this.get(`tx/${encodeURIComponent(txid)}`);
  }

  address(address) {
    return this.get(`address/${encodeURIComponent(address)}`, { ttl: TTL.tip });
  }

  /**
   * One address, normalised the way the panels read it.
   *
   * The Explorer called `addressState` and nothing answered — the field names
   * it wanted (receivedAmount, largestReceivedTxAmount) belonged to the API
   * this build moved away from, and the move left the call behind. These are
   * the figures esplora actually serves, and nothing is invented from them:
   * a total this endpoint cannot know is not reported at all.
   */
  async addressState(address) {
    const data = await this.address(address);
    const chain = data.chain_stats || {};
    const pool = data.mempool_stats || {};
    const sats = (value) => BigInt(value || 0);
    return {
      address: data.address || address,
      balance: sats(chain.funded_txo_sum) - sats(chain.spent_txo_sum),
      pending: sats(pool.funded_txo_sum) - sats(pool.spent_txo_sum),
      received: sats(chain.funded_txo_sum),
      sent: sats(chain.spent_txo_sum),
      txCount: (chain.tx_count || 0) + (pool.tx_count || 0),
      confirmedTxCount: chain.tx_count || 0,
      pendingTxCount: pool.tx_count || 0,
      // Outputs funded minus outputs spent: what is still sitting there.
      utxoCount: (chain.funded_txo_count || 0) - (chain.spent_txo_count || 0),
      fundedOuts: chain.funded_txo_count || 0,
      spentOuts: chain.spent_txo_count || 0,
    };
  }

  addressTransactions(address) {
    return this.get(`address/${encodeURIComponent(address)}/txs`, {
      ttl: TTL.tip,
    });
  }

  mempool() {
    return this.get('mempool', { ttl: TTL.tip });
  }

  fees() {
    return this.get('v1/fees/recommended', { ttl: TTL.tip });
  }

  /** How far into the retarget period the chain is, and where it is heading. */
  difficultyAdjustment() {
    return this.get('v1/difficulty-adjustment', { ttl: TTL.mining });
  }

  /** Who mined the last day, and the hashrate that implies. */
  pools() {
    return this.get('v1/mining/pools/24h', { ttl: TTL.mining });
  }

  /** What a coin costs, in the currencies mempool.space quotes. */
  prices() {
    return this.get('v1/prices', { ttl: TTL.mining });
  }
}

//: What a player can type into one box, and what it must be.
const KINDS = {
  height: /^\d{1,9}$/,
  hash: /^[0-9a-fA-F]{64}$/,
  address: /^(bc1[0-9a-z]{8,87}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/,
};

/**
 * What the player typed, by shape alone.
 *
 * A 64-character hex string is a block hash or a transaction id and there is no
 * way to tell from the string itself, so it is reported as `hash` and the panel
 * asks the chain: blocks are far fewer, so it tries the block first and falls
 * back to the transaction.
 */
function classify(query) {
  const text = String(query || '').trim();
  if (!text) return { kind: null, value: '' };
  if (KINDS.height.test(text)) return { kind: 'height', value: text };
  if (KINDS.hash.test(text)) return { kind: 'hash', value: text.toLowerCase() };
  if (KINDS.address.test(text)) return { kind: 'address', value: text };
  return { kind: null, value: text };
}

  Object.defineProperties(__exports, {
    ExplorerError: { get: () => ExplorerError, enumerable: true },
    RATE: { get: () => RATE, enumerable: true },
    TTL: { get: () => TTL, enumerable: true },
    btc: { get: () => btc, enumerable: true },
    ExplorerClient: { get: () => ExplorerClient, enumerable: true },
    KINDS: { get: () => KINDS, enumerable: true },
    classify: { get: () => classify, enumerable: true },
  });
});

// ---- docs/js/story-data.js ----
__define("docs/js/story-data.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/story.json and run tools/build_web_data.py instead.

const STORY = {
  "anchors": {
    "w1_nested": {
      "address": "37VucYSaXLCAsxYyAPfbSi9eh4iEcbShgf",
      "movement": "first",
      "first_height": 510222,
      "first_date": "2018-02-21",
      "txid_prefix": "fade64c0cf51"
    },
    "w2_legacy": {
      "address": "1EBuf21icKTE5m3HWVndKx2bTxvqrWCqV6",
      "movement": "first",
      "first_height": 672212,
      "first_date": "2021-02-26",
      "txid_prefix": "0a64803aee76"
    },
    "w2_native": {
      "address": "bc1qgkju4yvvtuz0s8vqn837q396jezu2h8ex7gk98",
      "movement": "first",
      "first_height": 720813,
      "first_date": "2022-01-28",
      "txid_prefix": "f8f3eb093dc3"
    },
    "w4_native": {
      "address": "bc1qk0a9hr7wjfxeenz9nwenw9flhq0tmsf6vsgnn2",
      "movement": "first",
      "first_height": 582826,
      "first_date": "2019-06-28",
      "txid_prefix": "af6d22c38306"
    },
    "w4_legacy": {
      "address": "1EjnS13zBgN6tUgy6U64qFeh53fyAeUsqE",
      "movement": "first",
      "first_height": 584971,
      "first_date": "2019-07-11",
      "txid_prefix": "191563421b9c"
    },
    "w6_native": {
      "address": "bc1qp9cfwk986xqjwstvh95pyy8pm599jm6qfe8he5",
      "movement": "first",
      "first_height": 809588,
      "first_date": "2023-09-27",
      "txid_prefix": "337aee1caf08"
    }
  },
  "papers": [
    {
      "id": "note-1",
      "after": 1,
      "title": {
        "en": "Unsigned note",
        "ru": "Записка без подписи",
        "es": "Nota sin firma",
        "pt": "Bilhete sem assinatura"
      },
      "body": {
        "en": [
          "lower case. no signature. it was in the folder before you opened it.",
          "",
          "you closed one. now look at what you closed.",
          "a word on the list is a line in the book of the caja mutual del puerto: same number. book 1 will show you.",
          "sixteen lines to a page, one hundred and twenty eight pages.",
          "if you get stuck, type acta hint. i will count it, and i will not hurry you."
        ],
        "ru": [
          "строчные буквы. без подписи. лежала в папке ещё до того, как ты её открыл.",
          "",
          "ты закрыл один. теперь посмотри, что именно ты закрыл.",
          "слово из списка это строка в книге caja mutual del puerto, номер тот же. book 1 покажет.",
          "шестнадцать строк на странице, сто двадцать восемь страниц.",
          "если застрянешь, набери acta hint. я это посчитаю, но торопить не стану."
        ],
        "es": [
          "minúsculas. sin firma. estaba en la carpeta antes de que la abrieras.",
          "",
          "cerraste uno. ahora mirá lo que cerraste.",
          "una palabra de la lista es una línea del libro de la caja mutual del puerto: mismo número.",
          "book 1 te lo va a mostrar.",
          "dieciséis líneas por página, ciento veintiocho páginas.",
          "si te trabás, escribí acta hint. lo voy a contar, y no te voy a apurar."
        ],
        "pt": [
          "minúsculas. sem assinatura. já estava na pasta antes de você abrir.",
          "",
          "você fechou uma. agora olhe o que você fechou.",
          "uma palavra da lista é uma linha do livro da caja mutual del puerto: mesmo número.",
          "book 1 vai mostrar.",
          "dezesseis linhas por página, cento e vinte e oito páginas.",
          "se travar, digite acta hint. eu vou contar, e não vou apressar você."
        ]
      },
      "act": 1
    },
    {
      "id": "attestation",
      "after": 1,
      "form": "attestation",
      "anchor": "w1_nested",
      "title": {
        "en": "Wet sheet: attestation",
        "ru": "Мокрый лист: акт заверения",
        "es": "Hoja mojada: certificación",
        "pt": "Folha molhada: atestado"
      },
      "body": {
        "en": [
          "Pumped out of a basement off Reconquista and dried on a radiator. The letterhead has run.",
          "",
          "I HEREBY ATTEST the restoration of lawful access to a dormant account.",
          "The holder's signature has been compared and confirmed. The word 'seizure' does not apply to this document.",
          "Holder: member of the Caja Mutual del Puerto, book, p. 112:15.",
          "Date, in pencil: the day of the first movement on the Nested address of ZERO VAULT.",
          "",
          "Filed: in. 0392/T"
        ],
        "ru": [
          "Откачано из подвала у Реконкисты и просушено на батарее. Шапка расплылась.",
          "",
          "НАСТОЯЩИМ ЗАВЕРЯЮ восстановление законного доступа к спящему счёту.",
          "Подпись владельца сверена и подтверждена. Слово «изъятие» к настоящему документу не применяется.",
          "Владелец: член Caja Mutual del Puerto, книга, стр. 112:15.",
          "Дата, карандашом: в день первого движения на Nested-адресе НУЛЕВОГО ХРАНИЛИЩА.",
          "",
          "Подшито: вх. 0392/Т"
        ],
        "es": [
          "Sacada con bomba de un sótano cerca de Reconquista y secada en un radiador.",
          "El membrete se corrió.",
          "",
          "POR LA PRESENTE DOY FE de la restauración de acceso legal a una cuenta inactiva.",
          "La firma del titular fue cotejada y confirmada.",
          "La palabra 'incautación' no se aplica a este documento.",
          "Titular: miembro de la Caja Mutual del Puerto, libro, p. 112:15.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Nested de BÓVEDA CERO.",
          "",
          "Archivado: ent. 0392/T"
        ],
        "pt": [
          "Bombeada de um porão perto da Reconquista e seca num radiador. O timbre escorreu.",
          "",
          "ATESTO a restauração de acesso legal a uma conta inativa.",
          "A assinatura do titular foi comparada e confirmada.",
          "A palavra 'apreensão' não se aplica a este documento.",
          "Titular: sócio da Caja Mutual del Puerto, livro, p. 112:15.",
          "Data, a lápis: o dia do primeiro movimento no endereço Nested de COFRE ZERO.",
          "",
          "Arquivado: ent. 0392/T"
        ]
      },
      "act": 1
    },
    {
      "id": "death",
      "after": 2,
      "form": "death",
      "anchor": "w2_native",
      "title": {
        "en": "Wet sheet: certificate",
        "ru": "Мокрый лист: справка",
        "es": "Hoja mojada: certificado",
        "pt": "Folha molhada: certidão"
      },
      "body": {
        "en": [
          "The back of an informed-consent form. An inventory of a patient's belongings is pinned to it.",
          "",
          "CERTIFICATE. Patient admitted, patient discharged. Outcome: deceased.",
          "Key passed to the institution, as the instalment agreement provides.",
          "Patient: member of the Caja Mutual del Puerto, book, p. 33:3.",
          "Date, in pencil: the day of the first movement on the Native address of SEVEN-EFF.",
          "",
          "Filed: in. 0405/T"
        ],
        "ru": [
          "Оборот бланка информированного согласия. К нему приколота опись личных вещей пациента.",
          "",
          "СПРАВКА. Пациент поступил, пациент выбыл. Исход: скончался.",
          "Ключ передан учреждению, как предусмотрено договором рассрочки.",
          "Пациент: член Caja Mutual del Puerto, книга, стр. 33:3.",
          "Дата, карандашом: в день первого движения на Native-адресе СЕМЬ-ЭФ.",
          "",
          "Подшито: вх. 0405/Т"
        ],
        "es": [
          "El dorso de un consentimiento informado. Abrochado, un inventario de pertenencias.",
          "",
          "CERTIFICADO. Paciente ingresado, paciente dado de alta. Resultado: fallecido.",
          "La llave pasa a la institución, como prevé el acuerdo de cuotas.",
          "Paciente: miembro de la Caja Mutual del Puerto, libro, p. 33:3.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Native de SIETE-EFF.",
          "",
          "Archivado: ent. 0405/T"
        ],
        "pt": [
          "O verso de um termo de consentimento informado. Preso a ele, um inventário de pertences.",
          "",
          "CERTIDÃO. Paciente internado, paciente com alta. Desfecho: óbito.",
          "Chave passada à instituição, conforme prevê o contrato de parcelas.",
          "Paciente: sócio da Caja Mutual del Puerto, livro, p. 33:3.",
          "Data, a lápis: o dia do primeiro movimento no endereço Native de SETE-EFF.",
          "",
          "Arquivado: ent. 0405/T"
        ]
      },
      "act": 1
    },
    {
      "id": "memo",
      "after": 2,
      "title": {
        "en": "Memo from I. Rocamora",
        "ru": "Записка от И. Рокаморы",
        "es": "Memo de I. Rocamora",
        "pt": "Memorando de I. Rocamora"
      },
      "body": {
        "en": [
          "ESCRIBANÍA CERO. Inés Rocamora, to the operator.",
          "",
          "You will ask why wet paper is turning up in your folder. It was found during the pumping, and I do not keep this from the person I am paying.",
          "Agustín Levene of MARTILLERO bought files like these and sold them on at auction. That is true, and I can attest to it.",
          "Write MARTILLERO into the Acta as the client and your fee clears before the next block."
        ],
        "ru": [
          "ESCRIBANÍA CERO. Инес Рокамора, оператору.",
          "",
          "Вы спросите, почему в вашей папке появляется мокрая бумага. Её нашли при откачке, а от того, кому я плачу, этого я не скрываю.",
          "Агустин Левене из MARTILLERO покупал такие дела и перепродавал их с торгов. Это правда, и я могу это заверить.",
          "Впишите в Акт заказчиком MARTILLERO, и гонорар придёт до следующего блока."
        ],
        "es": [
          "ESCRIBANÍA CERO. Inés Rocamora, al operador.",
          "",
          "Usted preguntará por qué aparece papel mojado en su carpeta.",
          "Se encontró durante el bombeo, y esto no se lo oculto a quien le estoy pagando.",
          "Agustín Levene, de MARTILLERO, compró legajos como estos y los revendió en remate.",
          "Eso es cierto, y puedo dar fe.",
          "Escriba MARTILLERO en el Acta como cliente y sus honorarios se acreditan antes del",
          "próximo bloque."
        ],
        "pt": [
          "ESCRIBANÍA CERO. Inés Rocamora, ao operador.",
          "",
          "O senhor vai perguntar por que há papel molhado aparecendo na sua pasta.",
          "Foi encontrado durante o bombeamento, e isso eu não escondo de quem estou pagando.",
          "Agustín Levene, de MARTILLERO, comprou arquivos como estes e os revendeu em leilão.",
          "Isso é verdade, e posso atestar.",
          "Escreva MARTILLERO na Ata como cliente, e seus honorários saem antes do próximo bloco."
        ]
      },
      "act": 1
    },
    {
      "id": "renunciation",
      "after": 3,
      "form": "renunciation",
      "anchor": "w2_legacy",
      "title": {
        "en": "Wet sheet: renunciation",
        "ru": "Мокрый лист: отказ",
        "es": "Hoja mojada: renuncia",
        "pt": "Folha molhada: renúncia"
      },
      "body": {
        "en": [
          "A sheet from a special folder. An incoming number, no letterhead, and one word struck out.",
          "",
          "RENUNCIATION OF SHARE. Copy eleven of eleven.",
          "I, member of the Caja Mutual del Puerto, book, p. 1:1, renounce my ██████ in favour of the legal successor.",
          "Date, in pencil: the day of the first movement on the Legacy address of SEVEN-EFF.",
          "",
          "Filed: in. 0411/T"
        ],
        "ru": [
          "Лист из особой папки. Входящий номер есть, шапки нет, одно слово вымарано.",
          "",
          "ОТКАЗ ОТ ДОЛИ. Экземпляр одиннадцатый из одиннадцати.",
          "Я, член Caja Mutual del Puerto, книга, стр. 1:1, отказываюсь от ██████ в пользу правопреемника.",
          "Дата, карандашом: в день первого движения на Legacy-адресе СЕМЬ-ЭФ.",
          "",
          "Подшито: вх. 0411/Т"
        ],
        "es": [
          "Una hoja de una carpeta especial.",
          "Un número de entrada, sin membrete, y una palabra tachada.",
          "",
          "RENUNCIA A LA PARTE. Copia once de once.",
          "Yo, miembro de la Caja Mutual del Puerto, libro, p. 1:1, renuncio a mi ██████",
          "en favor del sucesor legal.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Legacy de SIETE-EFF.",
          "",
          "Archivado: ent. 0411/T"
        ],
        "pt": [
          "Uma folha de uma pasta especial. Um número de entrada, sem timbre, e uma palavra riscada.",
          "",
          "RENÚNCIA DE COTA. Cópia onze de onze.",
          "Eu, sócio da Caja Mutual del Puerto, livro, p. 1:1,",
          "renuncio à minha ██████ em favor do sucessor legal.",
          "Data, a lápis: o dia do primeiro movimento no endereço Legacy de SETE-EFF.",
          "",
          "Arquivado: ent. 0411/T"
        ]
      },
      "act": 1
    },
    {
      "id": "lalo-card",
      "after": 0,
      "title": {
        "en": "Courier's card",
        "ru": "Визитка посыльного",
        "es": "Tarjeta del cadete",
        "pt": "Cartão do mensageiro"
      },
      "body": {
        "en": [
          "A card cut by hand from a bus timetable. One corner is already damp.",
          "",
          "L. FUNES. Courier. Bicycle when dry, boat when not.",
          "SEND <errand> and I go. One thing at a time: see above about the bicycle.",
          "ASK <who> <word> to hear it from them: levene, ines, abel, or me.",
          "Use a word you found on a sheet. People answer to words they're afraid of.",
          "CITE <paper> when you think someone's lying. Show them the sheet. They hate that.",
          "NOTE <text> if you want it written down. Nobody reads those. Who'd read those.",
          "Rates: ask my grandfather. Complaints: the river."
        ],
        "ru": [
          "Карточка, вырезанная вручную из расписания автобусов. Один угол уже влажный.",
          "",
          "Л. ФУНЕС. Посыльный. В сухую погоду велосипед, в мокрую лодка.",
          "SEND <поручение>, и я еду. По одному за раз: про велосипед ты уже знаешь.",
          "ASK <кто> <слово>, чтобы услышать от них самих: levene, ines, abel или я.",
          "Бери слово с листа. Люди отвечают на те слова, которых боятся.",
          "CITE <лист>, если кто-то врёт. Покажи ему бумагу. Этого никто не любит.",
          "NOTE <текст>, если надо записать. Заметки никто не читает. Кому они нужны.",
          "Расценки: к деду. Жалобы: в реку."
        ],
        "es": [
          "Una tarjeta recortada a mano de un horario de colectivos. Una esquina ya está húmeda.",
          "",
          "L. FUNES. Cadete. En bici si está seco, en bote si no.",
          "SEND <recado> y voy. De a una cosa por vez: ver arriba lo de la bici.",
          "ASK <quién> <palabra> para que te lo digan ellos: levene, ines, abel, o yo.",
          "Usá una palabra que hayas encontrado en una hoja.",
          "La gente contesta a las que le dan miedo.",
          "CITE <papel> cuando creas que alguien miente. Mostrale la hoja. Lo odian.",
          "NOTE <texto> si querés dejarlo escrito. Esas no las lee nadie. Quién las va a leer.",
          "Tarifas: preguntale a mi abuelo. Quejas: al río."
        ],
        "pt": [
          "Um cartão recortado à mão de uma tabela de ônibus. Um canto já está úmido.",
          "",
          "L. FUNES. Mensageiro. De bicicleta no seco, de barco no resto.",
          "SEND <recado> e eu vou. Uma coisa de cada vez: ver acima, sobre a bicicleta.",
          "ASK <quem> <palavra> pra ouvir da boca deles: levene, ines, abel ou eu.",
          "Usa uma palavra que você achou numa folha. As pessoas respondem às palavras que temem.",
          "CITE <papel> quando achar que alguém tá mentindo. Mostra a folha. Eles odeiam isso.",
          "NOTE <texto> se quiser deixar anotado. Ninguém lê. Quem ia ler?",
          "Tarifas: pergunta pro meu avô. Reclamações: o rio."
        ]
      },
      "act": 2
    },
    {
      "id": "catalogue",
      "after": 0,
      "title": {
        "en": "Auction catalogue, copy 7 of 12",
        "ru": "Каталог торгов, экземпляр 7 из 12",
        "es": "Catálogo de remate, copia 7 de 12",
        "pt": "Catálogo do leilão, cópia 7 de 12"
      },
      "body": {
        "en": [
          "A page from the auction catalogue, annotated in a flourishing hand.",
          "",
          "Lot 38. Portrait of a shipowner. Attributed to someone who had seen a shipowner.",
          "Lot 39. Seascape. Circle of a man with a boat.",
          "Lot 40. Statutes of a mutual society, Dársena Sur. One volume, foxed.",
          "Returned by three buyers.",
          "Lot 41. Drowned piano. After a piano.",
          "",
          "Margin: 'For the literal-minded. Attributed to: probably not. Circle of: he knew a man.",
          "After: a copy. The name alone, with no qualifier: the thing itself.",
          "In thirty years I have printed that perhaps twice.'"
        ],
        "ru": [
          "Страница аукционного каталога с пометками размашистым почерком.",
          "",
          "Лот 38. Портрет судовладельца. Приписывается тому, кто видел судовладельца.",
          "Лот 39. Морской вид. Круг человека с лодкой.",
          "Лот 40. Устав общества взаимопомощи, Дарсена-Сур. Один том, лисьи пятна.",
          "Вернули три покупателя.",
          "Лот 41. Утонувшее пианино. Копия с пианино.",
          "",
          "На полях: «Для буквалистов. Приписывается: скорее всего, нет. Круг: был знаком.",
          "Копия с: копия. Просто имя, без оговорок: сама вещь.",
          "За тридцать лет я напечатал такое от силы дважды»."
        ],
        "es": [
          "Una página del catálogo de remate, anotada con letra florida.",
          "",
          "Lote 38. Retrato de un armador. Atribuido a alguien que había visto un armador.",
          "Lote 39. Marina. Círculo de un señor con un bote.",
          "Lote 40. Estatutos de una sociedad mutual, Dársena Sur. Un tomo, con oxidaciones.",
          "Devuelto por tres compradores.",
          "Lote 41. Piano ahogado. Según un piano.",
          "",
          "Al margen: 'Para los literales. Atribuido a: probablemente no.",
          "Círculo de: conocía a un señor.",
          "Según: una copia. El nombre solo, sin calificativo: la cosa misma.",
          "En treinta años lo habré impreso dos veces.'"
        ],
        "pt": [
          "Uma página do catálogo do leilão, anotada em letra floreada.",
          "",
          "Lote 38. Retrato de um armador. Atribuído a alguém que viu um armador.",
          "Lote 39. Marinha. Círculo de um homem com barco.",
          "Lote 40. Estatuto de uma sociedade mútua, Dársena Sur. Um volume, manchado.",
          "Devolvido por três compradores.",
          "Lote 41. Piano afogado. À maneira de um piano.",
          "",
          "Margem: 'Para os literais. Atribuído a: provavelmente não. Círculo de: ele conhecia um sujeito.",
          "À maneira de: uma cópia. O nome sozinho, sem ressalva: a coisa em si.",
          "Em trinta anos imprimi isso talvez duas vezes.'"
        ]
      },
      "act": 2
    },
    {
      "id": "appraisal",
      "after": 0,
      "title": {
        "en": "Hand-written invoice",
        "ru": "Счёт, выписанный от руки",
        "es": "Factura manuscrita",
        "pt": "Fatura manuscrita"
      },
      "body": {
        "en": [
          "On the house's paper, in the same flourishing hand. Nothing is owed. It is an appraisal.",
          "",
          "To the operator, from A. Levene, who hears you have been told to write his name.",
          "Lot: one operator. Attributed to a desk in the city. Condition: unslept.",
          "Provenance: none offered, which is the best kind. Estimate to follow.",
          "A notary's memo says I bought files and sold them on.",
          "I would say acquired and transferred.",
          "She is correct. She is always correct. Ask yourself what she did not write.",
          "Ask me, for that matter: ASK levene <word>. I answer to anything in the catalogue.",
          "P.S. The boy carried me across my own courtyard. Estimate: nine. I am being generous."
        ],
        "ru": [
          "На бумаге дома, тем же размашистым почерком. К оплате ничего. Это оценка.",
          "",
          "Оператору от А. Левене, который слышал, что вам велено вписать его имя.",
          "Лот: один оператор. Приписывается столу в Ла-Сити. Состояние: не выспался.",
          "Происхождение не указано, а это лучшее происхождение. Оценка последует.",
          "В записке нотариуса сказано, что я покупал дела и перепродавал.",
          "Я бы сказал: приобретал и передавал.",
          "Она права. Она всегда права. Спросите себя, чего она не написала.",
          "Можете спросить и меня: ASK levene <слово>. Отвечаю на всё, что есть в каталоге.",
          "P.S. Юноша перенёс меня через мой собственный двор. Оценка: девять. Я щедр."
        ],
        "es": [
          "En papel de la casa, con la misma letra florida. No se debe nada. Es una tasación.",
          "",
          "Al operador, de A. Levene, que se entera de que le han dicho que escriba su nombre.",
          "Lote: un operador. Atribuido a un escritorio de la City. Estado: sin dormir.",
          "Procedencia: no se ofrece ninguna, que es la mejor. Estimación a continuación.",
          "Un memo de escribana dice que compré legajos y los revendí.",
          "Yo diría adquirí y transferí.",
          "Está en lo correcto. Siempre está en lo correcto. Pregúntese qué es lo que no escribió.",
          "Pregúnteme a mí, ya que estamos: ASK levene <palabra>. Contesto a todo lo del catálogo.",
          "P.D. El muchacho me cruzó en brazos mi propio patio. Estimación: nueve. Soy generoso."
        ],
        "pt": [
          "No papel da casa, na mesma letra floreada. Nada é devido. É uma avaliação.",
          "",
          "Ao operador, de A. Levene, que soube que mandaram o senhor escrever o nome dele.",
          "Lote: um operador. Atribuído a uma mesa na cidade. Estado: sem dormir.",
          "Procedência: nenhuma declarada, que é a melhor que há. Estimativa a seguir.",
          "Um memorando de tabeliã diz que comprei arquivos e os revendi.",
          "Eu diria adquiri e transferi.",
          "Ela está correta. Está sempre correta. Pergunte-se o que ela não escreveu.",
          "Pergunte a mim, aliás: ASK levene <palavra>. Respondo a tudo que está no catálogo.",
          "P.S. O rapaz me levou no colo pelo meu próprio pátio. Estimativa: nove. Estou sendo generoso."
        ]
      },
      "act": 2
    },
    {
      "id": "note-2",
      "after": 1,
      "title": {
        "en": "Unsigned note",
        "ru": "Записка без подписи",
        "es": "Nota sin firma",
        "pt": "Bilhete sem assinatura"
      },
      "body": {
        "en": [
          "lower case. no signature. same folder, same trick.",
          "",
          "put two sheets side by side: the renunciation and the acceptance. both say copy eleven of eleven.",
          "then book 1 and book 2048. the first line of the book and the last.",
          "the first line lets go of its share eleven times. the last line takes it eleven times.",
          "the share travels from one end of the book to the other."
        ],
        "ru": [
          "строчные буквы. без подписи. та же папка, тот же приём.",
          "",
          "положи рядом два листа: отказ и принятие. на обоих: экземпляр одиннадцатый из одиннадцати.",
          "потом book 1 и book 2048. первая строка книги и последняя.",
          "первая строка одиннадцать раз отпускает долю. последняя одиннадцать раз её берёт.",
          "доля идёт от одного конца книги к другому."
        ],
        "es": [
          "minúsculas. sin firma. misma carpeta, misma jugada.",
          "",
          "poné dos hojas lado a lado: la renuncia y la aceptación. las dos dicen copia once de once.",
          "después book 1 y book 2048. la primera línea del libro y la última.",
          "la primera línea suelta su parte once veces. la última la toma once veces.",
          "la parte viaja de una punta del libro a la otra."
        ],
        "pt": [
          "minúsculas. sem assinatura. mesma pasta, mesmo truque.",
          "",
          "ponha duas folhas lado a lado: a renúncia e o aceite. as duas dizem cópia onze de onze.",
          "depois book 1 e book 2048. a primeira linha do livro e a última.",
          "a primeira linha larga a cota onze vezes. a última pega a cota onze vezes.",
          "a cota viaja de uma ponta do livro à outra."
        ]
      },
      "act": 2
    },
    {
      "id": "acceptance",
      "after": 1,
      "form": "acceptance",
      "anchor": "w4_native",
      "title": {
        "en": "Wet sheet: acceptance",
        "ru": "Мокрый лист: принятие",
        "es": "Hoja mojada: aceptación",
        "pt": "Folha molhada: aceite"
      },
      "body": {
        "en": [
          "A transfer-of-title receipt, hand-written, the ink gone through to the page beneath.",
          "",
          "ACCEPTANCE. Copy eleven of eleven.",
          "The undersigned accepts the lot and the transfer of title at the appraisal entered.",
          "A figure is sewn into the price. What changes hands is not named in this document.",
          "Buyer: member of the Caja Mutual del Puerto, book, p. 128:16.",
          "Date, in pencil: the day of the first movement on the Native address of ALL ONES.",
          "",
          "Filed: in. 0398/T"
        ],
        "ru": [
          "Квитанция о переходе права, от руки. Чернила прошли на нижнюю страницу.",
          "",
          "ПРИНЯТИЕ. Экземпляр одиннадцатый из одиннадцати.",
          "Нижеподписавшийся принимает предмет и переход права по указанной оценке.",
          "В цену зашито число. То, что переходит из рук в руки, в документе не названо.",
          "Покупатель: член Caja Mutual del Puerto, книга, стр. 128:16.",
          "Дата, карандашом: в день первого движения на Native-адресе ВСЕХ ЕДИНИЦ.",
          "",
          "Подшито: вх. 0398/Т"
        ],
        "es": [
          "Un recibo de transferencia de título, a mano, la tinta pasada a la hoja de abajo.",
          "",
          "ACEPTACIÓN. Copia once de once.",
          "Quien suscribe acepta el lote y la transferencia de título a la tasación asentada.",
          "Hay una cifra cosida en el precio. Lo que cambia de manos no se nombra en este documento.",
          "Parte compradora: miembro de la Caja Mutual del Puerto, libro, p. 128:16.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Native de TODO UNOS.",
          "",
          "Archivado: ent. 0398/T"
        ],
        "pt": [
          "Um recibo de transferência de título, manuscrito, a tinta passada para a página de baixo.",
          "",
          "ACEITE. Cópia onze de onze.",
          "O abaixo assinado aceita o lote e a transferência de título pela avaliação lançada.",
          "Um número vem costurado no preço. O que troca de mãos não é nomeado neste documento.",
          "Comprador: sócio da Caja Mutual del Puerto, livro, p. 128:16.",
          "Data, a lápis: o dia do primeiro movimento no endereço Native de TODOS UNS.",
          "",
          "Arquivado: ent. 0398/T"
        ]
      },
      "act": 2
    },
    {
      "id": "carry-sheet",
      "after": 1,
      "title": {
        "en": "Courier's expense sheet",
        "ru": "Расходный лист посыльного",
        "es": "Planilla de gastos del cadete",
        "pt": "Folha de despesas do mensageiro"
      },
      "body": {
        "en": [
          "L. Funes. Handed in whether you asked or not.",
          "",
          "Item: one bundle, wet, Reconquista to your desk. Charge: standard.",
          "Item: one auctioneer, courtyard to street door, Quintana. Forty metres, knee deep.",
          "Reason: shoes. He says they are the last dry thing in Recoleta. He means to keep it so.",
          "He won't go down to his own basement either. 'Downstairs is for provenance.'",
          "Standing bet: the day he says the plain word for what changes hands,",
          "I carry him free for life. So far he has paid every time. He says 'the consideration'.",
          "Current estimate of courier, per auctioneer: twelve. Up from nine."
        ],
        "ru": [
          "Л. Фунес. Сдаю, даже если никто не просил.",
          "",
          "Позиция: один свёрток, мокрый, с Реконкисты до твоего стола. По тарифу.",
          "Позиция: один аукционист, от двора до уличной двери, Кинтана. Сорок метров, по колено.",
          "Причина: туфли. Говорит, это последняя сухая вещь в Реколете, и так оно и останется.",
          "В собственный подвал он тоже не спускается. «Подвал для происхождения».",
          "Вечное пари: в тот день, когда он назовёт простым словом то, что переходит из рук в руки,",
          "я ношу его бесплатно до конца жизни. Пока платит каждый раз. Говорит «вознаграждение».",
          "Текущая оценка посыльного, по версии аукциониста: двенадцать. Было девять."
        ],
        "es": [
          "L. Funes. Se entrega lo hayas pedido o no.",
          "",
          "Ítem: un paquete, mojado, de Reconquista a tu escritorio. Cargo: normal.",
          "Ítem: un martillero, del patio a la puerta de calle, Quintana.",
          "Cuarenta metros, agua a la rodilla.",
          "Motivo: zapatos. Dice que son lo último seco de Recoleta. Piensa dejarlo así.",
          "A su propio sótano tampoco baja. 'El sótano es para la procedencia.'",
          "Apuesta vigente: el día que diga la palabra simple para lo que cambia de manos,",
          "lo llevo gratis de por vida. Hasta ahora pagó siempre. Dice 'la contraprestación'.",
          "Estimación actual del cadete, según el martillero: doce. Venía de nueve."
        ],
        "pt": [
          "L. Funes. Entregue, tenha você pedido ou não.",
          "",
          "Item: um pacote, molhado, da Reconquista até a sua mesa. Cobrança: padrão.",
          "Item: um leiloeiro, do pátio à porta da rua, Quintana. Quarenta metros, água no joelho.",
          "Motivo: sapatos. Ele diz que são a última coisa seca da Recoleta. E pretende que continuem.",
          "Também não desce ao próprio porão. 'Lá embaixo é para a procedência.'",
          "Aposta em aberto: no dia em que ele disser a palavra simples pro que troca de mãos,",
          "carrego ele de graça pro resto da vida. Até agora pagou todas as vezes.",
          "Ele diz 'a contrapartida'.",
          "Estimativa atual do mensageiro, segundo o leiloeiro: doze. Subiu de nove."
        ]
      },
      "act": 2
    },
    {
      "id": "board-notice",
      "after": 1,
      "title": {
        "en": "Contract board notice",
        "ru": "Объявление с доски контрактов",
        "es": "Aviso del tablero de contratos",
        "pt": "Aviso do quadro de contratos"
      },
      "body": {
        "en": [
          "Printed for whoever still reads them.",
          "",
          "CONTRACT REASSIGNED. Closed by another operator before your terminal opened it.",
          "Fee paid in full. Your reservation is void. No appeal lies.",
          "Operator of record: not disclosed.",
          "",
          "Pencilled underneath:",
          "fast, this one. no favours owed to anyone."
        ],
        "ru": [
          "Отпечатано для тех, кто их ещё читает.",
          "",
          "КОНТРАКТ ПЕРЕДАН. Закрыт другим оператором раньше, чем его открыл ваш терминал.",
          "Гонорар выплачен полностью. Ваша заявка аннулирована. Обжалованию не подлежит.",
          "Оператор: не разглашается.",
          "",
          "Ниже карандашом:",
          "быстрый. никому ничего не должен."
        ],
        "es": [
          "Impreso para quien todavía los lea.",
          "",
          "CONTRATO REASIGNADO. Cerrado por otro operador antes de que tu terminal lo abriera.",
          "Honorarios pagados en su totalidad. Tu reserva queda sin efecto. No admite apelación.",
          "Operador registrado: no se informa.",
          "",
          "A lápiz, abajo:",
          "qué rapidez. no le debe favores a nadie."
        ],
        "pt": [
          "Impresso para quem ainda lê.",
          "",
          "CONTRATO REATRIBUÍDO. Fechado por outro operador antes que o seu terminal o abrisse.",
          "Honorários pagos por inteiro. Sua reserva está anulada. Não cabe recurso.",
          "Operador responsável: não divulgado.",
          "",
          "A lápis, embaixo:",
          "mão rápida, essa. nenhum favor devido a ninguém."
        ]
      },
      "act": 2
    },
    {
      "id": "energy-contract",
      "after": 2,
      "form": "energy-contract",
      "anchor": "w4_legacy",
      "title": {
        "en": "Wet sheet: energy contract",
        "ru": "Мокрый лист: энергетический контракт",
        "es": "Hoja mojada: contrato de energía",
        "pt": "Folha molhada: contrato de energia"
      },
      "body": {
        "en": [
          "The back of a substation load chart. The margin notes run right to left.",
          "",
          "ENERGY CONTRACT. Term: forty years. Read from the far end.",
          "Clause one is clause nine, mirrored.",
          "Supply answers to demand, line for line, as on the plan.",
          "Consumer: member of the Caja Mutual del Puerto, book, p. 112:15.",
          "The consumer is a brief episode. His conclusion does not affect the contract.",
          "Date, in pencil: the day of the first movement on the Legacy address of ALL ONES.",
          "",
          "Filed: in. 0399/T"
        ],
        "ru": [
          "Оборот графика нагрузки на подстанцию. Пометки на полях идут справа налево.",
          "",
          "ЭНЕРГЕТИЧЕСКИЙ КОНТРАКТ. Срок: сорок лет. Смотри с конца.",
          "Пункт первый есть пункт девятый в зеркале.",
          "Подача отвечает спросу, строка в строку, как на плане.",
          "Потребитель: член Caja Mutual del Puerto, книга, стр. 112:15.",
          "Потребитель есть короткий эпизод. Его завершение на контракт не влияет.",
          "Дата, карандашом: в день первого движения на Legacy-адресе ВСЕХ ЕДИНИЦ.",
          "",
          "Подшито: вх. 0399/Т"
        ],
        "es": [
          "El dorso de una planilla de carga de una subestación.",
          "Las notas al margen van de derecha a izquierda.",
          "",
          "CONTRATO DE ENERGÍA. Plazo: cuarenta años. Léase desde el extremo opuesto.",
          "La cláusula uno es la cláusula nueve, en espejo.",
          "La oferta responde a la demanda, línea por línea, como en el plano.",
          "Consumidor: miembro de la Caja Mutual del Puerto, libro, p. 112:15.",
          "El consumidor es un breve episodio. Su conclusión no afecta el contrato.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Legacy de TODO UNOS.",
          "",
          "Archivado: ent. 0399/T"
        ],
        "pt": [
          "O verso de um quadro de carga de subestação.",
          "As notas da margem correm da direita para a esquerda.",
          "",
          "CONTRATO DE ENERGIA. Prazo: quarenta anos. Ler a partir da extremidade oposta.",
          "A cláusula um é a cláusula nove, espelhada.",
          "A oferta responde à demanda, linha por linha, como na planta.",
          "Consumidor: sócio da Caja Mutual del Puerto, livro, p. 112:15.",
          "O consumidor é um breve episódio. Sua conclusão não afeta o contrato.",
          "Data, a lápis: o dia do primeiro movimento no endereço Legacy de TODOS UNS.",
          "",
          "Arquivado: ent. 0399/T"
        ]
      },
      "act": 2
    },
    {
      "id": "last-message",
      "after": 2,
      "title": {
        "en": "Desk line, last recording",
        "ru": "Рабочий телефон, последняя запись",
        "es": "Línea del escritorio, última grabación",
        "pt": "Linha da mesa, última gravação"
      },
      "body": {
        "en": [
          "Transcribed by the courier, who asked to do it himself.",
          "",
          "'Operator. Levene. It is late, the boy has gone home, I am in the courtyard in my shoes.'",
          "'Someone has sent me a sheet with your number on it.",
          "I have been looking at it for an hour.'",
          "'I am going to use a word now. I want it noted. I have not used it in thirty years.'",
          "'It is about money. Every lot, every form, every sheet in your folder. Money, on its way",
          "to one line of a book. Read Lot 40 if you have not. If you have, read it again.'",
          "'There. Tell the boy he wins. Tell him I will want carrying.'",
          "'Someone at the courtyard door. I'll ring you back. Don't sell anything.'"
        ],
        "ru": [
          "Расшифровал посыльный. Сам попросил.",
          "",
          "«Оператор. Левене. Поздно, юноша ушёл домой, я во дворе, в туфлях.»",
          "«Мне прислали лист с вашим номером. Я смотрю на него уже час.»",
          "«Сейчас я произнесу одно слово. Прошу отметить. Я не говорил его тридцать лет.»",
          "«Речь о деньгах. Каждый лот, каждая форма, каждый лист в вашей папке. Деньги идут",
          "к одной строке одной книги. Прочтите лот 40, если не читали. Если читали, ещё раз.»",
          "«Всё. Скажите юноше, что он выиграл. Скажите, что меня придётся носить.»",
          "«Кто-то у дверей во двор. Я перезвоню. Ничего не продавайте.»"
        ],
        "es": [
          "Transcripta por el cadete, que pidió hacerlo él.",
          "",
          "'Operador. Levene.",
          "Es tarde, el muchacho se fue a su casa, estoy en el patio, con mis zapatos.'",
          "'Alguien me mandó una hoja con su número.",
          "Hace una hora que la miro.'",
          "'Ahora voy a usar una palabra. Quiero que conste. Hace treinta años que no la uso.'",
          "'Es por la plata. Cada lote, cada formulario, cada hoja de su carpeta. Plata, camino",
          "a una sola línea de un libro. Lea el Lote 40 si no lo leyó. Si lo leyó, léalo de nuevo.'",
          "'Listo. Dígale al muchacho que ganó. Dígale que me va a tener que llevar.'",
          "'Alguien en la puerta del patio. Lo llamo después. No venda nada.'"
        ],
        "pt": [
          "Transcrito pelo mensageiro, que pediu para fazer isso ele mesmo.",
          "",
          "'Operador. Levene. É tarde, o rapaz foi para casa, estou no pátio, de sapatos.'",
          "'Alguém me mandou uma folha com o seu número.",
          "Estou olhando para ela há uma hora.'",
          "'Vou usar uma palavra agora. Quero que fique registrado. Não a uso há trinta anos.'",
          "'É sobre dinheiro. Cada lote, cada formulário, cada folha da sua pasta. Dinheiro, a caminho",
          "de uma linha de um livro. Leia o Lote 40, se ainda não leu. Se leu, leia de novo.'",
          "'Pronto. Diga ao rapaz que ele ganhou. Diga que vou querer colo.'",
          "'Alguém na porta do pátio. Eu ligo de volta. Não venda nada.'"
        ]
      },
      "act": 2
    },
    {
      "id": "withdrawn",
      "after": 2,
      "title": {
        "en": "List of withdrawn lots",
        "ru": "Список отозванных лотов",
        "es": "Lista de lotes retirados",
        "pt": "Lista de lotes retirados"
      },
      "body": {
        "en": [
          "Found under the open file. The flourishing hand, getting tired.",
          "",
          "Lot 12. A bishop, after a bishop. Withdrawn at the bishop's request.",
          "Lot 31. My shoes. Not for sale. Do not ask again.",
          "Lot 40. Statutes. Withdrawn, returned, withdrawn.",
          "",
          "Last entry, fresh ink:",
          "L. Funes, courier. School of nobody. Corrects my grip on the hammer. Is right.",
          "Estimate: withdrawn. Not for sale, at any figure, to anyone."
        ],
        "ru": [
          "Лежал под открытым делом. Тот же размашистый почерк, только усталый.",
          "",
          "Лот 12. Епископ, копия с епископа. Отозван по просьбе епископа.",
          "Лот 31. Мои туфли. Не продаются. Больше не спрашивать.",
          "Лот 40. Устав. Отозван, возвращён, отозван.",
          "",
          "Последняя запись, свежие чернила:",
          "Л. Фунес, посыльный. Школа никого. Поправляет, как я держу молоток. Прав.",
          "Оценка: отозван. Не продаётся, ни за какую сумму, никому."
        ],
        "es": [
          "Encontrada debajo del legajo abierto. La letra florida, cansándose.",
          "",
          "Lote 12. Un obispo, según un obispo. Retirado a pedido del obispo.",
          "Lote 31. Mis zapatos. No se venden. No vuelva a preguntar.",
          "Lote 40. Estatutos. Retirado, devuelto, retirado.",
          "",
          "Última entrada, tinta fresca:",
          "L. Funes, cadete. Escuela de nadie. Me corrige cómo agarro el martillo. Tiene razón.",
          "Estimación: retirada. No se vende, a ninguna cifra, a nadie."
        ],
        "pt": [
          "Achada embaixo do arquivo aberto. A letra floreada, já cansando.",
          "",
          "Lote 12. Um bispo, à maneira de um bispo. Retirado a pedido do bispo.",
          "Lote 31. Meus sapatos. Não estão à venda. Não pergunte de novo.",
          "Lote 40. Estatuto. Retirado, devolvido, retirado.",
          "",
          "Última entrada, tinta fresca:",
          "L. Funes, mensageiro. Escola de ninguém. Corrige como seguro o martelo. Tem razão.",
          "Estimativa: retirada. Não está à venda, a preço nenhum, para ninguém."
        ]
      },
      "act": 2
    },
    {
      "id": "custody-release",
      "after": 3,
      "form": "custody-release",
      "anchor": "w6_native",
      "title": {
        "en": "Wet sheet: custody release",
        "ru": "Мокрый лист: выдача из хранения",
        "es": "Hoja mojada: liberación de custodia",
        "pt": "Folha molhada: liberação de custódia"
      },
      "body": {
        "en": [
          "A ground-station log. A ballistician has been working in the margin of the printout.",
          "",
          "CUSTODY RELEASE. The key is brought down at the holder's request.",
          "Request sent. Acknowledged two and a half seconds later. No objection survived the delay.",
          "No claim lies against the custodian. No insurance is engaged.",
          "Holder: member of the Caja Mutual del Puerto, book, p. 21:7.",
          "Margin: pages before this one, times sixteen, plus the line. Everything here is computed.",
          "Date, in pencil: the day of the first movement on the Native address of CHURN.",
          "",
          "Filed: in. 0413/T"
        ],
        "ru": [
          "Лог наземной станции. На полях распечатки считал баллистик.",
          "",
          "ВЫДАЧА ИЗ ХРАНЕНИЯ. Ключ спущен вниз по запросу владельца.",
          "Запрос отправлен. Подтверждён через две с половиной секунды.",
          "Возражения задержки не пережили.",
          "Требований к хранителю нет. Страховой случай не наступил.",
          "Владелец: член Caja Mutual del Puerto, книга, стр. 21:7.",
          "На полях: страницы до этой, умножить на шестнадцать, плюс строка. Здесь всё считается.",
          "Дата, карандашом: в день первого движения на Native-адресе ОТТОКА.",
          "",
          "Подшито: вх. 0413/Т"
        ],
        "es": [
          "Un registro de estación terrena. Un balístico estuvo trabajando al margen de la impresión.",
          "",
          "LIBERACIÓN DE CUSTODIA. La llave se baja a pedido del titular.",
          "Pedido enviado. Confirmado dos segundos y medio después.",
          "Ninguna objeción sobrevivió a la demora.",
          "No cabe reclamo contra el custodio. No interviene seguro alguno.",
          "Titular: miembro de la Caja Mutual del Puerto, libro, p. 21:7.",
          "Al margen: páginas antes de esta, por dieciséis, más la línea. Acá todo se calcula.",
          "Fecha, a lápiz: el día del primer movimiento en la dirección Native de MAQUINARIA.",
          "",
          "Archivado: ent. 0413/T"
        ],
        "pt": [
          "Um registro de estação terrestre. Um balístico andou trabalhando na margem da impressão.",
          "",
          "LIBERAÇÃO DE CUSTÓDIA. A chave é baixada a pedido do titular.",
          "Requisição enviada. Confirmada dois segundos e meio depois.",
          "Nenhuma objeção sobreviveu ao atraso.",
          "Nenhuma reclamação cabe contra o custodiante. Nenhum seguro é acionado.",
          "Titular: sócio da Caja Mutual del Puerto, livro, p. 21:7.",
          "Margem: páginas antes desta, vezes dezesseis, mais a linha. Tudo aqui é computado.",
          "Data, a lápis: o dia do primeiro movimento no endereço Native de MOAGEM.",
          "",
          "Arquivado: ent. 0413/T"
        ]
      },
      "act": 2
    },
    {
      "id": "note-3",
      "after": 3,
      "title": {
        "en": "Unsigned note",
        "ru": "Записка без подписи",
        "es": "Nota sin firma",
        "pt": "Bilhete sem assinatura"
      },
      "body": {
        "en": [
          "lower case. no signature.",
          "",
          "book gives you the number of any word. in wallet 3 the numbers follow a rule: 5, 9, 17, 33, 65, 129.",
          "wallet 5 has no rule: 1269, 536, 811, 686. neither has wallet 6: 287, 1761, 706, 562.",
          "whoever chose the first ones liked numbers. someone else chose the fifth phrase and the sixth."
        ],
        "ru": [
          "строчные буквы. без подписи.",
          "",
          "book даст номер любого слова. в кошельке 3 номера идут по правилу: 5, 9, 17, 33, 65, 129.",
          "в кошельке 5 правила нет: 1269, 536, 811, 686. в кошельке 6 тоже: 287, 1761, 706, 562.",
          "кто выбирал первые, любил числа. пятую и шестую фразы выбирал кто-то другой."
        ],
        "es": [
          "minúsculas. sin firma.",
          "",
          "book te da el número de cualquier palabra. en la billetera 3 los números siguen una regla:",
          "5, 9, 17, 33, 65, 129.",
          "la billetera 5 no tiene regla: 1269, 536, 811, 686.",
          "la billetera 6 tampoco: 287, 1761, 706, 562.",
          "a quien eligió las primeras le gustaban los números.",
          "alguien más eligió la quinta frase y la sexta."
        ],
        "pt": [
          "minúsculas. sem assinatura.",
          "",
          "book dá o número de qualquer palavra.",
          "na carteira 3 os números seguem uma regra: 5, 9, 17, 33, 65, 129.",
          "a carteira 5 não tem regra: 1269, 536, 811, 686.",
          "a carteira 6 também não: 287, 1761, 706, 562.",
          "quem escolheu as primeiras gostava de números.",
          "outra pessoa escolheu a quinta frase e a sexta."
        ]
      },
      "act": 2
    },
    {
      "id": "carry-sheet-2",
      "after": 3,
      "title": {
        "en": "Courier's expense sheet",
        "ru": "Расходный лист посыльного",
        "es": "Planilla de gastos del cadete",
        "pt": "Folha de despesas do mensageiro"
      },
      "body": {
        "en": [
          "L. Funes. Nobody asked for this one either.",
          "",
          "Item: one bundle, wet, Reconquista to your desk. Charge: standard.",
          "Item: one auctioneer, courtyard to the van, Quintana. Forty metres, knee deep.",
          "Shoes: carried separately.",
          "Charge: none. Bet settled."
        ],
        "ru": [
          "Л. Фунес. Этот лист тоже никто не просил.",
          "",
          "Позиция: один свёрток, мокрый, с Реконкисты до твоего стола. По тарифу.",
          "Позиция: один аукционист, от двора до фургона, Кинтана. Сорок метров, по колено.",
          "Туфли: отдельно.",
          "К оплате: ничего. Пари закрыто."
        ],
        "es": [
          "L. Funes. Esta tampoco la pidió nadie.",
          "",
          "Ítem: un paquete, mojado, de Reconquista a tu escritorio. Cargo: normal.",
          "Ítem: un martillero, del patio a la camioneta, Quintana.",
          "Cuarenta metros, agua a la rodilla.",
          "Zapatos: llevados aparte.",
          "Cargo: ninguno. Apuesta saldada."
        ],
        "pt": [
          "L. Funes. Esta também ninguém pediu.",
          "",
          "Item: um pacote, molhado, da Reconquista até a sua mesa. Cobrança: padrão.",
          "Item: um leiloeiro, do pátio até o furgão, Quintana. Quarenta metros, água no joelho.",
          "Sapatos: transportados à parte.",
          "Cobrança: nenhuma. Aposta liquidada."
        ]
      },
      "act": 2
    },
    {
      "id": "statute",
      "after": null,
      "title": {
        "en": "Lot 40: statutes of the Caja",
        "ru": "Лот 40: устав Caja",
        "es": "Lote 40: estatutos de la Caja",
        "pt": "Lote 40: estatuto da Caja"
      },
      "body": {
        "en": [
          "One volume, foxed. Three buyers have read it and sent it back.",
          "",
          "STATUTES OF THE CAJA MUTUAL DEL PUERTO. A book of 128 pages, 16 lines to a page.",
          "Art. 3. Every member pays in while living. No member draws before the distribution.",
          "Art. 7. The share of a member who dies or renounces does not pass to his estate.",
          "It passes in equal parts to the members still living.",
          "Art. 8. A member is living until the contrary is certified.",
          "Art. 11. When one line remains in the book, that line takes the whole.",
          "",
          "Margin, in a flourishing hand: 'A tontine. Very old instrument. The last one alive wins.",
          "I have sold worse. Not often.'"
        ],
        "ru": [
          "Один том, лисьи пятна. Трое покупателей прочитали и вернули.",
          "",
          "УСТАВ CAJA MUTUAL DEL PUERTO. Книга на 128 страниц, по 16 строк на странице.",
          "Ст. 3. Каждый член платит взносы, пока жив. До раздела никто ничего не получает.",
          "Ст. 7. Доля члена, который умер или отказался, наследникам не переходит.",
          "Она делится поровну между теми, кто ещё жив.",
          "Ст. 8. Член считается живым, пока не удостоверено обратное.",
          "Ст. 11. Когда в книге остаётся одна строка, этой строке достаётся всё.",
          "",
          "На полях размашисто: «Тонтина. Очень старый инструмент. Кто пережил всех, тот и выиграл.",
          "Я продавал вещи и похуже. Нечасто»."
        ],
        "es": [
          "Un tomo, con oxidaciones. Tres compradores lo leyeron y lo devolvieron.",
          "",
          "ESTATUTOS DE LA CAJA MUTUAL DEL PUERTO. Un libro de 128 páginas, 16 líneas por página.",
          "Art. 3. Todo socio aporta en vida. Ningún socio retira antes del reparto.",
          "Art. 7. La parte del socio que muere o renuncia no pasa a su sucesión.",
          "Pasa por partes iguales a los socios que siguen vivos.",
          "Art. 8. Un socio está vivo hasta que se certifique lo contrario.",
          "Art. 11. Cuando quede una sola línea en el libro, esa línea se lleva el total.",
          "",
          "Al margen, con letra florida: 'Una tontina. Instrumento muy antiguo. El último vivo gana.",
          "Vendí cosas peores. No muchas veces.'"
        ],
        "pt": [
          "Um volume, manchado. Três compradores leram e devolveram.",
          "",
          "ESTATUTO DA CAJA MUTUAL DEL PUERTO. Um livro de 128 páginas, 16 linhas por página.",
          "Art. 3. Todo sócio contribui enquanto vive. Nenhum sócio saca antes da distribuição.",
          "Art. 7. A cota do sócio que morre ou renuncia não passa ao seu espólio.",
          "Passa em partes iguais aos sócios ainda vivos.",
          "Art. 8. O sócio está vivo até que se certifique o contrário.",
          "Art. 11. Quando restar uma só linha no livro, essa linha leva tudo.",
          "",
          "Margem, em letra floreada: 'Uma tontina. Instrumento muito antigo. O último vivo ganha.",
          "Já vendi coisa pior. Não muitas vezes.'"
        ]
      },
      "act": 2
    },
    {
      "id": "page-128",
      "after": null,
      "title": {
        "en": "Carbon of page 128",
        "ru": "Копирка страницы 128",
        "es": "Carbónico de la página 128",
        "pt": "Carbono da página 128"
      },
      "body": {
        "en": [
          "A carbon of the last page of the book. There is a tea ring on it.",
          "",
          "Pencilled at the top, in a watchman's capitals: TAKEN AT MIDNIGHT FOR THE AUDITORS.",
          "Line 6: Funes, Abel. Night watchman.",
          "Lines 7 to 15: all there, all in the one tired blue-black.",
          "Line 16: nothing. Not blank by accident. Ruled, and empty.",
          "",
          "Your copy of the book has a name on that line."
        ],
        "ru": [
          "Копирка последней страницы книги. На ней след от чашки.",
          "",
          "Сверху карандашом, печатными буквами сторожа: СНЯТО В ПОЛНОЧЬ ДЛЯ РЕВИЗОРОВ.",
          "Строка 6: Фунес, Абель. Ночной сторож.",
          "Строки с 7 по 15: все на месте, все одними усталыми сине-чёрными.",
          "Строка 16: ничего. Не случайный пропуск. Разлинована и пуста.",
          "",
          "В твоём экземпляре книги на этой строке есть имя."
        ],
        "es": [
          "Un carbónico de la última página del libro. Tiene un círculo de té.",
          "",
          "A lápiz arriba, en mayúsculas de sereno: TOMADO A MEDIANOCHE PARA LOS AUDITORES.",
          "Línea 6: Funes, Abel. Sereno.",
          "Líneas 7 a 15: todas ahí, todas en el mismo azul negro cansado.",
          "Línea 16: nada. No en blanco por accidente. Pautada, y vacía.",
          "",
          "Tu copia del libro tiene un nombre en esa línea."
        ],
        "pt": [
          "Um carbono da última página do livro. Tem uma marca de chá.",
          "",
          "A lápis no alto, em maiúsculas de vigia: TIRADA À MEIA-NOITE PARA OS AUDITORES.",
          "Linha 6: Funes, Abel. Vigia noturno.",
          "Linhas 7 a 15: todas lá, todas no mesmo azul-preto cansado.",
          "Linha 16: nada. Não está em branco por acaso. Pautada e vazia.",
          "",
          "O seu exemplar do livro tem um nome nessa linha."
        ]
      },
      "act": 2
    },
    {
      "id": "pump-log",
      "after": null,
      "title": {
        "en": "Pumping log, Reconquista",
        "ru": "Журнал откачки, Реконкиста",
        "es": "Parte de bombeo, Reconquista",
        "pt": "Registro de bombeamento, Reconquista"
      },
      "body": {
        "en": [
          "Contractor's sheet, kept in ball-point, accurate to the centimetre.",
          "",
          "Our basement, first reading: 2.40 m.",
          "Building to the north, same crew, same hour: 0.30 m.",
          "Building to the south, same crew, same hour: 0.35 m.",
          "Basement across the lane, same crew, same hour: 0.30 m.",
          "Pumped: eleven hours. Sediment: light. Paper: none recoverable, save as listed.",
          "Foreman's remark: none."
        ],
        "ru": [
          "Лист подрядчика, шариковой ручкой, с точностью до сантиметра.",
          "",
          "Наш подвал, первый замер: 2,40 м.",
          "Здание к северу, та же бригада, тот же час: 0,30 м.",
          "Здание к югу, та же бригада, тот же час: 0,35 м.",
          "Подвал через переулок, та же бригада, тот же час: 0,30 м.",
          "Откачка: одиннадцать часов. Осадок: лёгкий. Бумага: не восстановима, кроме перечисленной.",
          "Замечания бригадира: нет."
        ],
        "es": [
          "Planilla del contratista, llevada en birome, exacta al centímetro.",
          "",
          "Nuestro sótano, primera lectura: 2,40 m.",
          "Edificio al norte, misma cuadrilla, misma hora: 0,30 m.",
          "Edificio al sur, misma cuadrilla, misma hora: 0,35 m.",
          "Sótano cruzando el pasaje, misma cuadrilla, misma hora: 0,30 m.",
          "Bombeado: once horas. Sedimento: leve. Papel: nada recuperable, salvo lo listado.",
          "Observación del capataz: ninguna."
        ],
        "pt": [
          "Folha do empreiteiro, a caneta esferográfica, exata até o centímetro.",
          "",
          "Nosso porão, primeira leitura: 2,40 m.",
          "Prédio ao norte, mesma equipe, mesma hora: 0,30 m.",
          "Prédio ao sul, mesma equipe, mesma hora: 0,35 m.",
          "Porão do outro lado da viela, mesma equipe, mesma hora: 0,30 m.",
          "Bombeado: onze horas. Sedimento: leve. Papel: nenhum recuperável, salvo o listado.",
          "Observação do encarregado: nenhuma."
        ]
      },
      "act": 2
    },
    {
      "id": "olmos-door",
      "after": null,
      "title": {
        "en": "Copied off a door, Dársena Sur",
        "ru": "Списано с двери, Дарсена-Сур",
        "es": "Copiado de una puerta, Dársena Sur",
        "pt": "Copiado de uma porta, Dársena Sur"
      },
      "body": {
        "en": [
          "Lalo's hand, on the back of a bus ticket. He has drawn the door, badly.",
          "",
          "Card in the door: 'R. Olmos. Consultations suspended. Back when I'm back.'",
          "Letterbox: empty. Somebody empties it.",
          "Pharmacy two streets off: a receipt in R. Olmos's name, this month, paid in coins.",
          "Neighbour: 'Dead? He fixed my knee in the winter. Don't tell him I said.'",
          "Knocked for ten minutes. Nobody came. The kettle inside was warm through the wall."
        ],
        "ru": [
          "Почерк Лало, на обороте автобусного билета. Дверь он нарисовал, и плохо.",
          "",
          "Карточка в двери: «Р. Ольмос. Приём приостановлен. Вернусь, когда вернусь».",
          "Почтовый ящик: пуст. Кто-то его опустошает.",
          "Аптека через две улицы: чек на имя Р. Ольмоса, этот месяц, оплачено мелочью.",
          "Соседка: «Мёртв? Он мне зимой колено вправил. Только не говорите ему, что я сказала».",
          "Стучал десять минут. Никто не вышел. Чайник за стеной был тёплый."
        ],
        "es": [
          "La letra de Lalo, al dorso de un boleto de colectivo. Dibujó la puerta, mal.",
          "",
          "Tarjeta en la puerta: 'R. Olmos. Consultas suspendidas. Vuelvo cuando vuelva.'",
          "Buzón: vacío. Alguien lo vacía.",
          "Farmacia a dos cuadras: un ticket a nombre de R. Olmos, de este mes, pagado en monedas.",
          "Un vecino: '¿Muerto? En invierno me arregló la rodilla. No le digas que te dije.'",
          "Golpeé diez minutos. No vino nadie. La pava de adentro estaba tibia a través de la pared."
        ],
        "pt": [
          "A letra de Lalo, no verso de uma passagem de ônibus. Ele desenhou a porta, mal.",
          "",
          "Cartão na porta: 'R. Olmos. Consultas suspensas. Volto quando voltar.'",
          "Caixa de correio: vazia. Alguém esvazia.",
          "Farmácia a duas ruas dali: um recibo em nome de R. Olmos, este mês, pago em moedas.",
          "Vizinho: 'Morto? Ele consertou meu joelho no inverno. Não conta pra ele que eu falei.'",
          "Bati dez minutos. Ninguém veio. Dava pra sentir a chaleira quente pela parede."
        ]
      },
      "act": 2
    },
    {
      "id": "incoming-register",
      "after": null,
      "title": {
        "en": "Page of the incoming register",
        "ru": "Страница журнала входящих",
        "es": "Página del registro de entradas",
        "pt": "Página do livro de entradas"
      },
      "body": {
        "en": [
          "One page, dry, stamped. The most orderly thing you have seen this month.",
          "",
          "Every filing receives an incoming number on receipt.",
          "Outcome: ACCEPTED or REJECTED, entered in the right-hand column.",
          "Outcome does not affect retention. All filings are retained, with their rows,",
          "under the names they mention, for consultation by interested parties.",
          "Interested parties are not listed."
        ],
        "ru": [
          "Одна страница, сухая, с печатью. Самая аккуратная вещь, что ты видел за месяц.",
          "",
          "Каждая подача при получении получает входящий номер.",
          "Итог: ПРИНЯТО или ОТКЛОНЕНО, вносится в правую графу.",
          "Итог на хранение не влияет. Все подачи хранятся со всеми строками,",
          "под именами, которые в них названы, и доступны заинтересованным лицам.",
          "Заинтересованные лица не перечислены."
        ],
        "es": [
          "Una página, seca, sellada. Lo más ordenado que viste en todo el mes.",
          "",
          "Toda presentación recibe un número de entrada al ser recibida.",
          "Resultado: ADMITIDA o RECHAZADA, asentado en la columna de la derecha.",
          "El resultado no afecta la conservación.",
          "Todas las presentaciones se conservan, con sus filas,",
          "bajo los nombres que mencionan, para consulta de los interesados.",
          "Los interesados no figuran."
        ],
        "pt": [
          "Uma página, seca, carimbada. A coisa mais ordenada que você viu este mês.",
          "",
          "Toda apresentação recebe um número de entrada ao chegar.",
          "Resultado: ACEITA ou REJEITADA, lançado na coluna da direita.",
          "O resultado não afeta a guarda. Todas as apresentações são guardadas, com suas linhas,",
          "sob os nomes que mencionam, para consulta pelas partes interessadas.",
          "As partes interessadas não são listadas."
        ]
      },
      "act": 2
    }
  ],
  "book": {
    "1": {
      "name": "Aurelio Cané",
      "trade": {
        "en": "stevedore, founding member",
        "ru": "стивидор, член-основатель",
        "es": "estibador, socio fundador",
        "pt": "estivador, sócio fundador"
      },
      "note": {
        "en": "Died 1998.",
        "ru": "Умер в 1998 году.",
        "es": "Murió en 1998.",
        "pt": "Morreu em 1998."
      }
    },
    "4": {
      "name": "Mirta Sosa",
      "trade": {
        "en": "cashier",
        "ru": "кассир",
        "es": "cajera",
        "pt": "caixa"
      },
      "note": {
        "en": "Left the Caja in 1999, share paid out.",
        "ru": "Вышла из Caja в 1999 году, доля выплачена.",
        "es": "Se fue de la Caja en 1999, con la parte cobrada.",
        "pt": "Saiu da Caja em 1999, cota paga."
      }
    },
    "5": {
      "name": "Néstor Ibarra",
      "trade": {
        "en": "engine driver",
        "ru": "машинист",
        "es": "maquinista",
        "pt": "maquinista"
      },
      "note": {
        "en": "Died 2011.",
        "ru": "Умер в 2011 году.",
        "es": "Murió en 2011.",
        "pt": "Morreu em 2011."
      }
    },
    "9": {
      "name": "Rosa Lamas",
      "trade": {
        "en": "seamstress, sail loft",
        "ru": "швея, парусная мастерская",
        "es": "costurera, taller de velas",
        "pt": "costureira, velaria"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "17": {
      "name": "Julio Ferrán",
      "trade": {
        "en": "ship's carpenter",
        "ru": "судовой плотник",
        "es": "carpintero de ribera",
        "pt": "carpinteiro naval"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "33": {
      "name": "Elsa Quiroga",
      "trade": {
        "en": "the board's legal clerk",
        "ru": "юрист правления",
        "es": "auxiliar legal de la comisión directiva",
        "pt": "escrevente jurídica da diretoria"
      },
      "note": {
        "en": "Left the Caja in 2000.",
        "ru": "Вышла из Caja в 2000 году.",
        "es": "Se fue de la Caja en 2000.",
        "pt": "Saiu da Caja em 2000."
      }
    },
    "65": {
      "name": "Óscar Tello",
      "trade": {
        "en": "tally clerk",
        "ru": "счётчик грузов",
        "es": "apuntador",
        "pt": "conferente de carga"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "129": {
      "name": "Hugo Paz",
      "trade": {
        "en": "tugboat hand",
        "ru": "матрос на буксире",
        "es": "marinero de remolcador",
        "pt": "marinheiro de rebocador"
      },
      "note": {
        "en": "Died 2019.",
        "ru": "Умер в 2019 году.",
        "es": "Murió en 2019.",
        "pt": "Morreu em 2019."
      }
    },
    "258": {
      "name": "Alba Ríos",
      "trade": {
        "en": "crane operator",
        "ru": "крановщица",
        "es": "guinchera",
        "pt": "operadora de guindaste"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "515": {
      "name": "Ramiro Olmos",
      "trade": {
        "en": "port medic",
        "ru": "портовый фельдшер",
        "es": "médico del puerto",
        "pt": "médico do porto"
      },
      "note": {
        "en": "Contributions stop in 2001. Pencilled later: seen alive, Dársena Sur, 2024.",
        "ru": "Взносы обрываются в 2001 году. Позже карандашом: видели живым, Дарсена-Сур, 2024.",
        "es": "Los aportes se cortan en 2001. A lápiz, más tarde: visto vivo, Dársena Sur, 2024.",
        "pt": "Contribuições param em 2001. Depois, a lápis: visto vivo, Dársena Sur, 2024."
      }
    },
    "1020": {
      "name": "Ignacio Roca",
      "trade": {
        "en": "secretary to the board",
        "ru": "секретарь правления",
        "es": "secretario de la comisión directiva",
        "pt": "secretário da diretoria"
      },
      "note": {
        "en": "Died 2015.",
        "ru": "Умер в 2015 году.",
        "es": "Murió en 2015.",
        "pt": "Morreu em 2015."
      }
    },
    "1029": {
      "name": "Dora Vera",
      "trade": {
        "en": "port postwoman",
        "ru": "почтальон порта",
        "es": "cartera del puerto",
        "pt": "carteira do correio do porto"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "1534": {
      "name": "Beto Almada",
      "trade": {
        "en": "dock cook",
        "ru": "повар в доках",
        "es": "cocinero del muelle",
        "pt": "cozinheiro das docas"
      },
      "note": {
        "en": "Died 2008.",
        "ru": "Умер в 2008 году.",
        "es": "Murió en 2008.",
        "pt": "Morreu em 2008."
      }
    },
    "1791": {
      "name": "Héctor Bentancur",
      "trade": {
        "en": "treasurer",
        "ru": "казначей",
        "es": "tesorero",
        "pt": "tesoureiro"
      },
      "note": {
        "en": "Died December 2001, in the port. Remarks struck out.",
        "ru": "Умер в декабре 2001 года, в порту. Примечания вымараны.",
        "es": "Murió en diciembre de 2001, en el puerto. Observaciones tachadas.",
        "pt": "Morreu em dezembro de 2001, no porto. Observações riscadas."
      }
    },
    "1920": {
      "name": "Teresa Gil",
      "trade": {
        "en": "net mender",
        "ru": "починка сетей",
        "es": "remendadora de redes",
        "pt": "remendeira de redes"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "1984": {
      "name": "Lucio Maza",
      "trade": {
        "en": "diver",
        "ru": "водолаз",
        "es": "buzo",
        "pt": "mergulhador"
      },
      "note": {
        "en": "Died 2003.",
        "ru": "Умер в 2003 году.",
        "es": "Murió en 2003.",
        "pt": "Morreu em 2003."
      }
    },
    "2016": {
      "name": "Pablo Soto",
      "trade": {
        "en": "harbour pilot",
        "ru": "портовый лоцман",
        "es": "práctico del puerto",
        "pt": "prático do porto"
      },
      "note": {
        "en": "Left the Caja in 1997.",
        "ru": "Вышел из Caja в 1997 году.",
        "es": "Se fue de la Caja en 1997.",
        "pt": "Saiu da Caja em 1997."
      }
    },
    "2032": {
      "name": "Inés Duarte",
      "trade": {
        "en": "warehouse keeper",
        "ru": "кладовщица",
        "es": "encargada de depósito",
        "pt": "almoxarife"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "2040": {
      "name": "Ciro Vidal",
      "trade": {
        "en": "boilerman",
        "ru": "кочегар",
        "es": "foguista",
        "pt": "foguista"
      },
      "note": {
        "en": "Died 2020.",
        "ru": "Умер в 2020 году.",
        "es": "Murió en 2020.",
        "pt": "Morreu em 2020."
      }
    },
    "2041": {
      "name": "Marta Luna",
      "trade": {
        "en": "ticket clerk, ferry",
        "ru": "кассир парома",
        "es": "boletera del ferry",
        "pt": "bilheteira de balsa"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "2038": {
      "name": "Abel Funes",
      "trade": {
        "en": "night watchman",
        "ru": "ночной сторож",
        "es": "sereno",
        "pt": "vigia noturno"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "2048": {
      "name": "Zulema Roth",
      "trade": {
        "en": "the last member entered",
        "ru": "последний член в книге",
        "es": "última socia inscripta",
        "pt": "a última sócia inscrita"
      },
      "note": {
        "en": "Entered in November 2001, three weeks before the end.",
        "ru": "Внесена в ноябре 2001 года, за три недели до конца.",
        "es": "Inscripta en noviembre de 2001, tres semanas antes del final.",
        "pt": "Inscrita em novembro de 2001, três semanas antes do fim."
      }
    },
    "56": {
      "name": "Eva Cortés",
      "trade": {
        "en": "buoy tender",
        "ru": "смотритель буёв",
        "es": "encargada de boyas",
        "pt": "encarregada das boias"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "287": {
      "name": "Felisa Núñez",
      "trade": {
        "en": "ratcatcher, grain sheds",
        "ru": "крысоловка, зерновые склады",
        "es": "cazadora de ratas, galpones de granos",
        "pt": "caçadora de ratos, silos de grãos"
      },
      "note": {
        "en": "Contributions stop in 2001. Claimed eleven cats as dependants. Allowed four.",
        "ru": "Взносы обрываются в 2001 году. Заявила иждивенцами одиннадцать кошек. Признали четырёх.",
        "es": "Los aportes se cortan en 2001. Declaró once gatos a cargo. Le aceptaron cuatro.",
        "pt": "Contribuições param em 2001. Declarou onze gatos como dependentes. Aceitaram quatro."
      }
    },
    "327": {
      "name": "Delia Arce",
      "trade": {
        "en": "left-luggage keeper, Retiro",
        "ru": "хранительница камеры, Ретиро",
        "es": "encargada de guardaequipajes, Retiro",
        "pt": "encarregada do guarda-volumes, Retiro"
      },
      "note": {
        "en": "Contributions stop in 2001. Forty years of other people's keys. Not one lost.",
        "ru": "Взносы обрываются в 2001 году. Сорок лет чужих ключей. Ни один не потерян.",
        "es": "Los aportes se cortan en 2001. Cuarenta años de llaves ajenas. Ni una perdida.",
        "pt": "Contribuições param em 2001. Quarenta anos de chaves alheias. Nenhuma perdida."
      }
    },
    "422": {
      "name": "Mateo Luque",
      "trade": {
        "en": "ferry purser",
        "ru": "судовой казначей, паром",
        "es": "comisario de a bordo, ferry",
        "pt": "comissário de balsa"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "434": {
      "name": "Hilda Cano",
      "trade": {
        "en": "stage hand, seamen's club",
        "ru": "рабочая сцены, клуб моряков",
        "es": "tramoyista, club de marineros",
        "pt": "contrarregra, clube dos marítimos"
      },
      "note": {
        "en": "Left the Caja in 1996, share paid out.",
        "ru": "Вышла из Caja в 1996 году, доля выплачена.",
        "es": "Se fue de la Caja en 1996, con la parte cobrada.",
        "pt": "Saiu da Caja em 1996, cota paga."
      }
    },
    "536": {
      "name": "Raúl Ojeda",
      "trade": {
        "en": "bosun",
        "ru": "боцман",
        "es": "contramaestre",
        "pt": "contramestre"
      },
      "note": {
        "en": "Died 2007.",
        "ru": "Умер в 2007 году.",
        "es": "Murió en 2007.",
        "pt": "Morreu em 2007."
      }
    },
    "562": {
      "name": "Rubén Salas",
      "trade": {
        "en": "third-class steward",
        "ru": "стюард третьего класса",
        "es": "camarero de tercera",
        "pt": "comissário da terceira classe"
      },
      "note": {
        "en": "Died 2012.",
        "ru": "Умер в 2012 году.",
        "es": "Murió en 2012.",
        "pt": "Morreu em 2012."
      }
    },
    "568": {
      "name": "Olga Ferrer",
      "trade": {
        "en": "stowage clerk",
        "ru": "учётчица погрузки",
        "es": "empleada de estiba",
        "pt": "conferente de estiva"
      },
      "note": {
        "en": "Contributions stop in 2001. Owes A. Funes at truco.",
        "ru": "Взносы обрываются в 2001 году. Должна А. Фунесу в труко.",
        "es": "Los aportes se cortan en 2001. Le debe a A. Funes al truco.",
        "pt": "Contribuições param em 2001. Deve a A. Funes no truco."
      }
    },
    "571": {
      "name": "Zenón Paredes",
      "trade": {
        "en": "members' delegate",
        "ru": "делегат от членов",
        "es": "delegado de los socios",
        "pt": "delegado dos sócios"
      },
      "note": {
        "en": "Died 2009.",
        "ru": "Умер в 2009 году.",
        "es": "Murió en 2009.",
        "pt": "Morreu em 2009."
      }
    },
    "686": {
      "name": "Susana Pardo",
      "trade": {
        "en": "ropewalk hand",
        "ru": "канатчица",
        "es": "obrera de cordelería",
        "pt": "cordoeira"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "706": {
      "name": "Norma Giménez",
      "trade": {
        "en": "signal station",
        "ru": "сигнальная станция",
        "es": "estación de señales",
        "pt": "estação de sinais"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "811": {
      "name": "Ernesto Vega",
      "trade": {
        "en": "grab-crane operator",
        "ru": "машинист грейфера",
        "es": "guinchero de almeja",
        "pt": "operador de guindaste de garra"
      },
      "note": {
        "en": "Died 2014.",
        "ru": "Умер в 2014 году.",
        "es": "Murió en 2014.",
        "pt": "Morreu em 2014."
      }
    },
    "812": {
      "name": "Ángel Medina",
      "trade": {
        "en": "seamen's chaplain",
        "ru": "капеллан моряков",
        "es": "capellán de marineros",
        "pt": "capelão dos marítimos"
      },
      "note": {
        "en": "Contributions stop in 2001. Owes A. Funes at truco. Says he will pray about it.",
        "ru": "Взносы обрываются в 2001 году. Должен А. Фунесу в труко. Обещает за это помолиться.",
        "es": "Los aportes se cortan en 2001. Le debe a A. Funes al truco. Dice que va a rezar por eso.",
        "pt": "Contribuições param em 2001. Deve a A. Funes no truco. Diz que vai rezar por isso."
      }
    },
    "1269": {
      "name": "Clara Benítez",
      "trade": {
        "en": "ship's radio operator",
        "ru": "судовой радист",
        "es": "radiooperadora de a bordo",
        "pt": "radiotelegrafista de bordo"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "1287": {
      "name": "Aldo Rivas",
      "trade": {
        "en": "sailmaker's mate",
        "ru": "помощник парусного мастера",
        "es": "ayudante de velero",
        "pt": "ajudante de veleiro"
      },
      "note": {
        "en": "Contributions stop in 2001. Owes A. Funes at truco. Offered to pay in trousers.",
        "ru": "Взносы обрываются в 2001 году. Должен А. Фунесу в труко. Предлагал отдать штанами.",
        "es": "Los aportes se cortan en 2001. Le debe a A. Funes al truco. Ofreció pagar en pantalones.",
        "pt": "Contribuições param em 2001. Deve a A. Funes no truco. Ofereceu pagar em calças."
      }
    },
    "1314": {
      "name": "Carlos Rojo",
      "trade": {
        "en": "secretary, annual outing",
        "ru": "секретарь ежегодной прогулки",
        "es": "secretario, paseo anual",
        "pt": "secretário do passeio anual"
      },
      "note": {
        "en": "Outing cancelled 1989. Contributions stop in 2001. Still holds the float.",
        "ru": "Прогулка отменена в 1989 году. Взносы обрываются в 2001 году. Касса до сих пор у него.",
        "es": "Paseo suspendido en 1989. Los aportes se cortan en 2001. Todavía tiene la caja chica.",
        "pt": "Passeio cancelado em 1989. Contribuições param em 2001. Ainda está com o caixa."
      }
    },
    "1386": {
      "name": "Nelly Rey",
      "trade": {
        "en": "canteen cook",
        "ru": "повар в столовой",
        "es": "cocinera de cantina",
        "pt": "cozinheira da cantina"
      },
      "note": {
        "en": "Died 2017. The board minuted her flan twice.",
        "ru": "Умерла в 2017 году. Её флан дважды внесён в протокол правления.",
        "es": "Murió en 2017. La comisión dejó constancia de su flan dos veces.",
        "pt": "Morreu em 2017. A diretoria lançou o flan dela em ata duas vezes."
      }
    },
    "1464": {
      "name": "Graciela Ponce",
      "trade": {
        "en": "copy typist, harbour office",
        "ru": "машинистка, портовая контора",
        "es": "dactilógrafa, oficina del puerto",
        "pt": "datilógrafa, capitania do porto"
      },
      "note": {
        "en": "Left the Caja in 2000, share paid out.",
        "ru": "Вышла из Caja в 2000 году, доля выплачена.",
        "es": "Se fue de la Caja en 2000, con la parte cobrada.",
        "pt": "Saiu da Caja em 2000, cota paga."
      }
    },
    "1673": {
      "name": "Jorge Bruno",
      "trade": {
        "en": "tug engineer",
        "ru": "механик на буксире",
        "es": "maquinista de remolcador",
        "pt": "maquinista de rebocador"
      },
      "note": {
        "en": "Died 2006.",
        "ru": "Умер в 2006 году.",
        "es": "Murió en 2006.",
        "pt": "Morreu em 2006."
      }
    },
    "1696": {
      "name": "Walter Pineda",
      "trade": {
        "en": "groundsman, port workers' club",
        "ru": "смотритель поля, клуб портовых",
        "es": "cuidador de cancha, club portuario",
        "pt": "zelador do campo, clube dos portuários"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "1761": {
      "name": "Mario Ledesma",
      "trade": {
        "en": "crane signalman",
        "ru": "сигнальщик при кране",
        "es": "señalero de grúa",
        "pt": "sinaleiro de guindaste"
      },
      "note": {
        "en": "Left the Caja in 1998, share paid out.",
        "ru": "Вышел из Caja в 1998 году, доля выплачена.",
        "es": "Se fue de la Caja en 1998, con la parte cobrada.",
        "pt": "Saiu da Caja em 1998, cota paga."
      }
    },
    "1849": {
      "name": "Luis Torres",
      "trade": {
        "en": "port railway shunter",
        "ru": "сцепщик портовой дороги",
        "es": "cambista del ferrocarril del puerto",
        "pt": "manobreiro da ferrovia do porto"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    },
    "1901": {
      "name": "Pilar Soria",
      "trade": {
        "en": "hull sign painter",
        "ru": "художница по бортам",
        "es": "rotulista de cascos",
        "pt": "pintora de cascos"
      },
      "note": {
        "en": "Contributions stop in 2001.",
        "ru": "Взносы обрываются в 2001 году.",
        "es": "Los aportes se cortan en 2001.",
        "pt": "Contribuições param em 2001."
      }
    }
  },
  "ui": {
    "deskHint": {
      "en": "Type CASES to see the desk, OPEN 1 to start, HELP for every command.",
      "ru": "CASES покажет дела, OPEN 1 начнёт первое, HELP выведет все команды.",
      "es": "CASES muestra los casos, OPEN 1 empieza el primero, HELP lista todos los comandos.",
      "pt": "CASES mostra os casos, OPEN 1 começa o primeiro, HELP lista todos os comandos."
    },
    "filing": {
      "en": "OPINION No. {n} · BLOCK {height} · OPERATOR {operator}",
      "ru": "ЗАКЛЮЧЕНИЕ № {n} · БЛОК {height} · ОПЕРАТОР {operator}",
      "es": "DICTAMEN N.º {n} · BLOQUE {height} · OPERADOR {operator}",
      "pt": "PARECER N.º {n} · BLOCO {height} · OPERADOR {operator}"
    },
    "filedBy": {
      "en": "Filed: in. {n}/T",
      "ru": "Подшито: вх. {n}/Т",
      "es": "Archivado: ent. {n}/T",
      "pt": "Arquivado: ent. {n}/T"
    },
    "newPaper": {
      "en": "NEW IN YOUR FOLDER: {title}. RUN PAPERS.",
      "ru": "В ПАПКЕ НОВОЕ: {title}. КОМАНДА PAPERS.",
      "es": "NUEVO EN TU CARPETA: {title}. USA PAPERS.",
      "pt": "NOVO NA SUA PASTA: {title}. USE PAPERS."
    },
    "papersTitle": {
      "en": "YOUR FOLDER",
      "ru": "ВАША ПАПКА",
      "es": "TU CARPETA",
      "pt": "SUA PASTA"
    },
    "papersEmpty": {
      "en": "THE FOLDER IS EMPTY. CLOSE A CASE.",
      "ru": "ПАПКА ПУСТА. ЗАКРОЙТЕ ДЕЛО.",
      "es": "LA CARPETA ESTÁ VACÍA. CIERRA UN CASO.",
      "pt": "A PASTA ESTÁ VAZIA. FECHE UM CASO."
    },
    "papersUsage": {
      "en": "PAPERS <n> READS ONE. PAPERS NEW READS WHATEVER YOU HAVE NOT SEEN. * MARKS UNREAD.",
      "ru": "PAPERS <n> ОТКРОЕТ ЛИСТ. PAPERS NEW ОТКРОЕТ ВСЁ НЕПРОЧИТАННОЕ. * ОТМЕЧАЕТ НОВЫЕ.",
      "es": "PAPERS <n> ABRE UNO. PAPERS NEW ABRE LO NO LEÍDO. * MARCA LOS NUEVOS.",
      "pt": "PAPERS <n> ABRE UM. PAPERS NEW ABRE O NÃO LIDO. * MARCA OS NOVOS."
    },
    "paperMissing": {
      "en": "NO PAPER {n} IN THE FOLDER.",
      "ru": "В ПАПКЕ НЕТ ЛИСТА {n}.",
      "es": "NO HAY PAPEL {n} EN LA CARPETA.",
      "pt": "NÃO HÁ PAPEL {n} NA PASTA."
    },
    "bookUsage": {
      "en": "USAGE: BOOK <number> | <page>:<line> | <word>",
      "ru": "ФОРМАТ: BOOK <номер> | <страница>:<строка> | <слово>",
      "es": "USO: BOOK <número> | <página>:<línea> | <palabra>",
      "pt": "USO: BOOK <número> | <página>:<linha> | <palavra>"
    },
    "bookMissing": {
      "en": "THE BOOK HAS NO SUCH LINE: {query}",
      "ru": "В КНИГЕ НЕТ ТАКОЙ СТРОКИ: {query}",
      "es": "EL LIBRO NO TIENE ESA LÍNEA: {query}",
      "pt": "O LIVRO NÃO TEM ESSA LINHA: {query}"
    },
    "bookFlooded": {
      "en": "The page got wet. This line cannot be read.",
      "ru": "Страница намокла. Эту строку не прочитать.",
      "es": "La página se mojó. Esta línea no se puede leer.",
      "pt": "A página molhou. Esta linha não pode ser lida."
    },
    "bookLabel": {
      "en": "CAJA MUTUAL DEL PUERTO · MEMBER {number} · p. {page}:{line} · {word}",
      "ru": "CAJA MUTUAL DEL PUERTO · ЧЛЕН {number} · стр. {page}:{line} · {word}",
      "es": "CAJA MUTUAL DEL PUERTO · SOCIO {number} · p. {page}:{line} · {word}",
      "pt": "CAJA MUTUAL DEL PUERTO · SÓCIO {number} · p. {page}:{line} · {word}"
    },
    "actaTitle": {
      "en": "THE ACTA // WHO ORDERED WHAT, IN WHOSE NAME, AND WHEN",
      "ru": "АКТ // КТО ЧТО ЗАКАЗАЛ, НА ЧЬЁ ИМЯ И КОГДА",
      "es": "EL ACTA // QUIÉN ENCARGÓ QUÉ, A NOMBRE DE QUIÉN Y CUÁNDO",
      "pt": "A ATA // QUEM ENCOMENDOU O QUÊ, EM NOME DE QUEM E QUANDO"
    },
    "actaRowOpen": {
      "en": "not written",
      "ru": "не заполнено",
      "es": "sin escribir",
      "pt": "não escrito"
    },
    "actaUsage": {
      "en": "ACTA <wallet> <client> <form> <member: number, page:line or word> <year> · ACTA FILE · ACTA HINT",
      "ru": "ACTA <кошелёк> <заказчик> <форма> <член: номер, стр:строка или слово> <год> · ACTA FILE · ACTA HINT",
      "es": "ACTA <cartera> <cliente> <forma> <socio: número, pág:línea o palabra> <año> · ACTA FILE · ACTA HINT",
      "pt": "ACTA <carteira> <cliente> <forma> <sócio: número, pág:linha ou palavra> <ano> · ACTA FILE · ACTA HINT"
    },
    "actaForms": {
      "en": "FORMS: {forms}",
      "ru": "ФОРМЫ: {forms}",
      "es": "FORMAS: {forms}",
      "pt": "FORMAS: {forms}"
    },
    "actaDebt": {
      "en": "FAVOURS OWED: {debt}. THE THIRD COMES DUE: A WORD GOES MISSING FROM EVERY PAPER YOU HOLD, UNTIL THE COURIER BRINGS CLEAN COPIES.",
      "ru": "ДОЛГ ЗА ПОДСКАЗКИ: {debt}. ТРЕТИЙ ДОЛГ ПРИДЁТСЯ ОПЛАТИТЬ: ИЗ КАЖДОГО ВАШЕГО ЛИСТА ПРОПАДЁТ СЛОВО, ПОКА ПОСЫЛЬНЫЙ НЕ ПРИВЕЗЁТ ЧИСТЫЕ КОПИИ.",
      "es": "FAVORES DEBIDOS: {debt}. EL TERCERO SE COBRA: FALTARÁ UNA PALABRA EN CADA PAPEL, HASTA QUE EL CADETE TRAIGA COPIAS LIMPIAS.",
      "pt": "FAVORES DEVIDOS: {debt}. O TERCEIRO É COBRADO: FALTARÁ UMA PALAVRA EM CADA PAPEL, ATÉ O MENSAGEIRO TRAZER CÓPIAS LIMPAS."
    },
    "actaSaved": {
      "en": "ROW {wallet} WRITTEN, NOT CHECKED. ACTA FILE WHEN ALL ROWS ARE DONE.",
      "ru": "СТРОКА {wallet} ЗАПИСАНА, НО НЕ ПРОВЕРЕНА. КОГДА ГОТОВЫ ВСЕ СТРОКИ: ACTA FILE.",
      "es": "FILA {wallet} ESCRITA, SIN COMPROBAR. ACTA FILE CUANDO ESTÉN TODAS.",
      "pt": "LINHA {wallet} ESCRITA, SEM VERIFICAR. ACTA FILE QUANDO TODAS ESTIVEREM PRONTAS."
    },
    "actaClosedFirst": {
      "en": "CLOSE THAT WALLET'S CASE FIRST.",
      "ru": "СНАЧАЛА ЗАКРОЙТЕ ДЕЛО ЭТОГО КОШЕЛЬКА.",
      "es": "PRIMERO CIERRA EL CASO DE ESA CARTERA.",
      "pt": "PRIMEIRO FECHE O CASO DESSA CARTEIRA."
    },
    "actaInvalid": {
      "en": "THAT {field} IS NOT ON FILE: {value}",
      "ru": "ТАКОГО ЗНАЧЕНИЯ НЕТ ({field}): {value}",
      "es": "ESE VALOR NO CONSTA ({field}): {value}",
      "pt": "ESSE VALOR NÃO CONSTA ({field}): {value}"
    },
    "actaIncomplete": {
      "en": "THE ACTA NEEDS ALL THREE WALLETS CLOSED AND ALL THREE ROWS WRITTEN.",
      "ru": "ДЛЯ ПОДАЧИ НУЖНЫ ТРИ ЗАКРЫТЫХ КОШЕЛЬКА И ТРИ ЗАПОЛНЕННЫЕ СТРОКИ.",
      "es": "EL ACTA NECESITA LAS TRES CARTERAS CERRADAS Y LAS TRES FILAS ESCRITAS.",
      "pt": "A ATA PRECISA DAS TRÊS CARTEIRAS FECHADAS E DAS TRÊS LINHAS ESCRITAS."
    },
    "actaRejected": {
      "en": "REJECTED. AT LEAST ONE ROW IS WRONG. TRIES LEFT THIS BLOCK: {left}",
      "ru": "ОТКЛОНЕНО. КАК МИНИМУМ ОДНА СТРОКА НЕВЕРНА. ПОПЫТОК В ЭТОМ БЛОКЕ: {left}",
      "es": "RECHAZADA. AL MENOS UNA FILA ES INCORRECTA. INTENTOS EN ESTE BLOQUE: {left}",
      "pt": "REJEITADA. PELO MENOS UMA LINHA ESTÁ ERRADA. TENTATIVAS NESTE BLOCO: {left}"
    },
    "actaWait": {
      "en": "THE REGISTRY IS CLOSED UNTIL THE NEXT BLOCK. ACTA FILE NOW COSTS ONE FAVOUR.",
      "ru": "КАНЦЕЛЯРИЯ ЗАКРЫТА ДО СЛЕДУЮЩЕГО БЛОКА. ACTA FILE NOW СТОИТ ОДНОГО ДОЛГА.",
      "es": "EL REGISTRO ESTÁ CERRADO HASTA EL PRÓXIMO BLOQUE. ACTA FILE NOW CUESTA UN FAVOR.",
      "pt": "O REGISTRO ESTÁ FECHADO ATÉ O PRÓXIMO BLOCO. ACTA FILE NOW CUSTA UM FAVOR."
    },
    "actaAccepted": {
      "en": "ACCEPTED.",
      "ru": "ACCEPTED. АКТ ПРИНЯТ.",
      "es": "ACCEPTED. ACTA ADMITIDA.",
      "pt": "ACCEPTED. ATA ACEITA."
    },
    "actaAlready": {
      "en": "THE ACTA IS ALREADY ON FILE.",
      "ru": "АКТ УЖЕ ПОДШИТ.",
      "es": "EL ACTA YA ESTÁ ARCHIVADA.",
      "pt": "A ATA JÁ ESTÁ ARQUIVADA."
    },
    "actaNoHints": {
      "en": "NOTHING MORE FROM THAT QUARTER.",
      "ru": "С ЭТОЙ СТОРОНЫ БОЛЬШЕ НИЧЕГО.",
      "es": "NADA MÁS DE ESE LADO.",
      "pt": "NADA MAIS DAQUELE LADO."
    },
    "actaFile": {
      "en": "File the Acta",
      "ru": "Подать Акт",
      "es": "Presentar el Acta",
      "pt": "Apresentar a Ata"
    },
    "actaPay": {
      "en": "File now (one favour)",
      "ru": "Подать сейчас (один долг)",
      "es": "Presentar ahora (un favor)",
      "pt": "Apresentar agora (um favor)"
    },
    "actaHintButton": {
      "en": "Ask the informant",
      "ru": "Спросить информатора",
      "es": "Preguntar a quien escribe",
      "pt": "Perguntar a quem escreve"
    },
    "actaClient": {
      "en": "client",
      "ru": "заказчик",
      "es": "cliente",
      "pt": "cliente"
    },
    "actaForm": {
      "en": "form",
      "ru": "форма",
      "es": "forma",
      "pt": "forma"
    },
    "actaMember": {
      "en": "member no.",
      "ru": "№ члена",
      "es": "n.º de socio",
      "pt": "n.º de sócio"
    },
    "actaYear": {
      "en": "year",
      "ru": "год",
      "es": "año",
      "pt": "ano"
    },
    "actaWallet": {
      "en": "Wallet {id}",
      "ru": "Кошелёк {id}",
      "es": "Cartera {id}",
      "pt": "Carteira {id}"
    },
    "actaNotClosed": {
      "en": "case not closed",
      "ru": "дело не закрыто",
      "es": "caso sin cerrar",
      "pt": "caso não fechado"
    },
    "bookLookupLabel": {
      "en": "The book of the Caja",
      "ru": "Книга Caja",
      "es": "El libro de la Caja",
      "pt": "O livro da Caja"
    },
    "bookPlaceholder": {
      "en": "number, page:line or word",
      "ru": "номер, страница:строка или слово",
      "es": "número, página:línea o palabra",
      "pt": "número, página:linha ou palavra"
    },
    "bookLookupButton": {
      "en": "Open the line",
      "ru": "Открыть строку",
      "es": "Abrir la línea",
      "pt": "Abrir a linha"
    },
    "actaRule": {
      "en": "A ROW BELONGS TO THE WALLET WHOSE PHRASE HOLDS THE MEMBER'S WORD. A PAPER'S DATE MAY POINT AT ANOTHER WALLET.",
      "ru": "СТРОКА ОТНОСИТСЯ К КОШЕЛЬКУ, В ЧЬЕЙ ФРАЗЕ ЕСТЬ СЛОВО ЧЛЕНА. ДАТА НА ЛИСТЕ МОЖЕТ ССЫЛАТЬСЯ НА ДРУГОЙ КОШЕЛЁК.",
      "es": "UNA FILA PERTENECE A LA CARTERA CUYA FRASE CONTIENE LA PALABRA DEL SOCIO. LA FECHA PUEDE SEÑALAR OTRA CARTERA.",
      "pt": "UMA LINHA PERTENCE À CARTEIRA CUJA FRASE CONTÉM A PALAVRA DO SÓCIO. A DATA PODE APONTAR OUTRA CARTEIRA."
    },
    "actaLimit": {
      "en": "THE REGISTRY JUDGES ALL ROWS TOGETHER, TWICE A BLOCK. A BLOCK IS ABOUT 10 MINUTES.",
      "ru": "КАНЦЕЛЯРИЯ ОЦЕНИВАЕТ ВСЕ СТРОКИ РАЗОМ, ДВА РАЗА ЗА БЛОК. БЛОК ДЛИТСЯ ОКОЛО 10 МИНУТ.",
      "es": "EL REGISTRO JUZGA TODAS LAS FILAS JUNTAS, DOS VECES POR BLOQUE. UN BLOQUE DURA UNOS 10 MINUTOS.",
      "pt": "O REGISTRO JULGA TODAS AS LINHAS JUNTAS, DUAS VEZES POR BLOCO. UM BLOCO DURA CERCA DE 10 MINUTOS."
    },
    "actaReady": {
      "en": "THESE WALLETS ARE ALL CLOSED. THE ACTA IS WAITING: RUN ACTA.",
      "ru": "ЭТИ КОШЕЛЬКИ ЗАКРЫТЫ. АКТ ЖДЁТ: КОМАНДА ACTA.",
      "es": "ESTAS CARTERAS ESTÁN CERRADAS. EL ACTA ESPERA: USA ACTA.",
      "pt": "ESTAS CARTEIRAS ESTÃO FECHADAS. A ATA ESPERA: USE ACTA."
    },
    "txlogWhole": {
      "en": "{count} TX(s), NEWEST FIRST. THIS IS THE WHOLE HISTORY: THE LAST LINE IS THE FIRST MOVEMENT.",
      "ru": "ТРАНЗАКЦИЙ: {count}, НОВЫЕ СВЕРХУ. ЭТО ВСЯ ИСТОРИЯ: ПОСЛЕДНЯЯ СТРОКА — ПЕРВОЕ ДВИЖЕНИЕ.",
      "es": "{count} TX, LAS NUEVAS PRIMERO. ES TODA LA HISTORIA: LA ÚLTIMA LÍNEA ES EL PRIMER MOVIMIENTO.",
      "pt": "{count} TX, AS NOVAS PRIMEIRO. É TODA A HISTÓRIA: A ÚLTIMA LINHA É O PRIMEIRO MOVIMENTO."
    },
    "txlogPartial": {
      "en": "{count} TX(s), NEWEST FIRST. THE FIRST MOVEMENT MAY BE OLDER THAN THIS LIST; THE EXPLORER PANEL PAGES FURTHER.",
      "ru": "ТРАНЗАКЦИЙ: {count}, НОВЫЕ СВЕРХУ. БОЛЕЕ РАННИЕ ДВИЖЕНИЯ МОГУТ БЫТЬ СТАРШЕ ЭТОГО СПИСКА; ПАНЕЛЬ ЭКСПЛОРЕРА ЛИСТАЕТ ИХ.",
      "es": "{count} TX, LAS NUEVAS PRIMERO. PUEDE HABER MOVIMIENTOS ANTERIORES; EL EXPLORADOR LOS PAGINA.",
      "pt": "{count} TX, AS NOVAS PRIMEIRO. PODE HAVER MOVIMENTOS ANTERIORES; O EXPLORADOR OS PAGINA."
    },
    "actEnd": {
      "en": "THE SECOND ACT ENDS HERE. THE NEXT ONE IS NOT WRITTEN YET.",
      "ru": "ЗДЕСЬ ВТОРОЙ АКТ ЗАКАНЧИВАЕТСЯ. СЛЕДУЮЩИЙ ЕЩЁ НЕ НАПИСАН.",
      "es": "AQUÍ TERMINA EL SEGUNDO ACTO. EL SIGUIENTE AÚN NO ESTÁ ESCRITO.",
      "pt": "AQUI TERMINA O SEGUNDO ATO. O PRÓXIMO AINDA NÃO FOI ESCRITO."
    },
    "askUsage": {
      "en": "USAGE: ASK <who> <word>  ·  WHO: {who}",
      "ru": "ФОРМАТ: ASK <кто> <слово>  ·  КТО: {who}",
      "es": "USO: ASK <quién> <palabra>  ·  QUIÉN: {who}",
      "pt": "USO: ASK <quem> <palavra>  ·  QUEM: {who}"
    },
    "askClosed": {
      "en": "NOBODY TO ASK YET. FILE THE ACTA FIRST.",
      "ru": "СПРАШИВАТЬ ПОКА НЕКОГО. СНАЧАЛА ПОДАЙТЕ АКТ.",
      "es": "AÚN NO HAY A QUIÉN PREGUNTAR. PRESENTA EL ACTA.",
      "pt": "AINDA NÃO HÁ A QUEM PERGUNTAR. APRESENTE A ATA."
    },
    "askUnknown": {
      "en": "NO WITNESS CALLED {who}.",
      "ru": "НЕТ СВИДЕТЕЛЯ {who}.",
      "es": "NO HAY TESTIGO LLAMADO {who}.",
      "pt": "NÃO HÁ TESTEMUNHA CHAMADA {who}."
    },
    "newWord": {
      "en": "NEW WORD TO ASK ABOUT: {word}",
      "ru": "НОВОЕ СЛОВО ДЛЯ ВОПРОСА: {word}",
      "es": "NUEVA PALABRA PARA PREGUNTAR: {word}",
      "pt": "NOVA PALAVRA PARA PERGUNTAR: {word}"
    },
    "citeUsage": {
      "en": "USAGE: CITE <who> <paper number>. CITE <who> ASKS WHAT THEY WOULD ANSWER TO.",
      "ru": "ФОРМАТ: CITE <кто> <номер листа>. CITE <кто> СПРОСИТ, НА ЧТО СВИДЕТЕЛЬ ОТВЕТИТ.",
      "es": "USO: CITE <quién> <número de papel>. CITE <quién> PREGUNTA A QUÉ RESPONDERÍA.",
      "pt": "USO: CITE <quem> <número do papel>. CITE <quem> PERGUNTA A QUE RESPONDERIA."
    },
    "citeNothing": {
      "en": "{who} READS IT AND HANDS IT BACK.",
      "ru": "{who}: ЧИТАЕТ И ВОЗВРАЩАЕТ.",
      "es": "{who} LO LEE Y LO DEVUELVE.",
      "pt": "{who} LÊ E DEVOLVE."
    },
    "sendTitle": {
      "en": "ERRANDS // ONE AT A TIME",
      "ru": "ПОРУЧЕНИЯ // ПО ОДНОМУ ЗА РАЗ",
      "es": "RECADOS // UNO A LA VEZ",
      "pt": "RECADOS // UM DE CADA VEZ"
    },
    "sendUsage": {
      "en": "SEND <errand> · SEND NOW brings him back at once: one favour, and the sluice it opens raises the water by {blocks} blocks",
      "ru": "SEND <поручение> · SEND NOW вернёт его сразу: один долг, а открытый шлюз поднимет воду на блоков: {blocks}",
      "es": "SEND <recado> · SEND NOW lo trae de inmediato: un favor, y la esclusa que abre sube el agua {blocks} bloques",
      "pt": "SEND <recado> · SEND NOW o traz de imediato: um favor, e a eclusa que abre sobe a água {blocks} blocos"
    },
    "sendBusy": {
      "en": "LALO IS OUT: {label}. BACK IN ABOUT {blocks} BLOCK(S). SEND NOW COSTS A FAVOUR AND RAISES THE WATER.",
      "ru": "ЛАЛО В ПУТИ: {label}. ВЕРНЁТСЯ ПРИМЕРНО ЧЕРЕЗ БЛОКОВ: {blocks}. SEND NOW СТОИТ ДОЛГА И ПОДНИМАЕТ ВОДУ.",
      "es": "LALO ESTÁ FUERA: {label}. VUELVE EN UNOS {blocks} BLOQUES. SEND NOW CUESTA UN FAVOR Y SUBE EL AGUA.",
      "pt": "LALO ESTÁ FORA: {label}. VOLTA EM CERCA DE {blocks} BLOCOS. SEND NOW CUSTA UM FAVOR E SOBE A ÁGUA."
    },
    "sendIdle": {
      "en": "LALO IS NOT OUT.",
      "ru": "ЛАЛО НИКУДА НЕ УЕХАЛ.",
      "es": "LALO NO ESTÁ FUERA.",
      "pt": "LALO NÃO ESTÁ FORA."
    },
    "sendUnknown": {
      "en": "NO SUCH ERRAND: {id}",
      "ru": "НЕТ ТАКОГО ПОРУЧЕНИЯ: {id}",
      "es": "NO EXISTE ESE RECADO: {id}",
      "pt": "ESSE RECADO NÃO EXISTE: {id}"
    },
    "sendDone": {
      "en": "ALREADY DONE: {label}",
      "ru": "УЖЕ СДЕЛАНО: {label}",
      "es": "YA HECHO: {label}",
      "pt": "JÁ FEITO: {label}"
    },
    "sendFlooded": {
      "en": "THE WATER GOT THERE FIRST: {label}",
      "ru": "ВОДА УСПЕЛА РАНЬШЕ: {label}",
      "es": "EL AGUA LLEGÓ ANTES: {label}",
      "pt": "A ÁGUA CHEGOU ANTES: {label}"
    },
    "sendBack": {
      "en": "LALO IS BACK.",
      "ru": "ЛАЛО ВЕРНУЛСЯ.",
      "es": "LALO HA VUELTO.",
      "pt": "LALO VOLTOU."
    },
    "statusOpen": {
      "en": "open",
      "ru": "доступно",
      "es": "disponible",
      "pt": "disponível"
    },
    "statusDone": {
      "en": "done",
      "ru": "сделано",
      "es": "hecho",
      "pt": "feito"
    },
    "statusFlooded": {
      "en": "flooded",
      "ru": "затоплено",
      "es": "inundado",
      "pt": "inundado"
    },
    "statusOut": {
      "en": "Lalo is out",
      "ru": "Лало в пути",
      "es": "Lalo fuera",
      "pt": "Lalo fora"
    },
    "noteUsage": {
      "en": "NOTE <text> KEEPS A LINE. NOTE ALONE LISTS THEM.",
      "ru": "NOTE <текст> ЗАПИШЕТ СТРОКУ. NOTE БЕЗ ТЕКСТА ПОКАЖЕТ ВСЕ.",
      "es": "NOTE <texto> GUARDA UNA LÍNEA. NOTE SOLO LAS LISTA.",
      "pt": "NOTE <texto> GUARDA UMA LINHA. NOTE SOZINHO AS LISTA."
    },
    "noteSaved": {
      "en": "NOTED. {count} IN ALL.",
      "ru": "ЗАПИСАНО. ВСЕГО: {count}.",
      "es": "ANOTADO. {count} EN TOTAL.",
      "pt": "ANOTADO. {count} NO TOTAL."
    },
    "noteEmpty": {
      "en": "NO NOTES.",
      "ru": "ЗАМЕТОК НЕТ.",
      "es": "SIN NOTAS.",
      "pt": "SEM NOTAS."
    },
    "panelWitness": {
      "en": "Ask a witness",
      "ru": "Спросить свидетеля",
      "es": "Preguntar a un testigo",
      "pt": "Perguntar a uma testemunha"
    },
    "panelWord": {
      "en": "a word from the papers",
      "ru": "слово с листа",
      "es": "una palabra de los papeles",
      "pt": "uma palavra dos papéis"
    },
    "panelAsk": {
      "en": "Ask",
      "ru": "Спросить",
      "es": "Preguntar",
      "pt": "Perguntar"
    },
    "panelCite": {
      "en": "Show this paper",
      "ru": "Показать этот лист",
      "es": "Mostrar este papel",
      "pt": "Mostrar este papel"
    },
    "panelErrands": {
      "en": "Errands",
      "ru": "Поручения",
      "es": "Recados",
      "pt": "Recados"
    },
    "panelSend": {
      "en": "Send Lalo",
      "ru": "Послать Лало",
      "es": "Enviar a Lalo",
      "pt": "Enviar Lalo"
    },
    "panelCheck": {
      "en": "Is he back?",
      "ru": "Он вернулся?",
      "es": "¿Ha vuelto?",
      "pt": "Ele voltou?"
    },
    "panelPayNow": {
      "en": "Bring him back now (one favour, and the water rises)",
      "ru": "Вернуть сейчас (один долг, и вода поднимется)",
      "es": "Traerlo ahora (un favor, y sube el agua)",
      "pt": "Trazê-lo agora (um favor, e a água sobe)"
    },
    "panelNotes": {
      "en": "Notes",
      "ru": "Заметки",
      "es": "Notas",
      "pt": "Notas"
    },
    "panelNote": {
      "en": "a line for yourself",
      "ru": "строка для себя",
      "es": "una línea para ti",
      "pt": "uma linha para você"
    },
    "panelSave": {
      "en": "Keep",
      "ru": "Сохранить",
      "es": "Guardar",
      "pt": "Guardar"
    },
    "actaNeedsStatute": {
      "en": "THE REGISTRY WILL NOT TAKE THIS ACTA WITHOUT THE CAJA'S STATUTE. IT IS LOT 40: ASK LEVENE LOT, OR SEND STATUTE.",
      "ru": "КАНЦЕЛЯРИЯ НЕ ПРИМЕТ ЭТОТ АКТ БЕЗ УСТАВА CAJA. ЭТО ЛОТ 40: ASK LEVENE ЛОТ ИЛИ SEND STATUTE.",
      "es": "EL REGISTRO NO ADMITE ESTA ACTA SIN LOS ESTATUTOS DE LA CAJA. ES EL LOTE 40: ASK LEVENE LOT O SEND STATUTE.",
      "pt": "O REGISTRO NÃO ACEITA ESTA ATA SEM O ESTATUTO DA CAJA. É O LOTE 40: ASK LEVENE LOT OU SEND STATUTE."
    },
    "reactionsHead": {
      "en": "COPIES WENT TO EVERY CLIENT YOU NAMED, RIGHT OR WRONG. THEIR REPLIES ARE NOT A VERDICT:",
      "ru": "КОПИИ УШЛИ ВСЕМ НАЗВАННЫМ ЗАКАЗЧИКАМ, ВЕРНО ИХ НАЗВАЛИ ИЛИ НЕТ. ИХ ОТВЕТЫ НЕ ВЕРДИКТ:",
      "es": "LAS COPIAS FUERON A CADA CLIENTE NOMBRADO, CON RAZÓN O SIN ELLA. SUS RESPUESTAS NO SON UN VEREDICTO:",
      "pt": "AS CÓPIAS FORAM A CADA CLIENTE NOMEADO, COM RAZÃO OU NÃO. AS RESPOSTAS NÃO SÃO UM VEREDITO:"
    },
    "leveneRings": {
      "en": "THE TELEPHONE. LEVENE, ASKING WHETHER YOU HAVE A MOMENT. ASK LEVENE <WORD FROM A PAPER>.",
      "ru": "ТЕЛЕФОН. ЛЕВЕНЕ СПРАШИВАЕТ, ЕСТЬ ЛИ У ВАС МИНУТА. ASK LEVENE <СЛОВО С ЛИСТА>.",
      "es": "EL TELÉFONO. LEVENE PREGUNTA SI TIENES UN MINUTO. ASK LEVENE <PALABRA DE UN PAPEL>.",
      "pt": "O TELEFONE. LEVENE PERGUNTA SE VOCÊ TEM UM MINUTO. ASK LEVENE <PALAVRA DE UM PAPEL>."
    },
    "papersNone": {
      "en": "NOTHING NEW IN THE FOLDER.",
      "ru": "В ПАПКЕ НИЧЕГО НОВОГО.",
      "es": "NADA NUEVO EN LA CARPETA.",
      "pt": "NADA DE NOVO NA PASTA."
    },
    "knewIt": {
      "en": "lower case, no signature: you closed a wallet without opening its case. so you already knew what was on that list. and you signed anyway. i wondered who would.",
      "ru": "строчные буквы, без подписи: ты закрыл кошелёк, не открывая его дела. значит, ты уже знал, что есть в этом списке. и всё равно подписал. мне было интересно, кто так сделает.",
      "es": "minúsculas, sin firma: cerraste una cartera sin abrir su caso. entonces ya sabías lo que hay en esa lista. y firmaste igual. me preguntaba quién lo haría.",
      "pt": "minúsculas, sem assinatura: você fechou uma carteira sem abrir o caso. então já sabia o que há nessa lista. e assinou mesmo assim. eu me perguntava quem faria isso."
    },
    "rushCost": {
      "en": "THEY OPENED A SLUICE TO LET THE BOAT THROUGH. THE WATER WENT DOWNSTREAM.",
      "ru": "РАДИ ЛОДКИ ОТКРЫЛИ ШЛЮЗ. ВОДА УШЛА ВНИЗ ПО ТЕЧЕНИЮ.",
      "es": "ABRIERON UNA ESCLUSA PARA DEJAR PASAR EL BOTE. EL AGUA BAJÓ RÍO ABAJO.",
      "pt": "ABRIRAM UMA ECLUSA PARA A BARCA PASSAR. A ÁGUA DESCEU O RIO."
    },
    "floodLeft": {
      "en": "the water reaches it in about {blocks} block(s), and then this errand is lost",
      "ru": "вода дойдёт примерно через блоков: {blocks}, и тогда это поручение пропадёт",
      "es": "el agua llega en unos {blocks} bloques, y entonces este recado se pierde",
      "pt": "a água chega em cerca de {blocks} blocos, e então este recado se perde"
    },
    "actaNeedsStatuteDead": {
      "en": "THE REGISTRY WILL NOT TAKE THIS ACTA WITHOUT THE CAJA'S STATUTE. LEVENE CANNOT HAND IT OVER NOW: SEND STATUTE.",
      "ru": "КАНЦЕЛЯРИЯ НЕ ПРИМЕТ ЭТОТ АКТ БЕЗ УСТАВА CAJA. ЛЕВЕНЕ ЕГО УЖЕ НЕ ОТДАСТ: SEND STATUTE.",
      "es": "EL REGISTRO NO ADMITE ESTA ACTA SIN LOS ESTATUTOS DE LA CAJA. LEVENE YA NO PUEDE DARLOS: SEND STATUTE.",
      "pt": "O REGISTRO NÃO ACEITA ESTA ATA SEM O ESTATUTO DA CAJA. LEVENE JÁ NÃO PODE ENTREGÁ-LO: SEND STATUTE."
    }
  },
  "acts": [
    {
      "wallets": [
        1,
        2,
        3
      ],
      "salt": "enigma-terminal/acta/act-one",
      "answer": "3c38140fd3eefc20105f17ab4f9bd20fde1aa4af47f3812f429cf2fec8cffbbd",
      "forms": [
        {
          "id": "renunciation",
          "label": {
            "en": "renunciation of a share",
            "ru": "отказ от доли",
            "es": "renuncia a una parte",
            "pt": "renúncia de cota"
          }
        },
        {
          "id": "attestation",
          "label": {
            "en": "attestation of access",
            "ru": "заверение доступа",
            "es": "certificación de acceso",
            "pt": "atestado de acesso"
          }
        },
        {
          "id": "death",
          "label": {
            "en": "death certificate",
            "ru": "справка о смерти",
            "es": "certificado de defunción",
            "pt": "certidão de óbito"
          }
        },
        {
          "id": "lot",
          "label": {
            "en": "auction lot",
            "ru": "лот на торгах",
            "es": "lote de remate",
            "pt": "lote de leilão"
          }
        }
      ],
      "hints": [
        {
          "id": "h1",
          "text": {
            "en": [
              "the papers are signed with people, not wallets. book <page>:<line> opens a line. look for the word on that line among your phrases. when you hold one, you hold the row."
            ],
            "ru": [
              "бумаги подписаны людьми, а не кошельками. book <страница>:<строка> открывает строку. ищи слово этой строки среди своих фраз. где нашёл, туда и пиши строку."
            ],
            "es": [
              "los papeles están firmados con personas, no con billeteras.",
              "book <página>:<línea> abre una línea.",
              "buscá la palabra de esa línea entre tus frases. si tenés una, tenés la fila."
            ],
            "pt": [
              "os papéis são assinados com pessoas, não com carteiras.",
              "book <página>:<linha> abre uma linha. procure a palavra dessa linha nas suas frases.",
              "quando achar a frase, você tem a linha da ata."
            ]
          }
        },
        {
          "id": "h2",
          "text": {
            "en": [
              "every client has a hand. board <client> shows you its creed. hold the wording of each sheet up against it."
            ],
            "ru": [
              "у каждого заказчика свой почерк. board <заказчик> покажет его кредо. приложи к нему формулировки каждого листа."
            ],
            "es": [
              "cada cliente tiene su letra. board <cliente> te muestra su credo.",
              "poné la redacción de cada hoja al lado de eso."
            ],
            "pt": [
              "cada cliente tem sua letra. board <cliente> mostra o credo.",
              "compare o palavreado de cada folha com ele."
            ]
          }
        },
        {
          "id": "h3",
          "text": {
            "en": [
              "the date in pencil is not on the paper. it is on the chain. txlog <address> all lists every movement with its date. the first is at the bottom. you only need the year."
            ],
            "ru": [
              "дата карандашом не на бумаге, она в цепи. txlog <адрес> all покажет все движения с датами. первое внизу. нужен только год."
            ],
            "es": [
              "la fecha a lápiz no está en el papel. está en la cadena.",
              "txlog <dirección> all lista cada movimiento con su fecha. el primero está abajo.",
              "solo necesitás el año."
            ],
            "pt": [
              "a data a lápis não está no papel. está na cadeia.",
              "txlog <endereço> all lista cada movimento com a data. o primeiro fica embaixo.",
              "você só precisa do ano."
            ]
          }
        }
      ],
      "conclusions": [
        {
          "id": "employer:1",
          "clues": [
            "paper:renunciation",
            "creed:mesa-entradas",
            "hint:h2"
          ]
        },
        {
          "id": "employer:2",
          "clues": [
            "paper:attestation",
            "creed:escribania",
            "hint:h2"
          ]
        },
        {
          "id": "employer:3",
          "clues": [
            "paper:death",
            "creed:sanatorio",
            "hint:h2"
          ]
        },
        {
          "id": "form:1",
          "clues": [
            "paper:renunciation",
            "phrase:1",
            "creed:mesa-entradas"
          ]
        },
        {
          "id": "form:2",
          "clues": [
            "paper:attestation",
            "phrase:2",
            "creed:escribania"
          ]
        },
        {
          "id": "form:3",
          "clues": [
            "paper:death",
            "phrase:3",
            "creed:sanatorio"
          ]
        },
        {
          "id": "member:1",
          "clues": [
            "paper:renunciation",
            "phrase:1",
            "book:1",
            "hint:h1"
          ]
        },
        {
          "id": "member:2",
          "clues": [
            "paper:attestation",
            "phrase:2",
            "book:1791",
            "hint:h1"
          ]
        },
        {
          "id": "member:3",
          "clues": [
            "paper:death",
            "phrase:3",
            "book:515",
            "hint:h1"
          ]
        },
        {
          "id": "year:1",
          "clues": [
            "paper:renunciation",
            "anchor:w2_legacy",
            "hint:h3"
          ]
        },
        {
          "id": "year:2",
          "clues": [
            "paper:attestation",
            "anchor:w1_nested",
            "hint:h3"
          ]
        },
        {
          "id": "year:3",
          "clues": [
            "paper:death",
            "anchor:w2_native",
            "hint:h3"
          ]
        }
      ],
      "accepted": {
        "en": [
          "Three sheets, three lines of the book.",
          "Member 1 died in 1998, and twenty-three years later renounced his share for the eleventh time.",
          "Member 1791 died in December 2001, and in 2018 his signature was compared and confirmed.",
          "Member 515 has been dead on paper since 2022. Someone saw him alive in 2024.",
          "None of the three signed anything. You did: your opinion is on file under every one of these wallets.",
          "",
          "lower case, no signature:",
          "good. now read wallet 3 by number: 5, 9, 17, 33, 65, 129. each one is the last one doubled, less one. someone who chooses like that likes numbers."
        ],
        "ru": [
          "Три листа, три строки книги.",
          "Член №1 умер в 1998 году и через двадцать три года отказался от доли в одиннадцатый раз.",
          "Член №1791 умер в декабре 2001 года, а в 2018-м его подпись сверили и подтвердили.",
          "Член №515 мёртв по бумагам с 2022 года. В 2024-м его видели живым.",
          "Никто из этих троих ничего не подписывал. Подписал ты: твоё заключение подшито под каждым из этих кошельков.",
          "",
          "строчные буквы, без подписи:",
          "хорошо. теперь прочитай кошелёк 3 по номерам: 5, 9, 17, 33, 65, 129. каждое следующее это предыдущее, удвоенное, без единицы. кто так выбирает, тот любит числа."
        ],
        "es": [
          "Tres hojas, tres líneas del libro.",
          "El socio 1 murió en 1998, y veintitrés años después renunció a su parte por undécima vez.",
          "El socio 1791 murió en diciembre de 2001, y en 2018 su firma fue cotejada y confirmada.",
          "El socio 515 está muerto en los papeles desde 2022. Alguien lo vio vivo en 2024.",
          "Ninguno de los tres firmó nada. Vos sí: tu dictamen consta bajo cada una de estas",
          "billeteras.",
          "",
          "minúsculas, sin firma:",
          "bien. ahora leé la billetera 3 por número: 5, 9, 17, 33, 65, 129.",
          "cada uno es el anterior duplicado, menos uno. a quien elige así le gustan los números."
        ],
        "pt": [
          "Três folhas, três linhas do livro.",
          "O sócio 1 morreu em 1998 e, vinte e três anos depois,",
          "renunciou à cota pela décima primeira vez.",
          "O sócio 1791 morreu em dezembro de 2001 e, em 2018,",
          "a assinatura dele foi comparada e confirmada.",
          "O sócio 515 está morto no papel desde 2022. Alguém o viu vivo em 2024.",
          "Nenhum dos três assinou nada. Você assinou:",
          "seu parecer está arquivado sob cada uma dessas carteiras.",
          "",
          "minúsculas, sem assinatura:",
          "bom. agora leia a carteira 3 pelos números: 5, 9, 17, 33, 65, 129.",
          "cada um é o anterior dobrado, tirando um. quem escolhe assim gosta de números."
        ]
      },
      "id": 1
    },
    {
      "id": 2,
      "wallets": [
        4,
        5,
        6
      ],
      "salt": "enigma-terminal/acta/act-two",
      "answer": "bc3444efb03178997b17ee07dc72494a23ac4381cc4d768f2454d9993f6415b3",
      "forms": [
        {
          "id": "acceptance",
          "label": {
            "en": "acceptance of title",
            "ru": "принятие права",
            "es": "aceptación de título",
            "pt": "aceite de título"
          }
        },
        {
          "id": "energy-contract",
          "label": {
            "en": "energy contract",
            "ru": "энергетический контракт",
            "es": "contrato de energía",
            "pt": "contrato de energia"
          }
        },
        {
          "id": "custody-release",
          "label": {
            "en": "custody release",
            "ru": "выдача из хранения",
            "es": "liberación de custodia",
            "pt": "liberação de custódia"
          }
        },
        {
          "id": "lot",
          "label": {
            "en": "auction lot",
            "ru": "лот на торгах",
            "es": "lote de remate",
            "pt": "lote de leilão"
          }
        },
        {
          "id": "insurance-claim",
          "label": {
            "en": "insurance claim",
            "ru": "страховое требование",
            "es": "reclamo de seguro",
            "pt": "aviso de sinistro"
          }
        }
      ],
      "hints": [
        {
          "id": "h4",
          "text": {
            "en": [
              "open the first line of the book and the last, and count how many times each of them signs.",
              "lay the two phrases side by side. a sheet is signed by a line, the line is a word,",
              "and the word is in one phrase you already have."
            ],
            "ru": [
              "открой первую строку книги и последнюю и посчитай, сколько раз подписался каждый.",
              "положи две фразы рядом. лист подписан строкой, строка это слово,",
              "а слово есть в одной из твоих фраз."
            ],
            "es": [
              "abrí la primera línea del libro y la última, y contá cuántas veces firma cada una.",
              "poné las dos frases lado a lado. una hoja la firma una línea, la línea es una palabra,",
              "y la palabra está en una frase que ya tenés."
            ],
            "pt": [
              "abra a primeira linha do livro e a última, e conte quantas vezes cada uma assina.",
              "ponha as duas frases lado a lado. uma folha é assinada por uma linha, a linha é uma palavra,",
              "e a palavra está em uma frase que você já tem."
            ]
          }
        },
        {
          "id": "h5",
          "text": {
            "en": [
              "one word sits in two phrases. only one. book thank.",
              "he died long before that contract. the book will not argue.",
              "find the hand as before, board <client>. one talks in lots and appraisals. one reads from the end.",
              "one counts the delay on a signal."
            ],
            "ru": [
              "одно слово стоит в двух фразах. только одно. book thank.",
              "он умер задолго до того контракта. книга спорить не будет.",
              "почерк ищи как раньше, board <заказчик>. один говорит лотами и оценками. другой читает с конца.",
              "третий считает задержку сигнала."
            ],
            "es": [
              "una palabra está en dos frases. una sola. book thank.",
              "él murió mucho antes de ese contrato. el libro no va a discutir.",
              "buscá la letra como antes, board <cliente>. uno habla de lotes y tasaciones.",
              "uno lee desde el extremo opuesto. uno cuenta la demora de una señal."
            ],
            "pt": [
              "uma palavra está em duas frases. só uma. book thank.",
              "ele morreu muito antes daquele contrato. o livro não discute.",
              "ache a letra como antes, board <cliente>. uma fala em lotes e avaliações. uma lê do fim.",
              "uma conta o atraso de um sinal."
            ]
          }
        },
        {
          "id": "h6",
          "text": {
            "en": [
              "two sheets are dated by the all ones wallet: one by its native address, one by its legacy address.",
              "the third is dated by churn. txlog <address> all, and the first movement is at the bottom.",
              "you only need the year."
            ],
            "ru": [
              "два листа датированы по кошельку всех единиц: один по адресу native, другой по адресу legacy.",
              "третий датирован по оттоку. txlog <адрес> all, и первое движение внизу.",
              "нужен только год."
            ],
            "es": [
              "dos hojas se fechan por la billetera todo unos:",
              "una por su dirección native, otra por su legacy.",
              "la tercera se fecha por maquinaria.",
              "txlog <dirección> all, y el primer movimiento está abajo.",
              "solo necesitás el año."
            ],
            "pt": [
              "duas folhas são datadas pela carteira todos uns: uma pelo endereço native, outra pelo legacy.",
              "a terceira é datada pela moagem. txlog <endereço> all, e o primeiro movimento fica embaixo.",
              "você só precisa do ano."
            ]
          }
        }
      ],
      "conclusions": [
        {
          "id": "employer:4",
          "clues": [
            "paper:acceptance",
            "creed:martillero",
            "hint:h5",
            "witness:levene",
            "errand:statute"
          ]
        },
        {
          "id": "employer:5",
          "clues": [
            "paper:energy-contract",
            "creed:salar",
            "hint:h5",
            "witness:ines",
            "witness:lalo"
          ]
        },
        {
          "id": "employer:6",
          "clues": [
            "paper:custody-release",
            "creed:cruz-del-sur",
            "hint:h5",
            "witness:lalo"
          ]
        },
        {
          "id": "form:4",
          "clues": [
            "paper:acceptance",
            "phrase:4",
            "creed:martillero",
            "witness:levene"
          ]
        },
        {
          "id": "form:5",
          "clues": [
            "paper:energy-contract",
            "phrase:5",
            "creed:salar",
            "witness:ines"
          ]
        },
        {
          "id": "form:6",
          "clues": [
            "paper:custody-release",
            "phrase:6",
            "creed:cruz-del-sur",
            "witness:ines"
          ]
        },
        {
          "id": "member:4",
          "clues": [
            "paper:acceptance",
            "phrase:4",
            "book:2048",
            "hint:h4",
            "witness:abel",
            "errand:page-128"
          ]
        },
        {
          "id": "member:5",
          "clues": [
            "paper:energy-contract",
            "phrase:5",
            "book:1791",
            "hint:h5",
            "witness:abel"
          ]
        },
        {
          "id": "member:6",
          "clues": [
            "paper:custody-release",
            "phrase:6",
            "book:327",
            "hint:h4",
            "witness:abel"
          ]
        },
        {
          "id": "year:4",
          "clues": [
            "paper:acceptance",
            "anchor:w4_native",
            "hint:h6",
            "witness:levene",
            "witness:lalo"
          ]
        },
        {
          "id": "year:5",
          "clues": [
            "paper:energy-contract",
            "anchor:w4_legacy",
            "hint:h6",
            "witness:lalo"
          ]
        },
        {
          "id": "year:6",
          "clues": [
            "paper:custody-release",
            "anchor:w6_native",
            "hint:h6",
            "witness:lalo"
          ]
        }
      ],
      "accepted": {
        "en": [
          "Three more sheets, three more lines of the book.",
          "Member 2048 accepted a transfer of title in 2019, for the eleventh time.",
          "Member 1 has been letting go eleven times over. One book, two ends.",
          "Member 1791 died in December 2001, and in 2019 he took out forty years of electricity.",
          "Member 327 kept other people's keys for forty years.",
          "In 2023 hers was released, by request.",
          "You signed under all of it. A man who sold paper is dead, with your number in his file.",
          "",
          "Lalo comes in without a bread bag. He has one printout, and he holds it by the edges.",
          "'Faculty terminal. I was looking up something else.'",
          "A public page of the standard: the test vectors wallet-makers check against.",
          "That list has been public since 2013. Anyone can read it.",
          "All eight of your phrases are on it.",
          "'You swore you got those out of a dead man's papers,' Lalo says. He doesn't finish.",
          "",
          "lower case, no signature:",
          "look it up yourself. search the name of the standard and the words test vectors.",
          "only read. never type a phrase into a page that asks for one.",
          "nobody needed your hands for those wallets. they needed your oath.",
          "ask who hires an honest witness in the week the paper drowns.",
          "the seventh is already paid for. it was paid for before you were hired."
        ],
        "ru": [
          "Ещё три листа, ещё три строки книги.",
          "Член №2048 принял переход права в 2019 году, в одиннадцатый раз.",
          "Член №1 отпускает одиннадцать раз подряд. Одна книга, два конца.",
          "Член №1791 умер в декабре 2001 года,",
          "а в 2019-м заключил контракт на сорок лет электричества.",
          "Член №327 сорок лет хранила чужие ключи. В 2023-м выдали её собственный, по запросу.",
          "Под всем этим стоит твоя подпись.",
          "Человек, торговавший бумагой, мёртв, и в его деле твой номер.",
          "",
          "Лало входит без пакета. У него одна распечатка, и он держит её за края.",
          "— Терминал на факультете. Я вообще другое искал.",
          "Открытая страница стандарта: тестовые векторы,",
          "по которым сверяются разработчики кошельков.",
          "Этот список открыт с 2013 года. Прочитать его может кто угодно.",
          "Все восемь твоих фраз в нём.",
          "— Ты клялся, что достал их из бумаг покойника, — говорит Лало и не договаривает.",
          "",
          "строчные буквы, без подписи:",
          "проверь сам. поищи название стандарта и слова test vectors.",
          "только читай. никогда не вводи фразу на странице, которая её просит.",
          "для этих кошельков никому не нужны были твои руки. нужна была твоя клятва.",
          "спроси, кто нанимает честного свидетеля на той неделе, когда тонет бумага.",
          "седьмое уже оплачено. его оплатили ещё до того, как наняли тебя."
        ],
        "es": [
          "Tres hojas más, tres líneas más del libro.",
          "La socia 2048 aceptó una transferencia de título en 2019, por undécima vez.",
          "El socio 1 viene soltando, once veces. Un libro, dos puntas.",
          "El socio 1791 murió en diciembre de 2001,",
          "y en 2019 contrató cuarenta años de electricidad.",
          "La socia 327 cuidó llaves ajenas durante cuarenta años.",
          "En 2023 liberaron la suya, a pedido.",
          "Firmaste abajo de todo eso.",
          "Un hombre que vendía papel está muerto, con tu número en su legajo.",
          "",
          "Lalo entra sin bolsa de pan. Trae una sola impresión y la agarra por los bordes.",
          "'Terminal de la facultad. Estaba buscando otra cosa.'",
          "Una página pública del estándar: los test vectors contra los que prueban los que hacen",
          "billeteras.",
          "Esa lista es pública desde 2013. Cualquiera puede leerla.",
          "Tus ocho frases están ahí.",
          "'Juraste que las sacaste de los papeles de un muerto', dice Lalo. No termina.",
          "",
          "minúsculas, sin firma:",
          "fijate por tu cuenta. buscá el nombre del estándar y las palabras test vectors.",
          "solo leé. nunca escribas una frase en una página que te la pida.",
          "nadie necesitaba tus manos para esas billeteras. necesitaban tu juramento.",
          "preguntate quién contrata un testigo honesto la semana en que se ahoga el papel.",
          "la séptima ya está paga. la pagaron antes de que te contrataran."
        ],
        "pt": [
          "Mais três folhas, mais três linhas do livro.",
          "A sócia 2048 aceitou uma transferência de título em 2019, pela décima primeira vez.",
          "O sócio 1 vem largando a cota onze vezes seguidas. Um livro, duas pontas.",
          "O sócio 1791 morreu em dezembro de 2001 e, em 2019, contratou quarenta anos de eletricidade.",
          "A sócia 327 guardou chaves alheias por quarenta anos.",
          "Em 2023 a dela foi liberada, a pedido.",
          "Você assinou embaixo de tudo isso.",
          "Um homem que vendia papel está morto, com o seu número na ficha.",
          "",
          "Lalo entra sem saco de pão. Traz uma impressão só, e segura pelas beiradas.",
          "'Terminal da faculdade. Eu tava procurando outra coisa.'",
          "Uma página pública do padrão: os vetores de teste que os fabricantes de carteira conferem.",
          "Essa lista é pública desde 2013. Qualquer um pode ler.",
          "As suas oito frases estão nela.",
          "'Você jurou que tirou isso dos papéis de um morto', diz Lalo. Não termina.",
          "",
          "minúsculas, sem assinatura:",
          "procure você. pesquise o nome do padrão e as palavras test vectors.",
          "só leia. nunca digite uma frase numa página que peça uma.",
          "ninguém precisava das suas mãos para aquelas carteiras. precisavam do seu juramento.",
          "pergunte quem contrata uma testemunha honesta na semana em que o papel se afoga.",
          "a sétima já está paga. foi paga antes de contratarem você."
        ]
      },
      "requires_paper": "statute"
    }
  ],
  "acta_rules": {
    "attempts_per_block": 2,
    "offline_window_ms": 600000,
    "debt_call_at": 3,
    "rush_blocks": 2
  },
  "cold_open": {
    "en": [
      "ACCEPTED is still on your screen when someone kicks the door twice.",
      "A knock: his hands are full.",
      "A bread bag lands on the desk. Inside it, another bread bag. Inside that, paper.",
      "'Don't get up. You'll only get wet, and then there's two of us.'",
      "'Lalo Funes. Twenty-two. Courier. Someone paid a month in advance and left no name,",
      "because from now on somebody has to carry the wet paper. It won't walk. I've watched.'",
      "'You've done three lines. The book has two thousand and forty-eight. I have one bicycle.'",
      "'My grandfather says hello. He's in the book too.",
      "He's also dead, legally, since a Tuesday.'",
      "'He's fine. He's in the kitchen. Every month I queue at the bank to prove otherwise.'",
      "He sets an envelope on top of the bags with two fingers, as if it might bite.",
      "'And a man on Quintana says you've been told to write his name down.'",
      "'He isn't angry. He asked me to find out how you spell it.'",
      "The door bangs behind him. He shuts doors the way he knocks."
    ],
    "ru": [
      "На экране ещё горит ACCEPTED, когда в дверь дважды бьют ногой. Это стук: руки заняты.",
      "На стол шлёпается пакет из-под хлеба. В пакете второй пакет. Во втором бумага.",
      "— Не вставай. Промокнешь, и нас станет двое.",
      "— Лало Фунес. Двадцать два. Посыльный. Кто-то заплатил за месяц вперёд и не назвался,",
      "потому что теперь кому-то надо таскать мокрую бумагу. Сама она не ходит. Я проверял.",
      "— Три строки ты закрыл. В книге их две тысячи сорок восемь. Велосипед у меня один.",
      "— Дед передаёт привет. Он тоже в книге. И он мёртв, юридически, с одного вторника.",
      "— Да нормально он. На кухне сидит. Я каждый месяц стою в банке и доказываю обратное.",
      "Поверх пакетов он двумя пальцами кладёт конверт, будто тот может укусить.",
      "— А один человек с Кинтаны говорит, что тебе велели вписать его имя.",
      "— Он не злится. Просил узнать, как ты его пишешь.",
      "Дверь за ним грохает. Закрывает он так же, как стучит."
    ],
    "es": [
      "Todavía tenés ACCEPTED en la pantalla cuando alguien le da dos patadas a la puerta.",
      "Es un golpe: tiene las manos ocupadas.",
      "Una bolsa de pan cae sobre el escritorio.",
      "Adentro, otra bolsa de pan. Adentro de esa, papel.",
      "'No te levantes. Te vas a mojar, y entonces somos dos.'",
      "'Lalo Funes. Veintidós. Cadete. Alguien pagó un mes por adelantado y no dejó nombre,",
      "porque de ahora en más alguien tiene que cargar el papel mojado.",
      "Solo no camina. Ya lo vi.'",
      "'Hiciste tres líneas. El libro tiene dos mil cuarenta y ocho. Yo tengo una bicicleta.'",
      "'Mi abuelo te manda saludos. También está en el libro.",
      "También está muerto, legalmente, desde un martes.'",
      "'Está bien. Está en la cocina.",
      "Todos los meses hago la cola del banco para probar lo contrario.'",
      "Deja un sobre arriba de las bolsas, con dos dedos, como si pudiera morder.",
      "'Y un señor de Quintana dice que te dijeron que escribas su nombre.'",
      "'No está enojado. Me pidió que averigüe cómo lo escribís.'",
      "La puerta golpea detrás de él. Cierra las puertas como las golpea."
    ],
    "pt": [
      "ACCEPTED ainda está na sua tela quando alguém chuta a porta duas vezes.",
      "É uma batida: ele está com as mãos ocupadas.",
      "Um saco de pão cai na mesa. Dentro dele, outro saco de pão. Dentro desse, papel.",
      "'Não levanta não. Só vai se molhar, e aí ficam dois.'",
      "'Lalo Funes. Vinte e dois. Mensageiro. Alguém pagou um mês adiantado e não deixou nome,",
      "porque de agora em diante alguém tem que carregar o papel molhado.",
      "Sozinho ele não anda. Já vi.'",
      "'Você fez três linhas. O livro tem duas mil e quarenta e oito. Eu tenho uma bicicleta.'",
      "'Meu avô mandou um oi. Ele também está no livro.",
      "Também tá morto, legalmente, desde uma terça-feira.'",
      "'Ele tá bem. Tá na cozinha. Todo mês eu pego fila no banco pra provar o contrário.'",
      "Ele põe um envelope sobre os sacos com dois dedos, como se pudesse morder.",
      "'E um homem na Quintana diz que mandaram você escrever o nome dele.'",
      "'Ele não tá bravo. Só pediu pra eu descobrir que grafia você vai usar.'",
      "A porta bate atrás dele. Ele fecha porta do jeito que bate."
    ]
  },
  "witnesses": {
    "levene": {
      "name": {
        "en": "Agustín Levene",
        "ru": "Агустин Левене",
        "es": "Agustín Levene",
        "pt": "Agustín Levene"
      },
      "intro": {
        "en": [
          "Recoleta. He answers on the first ring, as if he had been holding the receiver.",
          "'Levene. Ask in words you have seen, operator. Questions without provenance I return.'"
        ],
        "ru": [
          "Реколета. Он берёт трубку с первого гудка, будто всё это время держал её в руке.",
          "— Левене. Спрашивайте словами, которые видели, оператор.",
          "Вопросы без происхождения возвращаю."
        ],
        "es": [
          "Recoleta. Atiende al primer timbrazo, como si hubiera estado con el tubo en la mano.",
          "'Levene. Pregunte con palabras que haya visto, operador.",
          "Las preguntas sin procedencia las devuelvo.'"
        ],
        "pt": [
          "Recoleta. Atende no primeiro toque, como se já estivesse com o fone na mão.",
          "'Levene. Pergunte com palavras que o senhor já viu, operador.",
          "Pergunta sem procedência eu devolvo.'"
        ]
      },
      "fallback": [
        {
          "en": [
            "No provenance on that word. Bring me something off a sheet: a lot, a line, a form."
          ],
          "ru": [
            "У этого слова нет происхождения. Принесите что-нибудь с листа: лот, строку, форму."
          ],
          "es": [
            "Esa palabra no tiene procedencia. Tráigame algo de una hoja:",
            "un lote, una línea, un formulario."
          ],
          "pt": [
            "Sem procedência, essa palavra. Traga algo de uma folha: um lote, uma linha, um formulário."
          ]
        },
        {
          "en": [
            "Attributed to you, and I doubt it. Try the catalogue, the memo, or my shoes. People do."
          ],
          "ru": [
            "Приписывается вам, и я сомневаюсь. Попробуйте каталог, записку или мои туфли.",
            "Многие пробуют."
          ],
          "es": [
            "Atribuido a usted, y lo dudo. Pruebe con el catálogo, el memo o mis zapatos.",
            "La gente prueba."
          ],
          "pt": [
            "Atribuída ao senhor, e duvido. Tente o catálogo, o memorando ou meus sapatos. Todos tentam."
          ]
        },
        {
          "en": [
            "I do not appraise what I have not seen. Which sheet is that from? Read me the word on it."
          ],
          "ru": [
            "Я не оцениваю того, чего не видел. С какого это листа? Прочтите мне слово оттуда."
          ],
          "es": [
            "No taso lo que no vi. ¿De qué hoja sale eso? Léame la palabra que tiene."
          ],
          "pt": [
            "Não avalio o que não vi. De que folha é isso? Leia para mim a palavra."
          ]
        }
      ],
      "after_death": [
        {
          "en": [
            "The line rings in a flooded room. Nobody picks up."
          ],
          "ru": [
            "Телефон звонит в затопленной комнате. Трубку никто не берёт."
          ],
          "es": [
            "La línea suena en una pieza inundada. Nadie atiende."
          ],
          "pt": [
            "A linha toca numa sala alagada. Ninguém atende."
          ]
        },
        {
          "en": [
            "The house's recording: 'Agustín Levene regrets. Leave an estimate after the tone.'"
          ],
          "ru": [
            "Запись дома: «Агустин Левене сожалеет. Оставьте оценку после сигнала»."
          ],
          "es": [
            "La grabación de la casa: 'Agustín Levene lamenta. Deje una estimación después del tono.'"
          ],
          "pt": [
            "A gravação da casa: 'Agustín Levene lamenta. Deixe sua estimativa após o sinal.'"
          ]
        },
        {
          "en": [
            "It rings for a long time. Someone has paid the bill in advance.",
            "It will ring until they stop."
          ],
          "ru": [
            "Звонит долго. Кто-то оплатил линию вперёд. Будет звонить, пока оплата не кончится."
          ],
          "es": [
            "Suena un largo rato. Alguien pagó la cuenta por adelantado.",
            "Va a sonar hasta que paren."
          ],
          "pt": [
            "Toca por muito tempo. Alguém pagou a conta adiantado.",
            "Vai tocar até pararem."
          ]
        }
      ],
      "topics": [
        {
          "keys": [
            "martillero",
            "quintana",
            "кинтана",
            "реколета",
            "recoleta",
            "martilleros",
            "remate",
            "remates",
            "subasta",
            "subastas",
            "rematador",
            "sala",
            "salón",
            "salon",
            "patio",
            "cuadros",
            "pátio",
            "leilão",
            "leilao",
            "leilões",
            "leiloes",
            "leiloeiro"
          ],
          "text": {
            "en": [
              "A room, a courtyard, twelve catalogues. I sell paintings nobody has seen",
              "to people nobody knows. It is the last honest trade in the city:",
              "everyone knows exactly what they are not getting."
            ],
            "ru": [
              "Зал, двор, двенадцать каталогов. Я продаю картины, которых никто не видел,",
              "людям, которых никто не знает. Последнее честное ремесло в городе:",
              "каждый точно знает, чего именно он не получит."
            ],
            "es": [
              "Una sala, un patio, doce catálogos. Vendo cuadros que nadie vio",
              "a gente que nadie conoce. Es el último oficio honesto de la ciudad:",
              "todos saben exactamente lo que no se están llevando."
            ],
            "pt": [
              "Uma sala, um pátio, doze catálogos. Vendo pinturas que ninguém viu",
              "para gente que ninguém conhece. É o último ofício honesto da cidade:",
              "todo mundo sabe exatamente o que não está levando."
            ]
          }
        },
        {
          "keys": [
            "memo",
            "записка",
            "записке",
            "записку",
            "rocamora",
            "рокамора",
            "inés",
            "ines",
            "инес",
            "memorándum",
            "memorandum",
            "nota",
            "escribana",
            "escribanía",
            "escribania",
            "verbos",
            "memorando",
            "tabeliã",
            "tabelia"
          ],
          "text": {
            "en": [
              "Inés Rocamora. School of the truth. She paints only what is there and leaves out the rest.",
              "She told you I bought and sold. I did. Look at the verbs she did not use."
            ],
            "ru": [
              "Инес Рокамора. Школа правды. Пишет только то, что есть, а остальное оставляет за рамой.",
              "Она сказала, что я покупал и продавал. Так и было. Посмотрите, каких глаголов там нет."
            ],
            "es": [
              "Inés Rocamora. Escuela de la verdad. Pinta solo lo que hay y deja afuera el resto.",
              "Le dijo que compré y vendí. Es cierto. Mire los verbos que no usó."
            ],
            "pt": [
              "Inés Rocamora. Escola da verdade. Só pinta o que está lá e deixa o resto de fora.",
              "Disse ao senhor que comprei e vendi. Comprei e vendi. Repare nos verbos que ela não usou."
            ]
          }
        },
        {
          "keys": [
            "lot",
            "лот",
            "statute",
            "statutes",
            "устав",
            "устава",
            "catalogue",
            "каталог",
            "lote",
            "lotes",
            "40",
            "estatuto",
            "estatutos",
            "catálogo",
            "catalogo",
            "catálogos",
            "catalogos",
            "tomo"
          ],
          "text": {
            "en": [
              "Lot 40. I have sold it three times and it keeps coming home. They read it, you see.",
              "Take it. On approval. No, do not thank me, I have appraised your thanks."
            ],
            "ru": [
              "Лот 40. Я продавал его трижды, и он всё время возвращается. Они, видите ли, читают.",
              "Берите. На одобрение. Нет, не благодарите, вашу благодарность я уже оценил."
            ],
            "es": [
              "Lote 40. Lo vendí tres veces y siempre vuelve a casa. Es que lo leen, ¿sabe?",
              "Lléveselo. A prueba. No, no me agradezca, ya tasé su agradecimiento."
            ],
            "pt": [
              "Lote 40. Vendi três vezes e ele sempre volta para casa. Eles leem, o senhor entende.",
              "Leve. Sob aprovação. Não, não me agradeça, já avaliei o seu agradecimento."
            ]
          },
          "gives": "statute"
        },
        {
          "keys": [
            "tontine",
            "тонтина",
            "тонтину",
            "тонтины",
            "tontina",
            "tontinas",
            "instrumento",
            "artículo",
            "articulo",
            "artículos",
            "articulos",
            "artigo",
            "art"
          ],
          "text": {
            "en": [
              "An old instrument. You pay in, you outlive.",
              "As a form I admire it: one bidder left, no reserve.",
              "Then I read Article 8. I went and sat in the courtyard for a while. In my shoes."
            ],
            "ru": [
              "Старый инструмент. Платишь и переживаешь других.",
              "Как форма прекрасно: один участник, без резерва.",
              "Потом я прочитал статью 8. И посидел немного во дворе. В туфлях."
            ],
            "es": [
              "Un instrumento antiguo. Uno aporta, uno sobrevive.",
              "Como forma la admiro: un solo postor, sin base.",
              "Después leí el artículo 8. Me fui a sentar un rato al patio. Con mis zapatos."
            ],
            "pt": [
              "Um instrumento antigo. Paga-se, sobrevive-se.",
              "Como forma, admiro: um só licitante, sem preço mínimo.",
              "Depois li o Artigo 8. Fui me sentar no pátio um pouco. De sapatos."
            ]
          }
        },
        {
          "keys": [
            "zoo",
            "wrong",
            "mirror",
            "зеркало",
            "pair",
            "espejo",
            "espejos",
            "par",
            "pares",
            "pareja",
            "espelho",
            "espelhos",
            "espelhada",
            "espelhado"
          ],
          "text": {
            "en": [
              "Have you laid them side by side? The first line lets go eleven times.",
              "The last line takes eleven times.",
              "In my trade that is a matched pair, and we charge double."
            ],
            "ru": [
              "Вы клали их рядом? Первая строка отпускает одиннадцать раз.",
              "Последняя берёт одиннадцать раз. У нас это называется парная вещь, и стоит она вдвое."
            ],
            "es": [
              "¿Las puso lado a lado? La primera línea suelta once veces.",
              "La última línea toma once veces.",
              "En mi oficio eso es un par en espejo, y se cobra el doble."
            ],
            "pt": [
              "O senhor já pôs lado a lado? A primeira linha larga onze vezes.",
              "A última pega onze vezes.",
              "No meu ofício isso é um par casado, e cobramos o dobro."
            ]
          }
        },
        {
          "keys": [
            "abandon",
            "renunciation",
            "отказ",
            "отказа",
            "cané",
            "кане",
            "renuncia",
            "renuncias",
            "renunciar",
            "cane",
            "aurelio",
            "copia",
            "copias",
            "renúncia",
            "renúncias"
          ],
          "text": {
            "en": [
              "Copy eleven of eleven, from a man who died in the last century. I have catalogued",
              "less convincing things. Not from anyone so determined."
            ],
            "ru": [
              "Экземпляр одиннадцатый из одиннадцати, от человека, умершего в прошлом веке.",
              "Я каталогизировал вещи и менее убедительные. Но ни от кого столь упорного."
            ],
            "es": [
              "Copia once de once, de un hombre que murió el siglo pasado. Catalogué",
              "cosas menos convincentes. Ninguna de alguien tan empecinado."
            ],
            "pt": [
              "Cópia onze de onze, de um homem que morreu no século passado. Já cataloguei",
              "coisas menos convincentes. Nunca de alguém tão determinado."
            ]
          }
        },
        {
          "keys": [
            "acceptance",
            "принятие",
            "title",
            "receipt",
            "квитанция",
            "transfer",
            "appraisal",
            "оценка",
            "aceptación",
            "aceptacion",
            "aceptaciones",
            "título",
            "titulo",
            "títulos",
            "titulos",
            "recibo",
            "recibos",
            "transferencia",
            "transferencias",
            "tasación",
            "tasacion",
            "tasaciones",
            "formulario",
            "formularios",
            "aceite",
            "aceites",
            "aceitação",
            "aceitacao",
            "transferência",
            "avaliação",
            "avaliacao",
            "avaliações",
            "avaliacoes"
          ],
          "text": {
            "en": [
              "That wording is mine. The form is the house's. I print twelve and I lose none.",
              "Yes, I have transferred title on it. Whether there was a lot is a matter of attribution."
            ],
            "ru": [
              "Формулировка моя. Бланк дома. Печатаю двенадцать и ни одного не теряю.",
              "Да, по нему я передавал право. Был ли предмет, вопрос атрибуции."
            ],
            "es": [
              "Esa redacción es mía. El formulario es de la casa. Imprimo doce y no pierdo ninguno.",
              "Sí, transferí títulos con él. Si hubo o no lote es cuestión de atribución."
            ],
            "pt": [
              "O palavreado é meu. O formulário é da casa. Imprimo doze e não perco nenhum.",
              "Sim, já transferi título nele. Se havia lote é questão de atribuição."
            ]
          }
        },
        {
          "keys": [
            "money",
            "деньги",
            "денег",
            "consideration",
            "вознаграждение",
            "plata",
            "dinero",
            "guita",
            "contraprestación",
            "contraprestacion",
            "suma",
            "cifra",
            "cifras",
            "precio",
            "apuesta",
            "dinheiro",
            "grana",
            "contrapartida",
            "soma",
            "preço",
            "preco"
          ],
          "text": {
            "en": [
              "The consideration. The sum. The figure. The appraisal entered. I have eleven words for it",
              "and I use them in rotation. The boy thinks he will win that bet. He has a young man's ear."
            ],
            "ru": [
              "Вознаграждение. Сумма. Цифра. Указанная оценка. У меня одиннадцать слов для этого,",
              "и я чередую их. Юноша думает, что выиграет пари. У него молодой слух."
            ],
            "es": [
              "La contraprestación. La suma. La cifra. La tasación asentada. Tengo once palabras para eso",
              "y las voy rotando. El muchacho cree que va a ganar esa apuesta. Tiene oído de muchacho."
            ],
            "pt": [
              "A contrapartida. A soma. A cifra. A avaliação lançada. Tenho onze palavras para isso",
              "e as uso em rodízio. O rapaz acha que vai ganhar aquela aposta. Tem ouvido de moço."
            ]
          }
        },
        {
          "keys": [
            "shoes",
            "туфли",
            "туфлях",
            "zapatos",
            "zapato",
            "calzado",
            "31",
            "sapato",
            "sapatos"
          ],
          "text": {
            "en": [
              "Oxblood, hand-lasted, older than the courier. No qualifier: they are the thing itself.",
              "There is a flood in this city. It may have the rest of Recoleta. It may not have these."
            ],
            "ru": [
              "Цвета бычьей крови, ручная колодка, старше посыльного. Без оговорок: сама вещь.",
              "В городе потоп. Пусть забирает всю Реколету. Этих он не получит."
            ],
            "es": [
              "Sangre de buey, hechos a mano, más viejos que el cadete.",
              "Sin calificativo: son la cosa misma.",
              "Hay una inundación en esta ciudad. Puede quedarse con el resto de Recoleta. Con estos, no."
            ],
            "pt": [
              "Sangue de boi, forma feita à mão, mais velhos que o mensageiro.",
              "Sem ressalva: são a coisa em si.",
              "Há uma enchente nesta cidade. Pode levar o resto da Recoleta. Estes, não."
            ]
          }
        },
        {
          "keys": [
            "basement",
            "подвал",
            "подвала",
            "downstairs",
            "provenance",
            "происхождения",
            "происхождение",
            "sótano",
            "sotano",
            "sótanos",
            "sotanos",
            "abajo",
            "procedencia",
            "escalera",
            "escaleras",
            "porão",
            "porao",
            "porões",
            "poroes",
            "embaixo",
            "escada",
            "procedência"
          ],
          "text": {
            "en": [
              "Downstairs is for provenance. Things go down there to acquire a past.",
              "I have not set foot on those stairs in years. I keep a man for it. I kept a man.",
              "Now I keep water."
            ],
            "ru": [
              "Подвал для происхождения. Вещи спускаются туда, чтобы обзавестись прошлым.",
              "На той лестнице я не был годами. У меня для этого человек. Был человек. Теперь вода."
            ],
            "es": [
              "El sótano es para la procedencia. Las cosas bajan ahí a adquirir un pasado.",
              "Hace años que no piso esa escalera. Tengo un hombre para eso. Tenía un hombre.",
              "Ahora tengo agua."
            ],
            "pt": [
              "Lá embaixo é para a procedência. As coisas descem para adquirir um passado.",
              "Não piso naquela escada há anos. Tenho um homem para isso. Tinha um homem.",
              "Agora tenho água."
            ]
          }
        },
        {
          "keys": [
            "lalo",
            "courier",
            "посыльный",
            "посыльного",
            "funes",
            "фунес",
            "cadete",
            "cadetes",
            "muchacho",
            "pibe",
            "mensajero",
            "estimación",
            "estimacion",
            "martillo",
            "mensageiro",
            "rapaz",
            "martelo"
          ],
          "text": {
            "en": [
              "Estimate: rising. He reads tide tables for pleasure and he told me I hold a hammer wrong,",
              "as a lever. I have lost thirty years of force at the wrist. He is right. Do not tell him."
            ],
            "ru": [
              "Оценка: растёт. Читает таблицы приливов для удовольствия и сказал, что я неправильно держу",
              "молоток, как рычаг. Я тридцать лет терял силу в запястье. Он прав. Не говорите ему."
            ],
            "es": [
              "Estimación: en alza. Lee tablas de mareas por placer y me dijo que agarro mal el martillo,",
              "como palanca. Llevo treinta años perdiendo fuerza en la muñeca.",
              "Tiene razón. No se lo diga."
            ],
            "pt": [
              "Estimativa: em alta. Lê tábuas de maré por prazer e me disse que seguro o martelo errado,",
              "como alavanca. Perdi trinta anos de força no pulso. Ele tem razão. Não conte a ele."
            ]
          }
        },
        {
          "keys": [
            "operator",
            "оператор",
            "оператора",
            "contract",
            "контракт",
            "reassigned",
            "передан",
            "operador",
            "operadores",
            "operadora",
            "contrato",
            "contratos",
            "reasignado",
            "reasignada",
            "tablero",
            "rival",
            "reatribuído",
            "reatribuido",
            "quadro",
            "board"
          ],
          "text": {
            "en": [
              "You are the second operator to ask me that this week. The other pays in advance",
              "and does not laugh. No name. I did get an estimate: high."
            ],
            "ru": [
              "Вы второй оператор на этой неделе с таким вопросом. Другой платит вперёд",
              "и не смеётся. Без имени. Но оценку я составил: высокая."
            ],
            "es": [
              "Ya van dos operadores que me preguntan eso esta semana. La otra parte paga por adelantado",
              "y no se ríe. Sin nombre. Eso sí, saqué una estimación: alta."
            ],
            "pt": [
              "O senhor é o segundo operador a me perguntar isso nesta semana. Essa outra mão paga adiantado",
              "e não ri. Sem nome. Mas consegui uma estimativa: alta."
            ]
          }
        },
        {
          "keys": [
            "pencil",
            "карандаш",
            "карандашом",
            "date",
            "дата",
            "movement",
            "движение",
            "движения",
            "lápiz",
            "lapiz",
            "fecha",
            "fechas",
            "movimiento",
            "movimientos",
            "dirección",
            "direccion",
            "direcciones",
            "txlog",
            "monedas",
            "lápis",
            "lapis",
            "data",
            "datas",
            "datado",
            "movimento",
            "movimentos"
          ],
          "text": {
            "en": [
              "Dated in pencil, by a movement on an address. Elegant.",
              "Nobody can back-date a stranger's coins.",
              "So every liar in this city now tells the truth about the time. TXLOG.",
              "The oldest is at the bottom."
            ],
            "ru": [
              "Дата карандашом, по движению на адресе. Изящно. Чужие монеты задним числом не сдвинешь.",
              "Так что теперь каждый лжец в городе говорит правду хотя бы о времени. TXLOG.",
              "Самое старое внизу."
            ],
            "es": [
              "Fechado a lápiz, por un movimiento en una dirección. Elegante.",
              "Nadie puede antedatar las monedas de un desconocido.",
              "Así que todo mentiroso de esta ciudad hoy dice la verdad sobre la hora. TXLOG.",
              "Lo más viejo está abajo."
            ],
            "pt": [
              "Datado a lápis, por um movimento num endereço. Elegante.",
              "Ninguém consegue antedatar as moedas de um estranho.",
              "Assim, todo mentiroso desta cidade agora diz a verdade sobre a hora. TXLOG.",
              "O mais antigo fica embaixo."
            ]
          }
        },
        {
          "keys": [
            "ordered",
            "заказывал",
            "заказал",
            "заказчик",
            "client",
            "encargó",
            "encargo",
            "encargos",
            "encargar",
            "encargado",
            "cliente",
            "clientes",
            "mandante",
            "encomendou",
            "encomendar",
            "encomenda",
            "encomendado",
            "encomendada"
          ],
          "text": {
            "en": [
              "Ordered? I have told you what I sold. I have never once been told what it was for.",
              "That is how a hammer is kept. Nobody explains the nail."
            ],
            "ru": [
              "Заказывал? Я сказал вам, что продавал. Мне ни разу не сказали, зачем это.",
              "Так и содержат молоток. Гвоздь ему никто не объясняет."
            ],
            "es": [
              "¿Encargó? Ya le dije lo que vendí. Jamás, ni una vez, me dijeron para qué era.",
              "Así se conserva un martillo. Nadie le explica el clavo."
            ],
            "pt": [
              "Encomendou? Eu disse o que vendi. Nunca me disseram para que servia.",
              "É assim que se conserva um martelo. Ninguém explica o prego."
            ]
          }
        }
      ],
      "cite_nudge": {
        "en": [
          "Fine paper. Not my lot, and I do not appraise what is not mine.",
          "Show me something off my own block: an acceptance, a renunciation, or whatever that notary wrote about me."
        ],
        "ru": [
          "Хорошая бумага. Но это не мой лот, а чужого я не оцениваю.",
          "Покажите что-нибудь с моих торгов: принятие, отказ или то, что написала обо мне нотариус."
        ],
        "es": [
          "Fino papel. No es lote mío, y no taso lo que no es mío.",
          "Muéstreme algo de mi propio remate: una aceptación, una renuncia, o lo que esa escribana",
          "haya escrito sobre mí."
        ],
        "pt": [
          "Belo papel. Não é lote meu, e não avalio o que não é meu.",
          "Mostre algo da minha quadra: um aceite, uma renúncia, ou o que aquela tabeliã escreveu de mim."
        ]
      }
    },
    "ines": {
      "name": {
        "en": "Inés Rocamora",
        "ru": "Инес Рокамора",
        "es": "Inés Rocamora",
        "pt": "Inés Rocamora"
      },
      "intro": {
        "en": [
          "Reconquista, the eighth floor. She answers on the second ring, exactly.",
          "'I will tell you what I can attest to. You will find that is a great deal, and a limit.'",
          "'Start with what is on paper: my memo, the pumping, your fee.'"
        ],
        "ru": [
          "Реконкиста, восьмой этаж. Она отвечает ровно на втором гудке.",
          "— Я скажу вам то, что могу заверить. Вы увидите, что это много. И что это предел.",
          "«Начните с того, что есть на бумаге: моя записка, откачка, ваш гонорар»."
        ],
        "es": [
          "Reconquista, octavo piso. Atiende al segundo timbrazo, exacto.",
          "'Le diré aquello de lo que puedo dar fe. Verá que es mucho, y que es un límite.'",
          "'Empiece por lo que está en papel: mi memo, el bombeo, sus honorarios.'"
        ],
        "pt": [
          "Reconquista, oitavo andar. Atende no segundo toque, exatamente.",
          "'Direi ao senhor o que posso atestar. Verá que é muito, e é um limite.'",
          "'Comece pelo que está no papel: meu memorando, o bombeamento, seus honorários.'"
        ]
      },
      "fallback": [
        {
          "en": [
            "I can attest to what I have seen. I have not seen that.",
            "Ask about the memo, the basement, the fee."
          ],
          "ru": [
            "Я могу заверить то, что видела. Этого я не видела. Спросите про записку, подвал, гонорар."
          ],
          "es": [
            "Puedo dar fe de lo que vi. Eso no lo vi.",
            "Pregunte por el memo, el sótano, los honorarios."
          ],
          "pt": [
            "Posso atestar o que vi. Isso eu não vi.",
            "Pergunte sobre o memorando, o porão, os honorários."
          ]
        },
        {
          "en": [
            "That is not a word I can answer under oath. Give me one from a sheet."
          ],
          "ru": [
            "На это слово я не могу ответить под присягой. Дайте мне слово с листа."
          ],
          "es": [
            "Esa no es una palabra a la que pueda responder bajo juramento. Deme una de una hoja."
          ],
          "pt": [
            "Essa não é uma palavra a que eu possa responder sob juramento. Dê-me uma de uma folha."
          ]
        },
        {
          "en": [
            "You are asking me to guess. I do not guess. Put it on paper and I will read it."
          ],
          "ru": [
            "Вы просите меня гадать. Я не гадаю. Изложите на бумаге, и я прочитаю."
          ],
          "es": [
            "Me pide que adivine. No adivino. Póngalo por escrito y lo leo."
          ],
          "pt": [
            "O senhor está me pedindo que adivinhe. Não adivinho. Ponha no papel e eu leio."
          ]
        }
      ],
      "topics": [
        {
          "keys": [
            "memo",
            "записка",
            "записку",
            "записке",
            "martillero",
            "memorándum",
            "memorandum",
            "nota",
            "memorando"
          ],
          "text": {
            "en": [
              "Every sentence in it was true when I wrote it.",
              "He bought and sold. Your fee would have cleared. Read it again if you wish."
            ],
            "ru": [
              "Каждая фраза в ней была правдой, когда я её писала.",
              "Он покупал и продавал. Гонорар пришёл бы. Перечитайте, если хотите."
            ],
            "es": [
              "Cada oración era cierta cuando la escribí.",
              "Compró y vendió. Sus honorarios se habrían acreditado. Reléalo, si lo desea."
            ],
            "pt": [
              "Cada frase ali era verdadeira quando a escrevi.",
              "Ele comprava e vendia. Seus honorários teriam saído. Releia, se o senhor quiser."
            ]
          }
        },
        {
          "keys": [
            "levene",
            "левене",
            "agustín",
            "агустин",
            "agustin",
            "muerto",
            "muerte",
            "leiloeiro"
          ],
          "text": {
            "en": [
              "He buys and he sells. That is attested."
            ],
            "ru": [
              "Он покупает и продаёт. Это заверено."
            ],
            "es": [
              "Compra y vende. Eso consta."
            ],
            "pt": [
              "Ele compra e vende. Isso está atestado."
            ]
          },
          "after_found": {
            "en": [
              "He is dead. I have read the certificate, and it is accurate.",
              "I do not know who killed him."
            ],
            "ru": [
              "Он мёртв. Я читала справку, и она точна.",
              "Я не знаю, кто его убил."
            ],
            "es": [
              "Está muerto. Leí el certificado, y es exacto.",
              "No sé quién lo mató."
            ],
            "pt": [
              "Ele está morto. Li a certidão, e ela está exata.",
              "Não sei quem o matou."
            ]
          }
        },
        {
          "keys": [
            "flood",
            "basement",
            "подвал",
            "подвала",
            "water",
            "вода",
            "воды",
            "reconquista",
            "реконкиста",
            "реконкисты",
            "sudestada",
            "судестада",
            "inundación",
            "inundacion",
            "sótano",
            "sotano",
            "sótanos",
            "sotanos",
            "agua",
            "protocolo",
            "papel",
            "porão",
            "porao",
            "água",
            "enchente"
          ],
          "text": {
            "en": [
              "The basement took in water on the night of the sudestada. The paper protocol was in it.",
              "It is gone. Those are the facts I can attest to."
            ],
            "ru": [
              "В ночь судестады в подвал поступила вода. Бумажный протокол был там.",
              "Его больше нет. Вот что я могу заверить."
            ],
            "es": [
              "Al sótano le entró agua la noche de la sudestada. El protocolo en papel estaba ahí.",
              "Ya no está. Esos son los hechos de los que puedo dar fe."
            ],
            "pt": [
              "O porão recebeu água na noite da sudestada. O protocolo em papel estava nele.",
              "Já não existe. Esses são os fatos que posso atestar."
            ]
          }
        },
        {
          "keys": [
            "pumping",
            "pump",
            "откачка",
            "откачки",
            "откачку",
            "log",
            "журнал",
            "bombeo",
            "bomba",
            "bombas",
            "parte",
            "partes",
            "bombeamento",
            "bombeado",
            "registro"
          ],
          "text": {
            "en": [
              "You may see the log. It is accurate. I asked that it be kept accurately."
            ],
            "ru": [
              "Журнал можете посмотреть. Он точен. Я просила вести его точно."
            ],
            "es": [
              "Puede ver el parte. Es exacto. Pedí que se llevara con exactitud."
            ],
            "pt": [
              "O senhor pode ver o registro. Está exato. Pedi que fosse mantido com exatidão."
            ]
          },
          "gives": "pump-log"
        },
        {
          "keys": [
            "rejected",
            "отклонено",
            "отклонённая",
            "отклонённые",
            "retention",
            "rechazada",
            "rechazadas",
            "rechazado",
            "rechazados",
            "rechazo",
            "registro",
            "registros",
            "entrada",
            "entradas",
            "presentación",
            "presentacion",
            "presentaciones",
            "conservación",
            "conservacion",
            "rejeitada",
            "rejeitadas",
            "rejeitado",
            "rejeitados",
            "apresentação",
            "apresentacao",
            "apresentações",
            "apresentacoes"
          ],
          "text": {
            "en": [
              "Rejected filings are retained. All of them. That is printed, and nobody reads it.",
              "You may see the register."
            ],
            "ru": [
              "Отклонённые подачи хранятся. Все. Это напечатано, и этого никто не читает.",
              "Журнал входящих можете посмотреть."
            ],
            "es": [
              "Las presentaciones rechazadas se conservan. Todas. Eso está impreso, y nadie lo lee.",
              "Puede ver el registro."
            ],
            "pt": [
              "Apresentações rejeitadas são guardadas. Todas. Isso está impresso, e ninguém lê.",
              "O senhor pode ver o livro de entradas."
            ]
          },
          "gives": "incoming-register"
        },
        {
          "keys": [
            "lalo",
            "courier",
            "посыльный",
            "посыльного",
            "cadete",
            "funes",
            "sombrero",
            "sombreros",
            "mentira",
            "mentiras",
            "mensageiro",
            "chapéu",
            "chapeu"
          ],
          "text": {
            "en": [
              "He has put eleven questions to me designed to catch me in a lie.",
              "He asked if I liked his hat. I told him it was a hat."
            ],
            "ru": [
              "Он задал мне одиннадцать вопросов, чтобы поймать на лжи.",
              "Спросил, нравится ли мне его шляпа. Я ответила, что это шляпа."
            ],
            "es": [
              "Me ha hecho once preguntas pensadas para sorprenderme en una mentira.",
              "Me preguntó si me gustaba su sombrero. Le dije que era un sombrero."
            ],
            "pt": [
              "Ele já me fez onze perguntas feitas para me pegar numa mentira.",
              "Perguntou se eu gostava do chapéu dele. Eu disse que era um chapéu."
            ]
          }
        },
        {
          "keys": [
            "energy",
            "энергетический",
            "salar",
            "consumer",
            "потребитель",
            "energía",
            "energia",
            "consumidor",
            "consumidores",
            "torre",
            "extremo",
            "opuesto",
            "contrato",
            "extremidade",
            "oposta"
          ],
          "text": {
            "en": [
              "That wording is not ours. We do not write from the far end.",
              "I have seen one tower that does."
            ],
            "ru": [
              "Эта формулировка не наша. Мы не пишем с конца.",
              "Я видела одну башню, которая так пишет."
            ],
            "es": [
              "Esa redacción no es nuestra. No escribimos desde el extremo opuesto.",
              "Vi una sola torre que lo hace."
            ],
            "pt": [
              "Esse palavreado não é nosso. Não escrevemos a partir da extremidade oposta.",
              "Vi uma torre que escreve assim."
            ]
          }
        },
        {
          "keys": [
            "custody",
            "release",
            "выдача",
            "хранения",
            "cruz",
            "key",
            "ключ",
            "custodia",
            "liberación",
            "liberacion",
            "llave",
            "llaves",
            "clave",
            "claves",
            "perito",
            "titular",
            "custódia",
            "liberação",
            "liberacao",
            "chave",
            "chaves"
          ],
          "text": {
            "en": [
              "A release needs one thing: an expert's opinion that the holder controls the phrase on",
              "file.",
              "That is where you come in. That is where you came in."
            ],
            "ru": [
              "Для выдачи нужно одно: заключение эксперта, что владелец контролирует фразу из дела.",
              "Здесь появляетесь вы. Здесь вы и появились."
            ],
            "es": [
              "Una liberación necesita una sola cosa: el dictamen de un perito de que el titular",
              "controla la frase registrada.",
              "Ahí entra usted. Ahí entró usted."
            ],
            "pt": [
              "Uma liberação exige uma só coisa: o parecer de um perito",
              "de que o titular controla a frase em arquivo.",
              "É aí que o senhor entra. É aí que o senhor entrou."
            ]
          }
        },
        {
          "keys": [
            "fee",
            "гонорар",
            "гонорара",
            "official",
            "курсу",
            "honorarios",
            "honorario",
            "oficial",
            "cambio",
            "tarifa",
            "pago",
            "pagos",
            "recibo",
            "honorário",
            "honorários",
            "taxa",
            "pagamento"
          ],
          "text": {
            "en": [
              "It cleared. It will clear. At the official rate, on time.",
              "That I can attest to without reading."
            ],
            "ru": [
              "Пришёл. И будет приходить. По официальному курсу, в срок. Это я заверю не читая."
            ],
            "es": [
              "Se acreditó. Se va a acreditar. Al cambio oficial, en fecha.",
              "De eso puedo dar fe sin leer."
            ],
            "pt": [
              "Foram pagos. Serão pagos. Na taxa oficial, em dia.",
              "Isso posso atestar sem ler."
            ]
          }
        },
        {
          "keys": [
            "opinion",
            "заключение",
            "заключения",
            "signature",
            "подпись",
            "dictamen",
            "dictámenes",
            "dictamenes",
            "firma",
            "firmas",
            "declaración",
            "declaracion",
            "juramento",
            "jurada",
            "opinión",
            "parecer",
            "pareceres",
            "assinatura",
            "assinaturas",
            "perito"
          ],
          "text": {
            "en": [
              "An opinion is a sworn statement that a phrase was recovered from the papers of the",
              "deceased,",
              "by honest work. You have done honest work. I have watched you do it."
            ],
            "ru": [
              "Заключение есть клятва, что фраза восстановлена из бумаг покойного",
              "честным трудом. Вы трудились честно. Я за этим наблюдала."
            ],
            "es": [
              "Un dictamen es una declaración jurada de que una frase se recuperó de los papeles del",
              "difunto,",
              "con trabajo honesto. Usted hizo trabajo honesto. Yo misma vi cómo lo hacía."
            ],
            "pt": [
              "Um parecer é uma declaração juramentada de que uma frase foi recuperada",
              "dos papéis do falecido,",
              "por trabalho honesto. O senhor fez trabalho honesto. Eu o vi fazê-lo."
            ]
          }
        },
        {
          "keys": [
            "operator",
            "оператор",
            "оператора",
            "nullsec",
            "hired",
            "наняли",
            "operador",
            "operadores",
            "operadora",
            "contrató",
            "contrato",
            "contratar",
            "contrataron",
            "contrataste",
            "historia",
            "expediente",
            "contratou",
            "contratado",
            "histórico",
            "historico"
          ],
          "text": {
            "en": [
              "I engaged you because the opinions must be signed again and you have no history with this",
              "file.",
              "You asked why. That is an answer."
            ],
            "ru": [
              "Я пригласила вас, потому что заключения надо подписать заново,",
              "а вы с этим делом не связаны.",
              "Вы спросили почему. Это ответ."
            ],
            "es": [
              "Contraté sus servicios porque los dictámenes deben volver a firmarse y usted no tiene",
              "historia con este expediente.",
              "Preguntó por qué. Esa es una respuesta."
            ],
            "pt": [
              "Contratei o senhor porque os pareceres precisam ser assinados de novo",
              "e o senhor não tem histórico com este arquivo.",
              "O senhor perguntou por quê. Isso é uma resposta."
            ]
          }
        },
        {
          "keys": [
            "tontine",
            "тонтина",
            "тонтину",
            "statute",
            "устав",
            "устава",
            "tontina",
            "tontinas",
            "estatuto",
            "estatutos",
            "artículo",
            "articulo",
            "artículos",
            "articulos",
            "lot",
            "lote"
          ],
          "text": {
            "en": [
              "Yes. I have read it. I have attested documents under it. That is what a notary does."
            ],
            "ru": [
              "Да. Я его читала. Я заверяла документы по нему. Это и есть работа нотариуса."
            ],
            "es": [
              "Sí. Lo leí. Di fe de documentos bajo ese estatuto. Es lo que hace una escribana."
            ],
            "pt": [
              "Sim. Li. Já atestei documentos sob ele. É o que faz uma tabeliã."
            ]
          }
        },
        {
          "keys": [
            "correct",
            "верно",
            "правильно",
            "correcto",
            "correcta",
            "correctos",
            "correctas",
            "respuesta",
            "verdad",
            "correto",
            "correta",
            "certo",
            "verdadeira",
            "verdadeiro"
          ],
          "text": {
            "en": [
              "Was his name the correct answer for those three rows? You have asked me directly. No."
            ],
            "ru": [
              "Было ли его имя верным ответом в тех трёх строках? Вы спросили прямо. Нет."
            ],
            "es": [
              "¿Si su nombre era la respuesta correcta para esas tres filas?",
              "Me lo preguntó directamente. No."
            ],
            "pt": [
              "O nome dele era a resposta correta para aquelas três linhas?",
              "O senhor me perguntou diretamente. Não."
            ]
          }
        },
        {
          "keys": [
            "retained",
            "хранятся",
            "folders",
            "папка",
            "conservadas",
            "conservada",
            "conservados",
            "conservan",
            "conservar",
            "carpeta",
            "carpetas",
            "guardadas",
            "guardada",
            "guardados",
            "guardado",
            "guarda",
            "pasta",
            "pastas"
          ],
          "text": {
            "en": [
              "They go into the same folders as the rest.",
              "Anyone with access to the folders can read them,",
              "and carry them where they like. You should assume someone does."
            ],
            "ru": [
              "Они лежат в тех же папках, что и остальные. Кто имеет доступ к папкам, может их читать",
              "и носить куда захочет. Исходите из того, что кто-то носит."
            ],
            "es": [
              "Van a las mismas carpetas que las demás.",
              "Cualquiera con acceso a las carpetas puede leerlas",
              "y llevarlas adonde quiera. Le conviene suponer que alguien lo hace."
            ],
            "pt": [
              "Vão para as mesmas pastas que as demais.",
              "Quem tem acesso às pastas pode lê-las",
              "e levá-las aonde quiser. O senhor deve presumir que alguém o faz."
            ]
          }
        },
        {
          "keys": [
            "neighbours",
            "neighbour",
            "соседи",
            "соседей",
            "соседние",
            "соседний",
            "vecinos",
            "vecino",
            "vecina",
            "vecinas",
            "válvula",
            "valvula",
            "válvulas",
            "valvulas",
            "física",
            "fisica",
            "nivel",
            "centímetros",
            "centimetros",
            "vizinhos",
            "vizinho",
            "vizinhas",
            "vizinha",
            "nível"
          ],
          "text": {
            "en": [
              "The neighbours measured thirty centimetres. We measured two metres forty.",
              "Water finds its own level, operator. That is physics, and I can attest to physics.",
              "Whose hand was on which valve is not a sentence I will say on this telephone."
            ],
            "ru": [
              "У соседей намерили тридцать сантиметров. У нас два метра сорок.",
              "Вода сама находит свой уровень, оператор. Это физика, и физику я могу заверить.",
              "Чья рука лежала на каком шлюзе — такой фразы я по этому телефону не произнесу."
            ],
            "es": [
              "Los vecinos midieron treinta centímetros. Nosotros medimos dos metros cuarenta.",
              "El agua busca su nivel, operador. Eso es física, y de la física puedo dar fe.",
              "Qué mano estaba en qué válvula no es una oración que vaya a decir por este teléfono."
            ],
            "pt": [
              "Os vizinhos mediram trinta centímetros. Nós medimos dois metros e quarenta.",
              "A água busca o próprio nível, operador. Isso é física, e física eu posso atestar.",
              "De quem era a mão em qual válvula não é frase que direi por este telefone."
            ]
          }
        }
      ],
      "cite_nudge": {
        "en": [
          "On that sheet I will attest to nothing today.",
          "Show me what I wrote myself, or the figures from my basement, or the registry's rule on rejected filings.",
          "For the last two you will have to send the courier: SEND pump-log, SEND register."
        ],
        "ru": [
          "Об этом листе я сегодня ничего заверять не стану.",
          "Покажите то, что написала я сама, или замеры из моего подвала, или правило канцелярии об отклонённых подачах.",
          "За двумя последними придётся послать посыльного: SEND pump-log, SEND register."
        ],
        "es": [
          "Sobre esa hoja hoy no doy fe de nada.",
          "Muéstreme lo que escribí yo misma, o las cifras de mi sótano, o la regla del registro",
          "sobre las presentaciones rechazadas.",
          "Para las dos últimas tendrá que mandar al cadete. SEND pump-log, SEND register."
        ],
        "pt": [
          "Sobre essa folha não atesto nada hoje.",
          "Mostre-me o que eu mesma escrevi, ou os números do meu porão,",
          "ou a regra do registro sobre apresentações rejeitadas.",
          "Para os dois últimos, o senhor terá de mandar o mensageiro. SEND pump-log, SEND register."
        ]
      }
    },
    "abel": {
      "name": {
        "en": "Abel Funes",
        "ru": "Абель Фунес",
        "es": "Abel Funes",
        "pt": "Abel Funes"
      },
      "intro": {
        "en": [
          "Barracas, a kitchen, a kettle. The boy holds up the phone. There is a long pause.",
          "'Eh? Speak up. No, not you, the boy. You I heard. Line 2038. Deceased. What do you want?'"
        ],
        "ru": [
          "Барракас, кухня, чайник. Внук держит телефон. Долгая пауза.",
          "— А? Громче. Да не ты, малец. Тебя я слышал. Строка 2038. Покойный. Чего надо?"
        ],
        "es": [
          "Barracas, una cocina, una pava. El pibe sostiene el teléfono. Hay una pausa larga.",
          "'¿Eh? Hablá más fuerte. No, vos no, el pibe. A vos te oí.",
          "Línea 2038. Fallecido. ¿Qué querés?'"
        ],
        "pt": [
          "Barracas, uma cozinha, uma chaleira. O menino segura o telefone. Há uma longa pausa.",
          "'Hein? Fala alto. Não, você não, o menino. Você eu ouvi.",
          "Linha 2038. Falecido. O que você quer?'"
        ]
      },
      "fallback": [
        {
          "en": [
            "Eh? I'm deaf on that side. Say a name out of the book. Those I hear."
          ],
          "ru": [
            "А? С этой стороны не слышу. Скажи имя из книги. Их я слышу."
          ],
          "es": [
            "¿Eh? De ese lado estoy sordo. Decí un nombre del libro. Esos los oigo."
          ],
          "pt": [
            "Hein? Desse lado sou surdo. Diz um nome do livro. Desses eu ouço."
          ]
        },
        {
          "en": [
            "Forty years of nights and nobody asked me that. Ask about the ink. Ask about the dead.",
            "I know them."
          ],
          "ru": [
            "Сорок лет ночей, и никто такого не спрашивал. Спроси про чернила. Про мёртвых спроси.",
            "Я их знаю."
          ],
          "es": [
            "Cuarenta años de noches y nadie me preguntó eso.",
            "Preguntá por la tinta. Preguntá por los muertos.",
            "A esos los conozco."
          ],
          "pt": [
            "Quarenta anos de noites e ninguém me perguntou isso. Pergunta da tinta. Pergunta dos mortos.",
            "Esses eu conheço."
          ]
        },
        {
          "en": [
            "The kettle's on. I can't hear you over the kettle. It isn't on.",
            "Try a word off one of your sheets."
          ],
          "ru": [
            "Чайник кипит. За чайником не слышно. Он не кипит. Попробуй слово с какого-нибудь листа."
          ],
          "es": [
            "Tengo la pava puesta. No te oigo por la pava. No está puesta.",
            "Probá con una palabra de alguna de tus hojas."
          ],
          "pt": [
            "A chaleira está no fogo. Com a chaleira não te ouço. Não está no fogo.",
            "Tenta uma palavra de uma das suas folhas."
          ]
        },
        {
          "en": [
            "That's above a watchman. Below a watchman there's only the floor. Ask me about the floor."
          ],
          "ru": [
            "Это выше сторожа. Ниже сторожа только пол. Спроси про пол."
          ],
          "es": [
            "Eso le queda grande a un sereno. Debajo de un sereno está el piso. Preguntame por el piso."
          ],
          "pt": [
            "Isso é acima de um vigia. Abaixo de um vigia só tem o chão. Pergunta do chão."
          ]
        }
      ],
      "topics": [
        {
          "keys": [
            "abel",
            "funes",
            "фунес",
            "wrong",
            "2038",
            "watchman",
            "сторож",
            "сторожа",
            "sereno",
            "serenos",
            "vigilante",
            "línea",
            "linea",
            "errado",
            "vigia",
            "noturno"
          ],
          "text": {
            "en": [
              "Line 2038. The word is wrong. Go on. The boy laughed at six and he hasn't stopped.",
              "Put last in a phrase to make somebody else's sum come out. Story of a night watchman."
            ],
            "ru": [
              "Строка 2038. Слово wrong, «неверно». Смейся. Малец смеётся с шести лет.",
              "Поставили в конец чужой фразы, чтобы сошлась чужая сумма. Вся жизнь ночного сторожа."
            ],
            "es": [
              "Línea 2038. La palabra es wrong: equivocado. Dale, reíte.",
              "El pibe se ríe desde los seis años.",
              "Puesto último en una frase para que le cierre la cuenta a otro. Historia de un sereno."
            ],
            "pt": [
              "Linha 2038. A palavra é wrong. Errado. Pode rir. O menino riu aos seis anos e não parou mais.",
              "Posto por último numa frase pra fechar a conta dos outros. História de vigia noturno."
            ]
          }
        },
        {
          "keys": [
            "dead",
            "мёртв",
            "мёртвых",
            "покойный",
            "certificate",
            "справка",
            "справку",
            "alive",
            "живым",
            "bank",
            "банк",
            "банке",
            "muerto",
            "muertos",
            "muerta",
            "fallecido",
            "difunto",
            "certificado",
            "certificados",
            "vivo",
            "vivos",
            "banco",
            "bancos",
            "gas",
            "boleta",
            "martes",
            "morto",
            "mortos",
            "morta",
            "morte",
            "falecido",
            "certidão",
            "certidao",
            "viva",
            "gás"
          ],
          "text": {
            "en": [
              "I've been dead since a Tuesday.",
              "I heard it from the gas company: condolences and a final bill.",
              "I paid it. Nobody's going to say I died owing.",
              "The boy queues at the bank with my fe de vida.",
              "My signature keeps not matching. Terrible thing, age."
            ],
            "ru": [
              "Я мёртв с одного вторника. Узнал от газовой компании: соболезнования и последний счёт.",
              "Оплатил. Чтобы никто не сказал, что я умер должником.",
              "Малец стоит в банке с моей fe de vida.",
              "Подпись всё не сходится. Ужасная вещь возраст."
            ],
            "es": [
              "Estoy muerto desde un martes.",
              "Me enteré por la compañía del gas: condolencias y una última boleta.",
              "La pagué. Nadie va a decir que me morí debiendo.",
              "El pibe hace la cola del banco con mi fe de vida.",
              "La firma no me coincide nunca. Terrible, la edad."
            ],
            "pt": [
              "Estou morto desde uma terça.",
              "Soube pela companhia de gás: condolências e uma conta final.",
              "Paguei. Ninguém vai dizer que morri devendo.",
              "O menino pega fila no banco com a minha fe de vida.",
              "Minha assinatura nunca bate. Coisa terrível, a idade."
            ]
          }
        },
        {
          "keys": [
            "ink",
            "чернила",
            "чернил",
            "night",
            "ночь",
            "ночью",
            "carbon",
            "копирка",
            "копирку",
            "midnight",
            "tinta",
            "tintas",
            "noche",
            "noches",
            "carbónico",
            "carbonico",
            "carbónicos",
            "carbonicos",
            "carbónica",
            "carbonica",
            "medianoche",
            "posavasos",
            "128",
            "noite",
            "carbono",
            "cópia",
            "copia",
            "meia-noite",
            "meianoite"
          ],
          "text": {
            "en": [
              "The night the last line went in? I was asleep. It's in my report. I wrote it in advance.",
              "There's a carbon of that page somewhere. It makes a good coaster. Have the boy bring it."
            ],
            "ru": [
              "В ночь, когда вписали последнюю строку? Я спал. Так в рапорте. Рапорт я написал заранее.",
              "Где-то есть копирка той страницы. Хорошая подставка под чашку. Пусть малец принесёт."
            ],
            "es": [
              "¿La noche que entró la última línea? Yo dormía. Está en mi parte. Lo escribí antes.",
              "Hay un carbónico de esa página por ahí. Sirve de posavasos. Mandá al pibe."
            ],
            "pt": [
              "A noite em que entrou a última linha? Eu estava dormindo.",
              "Está no meu relatório. Escrevi adiantado.",
              "Tem um carbono dessa página em algum lugar. Dá um bom porta-copo. Manda o menino buscar."
            ]
          },
          "gives": "page-128"
        },
        {
          "keys": [
            "zulema",
            "roth",
            "сулема",
            "рот",
            "zoo",
            "2048",
            "128:16",
            "last",
            "последний",
            "последняя",
            "última",
            "ultima",
            "último",
            "ultimo",
            "dama",
            "final",
            "sócia",
            "socia"
          ],
          "text": {
            "en": [
              "A whole port's worth of names and it ends on one line, like a tune somebody cut short.",
              "She's in the book. Three weeks before the end, it says, and I don't argue with a book.",
              "I was on the door. That is all a watchman knows about a lady. Ask me about the ink."
            ],
            "ru": [
              "Имена целого порта, а кончается всё одной строкой, как песня, которую оборвали.",
              "Она в книге. За три недели до конца, там написано, а с книгой я не спорю.",
              "Я был на двери. Больше сторож о даме не знает. Спроси про чернила."
            ],
            "es": [
              "Todo un puerto de nombres y termina en una línea, como un tango que alguien cortó.",
              "Ella está en el libro. Tres semanas antes del final, dice, y yo con un libro no discuto.",
              "Yo estaba en la puerta. Es todo lo que sabe un sereno de una dama.",
              "Preguntame por la tinta."
            ],
            "pt": [
              "Um porto inteiro de nomes e termina em uma linha, como música que alguém cortou.",
              "Ela está no livro. Três semanas antes do fim, diz lá, e eu não discuto com livro.",
              "Eu estava na porta. É tudo que um vigia sabe de uma dama. Pergunta da tinta."
            ]
          }
        },
        {
          "keys": [
            "héctor",
            "hector",
            "эктор",
            "bentancur",
            "бентанкур",
            "thank",
            "1791",
            "treasurer",
            "казначей",
            "gracias",
            "tesorero",
            "electricidad",
            "luz",
            "obrigado",
            "tesoureiro",
            "eletricidade"
          ],
          "text": {
            "en": [
              "Héctor kept the Caja's books and I only ever saw one man balance them. His word's thank.",
              "Nobody did. They said plenty about him afterwards, mostly on paper.",
              "He signed for electricity? With what? He read by the light on the stairs. My light."
            ],
            "ru": [
              "Эктор вёл книги Caja, и я видел только одного человека, у которого они сходились.",
              "Его слово thank.",
              "Спасибо никто не сказал. Потом про него много чего говорили, в основном на бумаге.",
              "Он подписался на электричество? Чем? Он читал при свете с лестницы. При моём свете."
            ],
            "es": [
              "Héctor llevaba los libros de la Caja, y es el único que vi hacerlos cerrar.",
              "Su palabra es thank.",
              "Gracias. Nadie se las dio. Después dijeron bastante de él, casi todo en papel.",
              "¿Firmó por electricidad? ¿Con qué? Leía con la luz de la escalera. Mi luz."
            ],
            "pt": [
              "Héctor cuidava dos livros da Caja, e só vi um homem fechar aquelas contas.",
              "A palavra dele é thank.",
              "Obrigado, ninguém disse. Depois falaram bastante dele, quase sempre no papel.",
              "Ele assinou por eletricidade? Com o quê? Lia com a luz da escada. A minha luz."
            ]
          }
        },
        {
          "keys": [
            "truco",
            "труко",
            "ramiro",
            "olmos",
            "ольмос",
            "ольмоса",
            "515",
            "medic",
            "фельдшер",
            "doctor",
            "médico",
            "medico",
            "postal",
            "cartas",
            "doutor",
            "baralho",
            "cartão",
            "cartao"
          ],
          "text": {
            "en": [
              "Half the book owes me at truco, and it's a better register than theirs.",
              "A man who still owes you and still argues is alive, whatever the stamp says.",
              "Ramiro owes me a game. Last winter a card came with no return address, a losing hand",
              "drawn on it. Dead men don't lose at cards, they just stop. Don't go looking. The boy went."
            ],
            "ru": [
              "Полкниги должны мне в труко, и этот реестр получше их реестра.",
              "Кто ещё должен и ещё спорит, тот жив, что бы там ни было на печати.",
              "Рамиро должен мне партию. Прошлой зимой пришла открытка без обратного адреса,",
              "на ней проигрышный расклад. Мёртвые в карты не проигрывают, они просто перестают.",
              "Не ищи. Малец искал."
            ],
            "es": [
              "Medio libro me debe al truco, y es mejor registro que el de ellos.",
              "Uno que todavía te debe y todavía discute está vivo, diga lo que diga el sello.",
              "Ramiro me debe una partida.",
              "El invierno pasado llegó una postal sin remitente, con una mano",
              "perdedora dibujada. Los muertos no pierden a las cartas, nomás dejan de jugar.",
              "No lo busques. El pibe fue."
            ],
            "pt": [
              "Meio livro me deve no truco, e é um registro melhor que o deles.",
              "Homem que ainda deve e ainda discute está vivo, diga o carimbo o que disser.",
              "Ramiro me deve uma partida. No inverno passado chegou um cartão sem remetente,",
              "com uma mão perdedora desenhada. Morto não perde no baralho, só para.",
              "Não vá procurar. O menino foi."
            ]
          }
        },
        {
          "keys": [
            "delia",
            "arce",
            "арсе",
            "делия",
            "churn",
            "327",
            "luggage",
            "камера",
            "камеры",
            "retiro",
            "ретиро",
            "maquinaria",
            "guardaequipajes",
            "equipaje",
            "llave",
            "llaves",
            "estación",
            "estacion",
            "moagem",
            "guarda-volumes",
            "volumes",
            "chave",
            "chaves"
          ],
          "text": {
            "en": [
              "Delia kept other people's keys at the station for forty years.",
              "She'd no sooner release one than eat it. Whoever signed that sheet never met her."
            ],
            "ru": [
              "Делия сорок лет хранила на вокзале чужие ключи.",
              "Выдать чужой? Скорее съела бы. Кто подписал этот лист, её не видел."
            ],
            "es": [
              "Delia cuidó llaves ajenas en la estación durante cuarenta años.",
              "Antes que liberar una se la comía. El que firmó esa hoja no la conoció nunca."
            ],
            "pt": [
              "Delia guardou chaves dos outros na estação por quarenta anos.",
              "Preferia comer uma a liberar. Quem assinou aquela folha nunca conheceu a Delia."
            ]
          }
        },
        {
          "keys": [
            "statute",
            "устав",
            "устава",
            "tontine",
            "тонтина",
            "тонтину",
            "caja",
            "estatuto",
            "estatutos",
            "tontina",
            "tontinas",
            "chiste",
            "rosa",
            "lamas",
            "piada"
          ],
          "text": {
            "en": [
              "I read it when I signed it. All of it. Night watchman, we had the time.",
              "We thought it was funny. You outlive Rosa Lamas, you get her share of nothing.",
              "It was a joke you paid into every month. It was a good joke."
            ],
            "ru": [
              "Я читал его, когда подписывал. Весь. Ночной сторож, времени хватало.",
              "Нам было смешно. Переживёшь Розу Ламас и получишь её долю ничего.",
              "Шутка, в которую ты платил каждый месяц. Хорошая была шутка."
            ],
            "es": [
              "Lo leí cuando lo firmé. Entero. Sereno: teníamos tiempo.",
              "Nos parecía gracioso. Sobrevivís a Rosa Lamas, te llevás su parte de nada.",
              "Era un chiste que pagabas todos los meses. Era un buen chiste."
            ],
            "pt": [
              "Li quando assinei. Tudo. Vigia noturno, a gente tinha tempo.",
              "A gente achava graça. Você sobrevive a Rosa Lamas, fica com a parte dela de coisa nenhuma.",
              "Era uma piada que você pagava todo mês. Era uma boa piada."
            ]
          }
        },
        {
          "keys": [
            "lalo",
            "boy",
            "малец",
            "внук",
            "courier",
            "посыльный",
            "pibe",
            "nieto",
            "cadete",
            "hidráulica",
            "hidraulica",
            "pava",
            "menino",
            "neto",
            "mensageiro",
            "chaleira"
          ],
          "text": {
            "en": [
              "He failed hydraulics twice and he corrects my kettle. He's right about the kettle.",
              "Tell him and I'll deny it. I'm dead. They can't call me."
            ],
            "ru": [
              "Дважды завалил гидравлику и поправляет мой чайник. Про чайник он прав.",
              "Скажешь ему, я откажусь. Я мёртв. Меня не вызовут."
            ],
            "es": [
              "Bochó hidráulica dos veces y me corrige la pava. Sobre la pava tiene razón.",
              "Decile y lo niego. Estoy muerto. No me pueden citar."
            ],
            "pt": [
              "Reprovou duas vezes em hidráulica e corrige a minha chaleira. Ele tem razão sobre a chaleira.",
              "Conta pra ele e eu nego. Estou morto. Não me intimam."
            ]
          }
        },
        {
          "keys": [
            "levene",
            "левене",
            "auctioneer",
            "аукционист",
            "аукциониста",
            "agustín",
            "agustin",
            "martillero",
            "rematador",
            "botella",
            "silla",
            "leiloeiro",
            "cadeira",
            "garrafa"
          ],
          "text": {
            "en": [
              "The auctioneer came when I died. Only one who did. Brought a bottle and priced my chair.",
              "The chair's a good chair. He said so. Attributed to a chair, he said."
            ],
            "ru": [
              "Аукционист пришёл, когда я умер. Единственный. Принёс бутылку и оценил мой стул.",
              "Стул хороший. Он так и сказал. Приписывается стулу, сказал."
            ],
            "es": [
              "El martillero vino cuando me morí. El único.",
              "Trajo una botella y le puso precio a mi silla.",
              "La silla es buena silla. Lo dijo él. Atribuida a una silla, dijo."
            ],
            "pt": [
              "O leiloeiro veio quando eu morri. O único que veio. Trouxe uma garrafa e avaliou minha cadeira.",
              "É uma boa cadeira. Ele disse. Atribuída a uma cadeira, disse."
            ]
          },
          "after_found": {
            "en": [
              "He came when I died. There was no funeral. He came anyway, with a bottle.",
              "There'll be one for him. I'll see to it. Dead men have the time."
            ],
            "ru": [
              "Он пришёл, когда я умер. Похорон не было. Всё равно пришёл, с бутылкой.",
              "У него похороны будут. Я прослежу. У мёртвых есть время."
            ],
            "es": [
              "Vino cuando me morí. No hubo velorio. Vino igual, con una botella.",
              "Para él va a haber uno. Yo me ocupo. Los muertos tenemos tiempo."
            ],
            "pt": [
              "Ele veio quando eu morri. Não teve enterro. Veio assim mesmo, com uma garrafa.",
              "Pra ele vai ter. Eu cuido disso. Morto tem tempo."
            ]
          }
        },
        {
          "keys": [
            "pump",
            "pumping",
            "откачка",
            "откачки",
            "neighbours",
            "соседи",
            "соседей",
            "water",
            "вода",
            "bomba",
            "bombas",
            "bombeo",
            "vecinos",
            "vecino",
            "agua",
            "sótano",
            "sotano",
            "sótanos",
            "sotanos",
            "misa",
            "inundación",
            "inundacion",
            "bombeamento",
            "vizinhos",
            "vizinho",
            "água",
            "enchente",
            "porão",
            "porao"
          ],
          "text": {
            "en": [
              "Forty years I watched water in this port. It comes up a street all together,",
              "every cellar in the same hour, like people to a Mass. Ask the boy. He's failed the exam."
            ],
            "ru": [
              "Сорок лет я смотрел на воду в этом порту. По улице она поднимается вся разом,",
              "каждый подвал в один час, как люди к мессе. Спроси мальца. Он экзамен заваливал."
            ],
            "es": [
              "Cuarenta años miré el agua en este puerto. Sube por una calle toda junta,",
              "todos los sótanos a la misma hora, como la gente a misa.",
              "Preguntale al pibe. Bochó el examen."
            ],
            "pt": [
              "Quarenta anos vigiei água neste porto. Ela sobe uma rua toda de uma vez,",
              "todo porão na mesma hora, como gente indo à missa. Pergunta pro menino. Ele reprovou no exame."
            ]
          }
        },
        {
          "keys": [
            "abandon",
            "aurelio",
            "cané",
            "кане",
            "аурелио",
            "renunciation",
            "отказ",
            "cane",
            "renuncia",
            "renuncias",
            "renunciar",
            "tranvía",
            "tranvia",
            "renúncia"
          ],
          "text": {
            "en": [
              "Aurelio Cané, dead in ninety-eight, and still renouncing.",
              "He never gave up a seat on a tram",
              "while he was alive. Eleven times, is it? He'd have made them ask twelve."
            ],
            "ru": [
              "Аурелио Кане, умер в девяносто восьмом и всё отказывается. При жизни место в трамвае",
              "не уступал. Одиннадцать раз, говоришь? Он заставил бы просить двенадцать."
            ],
            "es": [
              "Aurelio Cané, muerto en el noventa y ocho, y sigue renunciando.",
              "No cedió un asiento en el tranvía",
              "en toda su vida. ¿Once veces, es? Les habría hecho pedírselo doce."
            ],
            "pt": [
              "Aurelio Cané, morto em noventa e oito, e ainda renunciando.",
              "Nunca cedeu lugar no bonde",
              "enquanto vivo. Onze vezes, é? Ia fazer pedirem doze."
            ]
          }
        },
        {
          "keys": [
            "lamp",
            "лампа",
            "лампу",
            "lámpara",
            "lampara",
            "lámparas",
            "lamparas",
            "secante",
            "estufa",
            "quién",
            "quien",
            "lâmpada",
            "lampada",
            "luminária",
            "luminaria",
            "abajur"
          ],
          "text": {
            "en": [
              "One lamp. One chair pulled up. A blotter that went in the stove next morning.",
              "I name hours. I don't name people. Ask me who and you'll find I've gone deaf."
            ],
            "ru": [
              "Одна лампа. Один придвинутый стул. Промокашка, которая утром ушла в печку.",
              "Я называю часы. Людей не называю. Спросишь кто, и окажется, что я оглох."
            ],
            "es": [
              "Una lámpara. Una silla arrimada. Un secante que a la mañana siguiente fue a la estufa.",
              "Yo digo horas. No digo personas. Preguntame quién y vas a ver cómo me quedo sordo."
            ],
            "pt": [
              "Uma lâmpada. Uma cadeira puxada. Um mata-borrão que foi pro fogão na manhã seguinte.",
              "Eu dou horas. Não dou gente. Pergunta quem e vai ver que fiquei surdo."
            ]
          }
        },
        {
          "keys": [
            "signature",
            "подпись",
            "hand",
            "почерк",
            "fe",
            "firma",
            "firmas",
            "letra",
            "firmar",
            "assinatura",
            "assinaturas",
            "fe de vida",
            "vida"
          ],
          "text": {
            "en": [
              "It's a good signature. I've had it sixty years. The bank's seen it a hundred times.",
              "You've read Article 8. You work it out. And you say nothing in front of the boy."
            ],
            "ru": [
              "Хорошая подпись. Шестьдесят лет у меня. Банк видел её раз сто.",
              "Статью 8 ты читал. Сам сообразишь. И при мальце ни слова."
            ],
            "es": [
              "Es una buena firma. La tengo hace sesenta años. El banco la vio cien veces.",
              "Leíste el artículo 8. Sacá la cuenta. Y delante del pibe, ni una palabra."
            ],
            "pt": [
              "É uma boa assinatura. Tenho faz sessenta anos. O banco já viu cem vezes.",
              "Você leu o Artigo 8. Faz a conta. E não fala nada na frente do menino."
            ]
          }
        }
      ],
      "cite_nudge": {
        "en": [
          "I am a night watchman, not a notary. That one means nothing to me.",
          "Show me something about that night, about the articles, or about a man the papers say is dead."
        ],
        "ru": [
          "Я ночной сторож, а не нотариус. Мне это ни о чём не говорит.",
          "Покажи что-нибудь про ту ночь, про статьи устава или про человека, которого бумаги считают покойником."
        ],
        "es": [
          "Soy sereno, no escribano. Eso a mí no me dice nada.",
          "Mostrame algo de esa noche, de los artículos,",
          "o de un hombre que según los papeles está muerto."
        ],
        "pt": [
          "Sou vigia noturno, não tabelião. Isso não me diz nada.",
          "Mostra alguma coisa daquela noite, dos artigos, ou de um homem que os papéis dizem que morreu."
        ]
      }
    },
    "lalo": {
      "name": {
        "en": "Lalo Funes",
        "ru": "Лало Фунес",
        "es": "Lalo Funes",
        "pt": "Lalo Funes"
      },
      "intro": {
        "en": [
          "He is on the stairs, or in the doorway, or on the phone from under an awning.",
          "'Ask. I carry paper, I don't read it. That's a lie, I read all of it, it's a long way.'"
        ],
        "ru": [
          "Он на лестнице, или в дверях, или звонит из-под какого-то навеса.",
          "— Спрашивай. Я бумагу ношу, а не читаю. Вру, читаю всё, дорога длинная."
        ],
        "es": [
          "Está en la escalera, o en la puerta, o en el teléfono, abajo de un toldo.",
          "'Preguntá. Yo llevo papeles, no los leo. Mentira, los leo todos, es un viaje largo.'"
        ],
        "pt": [
          "Ele está na escada, ou na porta, ou no telefone, debaixo de um toldo.",
          "'Pergunta. Eu carrego papel, não leio. Mentira, leio tudo, o caminho é longo.'"
        ]
      },
      "fallback": [
        {
          "en": [
            "Not on any sheet I've carried. Give me a word off a sheet,",
            "or SEND me somewhere and I'll find one."
          ],
          "ru": [
            "Ни на одном листе такого не вёз. Дай слово с листа, или SEND куда-нибудь, и я найду."
          ],
          "es": [
            "En ninguna hoja de las que traje. Dame una palabra de una hoja,",
            "o SEND a algún lado y te encuentro una."
          ],
          "pt": [
            "Isso não tá em nenhuma folha que eu trouxe. Me dá uma palavra de uma folha,",
            "ou manda um SEND que eu acho uma."
          ]
        },
        {
          "en": [
            "You want my grandfather for that, and he'll pretend not to hear. ASK abel. Shout."
          ],
          "ru": [
            "С этим к деду, а он сделает вид, что не слышит. ASK abel. Громко."
          ],
          "es": [
            "Para eso querés a mi abuelo, y se va a hacer el sordo. ASK abel. Gritá."
          ],
          "pt": [
            "Isso é com o meu avô, e ele vai fingir que não ouviu. ASK abel. Grita."
          ]
        },
        {
          "en": [
            "No idea. I failed hydraulics twice, so weigh that. Ask me a thing with a name on it."
          ],
          "ru": [
            "Без понятия. Я дважды завалил гидравлику, учти. Спроси про то, у чего есть имя."
          ],
          "es": [
            "Ni idea. Boché hidráulica dos veces, así que imaginate. Preguntame algo que tenga nombre."
          ],
          "pt": [
            "Nem ideia. Reprovei duas vezes em hidráulica, leva isso em conta. Pergunta algo com nome."
          ]
        }
      ],
      "topics": [
        {
          "keys": [
            "lalo",
            "funes",
            "фунес",
            "courier",
            "посыльный",
            "hydraulics",
            "гидравлика",
            "гидравлику",
            "cadete",
            "mensajero",
            "hidráulica",
            "hidraulica",
            "bici",
            "bicicleta",
            "mensageiro"
          ],
          "text": {
            "en": [
              "Twenty-two. Third year of hydraulics, second attempt. In a flood, which my professors",
              "call a teachable moment and my bicycle calls something else."
            ],
            "ru": [
              "Двадцать два. Третий курс, гидравлика, вторая попытка. Во время потопа, который профессора",
              "называют наглядным материалом, а мой велосипед называет иначе."
            ],
            "es": [
              "Veintidós. Tercer año de hidráulica, segundo intento. En plena inundación, que mis profes",
              "llaman una oportunidad de aprendizaje y mi bici llama de otra manera."
            ],
            "pt": [
              "Vinte e dois. Terceiro ano de hidráulica, segunda tentativa.",
              "Numa enchente, que meus professores",
              "chamam de oportunidade pedagógica e minha bicicleta chama de outra coisa."
            ]
          }
        },
        {
          "keys": [
            "abel",
            "grandfather",
            "дед",
            "деда",
            "дедушка",
            "kitchen",
            "кухне",
            "fe",
            "bank",
            "банке",
            "abuelo",
            "cocina",
            "vida",
            "banco",
            "cola",
            "avô",
            "avo",
            "vovô",
            "vovo",
            "cozinha",
            "fe de vida",
            "assinatura"
          ],
          "text": {
            "en": [
              "They certified him years ago. Since then, every month, a fe de vida:",
              "he signs that he's alive,",
              "I queue, the bank says the signature doesn't match. He signs like a man being chased.",
              "I've told him to practise. He says he's too old to learn his own name."
            ],
            "ru": [
              "Его удостоверили ещё когда. С тех пор каждый месяц fe de vida: он подписывает, что жив,",
              "я стою в очереди, банк говорит, что подпись не сходится.",
              "Подписывается, будто за ним гонятся.",
              "Говорю ему: потренируйся. Он говорит, что поздно учить собственное имя."
            ],
            "es": [
              "Lo certificaron hace años. Desde entonces, todos los meses, una fe de vida:",
              "él firma que está vivo,",
              "yo hago la cola, el banco dice que la firma no coincide. Firma como alguien al que corren.",
              "Le dije que practique. Dice que está muy viejo para aprender su propio nombre."
            ],
            "pt": [
              "Certificaram ele faz anos. Desde então, todo mês, uma fe de vida:",
              "ele assina que tá vivo,",
              "eu pego fila, o banco diz que a assinatura não confere.",
              "Ele assina feito quem tá sendo perseguido.",
              "Falei pra ele treinar. Ele diz que tá velho demais pra aprender o próprio nome."
            ]
          }
        },
        {
          "keys": [
            "levene",
            "левене",
            "shoes",
            "туфли",
            "quintana",
            "кинтана",
            "auctioneer",
            "аукционист",
            "bet",
            "пари",
            "zapatos",
            "zapato",
            "martillero",
            "rematador",
            "apuesta",
            "estimación",
            "estimacion",
            "sánguche",
            "sanguche",
            "sándwich",
            "sandwich",
            "agustín",
            "agustin",
            "sapato",
            "sapatos",
            "leiloeiro",
            "aposta",
            "apostas",
            "sanduíche",
            "sanduiche"
          ],
          "text": {
            "en": [
              "He appraised me at nine. Then twelve. He won't say the word. I've tried everything.",
              "I asked what a sandwich costs. He said, 'What a sandwich is transferred at.'",
              "He's a good man.",
              "Don't tell him. He'd want it attributed."
            ],
            "ru": [
              "Оценил меня в девять. Потом в двенадцать. Слово не говорит. Я всё перепробовал.",
              "Спросил, сколько стоит сэндвич. Он: «По какой оценке переходит сэндвич». Он хороший.",
              "Не говори ему. Потребует атрибуцию."
            ],
            "es": [
              "Me tasó en nueve. Después en doce. La palabra no la dice. Probé de todo.",
              "Le pregunté cuánto sale un sánguche. Me dijo: 'A cuánto se transfiere un sánguche.'",
              "Es un buen tipo.",
              "No le digas. Lo querría atribuido."
            ],
            "pt": [
              "Me avaliou em nove. Depois doze. Não fala a palavra. Já tentei de tudo.",
              "Perguntei quanto custa um sanduíche. Ele disse: 'Por quanto um sanduíche é transferido.'",
              "É gente boa.",
              "Não conta pra ele. Ia querer atribuição."
            ]
          },
          "after_found": {
            "en": [
              "Twelve. That was the last one I saw. I thought I'd get to fifteen by Easter.",
              "Ask me something else."
            ],
            "ru": [
              "Двенадцать. Это последняя, что я видел. Думал, к Пасхе будет пятнадцать.",
              "Спроси что-нибудь другое."
            ],
            "es": [
              "Doce. Esa fue la última que vi. Pensé que para Pascuas llegaba a quince.",
              "Preguntame otra cosa."
            ],
            "pt": [
              "Doze. Foi a última que vi. Achei que chegava a quinze até a Páscoa.",
              "Pergunta outra coisa."
            ]
          }
        },
        {
          "keys": [
            "ines",
            "inés",
            "инес",
            "rocamora",
            "рокамора",
            "lie",
            "hat",
            "шляпа",
            "escribana",
            "mentira",
            "mentiras",
            "sombrero",
            "chapéu",
            "chapeu"
          ],
          "text": {
            "en": [
              "I keep a tally of the lies I've caught her in. Eleven questions so far.",
              "It's still zero. I asked if it was raining. She said, 'It was when I last looked.'"
            ],
            "ru": [
              "Я веду счёт, на скольких враках её поймал. Пока одиннадцать вопросов.",
              "Счёт всё ещё ноль. Спросил, идёт ли дождь. Она: «Шёл, когда я смотрела»."
            ],
            "es": [
              "Llevo la cuenta de las mentiras que le agarré. Once preguntas hasta ahora.",
              "Sigue en cero. Le pregunté si llovía. Me dijo: 'Llovía la última vez que miré.'"
            ],
            "pt": [
              "Mantenho a conta das mentiras que peguei ela contando. Onze perguntas até agora.",
              "Segue zero. Perguntei se tava chovendo. Ela disse: 'Estava, quando olhei pela última vez.'"
            ]
          }
        },
        {
          "keys": [
            "pencil",
            "карандаш",
            "карандашом",
            "date",
            "дата",
            "txlog",
            "year",
            "год",
            "native",
            "legacy",
            "lápiz",
            "lapiz",
            "fecha",
            "fechas",
            "año",
            "ano",
            "años",
            "anos",
            "nested",
            "dirección",
            "direccion",
            "lápis",
            "lapis",
            "data",
            "datas"
          ],
          "text": {
            "en": [
              "The date's not on the paper. That's the whole trick.",
              "TXLOG <address> ALL, oldest at the bottom.",
              "Whoever writes these tells the time by strangers. I do the same with buses."
            ],
            "ru": [
              "Даты на бумаге нет. В этом весь приём. TXLOG <адрес> ALL, самое старое внизу.",
              "Кто это пишет, узнаёт время по чужим людям. Я так же, по автобусам."
            ],
            "es": [
              "La fecha no está en el papel. Ahí está toda la gracia.",
              "TXLOG <dirección> ALL, lo más viejo abajo.",
              "El que escribe esto saca la hora de los desconocidos. Yo hago lo mismo con los bondis."
            ],
            "pt": [
              "A data não tá no papel. Esse é o truque todo.",
              "TXLOG <endereço> ALL, o mais antigo embaixo.",
              "Quem escreve isso vê as horas pelos estranhos. Eu faço igual, com ônibus."
            ]
          }
        },
        {
          "keys": [
            "pump",
            "pumping",
            "откачка",
            "откачки",
            "откачку",
            "log",
            "журнал",
            "neighbours",
            "соседи",
            "basement",
            "подвал",
            "bomba",
            "bombas",
            "bombeo",
            "parte",
            "vecinos",
            "vecino",
            "sótano",
            "sotano",
            "sótanos",
            "sotanos",
            "medias",
            "bombeamento",
            "registro",
            "vizinhos",
            "vizinho",
            "porão",
            "porao",
            "meia",
            "meias"
          ],
          "text": {
            "en": [
              "I stood in the basement next door. In socks. Dry socks.",
              "Two buildings, one street, one night.",
              "I've failed this exam twice, so I'm not saying anything.",
              "I'm just saying the socks were dry."
            ],
            "ru": [
              "Я стоял в подвале соседнего дома. В носках. В сухих носках.",
              "Два дома, одна улица, одна ночь.",
              "Я этот экзамен дважды завалил, так что я ничего не говорю.",
              "Я только говорю, что носки сухие."
            ],
            "es": [
              "Me paré en el sótano de al lado. En medias. Medias secas.",
              "Dos edificios, una calle, una noche.",
              "Este examen lo boché dos veces, así que no digo nada.",
              "Digo nomás que las medias estaban secas."
            ],
            "pt": [
              "Fiquei no porão do lado. De meia. Meia seca.",
              "Dois prédios, uma rua, uma noite.",
              "Já reprovei duas vezes nessa matéria, então não tô dizendo nada.",
              "Só tô dizendo que as meias tavam secas."
            ]
          }
        },
        {
          "keys": [
            "rival",
            "operator",
            "оператор",
            "оператора",
            "contract",
            "контракт",
            "reassigned",
            "передан",
            "board",
            "доска",
            "доски",
            "operador",
            "operadores",
            "operadora",
            "contrato",
            "contratos",
            "reasignado",
            "tablero",
            "propina",
            "reatribuído",
            "reatribuido",
            "quadro"
          ],
          "text": {
            "en": [
              "Somebody's working your board. Picks up before you've opened it, no favours, no chat.",
              "I've carried for them once. They tipped exactly. They asked what you were like.",
              "I said wet."
            ],
            "ru": [
              "Кто-то работает по твоей доске. Берёт раньше, чем ты откроешь, без долгов, без разговоров.",
              "Один раз я им возил. Чаевые ровно по тарифу. Спросили, какой ты. Я сказал: мокрый."
            ],
            "es": [
              "Alguien te está laburando el tablero. Agarra antes de que abras, sin favores, sin charla.",
              "Una vez le llevé algo. Dejó la propina exacta. Me preguntó cómo eras.",
              "Le dije que goteabas."
            ],
            "pt": [
              "Tem alguém mexendo no seu quadro. Pega antes de você abrir, sem favor, sem conversa.",
              "Já fiz uma entrega pra essa pessoa. Gorjeta na medida exata. Perguntou como você era.",
              "Falei: pingando."
            ]
          }
        },
        {
          "keys": [
            "wordlist",
            "list",
            "словарь",
            "словаря",
            "bip-39",
            "bip39",
            "word",
            "слово",
            "lista",
            "listas",
            "palabra",
            "palabras",
            "letras",
            "diccionario",
            "palavra",
            "palavras"
          ],
          "text": {
            "en": [
              "Two thousand and forty-eight words and every one is settled by its first four letters.",
              "Nothing else in this country is settled by anything. I read it on the bus. It's relaxing."
            ],
            "ru": [
              "Две тысячи сорок восемь слов, и каждое определяется первыми четырьмя буквами.",
              "Больше в этой стране ничто ничем не определяется. Читаю в автобусе. Успокаивает."
            ],
            "es": [
              "Dos mil cuarenta y ocho palabras y a cada una la definen sus primeras cuatro letras.",
              "En este país nada más se define por nada. Lo leí en el bondi. Me relaja."
            ],
            "pt": [
              "Duas mil e quarenta e oito palavras, e cada uma se resolve nas quatro primeiras letras.",
              "Neste país mais nada se resolve com coisa nenhuma. Li no ônibus. Relaxa."
            ]
          }
        },
        {
          "keys": [
            "cruz",
            "custody",
            "release",
            "выдача",
            "хранения",
            "delay",
            "задержка",
            "orbit",
            "ground",
            "станция",
            "custodia",
            "liberación",
            "liberacion",
            "demora",
            "latencia",
            "órbita",
            "orbita",
            "antena",
            "antenas",
            "estación",
            "estacion",
            "satélite",
            "satelite",
            "custódia",
            "liberação",
            "liberacao",
            "atraso",
            "estação",
            "estacao",
            "alô",
            "alo"
          ],
          "text": {
            "en": [
              "I rang the people with the antennas. I said hello. Two and a half seconds later, hello.",
              "By then I'd said hello again. This went on for some time. It's their whole product."
            ],
            "ru": [
              "Позвонил тем, что с антеннами. Сказал: алло. Через две с половиной секунды: алло.",
              "К тому времени я сказал алло ещё раз. Это продолжалось долго. Это весь их продукт."
            ],
            "es": [
              "Llamé a los de las antenas. Dije hola. Dos segundos y medio después, hola.",
              "Para entonces yo ya había dicho hola otra vez. Esto siguió un rato. Es todo su producto."
            ],
            "pt": [
              "Liguei pro pessoal das antenas. Falei alô. Dois segundos e meio depois, alô.",
              "Aí eu já tinha falado alô de novo. Isso durou um tempo. É o produto inteiro deles."
            ]
          }
        },
        {
          "keys": [
            "olmos",
            "ramiro",
            "ольмос",
            "ольмоса",
            "515",
            "medic",
            "фельдшер",
            "médico",
            "medico",
            "dársena",
            "darsena",
            "puerta",
            "doutor"
          ],
          "text": {
            "en": [
              "I went once. Nobody opens. Nobody's dead either, whatever your sheet says:",
              "someone takes the post in. I'd go again, but Dársena Sur is going under, street by street."
            ],
            "ru": [
              "Ездил один раз. Никто не открывает. И никто не умер, что бы там ни было на твоём листе:",
              "почту кто-то забирает. Съездил бы снова, но Дарсена-Сур уходит под воду, улица за улицей."
            ],
            "es": [
              "Fui una vez. No abre nadie. Muerto tampoco está, diga lo que diga tu hoja:",
              "alguien entra la correspondencia.",
              "Iría de nuevo, pero Dársena Sur se hunde, calle por calle."
            ],
            "pt": [
              "Fui uma vez. Ninguém abre. Ninguém morreu também, diga sua folha o que disser:",
              "alguém recolhe o correio. Eu voltava, mas Dársena Sur tá afundando, rua por rua."
            ]
          }
        },
        {
          "keys": [
            "block",
            "blocks",
            "блок",
            "блока",
            "блоки",
            "квартал",
            "bloque",
            "bloques",
            "cuadra",
            "cuadras",
            "bloco",
            "blocos",
            "quadra",
            "quadras",
            "quarteirão",
            "quarteirao"
          ],
          "text": {
            "en": [
              "You count in blocks and so do I. Yours are ten minutes. Mine are a hundred metres.",
              "We're both right. I'm wetter."
            ],
            "ru": [
              "Ты считаешь блоками, я кварталами. Твой блок десять минут. Мой квартал сто метров.",
              "Одно другому не мешает. Я только мокрее."
            ],
            "es": [
              "Vos contás en bloques y yo en cuadras. Los tuyos duran diez minutos.",
              "Las mías, cien metros.",
              "Los dos tenemos razón. Yo estoy más empapado."
            ],
            "pt": [
              "Você conta em blocos. Eu também, só que os meus têm nome de quadra.",
              "Os seus duram dez minutos, os meus têm cem metros. Os dois tamos certos. Eu, mais molhado."
            ]
          }
        },
        {
          "keys": [
            "salar",
            "tower",
            "башня",
            "energy",
            "энергетический",
            "far",
            "конца",
            "torre",
            "catalinas",
            "energía",
            "energia",
            "ascensor",
            "extremo",
            "opuesto",
            "extremidade",
            "oposta",
            "elevador"
          ],
          "text": {
            "en": [
              "I delivered to Catalinas once. The lift stops at twenty-eight for everyone else.",
              "A man said someone would come down for it,",
              "in a tone that meant within his lifetime or not."
            ],
            "ru": [
              "Возил в Каталинас однажды. Лифт для всех остальных идёт до двадцать восьмого.",
              "Человек сказал, что за пакетом спустятся. Таким тоном, что, может, и не при его жизни."
            ],
            "es": [
              "Una vez le llevé algo a Catalinas. El ascensor para en el veintiocho para todos los demás.",
              "Un señor dijo que alguien iba a bajar a buscarlo,",
              "en un tono que quería decir en esta vida o no."
            ],
            "pt": [
              "Uma vez fiz entrega em Catalinas. O elevador para no vinte e oito pra todo mundo.",
              "Um homem disse que alguém ia descer pra buscar,",
              "num tom de ainda nesta vida, ou não."
            ]
          }
        },
        {
          "keys": [
            "tontine",
            "тонтина",
            "тонтину",
            "statute",
            "устав",
            "устава",
            "article",
            "статья",
            "статью",
            "tontina",
            "tontinas",
            "estatuto",
            "estatutos",
            "artículo",
            "articulo",
            "artículos",
            "articulos",
            "cuenta",
            "suma",
            "artigo",
            "artigos",
            "conta",
            "contas"
          ],
          "text": {
            "en": [
              "I did the sum. I wish I hadn't. Don't ask my grandfather about it, I already tried.",
              "He pretended the kettle was on. He doesn't own a kettle that loud."
            ],
            "ru": [
              "Я посчитал. Лучше бы не считал. Деда не спрашивай, я уже пробовал.",
              "Сделал вид, что кипит чайник. У него нет такого громкого чайника."
            ],
            "es": [
              "Hice la cuenta. Ojalá no. No le preguntes a mi abuelo, ya probé.",
              "Se hizo el que tenía la pava puesta. No tiene una pava tan ruidosa."
            ],
            "pt": [
              "Fiz a conta. Queria não ter feito. Não pergunta pro meu avô, já tentei.",
              "Ele fingiu que a chaleira tava no fogo. Ele não tem chaleira tão barulhenta."
            ]
          }
        }
      ],
      "cite_nudge": {
        "en": [
          "Why show me? I carried it here. Show it to someone who is lying."
        ],
        "ru": [
          "Мне-то зачем? Я это и принёс. Покажи тому, кто врёт."
        ],
        "es": [
          "¿Para qué me lo mostrás? Lo traje yo. Mostráselo a alguien que esté mintiendo."
        ],
        "pt": [
          "Por que mostrar pra mim? Fui eu que trouxe. Mostra pra alguém que esteja mentindo."
        ]
      }
    }
  },
  "cites": [
    {
      "witness": "levene",
      "paper": "memo",
      "text": {
        "en": [
          "Bought. Sold. Now find me 'ordered'. Go on, I'll wait.",
          "She tells you to write me down as the client, and she never once says I was.",
          "That is craft."
        ],
        "ru": [
          "Покупал. Продавал. Теперь найдите мне «заказывал». Давайте, я подожду.",
          "Она велит вписать меня заказчиком и ни разу не говорит, что я им был. Это мастерство."
        ],
        "es": [
          "Compró. Vendió. Ahora encuéntreme 'encargó'. Adelante, yo espero.",
          "Le dice que me anote como cliente, y ni una vez dice que lo fui.",
          "Eso es oficio."
        ],
        "pt": [
          "Comprou. Vendeu. Agora me ache 'encomendou'. Vá, eu espero.",
          "Ela manda escrever meu nome como cliente e nem uma vez diz que fui.",
          "Isso é ofício."
        ]
      },
      "gives": "ordered"
    },
    {
      "witness": "levene",
      "paper": "acceptance",
      "text": {
        "en": [
          "Ah. Yes. That's one of mine. I said 'whether there was a lot', and I was being amusing.",
          "I'll stop now. There was no lot. There was a line in a book.",
          "If you want to know why, read Lot 40."
        ],
        "ru": [
          "А. Да. Это мой бланк. Я сказал «был ли предмет» и был при этом очень забавен.",
          "Больше не буду. Предмета не было. Была строка в книге.",
          "Если хотите знать зачем, читайте лот 40."
        ],
        "es": [
          "Ah. Sí. Ese es uno de los míos. Dije 'si hubo o no lote' y estaba siendo gracioso.",
          "Ya paro. No hubo lote. Hubo una línea en un libro.",
          "Si quiere saber por qué, lea el Lote 40."
        ],
        "pt": [
          "Ah. Sim. Essa é das minhas. Eu disse 'se havia lote', e estava sendo espirituoso.",
          "Agora paro. Não havia lote. Havia uma linha num livro.",
          "Se quiser saber o porquê, leia o Lote 40."
        ]
      },
      "gives": "statute"
    },
    {
      "witness": "levene",
      "paper": "renunciation",
      "text": {
        "en": [
          "Copy eleven of eleven. So is mine. I never knew there was a brother to it.",
          "Somebody has been selling me half a pair for years. I find I resent that professionally."
        ],
        "ru": [
          "Экземпляр одиннадцатый из одиннадцати. Мой тоже. Я не знал, что у него есть пара.",
          "Кто-то годами продавал мне половину парной вещи. Обидно, чисто профессионально."
        ],
        "es": [
          "Copia once de once. La mía también. Nunca supe que tuviera un hermano.",
          "Alguien lleva años vendiéndome medio par. Descubro que me ofende profesionalmente."
        ],
        "pt": [
          "Cópia onze de onze. A minha também. Nunca soube que tinha uma irmã.",
          "Há anos alguém me vende meio par. Descubro que isso me ofende, profissionalmente."
        ]
      },
      "gives": "mirror"
    },
    {
      "witness": "ines",
      "paper": "memo",
      "text": {
        "en": [
          "I wrote that he bought and sold. I wrote that your fee would clear if you wrote his name.",
          "I did not write that it was correct. You may ask me that now."
        ],
        "ru": [
          "Я написала, что он покупал и продавал. Что гонорар придёт, если вы впишете его имя.",
          "Я не писала, что это верно. Теперь можете спросить об этом."
        ],
        "es": [
          "Escribí que compró y vendió.",
          "Escribí que sus honorarios se acreditarían si escribía su nombre.",
          "No escribí que fuera correcto. Ahora puede preguntarme eso."
        ],
        "pt": [
          "Escrevi que ele comprava e vendia.",
          "Escrevi que seus honorários sairiam se o senhor escrevesse o nome dele.",
          "Não escrevi que era correto. O senhor pode me perguntar isso agora."
        ]
      },
      "gives": "correct"
    },
    {
      "witness": "ines",
      "paper": "pump-log",
      "text": {
        "en": [
          "Yes. Our basement and three others, the same crew, the same hour.",
          "The figures are as measured.",
          "You have seen the neighbours' column. I told you it was accurate.",
          "I will not add to that today."
        ],
        "ru": [
          "Да. Наш подвал и ещё три, та же бригада, тот же час. Цифры как намерили.",
          "Графу соседей вы видели. Я сказала, что журнал точен. Сегодня я к этому ничего не добавлю."
        ],
        "es": [
          "Sí. Nuestro sótano y otros tres, la misma cuadrilla, la misma hora.",
          "Las cifras son las medidas.",
          "Usted vio la columna de los vecinos. Le dije que el parte era exacto.",
          "Hoy no voy a agregar nada a eso."
        ],
        "pt": [
          "Sim. Nosso porão e mais três, a mesma equipe, a mesma hora.",
          "Os números são os medidos.",
          "O senhor viu a coluna dos vizinhos. Eu disse que o registro estava exato.",
          "Não acrescentarei nada a isso hoje."
        ]
      },
      "gives": "neighbours"
    },
    {
      "witness": "ines",
      "paper": "incoming-register",
      "text": {
        "en": [
          "You said 'rejected' as if that were the end of a thing. I never told you it was.",
          "It is a column on a page. The filing itself stays where it is."
        ],
        "ru": [
          "Вы произносите «отклонено» так, будто на этом всё кончается. Я вам этого не говорила.",
          "Это графа на странице. Сама подача остаётся там, где лежит."
        ],
        "es": [
          "Usted dijo 'rechazada' como si eso fuera el final de algo. Nunca le dije que lo fuera.",
          "Es una columna en una página. La presentación misma queda donde está."
        ],
        "pt": [
          "O senhor disse 'rejeitada' como se isso fosse o fim de alguma coisa. Nunca lhe disse que era.",
          "É uma coluna numa página. A apresentação fica onde está."
        ]
      },
      "gives": "retained"
    },
    {
      "witness": "abel",
      "paper": "page-128",
      "text": {
        "en": [
          "All right. Carbon doesn't sleep. I was on the stairs at ten past two.",
          "Lamp on in the office. Somebody had brought their own ink, you could smell it, dear stuff,",
          "not our blue-black. The auditors' copy was already gone.",
          "So nobody'd ever know, except the stairs."
        ],
        "ru": [
          "Ладно. Копирка не спит. В десять минут третьего я был на лестнице.",
          "В конторе горела лампа. Кто-то принёс свои чернила, запах был слышен, дорогие,",
          "не наши сине-чёрные. Копию для ревизоров уже унесли. Никто и не узнал бы, кроме лестницы."
        ],
        "es": [
          "Está bien. El carbónico no duerme. A las dos y diez yo estaba en la escalera.",
          "Lámpara prendida en la oficina. Alguien había traído su propia tinta, se olía, de la cara,",
          "no nuestro azul negro. La copia de los auditores ya no estaba.",
          "Así nadie se iba a enterar nunca, salvo la escalera."
        ],
        "pt": [
          "Tudo bem. Carbono não dorme. Eu estava na escada às duas e dez.",
          "Lâmpada acesa no escritório. Alguém trouxe tinta própria, dava pra sentir o cheiro, coisa cara,",
          "não o nosso azul-preto. A cópia dos auditores já não estava lá.",
          "Assim ninguém ia saber nunca, só a escada."
        ]
      },
      "gives": "lamp"
    },
    {
      "witness": "abel",
      "paper": "statute",
      "text": {
        "en": [
          "So you've read Article 8. Then you know what a good signature would do for me.",
          "On the list I'm a number between someone and the whole lot.",
          "Off it I'm an old man with a kettle.",
          "The boy thinks it's paperwork. It stays paperwork. Are we clear? I can hear you fine."
        ],
        "ru": [
          "Значит, статью 8 ты прочитал. Тогда понимаешь, что мне дала бы хорошая подпись.",
          "В списке я номер между кем-то и всей суммой. Вне списка я старик с чайником.",
          "Малец думает, что это бумажки. Пусть так и думает. Мы поняли друг друга?",
          "Я тебя прекрасно слышу."
        ],
        "es": [
          "Así que leíste el artículo 8. Entonces sabés lo que me haría una firma buena.",
          "En la lista soy un número entre alguien y todo el lote.",
          "Afuera soy un viejo con una pava.",
          "El pibe cree que es papeleo. Que siga siendo papeleo. ¿Estamos? Te oigo perfecto."
        ],
        "pt": [
          "Então você leu o Artigo 8. Então sabe o que uma assinatura boa faria comigo.",
          "Na lista eu sou um número entre alguém e o lote inteiro.",
          "Fora dela sou um velho com uma chaleira.",
          "O menino acha que é papelada. Continua papelada. Estamos entendidos? Estou ouvindo muito bem."
        ]
      },
      "gives": "signature"
    },
    {
      "witness": "abel",
      "paper": "death",
      "text": {
        "en": [
          "Ramiro? Dead on that paper, I see. It's a nice paper. Whoever wrote it never played him.",
          "He isn't dead, he's losing. And he won't answer the door, so don't make me say it twice."
        ],
        "ru": [
          "Рамиро? На этой бумаге мёртв, вижу. Хорошая бумага. Кто её писал, с ним не играл.",
          "Он не мёртв, он проигрывает. И дверь не откроет, так что второй раз не повторю."
        ],
        "es": [
          "¿Ramiro? Muerto en ese papel, ya veo. Lindo papel. El que lo escribió nunca jugó con él.",
          "No está muerto, está perdiendo.",
          "Y no abre la puerta, así que no me hagas decirlo dos veces."
        ],
        "pt": [
          "Ramiro? Morto nesse papel, estou vendo. Bonito papel. Quem escreveu nunca jogou com ele.",
          "Ele não está morto, está perdendo. E não atende a porta, então não me faz repetir."
        ]
      },
      "gives": "truco"
    }
  ],
  "errands": [
    {
      "id": "statute",
      "district": {
        "en": "Recoleta",
        "ru": "Реколета",
        "es": "Recoleta",
        "pt": "Recoleta"
      },
      "label": {
        "en": "Fetch Lot 40 from the room on Quintana",
        "ru": "Забрать лот 40 из зала на Кинтане",
        "es": "Traer el Lote 40 del salón de Quintana",
        "pt": "Buscar o Lote 40 na sala da Quintana"
      },
      "blocks": 2,
      "gives": "statute",
      "closes_after": null,
      "lalo_out": {
        "en": [
          "Quintana. If anyone asks, I'm a bidder. I have a paddle. It's a frying pan, but I have it."
        ],
        "ru": [
          "Кинтана. Если спросят, я участник торгов. Табличка есть. Это сковородка, но она есть."
        ],
        "es": [
          "Quintana. Si alguien pregunta, soy postor. Tengo paleta. Es una sartén, pero la tengo."
        ],
        "pt": [
          "Quintana. Se alguém perguntar, sou licitante. Tenho plaquinha. É uma frigideira, mas tenho."
        ]
      },
      "lalo_back": {
        "en": [
          "Lot 40. He tried to charge me a buyer's premium on the walk to the door.",
          "I told him I was the door. It's heavier than it looks, and it looks at you."
        ],
        "ru": [
          "Лот 40. Пока шли до двери, он пытался взять с меня комиссию покупателя.",
          "Сказал ему, что дверь это я. Том тяжелее, чем кажется, и смотрит на тебя."
        ],
        "es": [
          "Lote 40. Quiso cobrarme comisión de comprador en el camino a la puerta.",
          "Le dije que la puerta era yo. Pesa más de lo que parece, y te mira."
        ],
        "pt": [
          "Lote 40. Ele tentou me cobrar comissão de comprador no caminho até a porta.",
          "Falei que a porta era eu. É mais pesado do que parece, e ainda te encara."
        ]
      },
      "lalo_back_after_found": {
        "en": [
          "Lot 40. The courtyard's taped. Nobody on the desk. It was on the shelf with the tag on.",
          "I left a receipt in his drawer. He'd have wanted a receipt."
        ],
        "ru": [
          "Лот 40. Двор в ленте. За столом никого. Стоял на полке с биркой.",
          "Я оставил в его ящике квитанцию. Он бы потребовал квитанцию."
        ],
        "es": [
          "Lote 40. El patio está con cinta. Nadie en el escritorio.",
          "Estaba en el estante, con etiqueta.",
          "Le dejé un recibo en el cajón. Él habría querido un recibo."
        ],
        "pt": [
          "Lote 40. O pátio tá isolado. Ninguém na mesa. Tava na prateleira, com a etiqueta.",
          "Deixei recibo na gaveta dele. Ele ia querer recibo."
        ]
      }
    },
    {
      "id": "page-128",
      "district": {
        "en": "Barracas",
        "ru": "Барракас",
        "es": "Barracas",
        "pt": "Barracas"
      },
      "label": {
        "en": "Bring the carbon from your grandfather's kitchen",
        "ru": "Привезти копирку с кухни деда",
        "es": "Traer el carbónico de la cocina de tu abuelo",
        "pt": "Trazer o carbono da cozinha do seu avô"
      },
      "blocks": 1,
      "gives": "page-128",
      "closes_after": null,
      "lalo_out": {
        "en": [
          "He keeps it under the teapot. He'll say it's a coaster. It's a coaster. Back in one block."
        ],
        "ru": [
          "Она у него под чайником. Скажет, что это подставка. Это подставка. Вернусь через блок."
        ],
        "es": [
          "Lo tiene abajo de la tetera. Te va a decir que es un posavasos.",
          "Es un posavasos. Vuelvo en un bloque."
        ],
        "pt": [
          "Ele guarda debaixo do bule. Vai dizer que é porta-copo. É porta-copo. Volto em um bloco."
        ]
      },
      "lalo_back": {
        "en": [
          "He pretended not to hear me. Then he pretended to hear something else.",
          "It has a tea ring on it, which I'm told adds to the value."
        ],
        "ru": [
          "Он сделал вид, что не слышит. Потом сделал вид, что слышит что-то другое.",
          "На ней след от чашки. Мне говорили, от этого дороже."
        ],
        "es": [
          "Se hizo el que no me oía. Después se hizo el que oía otra cosa.",
          "Tiene un círculo de té, que según me dicen le suma valor."
        ],
        "pt": [
          "Ele fingiu que não me ouviu. Depois fingiu ouvir outra coisa.",
          "Tem uma marca de chá, que dizem que valoriza."
        ]
      }
    },
    {
      "id": "pump-log",
      "district": {
        "en": "Microcentro, La City",
        "ru": "Микросентро, La City",
        "es": "Microcentro, La City",
        "pt": "Microcentro, La City"
      },
      "label": {
        "en": "Get the pumping log off Reconquista",
        "ru": "Взять журнал откачки на Реконкисте",
        "es": "Conseguir el parte de bombeo de Reconquista",
        "pt": "Pegar o registro de bombeamento na Reconquista"
      },
      "blocks": 1,
      "gives": "pump-log",
      "closes_after": null,
      "lalo_out": {
        "en": [
          "A pumping log. Finally, my subject. Don't get excited, I've failed it twice."
        ],
        "ru": [
          "Журнал откачки. Наконец-то мой предмет. Не радуйся, я его дважды завалил."
        ],
        "es": [
          "Un parte de bombeo. Por fin, mi materia. No te entusiasmes, la boché dos veces."
        ],
        "pt": [
          "Registro de bombeamento. Até que enfim, minha matéria. Calma, já reprovei duas vezes."
        ]
      },
      "lalo_back": {
        "en": [
          "Here. The man next door let me stand in his basement. In socks. Dry socks.",
          "I'm not saying anything. I would like it noted I'm not saying anything."
        ],
        "ru": [
          "Держи. Сосед пустил меня постоять в своём подвале. В носках. В сухих носках.",
          "Я ничего не говорю. Прошу отметить, что я ничего не говорю."
        ],
        "es": [
          "Tomá. El de al lado me dejó pararme en su sótano. En medias. Medias secas.",
          "No digo nada. Quiero que conste que no digo nada."
        ],
        "pt": [
          "Toma. O vizinho me deixou ficar no porão dele. De meia. Meia seca.",
          "Não tô dizendo nada. Quero que fique registrado que não tô dizendo nada."
        ]
      }
    },
    {
      "id": "register",
      "district": {
        "en": "Balvanera",
        "ru": "Бальванера",
        "es": "Balvanera",
        "pt": "Balvanera"
      },
      "label": {
        "en": "Ask what happens to a rejected filing",
        "ru": "Узнать, что бывает с отклонённой подачей",
        "es": "Preguntar qué pasa con una presentación rechazada",
        "pt": "Perguntar o que acontece com uma apresentação rejeitada"
      },
      "blocks": 1,
      "gives": "incoming-register",
      "closes_after": null,
      "lalo_out": {
        "en": [
          "Rincón. Over the haberdashery. The sign's gone, the room number stayed. My kind of office."
        ],
        "ru": [
          "Ринкон. Над галантереей. Вывески нет, номер кабинета остался. Моя контора."
        ],
        "es": [
          "Rincón. Arriba de la mercería. El cartel ya no está, el número de oficina quedó.",
          "Mi tipo de oficina."
        ],
        "pt": [
          "Rincón. Em cima do armarinho. A placa foi embora, o número da sala ficou.",
          "Meu tipo de escritório."
        ]
      },
      "lalo_back": {
        "en": [
          "The only queue in the city that moves.",
          "Asked my question, got a page, dry, stamped, twenty seconds.",
          "I've waited longer for a bank to tell me my grandfather's dead."
        ],
        "ru": [
          "Единственная очередь в городе, которая движется.",
          "Спросил, получил страницу, сухую, с печатью, за двадцать секунд.",
          "В банке мне дольше объясняют, что дед мёртв."
        ],
        "es": [
          "La única cola de la ciudad que avanza.",
          "Hice mi pregunta, me dieron una página, seca, sellada, veinte segundos.",
          "Esperé más para que un banco me diga que mi abuelo está muerto."
        ],
        "pt": [
          "A única fila da cidade que anda.",
          "Fiz a pergunta, ganhei uma página, seca, carimbada, vinte segundos.",
          "Já esperei mais pro banco me dizer que meu avô morreu."
        ]
      }
    },
    {
      "id": "olmos",
      "district": {
        "en": "Dársena Sur",
        "ru": "Дарсена-Сур",
        "es": "Dársena Sur",
        "pt": "Dársena Sur"
      },
      "label": {
        "en": "Knock on R. Olmos's door, while there's still a street",
        "ru": "Постучать к Р. Ольмосу, пока там ещё есть улица",
        "es": "Golpear la puerta de R. Olmos, mientras quede calle",
        "pt": "Bater na porta de R. Olmos, enquanto ainda há rua"
      },
      "blocks": 2,
      "gives": "olmos-door",
      "closes_after": 6,
      "lalo_out": {
        "en": [
          "Dársena Sur. The last bus still runs. The last bus is a boat. Back in two, if the boat is."
        ],
        "ru": [
          "Дарсена-Сур. Последний автобус ещё ходит. Последний автобус это лодка.",
          "Через два блока, если лодка вернётся."
        ],
        "es": [
          "Dársena Sur. El último bondi sigue andando. El último bondi es un bote.",
          "Vuelvo en dos, si vuelve el bote."
        ],
        "pt": [
          "Dársena Sur. O último ônibus ainda roda. O último ônibus é um barco.",
          "Volto em dois, se o barco voltar."
        ]
      },
      "lalo_back": {
        "en": [
          "Nobody answered. I knocked for ten minutes and I drew you the door.",
          "He's not dead. He's just very good at not being home."
        ],
        "ru": [
          "Никто не открыл. Стучал десять минут и нарисовал тебе дверь.",
          "Он не мёртв. Он просто очень хорошо умеет не быть дома."
        ],
        "es": [
          "No atendió nadie. Golpeé diez minutos y te dibujé la puerta.",
          "No está muerto. Nomás es muy bueno para no estar en casa."
        ],
        "pt": [
          "Ninguém atendeu. Bati dez minutos e desenhei a porta pra você.",
          "Ele não morreu. Só é muito bom em não estar em casa."
        ]
      }
    }
  ],
  "noise": {
    "escribania": {
      "en": [
        "A receipt arrives, to the minute, at the official rate. Typed below: 'We find.",
        "The rest of that row is yours.'"
      ],
      "ru": [
        "Квитанция приходит минута в минуту, по официальному курсу. Ниже напечатано: «Мы находим.",
        "Остальное в этой строке ваше»."
      ],
      "es": [
        "Llega un recibo, al minuto, al cambio oficial. Abajo, a máquina: 'Encontramos.",
        "El resto de esa fila es suyo.'"
      ],
      "pt": [
        "Chega um recibo, no minuto exato, na taxa oficial. Datilografado embaixo: 'Nós encontramos.",
        "O resto dessa linha é seu.'"
      ]
    },
    "martillero": {
      "en": [
        "An envelope with no return address.",
        "Inside, your rejected row, appraised: 'Attributed to an amateur.'"
      ],
      "ru": [
        "Конверт без обратного адреса. Внутри твоя отклонённая строка с оценкой:",
        "«Приписывается любителю»."
      ],
      "es": [
        "Un sobre sin remitente.",
        "Adentro, tu fila rechazada, tasada: 'Atribuida a un aficionado.'"
      ],
      "pt": [
        "Um envelope sem remetente.",
        "Dentro, sua linha rejeitada, avaliada: 'Atribuída a um amador.'"
      ]
    },
    "bajofondo": {
      "en": [
        "BAJOFONDO's next payment comes two tides late. With it, a sector chart.",
        "Your street is marked, in pencil, as a depth."
      ],
      "ru": [
        "Следующая выплата BAJOFONDO опаздывает на два прилива. К ней приложена карта сектора.",
        "Твоя улица отмечена карандашом как глубина."
      ],
      "es": [
        "El próximo pago de BAJOFONDO llega dos mareas tarde. Con él, una carta de sector.",
        "Tu calle está marcada, a lápiz, como una profundidad."
      ],
      "pt": [
        "O próximo pagamento do BAJOFONDO chega duas marés atrasado. Junto, uma carta por setores.",
        "Sua rua está marcada, a lápis, como profundidade."
      ]
    },
    "cruz-del-sur": {
      "en": [
        "CRUZ DEL SUR acknowledges your accusation two and a half seconds after you stop thinking",
        "about it. Then again, hourly."
      ],
      "ru": [
        "CRUZ DEL SUR подтверждает получение твоего обвинения через две с половиной секунды после",
        "того, как ты о нём забыл. И снова, каждый час."
      ],
      "es": [
        "CRUZ DEL SUR acusa recibo de tu acusación dos segundos y medio después de que dejaste",
        "de pensarla. Después otra vez, cada hora."
      ],
      "pt": [
        "A CRUZ DEL SUR confirma sua acusação dois segundos e meio depois de você parar de pensar nela.",
        "Depois de novo, de hora em hora."
      ]
    },
    "sanatorio": {
      "en": [
        "SANATORIO NORTE thanks you for your interest and reminds you that your check-up is free of",
        "charge. The first time."
      ],
      "ru": [
        "SANATORIO NORTE благодарит за интерес и напоминает, что обследование для вас бесплатно.",
        "В первый раз."
      ],
      "es": [
        "SANATORIO NORTE agradece su interés y le recuerda que su control es sin cargo.",
        "La primera vez."
      ],
      "pt": [
        "O SANATORIO NORTE agradece seu interesse e lembra que seu check-up é gratuito.",
        "Da primeira vez."
      ]
    },
    "mesa-entradas": {
      "en": [
        "Your filing naming this office has been received and numbered.",
        "A reply follows in six months. This letter is missing one ██████."
      ],
      "ru": [
        "Ваша подача с упоминанием этого ведомства получена и пронумерована.",
        "Ответ последует через шесть месяцев. В этом письме не хватает одного ██████."
      ],
      "es": [
        "Su presentación que nombra a esta oficina fue recibida y numerada.",
        "La respuesta sale en seis meses. A esta carta le falta una ██████."
      ],
      "pt": [
        "Sua apresentação citando esta repartição foi recebida e numerada.",
        "Resposta em seis meses. Falta a esta carta uma ██████."
      ]
    },
    "salar": {
      "en": [
        "SALAR does not reply. Next month your block's power bill is slightly higher.",
        "In a few decades this will not have mattered."
      ],
      "ru": [
        "SALAR не отвечает. В следующем месяце счёт за электричество в твоём квартале чуть выше.",
        "Через несколько десятилетий это будет неважно."
      ],
      "es": [
        "SALAR no contesta. El mes que viene la luz de tu cuadra sale un poco más cara.",
        "En unas décadas esto no va a haber importado."
      ],
      "pt": [
        "O SALAR não responde. No mês seguinte a conta de luz da sua quadra vem um pouco mais alta.",
        "Em algumas décadas isso não terá tido importância."
      ]
    },
    "aleph": {
      "en": [
        "Your bar tab is exactly where you left it. On it, in pencil: 'someone else's mistake.",
        "we keep those too.'"
      ],
      "ru": [
        "Твой счёт в баре там же, где ты его оставил. На нём карандашом: «чужая ошибка.",
        "такие мы тоже храним»."
      ],
      "es": [
        "Tu cuenta del bar está exactamente donde la dejaste. Encima, a lápiz: 'error de otro.",
        "esos también los guardamos.'"
      ],
      "pt": [
        "Sua conta do bar está exatamente onde você deixou. Nela, a lápis: 'o erro de outra pessoa.",
        "também guardamos esses.'"
      ]
    }
  },
  "noise_high": {
    "en": [
      "NOTICE. The number of your rejected filings has come to the attention of the special",
      "folder.",
      "Papers in your possession may be completed with ██████ without further notice.",
      "",
      "Under it, in ball-point: 'That's them. One word at a time. Stop guessing.",
      "I can bring clean copies.'"
    ],
    "ru": [
      "УВЕДОМЛЕНИЕ. Число ваших отклонённых подач привлекло внимание особой папки.",
      "Листы, находящиеся у вас, могут быть дополнены знаками ██████ без предупреждения.",
      "",
      "Ниже шариковой ручкой: «Это они. По одному слову за раз. Хватит гадать.",
      "Чистые копии я привезу»."
    ],
    "es": [
      "AVISO. La cantidad de sus presentaciones rechazadas ha llegado a conocimiento de la",
      "carpeta especial.",
      "Los papeles en su poder pueden completarse con ██████ sin previo aviso.",
      "",
      "Debajo, en birome: 'Son ellos. Una palabra por vez. Dejá de adivinar.",
      "Puedo traerte copias limpias.'"
    ],
    "pt": [
      "AVISO. O número das suas apresentações rejeitadas chegou ao conhecimento da pasta especial.",
      "Papéis em seu poder podem ser completados com ██████ sem aviso prévio.",
      "",
      "Embaixo, a caneta: 'São eles. Uma palavra de cada vez. Para de chutar.",
      "Posso trazer cópias limpas.'"
    ]
  },
  "levene_found": {
    "a": {
      "en": [
        "Lalo does not knock. He always knocks. It's a bit he does, with his foot.",
        "'Quintana. The basement flooded. They pumped it this morning. He was down there.'",
        "'His shoes were on the third step. Side by side. Dry.'",
        "'He paid me on Tuesday to keep them dry. He doesn't go down there. He never goes down.'",
        "'No family on file. The doctor asked if anyone could say who he was. So I said.'",
        "'Agustín Levene. No attributed to. No circle of. Just the name. Then I signed for him.'",
        "Nobody knows who did it. His file was open on the desk. On top, a sheet you know:",
        "ACTA. Client: MARTILLERO. REJECTED.",
        "OPINION No. {n} · BLOCK {height} · OPERATOR {operator}",
        "Margin, his hand: 'Attributed to the operator. School of Rocamora.'",
        "You took rejected to mean the bin. It never meant not filed. It meant a folder,",
        "and the folder reached him. 'You wrote his name,' Lalo says. It isn't a question.",
        "He picks up the empty bags. For the first time, he shuts the door quietly."
      ],
      "ru": [
        "Лало не стучит. Он всегда стучит, ногой, это у него такой номер.",
        "— Кинтана. Подвал затопило. Утром откачали. Он был там, внизу.",
        "— Туфли стояли на третьей ступеньке. Рядышком. Сухие.",
        "— Во вторник он заплатил мне, чтобы они остались сухими. Он туда не ходит. Никогда.",
        "— Родных в деле нет. Врач спросил, может ли кто-нибудь сказать, кто это. Ну я и сказал.",
        "— Агустин Левене. Без «приписывается». Без «круга». Просто имя. И расписался за него.",
        "Кто это сделал, никто не знает. Его дело лежало на столе открытым. Сверху знакомый лист:",
        "АКТ. Заказчик: MARTILLERO. ОТКЛОНЕНО.",
        "ЗАКЛЮЧЕНИЕ № {n} · БЛОК {height} · ОПЕРАТОР {operator}",
        "На полях его рукой: «Приписывается оператору. Школа Рокаморы».",
        "Ты думал, «отклонено» значит в корзину. Но это не значило «не подшито». Это значило папку,",
        "и папка дошла до него. — Ты вписал его имя, — говорит Лало. Это не вопрос.",
        "Он забирает пустые пакеты. Первый раз за всё время дверь закрывается тихо."
      ],
      "es": [
        "Lalo no golpea. Siempre golpea. Es un número que hace, con el pie.",
        "'Quintana. Se inundó el sótano. Lo bombearon esta mañana. Él estaba ahí abajo.'",
        "'Los zapatos estaban en el tercer escalón. Uno al lado del otro. Secos.'",
        "'El martes me pagó para mantenerlos secos. Él no baja ahí. No baja nunca.'",
        "'Sin familia en el legajo. El médico preguntó si alguien podía decir quién era.",
        "Así que lo dije.'",
        "'Agustín Levene. Sin atribuido a. Sin círculo de. El nombre solo. Después firmé por él.'",
        "Nadie sabe quién fue. Su legajo estaba abierto en el escritorio.",
        "Arriba, una hoja que conocés:",
        "ACTA. Cliente: MARTILLERO. RECHAZADA.",
        "DICTAMEN N.º {n} · BLOQUE {height} · OPERADOR {operator}",
        "Al margen, su letra: 'Atribuido al operador. Escuela de Rocamora.'",
        "Creíste que rechazada quería decir la basura. Nunca quiso decir no archivada. Quería decir",
        "una carpeta, y la carpeta le llegó a él.",
        "'Escribiste su nombre', dice Lalo. No es una pregunta.",
        "Junta las bolsas vacías. Por primera vez, cierra la puerta despacio."
      ],
      "pt": [
        "Lalo não bate. Ele sempre bate. É uma gracinha dele, com o pé.",
        "'Quintana. O porão alagou. Bombearam hoje de manhã. Ele estava lá embaixo.'",
        "'Os sapatos estavam no terceiro degrau. Lado a lado. Secos.'",
        "'Ele me pagou na terça pra manter eles secos. Ele não desce lá. Ele nunca desce.'",
        "'Sem família na ficha. O médico perguntou se alguém podia dizer quem ele era. Aí eu disse.'",
        "'Agustín Levene. Sem atribuído a. Sem círculo de. Só o nome. Depois assinei por ele.'",
        "Ninguém sabe quem fez isso. O arquivo dele estava aberto na mesa.",
        "Por cima, uma folha que você conhece:",
        "ATA. Cliente: MARTILLERO. REJEITADA.",
        "PARECER N.º {n} · BLOCO {height} · OPERADOR {operator}",
        "Na margem, a letra dele: 'Atribuído ao operador. Escola de Rocamora.'",
        "Você achou que rejeitada queria dizer lixo. Nunca quis dizer não arquivada.",
        "Queria dizer uma pasta,",
        "e a pasta chegou até ele. 'Você escreveu o nome dele', diz Lalo. Não é uma pergunta.",
        "Ele pega os sacos vazios. Pela primeira vez, fecha a porta sem barulho."
      ]
    },
    "b": {
      "en": [
        "Lalo does not knock. He always knocks. It's a bit he does, with his foot.",
        "'Quintana. The basement flooded. They pumped it this morning. He was down there.'",
        "'His shoes were on the third step. Side by side. Dry.'",
        "'He paid me on Tuesday to keep them dry. He doesn't go down there. He never goes down.'",
        "'No family on file. The doctor asked if anyone could say who he was. So I said.'",
        "'Agustín Levene. No attributed to. No circle of. Just the name. Then I signed for him.'",
        "Nobody knows who did it. His file was open on the desk. On top, a sheet you know:",
        "ESCRIBANÍA CERO. 'Write MARTILLERO into the Acta as the client.' Clipped to it, a slip:",
        "OPINION No. {n} · BLOCK {height} · OPERATOR {operator}",
        "Margin, his hand: 'True. Attributed to a notary. Who is the operator?'",
        "You never wrote his name. Someone kept your number beside it anyway,",
        "and it reached him. 'You didn't write it,' Lalo says. 'I looked. You didn't.'",
        "He picks up the empty bags. 'Somebody wanted him to think you would.'",
        "For the first time, he shuts the door quietly."
      ],
      "ru": [
        "Лало не стучит. Он всегда стучит, ногой, это у него такой номер.",
        "— Кинтана. Подвал затопило. Утром откачали. Он был там, внизу.",
        "— Туфли стояли на третьей ступеньке. Рядышком. Сухие.",
        "— Во вторник он заплатил мне, чтобы они остались сухими. Он туда не ходит. Никогда.",
        "— Родных в деле нет. Врач спросил, может ли кто-нибудь сказать, кто это. Ну я и сказал.",
        "— Агустин Левене. Без «приписывается». Без «круга». Просто имя. И расписался за него.",
        "Кто это сделал, никто не знает. Его дело лежало на столе открытым. Сверху знакомый лист:",
        "ESCRIBANÍA CERO. «Впишите в Акт заказчиком MARTILLERO». К записке приколот листок:",
        "ЗАКЛЮЧЕНИЕ № {n} · БЛОК {height} · ОПЕРАТОР {operator}",
        "На полях его рукой: «Верно. Приписывается нотариусу. Кто этот оператор?»",
        "Его имя ты не вписывал. Но кто-то всё равно положил рядом с ним твой номер,",
        "и это до него дошло. — Ты не вписывал, — говорит Лало. — Я смотрел. Не вписывал.",
        "Он забирает пустые пакеты. — Кто-то хотел, чтобы он думал, что впишешь.",
        "Первый раз за всё время дверь закрывается тихо."
      ],
      "es": [
        "Lalo no golpea. Siempre golpea. Es un número que hace, con el pie.",
        "'Quintana. Se inundó el sótano. Lo bombearon esta mañana. Él estaba ahí abajo.'",
        "'Los zapatos estaban en el tercer escalón. Uno al lado del otro. Secos.'",
        "'El martes me pagó para mantenerlos secos. Él no baja ahí. No baja nunca.'",
        "'Sin familia en el legajo. El médico preguntó si alguien podía decir quién era.",
        "Así que lo dije.'",
        "'Agustín Levene. Sin atribuido a. Sin círculo de. El nombre solo. Después firmé por él.'",
        "Nadie sabe quién fue. Su legajo estaba abierto en el escritorio.",
        "Arriba, una hoja que conocés:",
        "ESCRIBANÍA CERO. 'Escriba MARTILLERO en el Acta como cliente.' Abrochada, una boleta:",
        "DICTAMEN N.º {n} · BLOQUE {height} · OPERADOR {operator}",
        "Al margen, su letra: 'Cierto. Atribuido a una escribana. ¿Quién es el operador?'",
        "Nunca escribiste su nombre. Alguien guardó tu número al lado igual,",
        "y le llegó. 'No lo escribiste', dice Lalo. 'Me fijé. No lo escribiste.'",
        "Junta las bolsas vacías. 'Alguien quería que él pensara que lo ibas a escribir.'",
        "Por primera vez, cierra la puerta despacio."
      ],
      "pt": [
        "Lalo não bate. Ele sempre bate. É uma gracinha dele, com o pé.",
        "'Quintana. O porão alagou. Bombearam hoje de manhã. Ele estava lá embaixo.'",
        "'Os sapatos estavam no terceiro degrau. Lado a lado. Secos.'",
        "'Ele me pagou na terça pra manter eles secos. Ele não desce lá. Ele nunca desce.'",
        "'Sem família na ficha. O médico perguntou se alguém podia dizer quem ele era. Aí eu disse.'",
        "'Agustín Levene. Sem atribuído a. Sem círculo de. Só o nome. Depois assinei por ele.'",
        "Ninguém sabe quem fez isso. O arquivo dele estava aberto na mesa.",
        "Por cima, uma folha que você conhece:",
        "ESCRIBANÍA CERO. 'Escreva MARTILLERO na Ata como cliente.' Presa a ela, uma tira de papel:",
        "PARECER N.º {n} · BLOCO {height} · OPERADOR {operator}",
        "Na margem, a letra dele: 'Verdadeiro. Atribuído a uma tabeliã. Quem é o operador?'",
        "Você nunca escreveu o nome dele. Alguém guardou o seu número ao lado dele mesmo assim,",
        "e isso chegou até ele. 'Você não escreveu', diz Lalo. 'Eu olhei. Você não escreveu.'",
        "Ele pega os sacos vazios. 'Alguém queria que ele achasse que você ia escrever.'",
        "Pela primeira vez, fecha a porta sem barulho."
      ]
    }
  },
  "tontine_reveal": {
    "en": [
      "Lalo reads the statute standing up, dripping on Article 7. Then he sits down,",
      "which he does not do.",
      "'It's a tontine. Everybody pays in. You die, your share goes to whoever's left.'",
      "'Last line in the book takes the lot. Fine. Morbid, legal, very nineteenth century.'",
      "He goes back to Article 8 and follows it with his finger.",
      "'A member is living until the contrary is certified. Not until he dies.",
      "Until it's certified.'",
      "You have a certificate for line 515. Someone saw him alive in 2024.",
      "'We framed my grandfather's. It's over the kettle.'",
      "Nobody here robs the dead. There's no need. They make new ones,",
      "from people who are still in the kitchen.",
      "'Two thousand and forty-eight lines.' He does the sum anyway. 'They need all but one.'",
      "He looks up. 'Which one?'"
    ],
    "ru": [
      "Лало читает устав стоя и капает на статью 7. Потом садится.",
      "Он никогда не садится.",
      "— Это тонтина. Все платят. Ты умер, твоя доля уходит тем, кто остался.",
      "— Последняя строка забирает всё. Ладно. Мрачно, законно, очень девятнадцатый век.",
      "Он возвращается к статье 8 и ведёт по ней пальцем.",
      "— Член считается живым, пока не удостоверено обратное. Не пока не умер.",
      "Пока не удостоверено.",
      "У тебя в папке справка на строку 515. В 2024-м его видели живым.",
      "— Дедову мы вставили в рамку. Висит над чайником.",
      "Здесь никто не грабит мёртвых. Незачем. Здесь делают новых",
      "из тех, кто ещё сидит на кухне.",
      "— Две тысячи сорок восемь строк. — Он всё равно считает. — Им нужны все, кроме одной.",
      "Он поднимает глаза. — Кроме какой?"
    ],
    "es": [
      "Lalo lee el estatuto parado, goteando sobre el artículo 7. Después se sienta,",
      "cosa que no hace.",
      "'Es una tontina. Todos ponen. Te morís, tu parte va a los que quedan.'",
      "'La última línea del libro se lleva todo. Bueno. Morboso, legal, muy siglo diecinueve.'",
      "Vuelve al artículo 8 y lo sigue con el dedo.",
      "'Un socio está vivo hasta que se certifique lo contrario. No hasta que se muera.",
      "Hasta que se certifique.'",
      "Tenés un certificado de la línea 515. Alguien lo vio vivo en 2024.",
      "'El de mi abuelo lo enmarcamos. Está arriba de la pava.'",
      "Acá nadie le roba a los muertos. No hace falta. Fabrican nuevos,",
      "con gente que todavía está en la cocina.",
      "'Dos mil cuarenta y ocho líneas.' Hace la cuenta igual. 'Necesitan a todos menos uno.'",
      "Levanta la vista. '¿Cuál?'"
    ],
    "pt": [
      "Lalo lê o estatuto de pé, pingando em cima do Artigo 7. Depois se senta,",
      "coisa que ele não faz.",
      "'É uma tontina. Todo mundo paga. Você morre, sua cota vai pra quem sobrou.'",
      "'A última linha do livro leva tudo. Beleza. Mórbido, legal, bem século dezenove.'",
      "Ele volta ao Artigo 8 e segue com o dedo.",
      "'O sócio está vivo até que se certifique o contrário. Não até morrer.",
      "Até certificarem.'",
      "Você tem uma certidão da linha 515. Alguém o viu vivo em 2024.",
      "'A gente emoldurou a do meu avô. Tá em cima da chaleira.'",
      "Ninguém aqui rouba os mortos. Nem precisa. Fabricam mortos novos,",
      "com gente que ainda está na cozinha.",
      "'Duas mil e quarenta e oito linhas.' Ele faz a conta assim mesmo.",
      "'Precisam de todas menos uma.'",
      "Ele levanta os olhos. 'Qual?'"
    ]
  },
  "word_labels": {
    "ordered": {
      "en": "ordered",
      "ru": "заказывал",
      "es": "encargó",
      "pt": "encomendou"
    },
    "mirror": {
      "en": "mirror",
      "ru": "зеркало",
      "es": "espejo",
      "pt": "espelho"
    },
    "correct": {
      "en": "correct",
      "ru": "верно",
      "es": "correcto",
      "pt": "correto"
    },
    "neighbours": {
      "en": "neighbours",
      "ru": "соседи",
      "es": "vecinos",
      "pt": "vizinhos"
    },
    "retained": {
      "en": "retained",
      "ru": "хранятся",
      "es": "conservadas",
      "pt": "guardadas"
    },
    "lamp": {
      "en": "lamp",
      "ru": "лампа",
      "es": "lámpara",
      "pt": "lâmpada"
    },
    "signature": {
      "en": "signature",
      "ru": "подпись",
      "es": "firma",
      "pt": "assinatura"
    },
    "truco": {
      "en": "truco",
      "ru": "труко",
      "es": "truco",
      "pt": "truco"
    }
  },
  "debt_call": {
    "en": [
      "lower case, no signature:",
      "three. you were told it was being counted.",
      "i do not take money. your copies spent a night with me and came back with a word missing from each.",
      "the courier can bring clean ones. the next favour will cost more than a word."
    ],
    "ru": [
      "строчные буквы, без подписи:",
      "три. было сказано, что счёт идёт.",
      "денег я не беру. твои копии провели у меня ночь и вернулись, в каждой не хватает слова.",
      "чистые привезёт посыльный. следующая услуга будет стоить дороже слова."
    ],
    "es": [
      "minúsculas, sin firma:",
      "tres. te avisaron que se llevaba la cuenta.",
      "no cobro en plata.",
      "tus copias pasaron una noche conmigo y volvieron sin una palabra cada una.",
      "el cadete puede traerte limpias. el próximo favor va a costar más que una palabra."
    ],
    "pt": [
      "minúsculas, sem assinatura:",
      "três. avisaram que estava sendo contado.",
      "não aceito dinheiro. suas cópias passaram uma noite comigo e voltaram sem uma palavra cada.",
      "o mensageiro pode trazer cópias limpas. o próximo favor vai custar mais que uma palavra."
    ]
  }
};

  Object.defineProperties(__exports, {
    STORY: { get: () => STORY, enumerable: true },
  });
});

// ---- docs/js/story.js ----
__define("docs/js/story.js", function (__exports, __require, __resolveUrl) {
'use strict';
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

const { CAMPAIGN_CASES, CLIENTS, META, pick } = __require("docs/js/core.js");
const { sha256, toHex } = __require("docs/js/crypto/hash.js");
const { STORY } = __require("docs/js/story-data.js");
const { WORDLIST } = __require("docs/js/wordlist.js");

const { acts: ACTS, acta_rules: RULES } = STORY;
//: A block is about ten minutes, which is what the registry falls back on when
//: there is no chain to read.
const BLOCK_MS = RULES.offline_window_ms;
const NOISE_LIMIT = 3;
const LINES_PER_PAGE = 16;
const WORD_NUMBER = new Map(WORDLIST.map((word, i) => [word, i + 1]));
const encoder = new TextEncoder();
//: Where the player's filings fall in the registry's numbering, after the wet papers.
const FIRST_INCOMING = 416;



/** Every wallet the case file covers: hints on these are the informant's. */
const ACTA_WALLETS = ACTS.flatMap((act) => act.wallets);

/** A line of interface text, in any language, with its fields filled in. */
const say = (key, lang, fields = {}) =>
  Object.entries(fields).reduce(
    (text, [name, value]) => text.replaceAll(`{${name}}`, value),
    pick(STORY.ui[key], lang),
  );

// --------------------------------------------------------------------------
// The chain's clock
// --------------------------------------------------------------------------

let tip = null;

//: The heartbeat is the only thing that reads the tip; everything else asks here.
const setChainTip = (height) => {
  tip = Number.isInteger(height) ? height : null;
};
const chainTip = () => tip;

// --------------------------------------------------------------------------
// The book
// --------------------------------------------------------------------------

/**
 * One line of the book, found by number, by `page:line`, or by its word.
 * Answers null for something the book cannot contain. A line that exists but
 * was never written comes back with `row: null`: the page got wet.
 */
function bookLookup(query) {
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

const filedActs = (progress) => [...progress.story.filedActs];
const actaFiled = (progress, id = 1) =>
  progress.story.filedActs.includes(id);

/** The act being worked on, or null once the written ones are all filed. */
const currentAct = (progress) =>
  ACTS.find((act) => !actaFiled(progress, act.id)) || null;

const closedIn = (progress, act) =>
  act.wallets.filter((id) => progress.isSolved(id)).length;

const actById = (id) => ACTS.find((act) => act.id === id);

const eligible = (progress, paper) => {
  if (progress.story.granted.includes(paper.id)) return true;
  if (paper.after === null) return false;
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
  const fresh = STORY.papers
    .filter((paper) => !arrived.includes(paper.id) && eligible(progress, paper))
    .map((paper) => paper.id);
  if (fresh.length) {
    arrived.push(...fresh);
    progress.save();
  }
  return fresh;
};

const paperById = (id) =>
  STORY.papers.find((paper) => paper.id === id) || null;

const papers = (progress) => {
  syncFolder(progress);
  return progress.story.arrived.map(paperById).filter(Boolean);
};

const isUnread = (progress, paper) =>
  !progress.story.read.includes(paper.id);

const markRead = (progress, paper) => {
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
const paperLines = (progress, paper, lang) => {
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
const filingLine = (filing, lang) =>
  say('filing', lang, {
    n: String(filing.number).padStart(4, '0'),
    height: filing.height ?? '—',
    operator: META.operator,
  });

/** The registry's mark under a filing: an incoming number and nothing more. */
const filedLine = (number, lang) =>
  say('filedBy', lang, { n: String(number).padStart(4, '0') });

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
      Object.entries(fields).reduce(
        (text, [name, value]) => text.replaceAll(`{${name}}`, value),
        line,
      ),
    ),
  };
};

const actaIsReady = (progress) => {
  const act = currentAct(progress);
  return Boolean(act) && closedIn(progress, act) === act.wallets.length;
};

/**
 * Close a case. The one way anything is marked solved.
 *
 * `filing` is the player's opinion on record: numbered in the order they signed
 * them, against the height of the chain when they did. A case closed before
 * filings existed has none, and a second close does not make one.
 */
function closeCase(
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
      ? FIRST_INCOMING + filings[caseFile.id].number
      : null,
    filing: filings[caseFile.id] || null,
    newPapers: first ? syncFolder(progress) : [],
    campaignDone: CAMPAIGN_CASES.every((entry) => progress.isSolved(entry.id)),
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
 */
const debt = (progress) =>
  ACTA_WALLETS.reduce((sum, id) => sum + progress.hintsUsed(id), 0) +
  Object.values(progress.story.actaHints).reduce((sum, n) => sum + n, 0) +
  progress.story.favours;

const hintsShownIn = (progress, act) => progress.story.actaHints[act.id] || 0;

const shownActaHints = (progress) => {
  const act = currentAct(progress);
  return act ? act.hints.slice(0, hintsShownIn(progress, act)) : [];
};

/**
 * The first favour that comes due. Once, at the third: the informant takes a word
 * from each of the player's copies, and the courier or the next filed act brings
 * them back. Whichever front-end spent the favour asks here afterwards.
 */
function debtCall(progress, { lang = 'en' } = {}) {
  const { story } = progress;
  if (story.debtCalled || debt(progress) < RULES.debt_call_at) return null;
  story.debtCalled = true;
  story.debtBorrowed = true;
  progress.save();
  return pick(STORY.debt_call, lang);
}

const moreActaHints = (progress) => {
  const act = currentAct(progress);
  return Boolean(act) && hintsShownIn(progress, act) < act.hints.length;
};

/** The next hint on the Acta, or null when she has nothing left to say. */
function useActaHint(progress) {
  const act = currentAct(progress);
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

const employerFor = (value) =>
  findById(CLIENTS, value, (client) => client.slug);

const draft = (progress) => progress.story.draft;

/** The act whose rows are on the sheet: the current one, or the last one filed. */
const sheetAct = (progress) =>
  currentAct(progress) || ACTS[ACTS.length - 1];

/** Write one row. Says which field is wrong, not whether the row is right. */
function setRow(progress, wallet, row) {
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

const digestOf = (act, rows) => {
  const body = act.wallets
    .map((id) => {
      const row = rows[id];
      return `${id}:${row.employer}:${row.form}:${row.member}:${row.year}`;
    })
    .join('|');
  return toHex(sha256(encoder.encode(`${act.salt}|${body}`)));
};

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

/**
 * A rejected filing stays on file. Every employer it names hears about it, right
 * or wrong: a letter only from the wrong ones would be the oracle the batch exists
 * to deny.
 */
const recordRejection = (progress, act, lang) => {
  const { story } = progress;
  const employers = [
    ...new Set(act.wallets.map((id) => story.draft[id].employer)),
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
function fileActa(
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
  const window = openWindow(progress, height, now);
  if (window.count >= RULES.attempts_per_block) {
    if (!payFavour) return { status: 'wait' };
    story.favours += 1;
  }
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
// Witnesses
// --------------------------------------------------------------------------

const witnessIds = () => Object.keys(STORY.witnesses);

const secondActOpen = (progress) => actaFiled(progress, 1);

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
  if (!witness) return { failed: { status: 'unknown' } };
  if (witness.after_death && progress.story.leveneFound) {
    return {
      failed: {
        status: 'dead',
        lines: rotated(progress, witness.after_death, lang),
      },
    };
  }
  return { witness };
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
function ask(progress, who, word, { lang = 'en' } = {}) {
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
  const has = (matches) => (entry) =>
    entry.keys.some((candidate) => matches(candidate.toLowerCase(), text));
  const topic =
    witness.topics.find(has((candidate, word) => candidate === word)) ||
    witness.topics.find(has(sameWord));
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

/** Show a witness a paper from the folder, by its number there or its id. */
function cite(progress, who, reference, { lang = 'en' } = {}) {
  const { witness, failed } = witnessFor(progress, who, lang);
  if (failed) return failed;
  const folder = papers(progress);
  const wanted = String(reference ?? '').trim();
  const paper = /^\d+$/.test(wanted)
    ? folder[Number(wanted) - 1]
    : folder.find((entry) => entry.id === wanted);
  if (!wanted)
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

const errandById = (id) =>
  STORY.errands.find((entry) => entry.id === id) || null;

/**
 * Blocks until the water reaches a district, or null where it never will. The
 * clock runs from the start of the act, and every rushed errand moves it on: a
 * favour opens a sluice to let the boat through, and the water goes downstream.
 */
const floodLeft = (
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
const errandStatus = (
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
const errandOut = (progress) =>
  progress.story.errand ? errandById(progress.story.errand.id) : null;

/** Send Lalo. One errand at a time; he has the one bicycle. */
function sendErrand(
  progress,
  id,
  { height = null, now = Date.now(), lang = 'en' } = {},
) {
  if (!secondActOpen(progress)) return { status: 'closed' };
  const errand = errandById(String(id ?? '').toLowerCase());
  if (!errand) return { status: 'unknown' };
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
function collectErrand(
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

/** Bring him back now, for a favour. */
function collectNow(progress, { lang = 'en' } = {}) {
  if (!progress.story.errand) return { status: 'idle' };
  progress.story.favours += 1;
  progress.story.floodAdvance += RULES.rush_blocks;
  return { status: 'back', rushed: true, ...bringBack(progress, lang) };
}

// --------------------------------------------------------------------------
// Notes
// --------------------------------------------------------------------------

const notes = (progress) => [...progress.story.notes];

/** Keep a line. Answers how many there are, or null for an empty one. */
function addNote(progress, text) {
  const line = String(text ?? '').trim();
  if (!line) return null;
  progress.story.notes.push(line.slice(0, 280));
  progress.save();
  return progress.story.notes.length;
}

  Object.defineProperties(__exports, {
    STORY: { get: () => STORY, enumerable: true },
    ACTA_WALLETS: { get: () => ACTA_WALLETS, enumerable: true },
    say: { get: () => say, enumerable: true },
    setChainTip: { get: () => setChainTip, enumerable: true },
    chainTip: { get: () => chainTip, enumerable: true },
    bookLookup: { get: () => bookLookup, enumerable: true },
    filedActs: { get: () => filedActs, enumerable: true },
    actaFiled: { get: () => actaFiled, enumerable: true },
    currentAct: { get: () => currentAct, enumerable: true },
    paperById: { get: () => paperById, enumerable: true },
    papers: { get: () => papers, enumerable: true },
    isUnread: { get: () => isUnread, enumerable: true },
    markRead: { get: () => markRead, enumerable: true },
    paperLines: { get: () => paperLines, enumerable: true },
    filingLine: { get: () => filingLine, enumerable: true },
    filedLine: { get: () => filedLine, enumerable: true },
    closeCase: { get: () => closeCase, enumerable: true },
    debt: { get: () => debt, enumerable: true },
    shownActaHints: { get: () => shownActaHints, enumerable: true },
    debtCall: { get: () => debtCall, enumerable: true },
    moreActaHints: { get: () => moreActaHints, enumerable: true },
    useActaHint: { get: () => useActaHint, enumerable: true },
    employerFor: { get: () => employerFor, enumerable: true },
    draft: { get: () => draft, enumerable: true },
    sheetAct: { get: () => sheetAct, enumerable: true },
    setRow: { get: () => setRow, enumerable: true },
    fileActa: { get: () => fileActa, enumerable: true },
    witnessIds: { get: () => witnessIds, enumerable: true },
    ask: { get: () => ask, enumerable: true },
    cite: { get: () => cite, enumerable: true },
    errandById: { get: () => errandById, enumerable: true },
    floodLeft: { get: () => floodLeft, enumerable: true },
    errandStatus: { get: () => errandStatus, enumerable: true },
    errandOut: { get: () => errandOut, enumerable: true },
    sendErrand: { get: () => sendErrand, enumerable: true },
    collectErrand: { get: () => collectErrand, enumerable: true },
    collectNow: { get: () => collectNow, enumerable: true },
    notes: { get: () => notes, enumerable: true },
    addNote: { get: () => addNote, enumerable: true },
  });
});

// ---- docs/js/journal.js ----
__define("docs/js/journal.js", function (__exports, __require, __resolveUrl) {
'use strict';
// The detective's case book: one persistent record of every move made in any
// tool, in either mode. Entries carry enough payload to be replayed, so the
// journal is a way back to earlier work rather than a read-only log.
//
// One rule matters more than the rest: a seed phrase the player typed in and
// that the game does not recognise is never written to disk. Only phrases the
// game already knows (the eight case answers, all published test vectors) and
// phrases this page generated itself are stored in full. Anything else is
// recorded masked, so pasting a live wallet into the terminal cannot leave the
// phrase sitting in localStorage.

const { read, write } = __require("docs/js/storage.js");

const STORAGE_KEY = 'enigma-terminal/journal/v1';
const MAX_ENTRIES = 400;

const TOOLS = {
  book: {
    label: { en: 'Book', ru: 'Книга', es: 'Libro', pt: 'Livro' },
    glyph: '#',
  },
  acta: {
    label: { en: 'Acta', ru: 'Акт', es: 'Acta', pt: 'Ata' },
    glyph: '§',
  },
  ask: {
    label: { en: 'Witness', ru: 'Свидетель', es: 'Testigo', pt: 'Testemunha' },
    glyph: '»',
  },
  send: {
    label: { en: 'Errand', ru: 'Поручение', es: 'Recado', pt: 'Recado' },
    glyph: '→',
  },
  note: {
    label: { en: 'Note', ru: 'Заметка', es: 'Nota', pt: 'Nota' },
    glyph: '✎',
  },
  decrypt: {
    label: {
      en: 'Decrypt',
      ru: 'Дешифровка',
      es: 'Descifrado',
      pt: 'Decifração',
    },
    glyph: '⌘',
  },
  ledger: {
    label: { en: 'Ledger', ru: 'Реестр', es: 'Registro', pt: 'Registro' },
    glyph: '₿',
  },
  sweep: {
    label: { en: 'Sweep', ru: 'Обход', es: 'Recorrido', pt: 'Percurso' },
    glyph: '≡',
  },
  txlog: {
    label: {
      en: 'Tx log',
      ru: 'Транзакции',
      es: 'Transacciones',
      pt: 'Transações',
    },
    glyph: '⇄',
  },
  search: {
    label: { en: 'Wordlist', ru: 'Словарь', es: 'Lista', pt: 'Lista' },
    glyph: '⌕',
  },
  archive: {
    label: { en: 'Archive', ru: 'Архив', es: 'Archivo', pt: 'Arquivo' },
    glyph: '▤',
  },
  complete: {
    label: {
      en: 'Recovery',
      ru: 'Восстановление',
      es: 'Recuperación',
      pt: 'Recuperação',
    },
    glyph: '?',
  },
  random: {
    label: {
      en: 'Randomizer',
      ru: 'Рандомайзер',
      es: 'Aleatorio',
      pt: 'Aleatório',
    },
    glyph: '⚄',
  },
  forge: {
    label: {
      en: 'Nameforge',
      ru: 'Nameforge',
      es: 'Nameforge',
      pt: 'Nameforge',
    },
    glyph: '✦',
  },
  case: {
    label: { en: 'Case', ru: 'Дело', es: 'Caso', pt: 'Caso' },
    glyph: '★',
  },
  hint: {
    label: { en: 'Hint', ru: 'Подсказка', es: 'Pista', pt: 'Dica' },
    glyph: '!',
  },
};

//: How a status reads on the terminal's palette. Same four as the Python
//: build (enigma_terminal/journal.py) so a journal written in one and listed
//: in the other looks the same.
const STATUS_STYLES = {
  ok: 'green',
  warn: 'amber',
  danger: 'red',
  info: 'grey',
};

const EXPORT_CAPTIONS = {
  en: {
    title: 'INVESTIGATION JOURNAL',
    exported: 'Exported',
    entries: 'Entries',
  },
  ru: {
    title: 'ЖУРНАЛ РАССЛЕДОВАНИЯ',
    exported: 'Выгружено',
    entries: 'Записей',
  },
  es: {
    title: 'DIARIO DE INVESTIGACIÓN',
    exported: 'Exportado',
    entries: 'Registros',
  },
  pt: {
    title: 'DIÁRIO DE INVESTIGAÇÃO',
    exported: 'Exportado',
    entries: 'Registros',
  },
};

/**
 * Redact an address belonging to a phrase the game has no business remembering.
 *
 * The address is not the phrase and does not lead back to it, but it is the
 * wallet's public name: stored in full it is enough for anyone reading this
 * journal to pull the balance and the whole history off any explorer. A masked
 * phrase gets a masked address to go with it.
 */
function maskAddress(address) {
  const text = String(address);
  if (text.length < 14) return '•••';
  return `${text.slice(0, 6)}…${text.slice(-4)}`;
}

/** Redact a phrase the game has no business remembering. */
function maskMnemonic(mnemonic) {
  const words = String(mnemonic).trim().split(/\s+/);
  if (words.length < 3) return '•••';
  return `${words[0]} … ${words[words.length - 1]} (${words.length} words)`;
}

class Journal {
  constructor() {
    this.entries = Journal.read();
    this.listeners = new Set();
  }

  static read() {
    try {
      const raw = read(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  save() {
    // Storage full or blocked: the session keeps its in-memory journal.
    write(STORAGE_KEY, JSON.stringify(this.entries));
  }

  /** Re-read from storage — the other mode may have written meanwhile. */
  refresh() {
    this.entries = Journal.read();
    this.notify();
    return this.entries;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) listener(this.entries);
  }

  /**
   * Append an entry.
   *
   * @param {object} entry
   * @param {string} entry.tool     one of TOOLS
   * @param {string} entry.title    the one-line summary shown in the rail
   * @param {string} [entry.detail] secondary line
   * @param {string} [entry.status] ok | warn | danger | info
   * @param {object} [entry.payload] enough state to replay the action
   */
  push(entry) {
    // Both front-ends live in one page and each holds its own instance, so
    // append onto what is actually stored rather than onto a stale copy —
    // otherwise whichever mode writes last erases the other's entries.
    this.entries = Journal.read();
    const record = {
      id: (this.entries.length ? this.entries[0].id : 0) + 1,
      at: Date.now(),
      status: 'info',
      detail: '',
      payload: {},
      pinned: false,
      ...entry,
    };
    // Newest first: the rail and the CL listing both read top-down.
    this.entries.unshift(record);
    this.trim();
    this.save();
    this.notify();
    return record;
  }

  /** Drop the oldest unpinned entries once the cap is passed. */
  trim() {
    if (this.entries.length <= MAX_ENTRIES) return;
    const kept = [];
    const overflow = [];
    for (const entry of this.entries) {
      (entry.pinned ? kept : overflow).push(entry);
    }
    const room = Math.max(MAX_ENTRIES - kept.length, 0);
    this.entries = [...kept, ...overflow.slice(0, room)].sort(
      (a, b) => b.at - a.at || b.id - a.id,
    );
  }

  all() {
    return this.entries;
  }

  byTool(tool) {
    return tool
      ? this.entries.filter((entry) => entry.tool === tool)
      : this.entries;
  }

  get(id) {
    return this.entries.find((entry) => entry.id === Number(id)) || null;
  }

  /** Entries are numbered from 1 in the UI and the CL listing. */
  at(position) {
    return this.entries[Number(position) - 1] || null;
  }

  togglePin(id) {
    const entry = this.get(id);
    if (!entry) return null;
    entry.pinned = !entry.pinned;
    this.save();
    this.notify();
    return entry;
  }

  remove(id) {
    const before = this.entries.length;
    this.entries = this.entries.filter((entry) => entry.id !== Number(id));
    if (this.entries.length !== before) {
      this.save();
      this.notify();
      return true;
    }
    return false;
  }

  /** Clear everything, or keep the pinned entries. */
  clear({ keepPinned = false } = {}) {
    this.entries = keepPinned
      ? this.entries.filter((entry) => entry.pinned)
      : [];
    this.save();
    this.notify();
  }

  counts() {
    const tally = {};
    for (const entry of this.entries) {
      tally[entry.tool] = (tally[entry.tool] || 0) + 1;
    }
    return tally;
  }

  /** Plain-text case file, for the clipboard or a download. */
  toText(lang = 'en') {
    const caption = EXPORT_CAPTIONS[lang] || EXPORT_CAPTIONS.en;
    const header = [
      `${caption.title} // ENIGMA TERMINAL`,
      `${caption.exported}: ${new Date().toISOString()}`,
      `${caption.entries}: ${this.entries.length}`,
      '',
    ];
    const body = this.entries.map((entry, index) => {
      const stamp = new Date(entry.at)
        .toISOString()
        .replace('T', ' ')
        .slice(0, 19);
      const tool =
        (TOOLS[entry.tool] && TOOLS[entry.tool].label.en) || entry.tool;
      const pin = entry.pinned ? ' [PINNED]' : '';
      return (
        `${String(index + 1).padStart(3)}. ${stamp}  ${tool.toUpperCase()}${pin}\n` +
        `     ${entry.title}` +
        (entry.detail ? `\n     ${entry.detail}` : '')
      );
    });
    return [...header, ...body].join('\n');
  }
}

  Object.defineProperties(__exports, {
    TOOLS: { get: () => TOOLS, enumerable: true },
    STATUS_STYLES: { get: () => STATUS_STYLES, enumerable: true },
    maskAddress: { get: () => maskAddress, enumerable: true },
    maskMnemonic: { get: () => maskMnemonic, enumerable: true },
    Journal: { get: () => Journal, enumerable: true },
  });
});

// ---- docs/js/leading.js ----
__define("docs/js/leading.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/nameforge.json and run tools/build_web_data.py instead.

//: Measured over 2,000,000 random addresses; see the source file for why it is not uniform.
const LEADING = {
  "1": 0.0039695,
  "2": 0.042688,
  "3": 0.0430455,
  "4": 0.042958,
  "5": 0.0427595,
  "6": 0.043606,
  "7": 0.0434775,
  "8": 0.0435805,
  "9": 0.043535,
  "A": 0.043333,
  "B": 0.0436195,
  "C": 0.043649,
  "D": 0.043658,
  "E": 0.0433375,
  "F": 0.0433685,
  "G": 0.0436155,
  "H": 0.043587,
  "J": 0.043648,
  "K": 0.0434855,
  "L": 0.043635,
  "M": 0.043735,
  "N": 0.043631,
  "P": 0.043583,
  "Q": 0.015273,
  "R": 0.0007185,
  "S": 0.000747,
  "T": 0.0007525,
  "U": 0.0007465,
  "V": 0.0007485,
  "W": 0.000735,
  "X": 0.0007295,
  "Y": 0.000762,
  "Z": 0.000756,
  "a": 0.0007455,
  "b": 0.000752,
  "c": 0.0007435,
  "d": 0.000731,
  "e": 0.0007515,
  "f": 0.000714,
  "g": 0.0007435,
  "h": 0.0007455,
  "i": 0.0007595,
  "j": 0.0007225,
  "k": 0.0007405,
  "m": 0.000755,
  "n": 0.000721,
  "o": 0.000745,
  "p": 0.0007275,
  "q": 0.000712,
  "r": 0.0007325,
  "s": 0.00074,
  "t": 0.0007455,
  "u": 0.0007445,
  "v": 0.0007815,
  "w": 0.0007425,
  "x": 0.0007225,
  "y": 0.000752,
  "z": 0.000756
};

  Object.defineProperties(__exports, {
    LEADING: { get: () => LEADING, enumerable: true },
  });
});

// ---- docs/js/nameforge.js ----
__define("docs/js/nameforge.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Nameforge: strike a named stamp into the chain.
//
// The player picks a short name; the tool searches for a twelve-word phrase
// whose first legacy address carries that name right after the leading `1`.
// The phrase is real and the address is real. The resemblance to a name is the
// only cosmetic part.
//
// Case is a choice. Base58 tells `A` from `a`, so a name can be struck two
// ways: exactly as it was spelled, or in whatever case turns up first. The
// second is cheaper — six letters that each exist in both cases is 32 times
// cheaper — and it strikes names the first cannot, because Base58 keeps `o`
// but not `O`, and `L` but not `l`. Both are honest, and each is priced as
// itself.
//
// Difficulty is not 58^n. The character straight after the `1` is nowhere near
// uniform — twenty-two of them land about 4.3% of the time and the other
// thirty-four about 0.075% — so `1Rob` costs about what `1Andy` costs, one
// character shorter and one much rarer letter. The distribution is measured
// rather than assumed (see data/nameforge.json) and every estimate here is
// computed from it, for the actual name, never from its length.
//
// This file is the arithmetic and the rules. The searching happens in
// nameforge-worker.js, off the main thread, because a candidate costs a
// PBKDF2 and five levels of BIP-32 and there may be millions of them.

const { LEADING } = __require("docs/js/leading.js");

const BASE58 =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** The path the stamp is read from. An address only means something with one. */
const PATH = "m/44'/0'/0'/0/0";

const MIN_LENGTH = 2;
const MAX_LENGTH = 6;

/**
 * The address characters that would satisfy this position of a name.
 *
 * Everything else here is built on this. In exact mode a character stands for
 * itself alone; in any-case mode it stands for both of its cases — but only
 * those Base58 has, and Base58 is not symmetric: it keeps `o` but not `O`,
 * `i` but not `I`, `L` but not `l`. Twenty-three letters have two forms,
 * three have one, and `0` has none in either mode.
 */
function variants(char, anyCase = false) {
  if (!anyCase) return BASE58.includes(char) ? char : '';
  const both = [char.toLowerCase(), char.toUpperCase()];
  return [...new Set(both)].filter((c) => BASE58.includes(c)).join('');
}

/**
 * Trim, and nothing else. This used to force `andy` and `ANDY` both to `Andy`,
 * one spelling per name — a stand-in for a decision the player was never
 * offered. They choose the case themselves now.
 */
const normalise = (name) => String(name).trim();

/**
 * Trim and check. Returns `{ stamp }` or `{ error, kind }` rather than
 * throwing: every caller here is painting a field as the player types.
 */
function validate(name, anyCase = false) {
  const stamp = normalise(name);
  if (stamp.length < MIN_LENGTH || stamp.length > MAX_LENGTH) {
    return { error: 'length', length: stamp.length };
  }
  const bad = [...new Set([...stamp])].filter((c) => !variants(c, anyCase));
  if (bad.length) return { error: 'alphabet', bad };
  return { stamp };
}

/** Does this address carry the stamp straight after its leading `1`? */
function matches(address, stamp, anyCase = false) {
  const carried = address.slice(1, 1 + stamp.length);
  return anyCase
    ? carried.toLowerCase() === stamp.toLowerCase()
    : carried === stamp;
}

/**
 * The chance one candidate carries this stamp.
 *
 * Each position contributes the share of addresses whose character there is
 * one this name accepts, so the same arithmetic prices both modes: any-case
 * simply accepts more characters per position.
 */
function probability(stamp, anyCase = false) {
  let chance = 0;
  for (const c of variants(stamp[0], anyCase)) chance += LEADING[c] ?? 0;
  for (const char of stamp.slice(1))
    chance *= variants(char, anyCase).length / BASE58.length;
  return chance;
}

/** Candidates needed on average. The median is about 0.69 of this. */
function expectedAttempts(stamp, anyCase = false) {
  const chance = probability(stamp, anyCase);
  return chance > 0 ? 1 / chance : Number.POSITIVE_INFINITY;
}

//: Bands cut on expected attempts, not on length — length is not what makes a
//: name expensive.
const TIERS = [
  [10_000, 'COMMON'],
  [500_000, 'UNCOMMON'],
  [20_000_000, 'RARE'],
  [1_000_000_000, 'EPIC'],
  [Number.POSITIVE_INFINITY, 'LEGENDARY'],
];

const tier = (stamp, anyCase = false) => {
  const attempts = expectedAttempts(stamp, anyCase);
  return (TIERS.find(([ceiling]) => attempts < ceiling) || TIERS.at(-1))[1];
};

/** What to tell the player before they decide to wait. */
function estimate(stamp, rate, anyCase = false) {
  const attempts = expectedAttempts(stamp, anyCase);
  return {
    stamp,
    anyCase,
    tier: tier(stamp, anyCase),
    attempts,
    // The entropy actually searched — log2 of the odds. Not the 128 bits of
    // the phrase, which is a different number and would flatter the result.
    bits: Number.isFinite(attempts)
      ? Math.log2(attempts)
      : Number.POSITIVE_INFINITY,
    seconds: rate > 0 ? attempts / rate : Number.POSITIVE_INFINITY,
  };
}

/** `1Andy` and then the part nobody reads. */
const preview = (address, stamp) => {
  const kept = 1 + stamp.length;
  return (
    address.slice(0, kept) + '•'.repeat(Math.max(0, address.length - kept))
  );
};

/** A duration the way a person would say it. */
function humanise(seconds) {
  if (!Number.isFinite(seconds)) return 'never';
  if (seconds < 1) return 'under a second';
  if (seconds < 90) return `${Math.round(seconds)} seconds`;
  if (seconds < 5400) return `${Math.round(seconds / 60)} minutes`;
  if (seconds < 172800) return `${(seconds / 3600).toFixed(1)} hours`;
  return `${(seconds / 86400).toFixed(1)} days`;
}

/** How many workers to run: busy enough to be fast, not so many it locks up. */
const workerCount = () =>
  Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 4) - 1));

  Object.defineProperties(__exports, {
    BASE58: { get: () => BASE58, enumerable: true },
    PATH: { get: () => PATH, enumerable: true },
    MIN_LENGTH: { get: () => MIN_LENGTH, enumerable: true },
    MAX_LENGTH: { get: () => MAX_LENGTH, enumerable: true },
    variants: { get: () => variants, enumerable: true },
    normalise: { get: () => normalise, enumerable: true },
    validate: { get: () => validate, enumerable: true },
    matches: { get: () => matches, enumerable: true },
    probability: { get: () => probability, enumerable: true },
    expectedAttempts: { get: () => expectedAttempts, enumerable: true },
    TIERS: { get: () => TIERS, enumerable: true },
    tier: { get: () => tier, enumerable: true },
    estimate: { get: () => estimate, enumerable: true },
    preview: { get: () => preview, enumerable: true },
    humanise: { get: () => humanise, enumerable: true },
    workerCount: { get: () => workerCount, enumerable: true },
  });
});

// ---- docs/js/openings.js ----
__define("docs/js/openings.js", function (__exports, __require, __resolveUrl) {
'use strict';
// GENERATED FILE — edit data/openings.json and run tools/build_web_data.py instead.

const OPENING_VARIABLES = {
  "price": "one bitcoin in US dollars, grouped — 79 791",
  "height": "the height of the last block, grouped — 964 268",
  "pool": "the pool that mined it — Braiins Pool",
  "fee": "the fastest recommended fee in s/vByte — 3",
  "mempool": "transactions waiting in the mempool, grouped — 86 587",
  "hashrate": "the last 24h of network hashrate — 961.6 EH/s",
  "topPool": "the pool with the largest 24h share — Foundry USA",
  "topShare": "that pool's share of the last day's blocks — 21.4",
  "halvingDays": "whole days until the next halving — 595"
};

const OPENINGS = [
  {
    "id": "sudestada",
    "needs": [],
    "lines": {
      "en": [
        "BUENOS AIRES. THE SUDESTADA HAS NOT LET GO IN EIGHTEEN DAYS.",
        "",
        "The southeasterly is pushing the Río de la Plata back into the city. The Microcentro",
        "is ankle-deep, the cellars under La City have been pumping for a fortnight, and on",
        "Calle Florida the arbolitos are quoting three dollar rates at once — none of them real.",
        "",
        "An archivist who signs himself ORACLE is gone, and eight cold wallets with him.",
        "He trusts no cloud, no server, no person. He trusts words: twelve to a wallet,",
        "and not one line of them on paper.",
        "",
        "The work is simple to describe. Read what he left. Rebuild the phrases.",
        "This terminal derives the addresses for real and knocks on the live network."
      ],
      "es": [
        "BUENOS AIRES. LA SUDESTADA NO AFLOJA DESDE HACE DIECIOCHO DÍAS.",
        "",
        "El viento del sudeste empuja el Río de la Plata de vuelta sobre la ciudad. El Microcentro",
        "está con agua hasta el tobillo, los sótanos de La City llevan quince días bombeando, y en",
        "la calle Florida los arbolitos cantan tres cotizaciones a la vez — ninguna verdadera.",
        "",
        "Un archivista que firma ORACLE se fue, y con él ocho billeteras frías.",
        "No confía en la nube, ni en un servidor, ni en una persona. Confía en palabras:",
        "doce por billetera, y ni una sola escrita en papel.",
        "",
        "El trabajo se describe fácil. Leer lo que dejó. Reconstruir las frases.",
        "Esta terminal deriva las direcciones de verdad y golpea la puerta de la red en vivo."
      ],
      "pt": [
        "BUENOS AIRES. A SUDESTADA NÃO AFROUXA HÁ DEZOITO DIAS.",
        "",
        "O vento sudeste empurra o Río de la Plata de volta para dentro da cidade. O Microcentro",
        "está com água pelo tornozelo, os porões de La City bombeiam há quinze dias, e na",
        "calle Florida os arbolitos cantam três cotações ao mesmo tempo — nenhuma verdadeira.",
        "",
        "Um arquivista que assina ORACLE sumiu, e com ele oito carteiras frias.",
        "Não confia em nuvem, nem em servidor, nem em pessoa. Confia em palavras:",
        "doze por carteira, e nenhuma delas escrita no papel.",
        "",
        "O trabalho é fácil de descrever. Ler o que ele deixou. Remontar as frases.",
        "Este terminal deriva os endereços de verdade e bate na porta da rede ao vivo."
      ],
      "ru": [
        "БУЭНОС-АЙРЕС. СУДЕСТАДА НЕ ОТПУСКАЕТ ВОСЕМНАДЦАТЫЙ ДЕНЬ.",
        "",
        "Юго-восточный гонит Ла-Плату обратно в город. Микроцентро по щиколотку в воде,",
        "подвалы Ла-Сити откачивают вторую неделю, а на Флориде арболито выкрикивают",
        "три курса доллара разом — и ни один из них не настоящий.",
        "",
        "Архивист, подписывающийся ORACLE, исчез, и с ним восемь холодных кошельков.",
        "Он не доверяет ни облаку, ни серверу, ни человеку. Он доверяет словам:",
        "по двенадцать на кошелёк, и ни одного из них на бумаге.",
        "",
        "Работа описывается просто. Прочитать то, что он оставил. Собрать фразы заново.",
        "Этот терминал выводит адреса по-настоящему и стучится в живую сеть."
      ]
    }
  },
  {
    "id": "florida-rates",
    "needs": [
      "price"
    ],
    "lines": {
      "en": [
        "CALLE FLORIDA, MID-MORNING. THE ARBOLITOS ARE OUT.",
        "",
        "Three of them work the block between Lavalle and Córdoba, and each one calls a",
        "different rate for the same dollar. None of them will tell you where the number",
        "comes from. Two blocks east, a screen in a shop window says {price} for one bitcoin,",
        "and that number will not argue with anybody: it is the same in every window on earth.",
        "",
        "That is the whole reason the client came to you. A number that cannot be talked down",
        "is a number worth hiding a key behind — and ORACLE hid eight.",
        "",
        "Read his archives. Rebuild the phrases. The chain will confirm or it will not."
      ],
      "es": [
        "CALLE FLORIDA, MEDIA MAÑANA. LOS ARBOLITOS YA ESTÁN.",
        "",
        "Tres trabajan la cuadra entre Lavalle y Córdoba, y cada uno canta una cotización",
        "distinta para el mismo dólar. Ninguno te va a decir de dónde sale el número. Dos",
        "cuadras al este, una pantalla en una vidriera dice {price} por un bitcoin, y ese",
        "número no discute con nadie: es el mismo en todas las vidrieras del mundo.",
        "",
        "Por eso mismo el cliente te vino a buscar. Un número que no se puede regatear",
        "es un número detrás del cual vale la pena esconder una clave — y ORACLE escondió ocho.",
        "",
        "Leé sus archivos. Reconstruí las frases. La cadena confirma o no confirma."
      ],
      "pt": [
        "CALLE FLORIDA, MEIO DA MANHÃ. OS ARBOLITOS JÁ ESTÃO NA RUA.",
        "",
        "Três trabalham a quadra entre Lavalle e Córdoba, e cada um canta uma cotação",
        "diferente para o mesmo dólar. Nenhum vai dizer de onde sai o número. Duas quadras",
        "a leste, uma tela numa vitrine diz {price} por um bitcoin, e esse número não",
        "discute com ninguém: é o mesmo em todas as vitrines do planeta.",
        "",
        "É exatamente por isso que o cliente procurou você. Um número que não se pechincha",
        "é um número atrás do qual vale esconder uma chave — e ORACLE escondeu oito.",
        "",
        "Leia os arquivos dele. Remonte as frases. A cadeia confirma ou não confirma."
      ],
      "ru": [
        "УЛИЦА ФЛОРИДА, СЕРЕДИНА УТРА. АРБОЛИТО УЖЕ НА МЕСТАХ.",
        "",
        "Трое работают квартал между Лавалье и Кордобой, и каждый называет свой курс",
        "одного и того же доллара. Ни один не скажет, откуда взялась цифра. В двух кварталах",
        "восточнее экран в витрине показывает {price} за один биткоин — и эта цифра ни с кем",
        "не спорит: она одинакова в любой витрине на земле.",
        "",
        "Ровно поэтому клиент и пришёл к вам. За числом, которое нельзя сторговать,",
        "имеет смысл прятать ключ — и ORACLE спрятал восемь.",
        "",
        "Читайте его архивы. Собирайте фразы. Цепь подтвердит или не подтвердит."
      ]
    }
  },
  {
    "id": "who-mined-it",
    "needs": [
      "pool",
      "height"
    ],
    "lines": {
      "en": [
        "BLOCK {height}. MINED BY {pool}, ABOUT TEN MINUTES AGO.",
        "",
        "Somewhere a warehouse of machines you will never see wrote a number nobody",
        "voted on, and every ledger on the planet agreed at once. No notary, no seal,",
        "no signature from a person who could be leaned on.",
        "",
        "ORACLE liked that about it. He said a clock nobody owns is the only clock worth",
        "setting a will by, and then he put eight wallets behind twelve words each and",
        "walked out of his own archive.",
        "",
        "The client pays per recovered seed. The chain settles every claim you make here."
      ],
      "es": [
        "BLOQUE {height}. MINADO POR {pool}, HACE UNOS DIEZ MINUTOS.",
        "",
        "En algún lado, un galpón de máquinas que nunca vas a ver escribió un número que",
        "nadie votó, y todos los libros contables del planeta estuvieron de acuerdo al mismo",
        "tiempo. Sin escribano, sin sello, sin la firma de alguien a quien apretar.",
        "",
        "Eso era lo que a ORACLE le gustaba. Decía que un reloj que no es de nadie es el único",
        "reloj digno de fechar un testamento, y después puso ocho billeteras detrás de doce",
        "palabras cada una y se fue caminando de su propio archivo.",
        "",
        "El cliente paga por semilla recuperada. La cadena liquida todo lo que afirmes acá."
      ],
      "pt": [
        "BLOCO {height}. MINERADO POR {pool}, HÁ CERCA DE DEZ MINUTOS.",
        "",
        "Em algum lugar, um galpão de máquinas que você nunca vai ver escreveu um número",
        "que ninguém votou, e todos os livros-caixa do planeta concordaram de uma vez. Sem",
        "tabelião, sem selo, sem a assinatura de alguém que possa ser pressionado.",
        "",
        "Era isso que ORACLE gostava. Dizia que um relógio que não é de ninguém é o único",
        "relógio digno de datar um testamento, e depois pôs oito carteiras atrás de doze",
        "palavras cada uma e saiu andando do próprio arquivo.",
        "",
        "O cliente paga por semente recuperada. A cadeia liquida tudo o que você afirmar aqui."
      ],
      "ru": [
        "БЛОК {height}. НАМАЙНИЛ {pool}, МИНУТ ДЕСЯТЬ НАЗАД.",
        "",
        "Где-то ангар с машинами, которых вы никогда не увидите, записал число, за которое",
        "никто не голосовал, — и все бухгалтерские книги планеты согласились разом. Без",
        "нотариуса, без печати, без подписи человека, на которого можно надавить.",
        "",
        "Именно это ORACLE в ней и ценил. Он говорил, что часы, которые никому не принадлежат,",
        "единственные, по которым стоит датировать завещание, — а потом поставил восемь",
        "кошельков за двенадцать слов каждый и ушёл из собственного архива.",
        "",
        "Клиент платит за восстановленный сид. Цепь рассчитывает каждое ваше утверждение."
      ]
    }
  },
  {
    "id": "escribania-contract",
    "needs": [
      "fee"
    ],
    "lines": {
      "en": [
        "ESCRIBANÍA CERO. EIGHT FLOORS OFF RECONQUISTA, NOT ONE WINDOW.",
        "",
        "They own nothing and want to own nothing. They find. The contract is one page,",
        "the fee is wired within the hour, and nobody there will ask what else you saw.",
        "",
        "Their analysts do not think in words at all — they think in the bytes the words",
        "grew from. Hand them a phrase and they will hand you back the entropy, and then",
        "ask, politely, whether you are quite sure about the last one.",
        "",
        "Fees on the network are running {fee} s/vByte this morning, which is to say the",
        "chain is calm and nobody is in a hurry. Good weather for reading an archive."
      ],
      "es": [
        "ESCRIBANÍA CERO. OCHO PISOS EN UNA CORTADA DE RECONQUISTA, NI UNA VENTANA.",
        "",
        "No poseen nada y no quieren poseer nada. Encuentran. El contrato es de una carilla,",
        "los honorarios se transfieren dentro de la hora, y nadie ahí te va a preguntar qué",
        "más viste.",
        "",
        "Sus analistas no piensan en palabras — piensan en los bytes de los que las palabras",
        "salieron. Entregales una frase y te devuelven la entropía, y después preguntan, con",
        "toda educación, si estás del todo seguro de la última.",
        "",
        "Las comisiones de la red van a {fee} s/vByte esta mañana: la cadena está tranquila y",
        "nadie tiene apuro. Buen clima para leer un archivo."
      ],
      "pt": [
        "ESCRIBANÍA CERO. OITO ANDARES NUMA TRAVESSA DA RECONQUISTA, NENHUMA JANELA.",
        "",
        "Não possuem nada e não querem possuir nada. Encontram. O contrato é de uma lauda,",
        "os honorários caem dentro de uma hora, e ninguém ali vai perguntar o que mais você viu.",
        "",
        "Os analistas deles não pensam em palavras — pensam nos bytes de onde as palavras",
        "vieram. Entregue uma frase e devolvem a entropia, e depois perguntam, com toda a",
        "educação, se você tem mesmo certeza da última.",
        "",
        "As taxas da rede estão em {fee} s/vByte nesta manhã: a cadeia está calma e ninguém",
        "tem pressa. Bom tempo para ler um arquivo."
      ],
      "ru": [
        "ESCRIBANÍA CERO. ВОСЕМЬ ЭТАЖЕЙ В ПЕРЕУЛКЕ У РЕКОНКИСТЫ, НИ ОДНОГО ОКНА.",
        "",
        "Они ничем не владеют и не хотят владеть. Они находят. Договор на одну страницу,",
        "гонорар уходит в течение часа, и никто там не спросит, что ещё вы видели.",
        "",
        "Их аналитики вообще не думают словами — они думают байтами, из которых слова выросли.",
        "Дайте им фразу, и они вернут вам энтропию, а потом вежливо поинтересуются, точно ли",
        "вы уверены в последнем слове.",
        "",
        "Комиссии в сети сегодня утром — {fee} s/vByte: цепь спокойна, никто не торопится.",
        "Хорошая погода, чтобы читать архив."
      ]
    }
  },
  {
    "id": "martillero-estate",
    "needs": [],
    "lines": {
      "en": [
        "MARTILLERO. RECOLETA, A FIRST FLOOR ABOVE A SHUTTERED GALLERY.",
        "",
        "The auction house has handled estates in this city for four generations, and it has",
        "never once had to explain what a lot is. Now it has a problem it cannot put in a",
        "catalogue: an inheritance with no object in it. No painting, no deed, no safe.",
        "",
        "Twelve words. The heirs are in the next room and have been for six weeks.",
        "The auctioneer will not open the sale until somebody proves the lot exists.",
        "",
        "Proving it means deriving the address and reading the chain. That is what this",
        "terminal does, and it does not take the seller's word for anything."
      ],
      "es": [
        "MARTILLERO. RECOLETA, UN PRIMER PISO ARRIBA DE UNA GALERÍA CERRADA.",
        "",
        "La casa de remates viene manejando sucesiones en esta ciudad desde hace cuatro",
        "generaciones y nunca tuvo que explicar qué es un lote. Ahora tiene un problema que",
        "no entra en el catálogo: una herencia sin objeto adentro. Ni cuadro, ni escritura,",
        "ni caja fuerte.",
        "",
        "Doce palabras. Los herederos están en la sala de al lado y hace seis semanas que están.",
        "El martillero no abre el remate hasta que alguien pruebe que el lote existe.",
        "",
        "Probarlo es derivar la dirección y leer la cadena. Eso hace esta terminal, y no le",
        "cree la palabra a ningún vendedor."
      ],
      "pt": [
        "MARTILLERO. RECOLETA, UM PRIMEIRO ANDAR SOBRE UMA GALERIA FECHADA.",
        "",
        "A casa de leilões cuida de espólios nesta cidade há quatro gerações e nunca precisou",
        "explicar o que é um lote. Agora tem um problema que não cabe no catálogo: uma herança",
        "sem objeto dentro. Nem quadro, nem escritura, nem cofre.",
        "",
        "Doze palavras. Os herdeiros estão na sala ao lado e já faz seis semanas.",
        "O leiloeiro não abre o pregão até alguém provar que o lote existe.",
        "",
        "Provar é derivar o endereço e ler a cadeia. É o que este terminal faz, e ele não",
        "acredita na palavra de vendedor nenhum."
      ],
      "ru": [
        "MARTILLERO. РЕКОЛЕТА, ВТОРОЙ ЭТАЖ НАД ЗАКРЫТОЙ ГАЛЕРЕЕЙ.",
        "",
        "Аукционный дом ведёт наследства в этом городе четыре поколения и ни разу не должен",
        "был объяснять, что такое лот. Теперь у него задача, которая в каталог не помещается:",
        "наследство, внутри которого нет предмета. Ни картины, ни купчей, ни сейфа.",
        "",
        "Двенадцать слов. Наследники в соседней комнате — уже шесть недель.",
        "Аукционист не откроет торги, пока кто-нибудь не докажет, что лот существует.",
        "",
        "Доказать — значит вывести адрес и прочитать цепь. Именно это делает терминал,",
        "и ничьё слово он на веру не берёт."
      ]
    }
  },
  {
    "id": "bajofondo-port",
    "needs": [
      "mempool"
    ],
    "lines": {
      "en": [
        "BAJOFONDO. DÁRSENA SUR, WHERE THE CRANES STOPPED AND NOBODY WROTE IT DOWN.",
        "",
        "Everything in this yard is waiting for something. Containers waiting on paperwork,",
        "paperwork waiting on a signature, a signature waiting on a man who stopped coming in.",
        "",
        "The mempool is holding {mempool} transactions tonight, all of them waiting too, and",
        "the comparison is not lost on your client. He says the difference is that the chain",
        "clears eventually and the port does not.",
        "",
        "He has a phrase. Most of it. He wants to know what the rest of it is worth before he",
        "decides who else gets told it exists."
      ],
      "es": [
        "BAJOFONDO. DÁRSENA SUR, DONDE LAS GRÚAS PARARON Y NADIE LO ANOTÓ.",
        "",
        "Todo en este playón está esperando algo. Contenedores que esperan papeles, papeles que",
        "esperan una firma, una firma que espera a un tipo que dejó de venir.",
        "",
        "El mempool tiene {mempool} transacciones esta noche, todas esperando también, y la",
        "comparación no se le escapa a tu cliente. Dice que la diferencia es que la cadena",
        "termina despejando y el puerto no.",
        "",
        "Tiene una frase. Casi toda. Quiere saber cuánto vale el resto antes de decidir a quién",
        "más le cuenta que existe."
      ],
      "pt": [
        "BAJOFONDO. DÁRSENA SUR, ONDE OS GUINDASTES PARARAM E NINGUÉM ANOTOU.",
        "",
        "Tudo neste pátio está esperando alguma coisa. Contêineres esperando papelada, papelada",
        "esperando assinatura, assinatura esperando um sujeito que parou de aparecer.",
        "",
        "O mempool segura {mempool} transações esta noite, todas esperando também, e a comparação",
        "não escapa ao seu cliente. Ele diz que a diferença é que a cadeia acaba limpando e o",
        "porto não.",
        "",
        "Ele tem uma frase. Quase toda. Quer saber quanto vale o resto antes de decidir para",
        "quem mais conta que ela existe."
      ],
      "ru": [
        "BAJOFONDO. ДАРСЕНА-СУР, ГДЕ КРАНЫ ВСТАЛИ И НИКТО ЭТОГО НЕ ЗАПИСАЛ.",
        "",
        "Всё на этой площадке чего-то ждёт. Контейнеры ждут бумаг, бумаги ждут подписи,",
        "подпись ждёт человека, который перестал приходить.",
        "",
        "В мемпуле сегодня ночью {mempool} транзакций — они тоже ждут, и сравнение от вашего",
        "клиента не ускользает. Он говорит, разница в том, что цепь рано или поздно разгребает,",
        "а порт — нет.",
        "",
        "У него есть фраза. Почти вся. Он хочет знать, сколько стоит остаток, прежде чем решит,",
        "кому ещё сказать, что она существует."
      ]
    }
  },
  {
    "id": "aleph-basement",
    "needs": [],
    "lines": {
      "en": [
        "ALEPH. SAN TELMO, IF THE RUMOURS ARE TRUE, AND THEY USUALLY ARE NOT.",
        "",
        "Nobody has an address for them. Work arrives as a scanned page with the letterhead",
        "cut off, and payment arrives before you have agreed to anything, which is its own",
        "kind of pressure.",
        "",
        "The page this time is a list of nineteen words in a hand that changes halfway through.",
        "Twelve of them are a wallet. Which twelve is the question, and the checksum is the",
        "only thing in this city that will answer it honestly.",
        "",
        "Read it. Test it. The chain does not care whose handwriting it was."
      ],
      "es": [
        "ALEPH. SAN TELMO, SI LOS RUMORES SON CIERTOS, Y NORMALMENTE NO LO SON.",
        "",
        "Nadie tiene una dirección de ellos. El trabajo llega como una página escaneada con el",
        "membrete recortado, y el pago llega antes de que hayas aceptado nada, lo cual es una",
        "forma de presión en sí misma.",
        "",
        "La página, esta vez, es una lista de diecinueve palabras con una letra que cambia a",
        "mitad de camino. Doce son una billetera. Cuáles doce es la pregunta, y la suma de",
        "comprobación es lo único en esta ciudad que la va a contestar con honestidad.",
        "",
        "Leela. Probala. A la cadena no le importa de quién era la letra."
      ],
      "pt": [
        "ALEPH. SAN TELMO, SE OS BOATOS FOREM VERDADE, E NORMALMENTE NÃO SÃO.",
        "",
        "Ninguém tem um endereço deles. O trabalho chega como uma página digitalizada com o",
        "timbre cortado, e o pagamento chega antes de você concordar com qualquer coisa, o que",
        "é um tipo de pressão por si só.",
        "",
        "A página, desta vez, é uma lista de dezenove palavras numa letra que muda no meio do",
        "caminho. Doze são uma carteira. Quais doze é a pergunta, e a soma de verificação é a",
        "única coisa nesta cidade que vai responder com honestidade.",
        "",
        "Leia. Teste. A cadeia não liga para de quem era a caligrafia."
      ],
      "ru": [
        "ALEPH. САН-ТЕЛЬМО, ЕСЛИ СЛУХИ ПРАВДА, А ОБЫЧНО ОНИ НЕТ.",
        "",
        "Адреса у них нет ни у кого. Работа приходит отсканированной страницей с обрезанной",
        "шапкой, а оплата приходит раньше, чем вы на что-то согласились, — и это отдельный",
        "вид давления.",
        "",
        "Страница на этот раз — список из девятнадцати слов почерком, который меняется на",
        "середине. Двенадцать из них — кошелёк. Какие именно двенадцать — вопрос, и контрольная",
        "сумма единственное в этом городе, что ответит на него честно.",
        "",
        "Читайте. Проверяйте. Цепи всё равно, чей это был почерк."
      ]
    }
  },
  {
    "id": "hashrate-night",
    "needs": [
      "hashrate"
    ],
    "lines": {
      "en": [
        "THREE IN THE MORNING. {hashrate} OF MACHINES THAT DO NOT SLEEP.",
        "",
        "Every one of them is guessing. That is the whole trick: a planet's worth of hardware",
        "throwing numbers at a wall, and roughly every ten minutes one of them sticks. Nothing",
        "about it is clever. It is just expensive to lie.",
        "",
        "ORACLE wrote that line in the margin of a notebook the client photographed badly, and",
        "underneath it, four words and a gap where the fifth should be.",
        "",
        "A twelve-word phrase carries four bits of checksum. One missing word leaves about a",
        "hundred and twenty-eight candidates standing. That is a night's work, not a miracle."
      ],
      "es": [
        "TRES DE LA MAÑANA. {hashrate} DE MÁQUINAS QUE NO DUERMEN.",
        "",
        "Todas están adivinando. Ese es todo el truco: un planeta entero de hardware tirándole",
        "números a una pared, y cada diez minutos más o menos uno pega. No hay nada ingenioso",
        "en eso. Simplemente sale caro mentir.",
        "",
        "ORACLE escribió esa frase al margen de un cuaderno que el cliente fotografió mal, y",
        "debajo, cuatro palabras y un hueco donde debería ir la quinta.",
        "",
        "Una frase de doce palabras lleva cuatro bits de checksum. Una palabra faltante deja",
        "unos ciento veintiocho candidatos en pie. Eso es una noche de trabajo, no un milagro."
      ],
      "pt": [
        "TRÊS DA MANHÃ. {hashrate} DE MÁQUINAS QUE NÃO DORMEM.",
        "",
        "Todas estão chutando. É esse o truque inteiro: um planeta de hardware jogando números",
        "contra uma parede, e mais ou menos a cada dez minutos um cola. Não há nada de engenhoso",
        "nisso. Simplesmente sai caro mentir.",
        "",
        "ORACLE escreveu essa linha na margem de um caderno que o cliente fotografou mal, e",
        "embaixo, quatro palavras e um vão onde deveria estar a quinta.",
        "",
        "Uma frase de doze palavras carrega quatro bits de checksum. Uma palavra faltando deixa",
        "uns cento e vinte e oito candidatos de pé. Isso é uma noite de trabalho, não um milagre."
      ],
      "ru": [
        "ТРИ ЧАСА НОЧИ. {hashrate} МАШИН, КОТОРЫЕ НЕ СПЯТ.",
        "",
        "Все они гадают. В этом весь фокус: планета железа швыряет числа в стену, и примерно",
        "раз в десять минут одно прилипает. Ничего изящного тут нет. Просто врать дорого.",
        "",
        "ORACLE написал эту строчку на полях тетради, которую клиент сфотографировал плохо,",
        "а под ней — четыре слова и пробел там, где должно быть пятое.",
        "",
        "Фраза из двенадцати слов несёт четыре бита контрольной суммы. Одно пропущенное слово",
        "оставляет на ногах около ста двадцати восьми кандидатов. Это ночь работы, не чудо."
      ]
    }
  },
  {
    "id": "concentration",
    "needs": [
      "topPool",
      "topShare"
    ],
    "lines": {
      "en": [
        "{topPool} FOUND {topShare}% OF THE LAST DAY'S BLOCKS.",
        "",
        "Your client at CRUZ DEL SUR reads that number the way a navigator reads a drifting",
        "compass. Not broken. Not yet. Worth watching, and worth writing down every morning",
        "in the same column of the same book, which is what they have done since Paseo Colón",
        "was still a customs road.",
        "",
        "They keep records the old way because they do not believe anything that cannot be",
        "checked twice. Which is precisely why they want a seed proven, not asserted.",
        "",
        "Derive it. Query it. Bring back something the ledger already agrees with."
      ],
      "es": [
        "{topPool} ENCONTRÓ EL {topShare}% DE LOS BLOQUES DEL ÚLTIMO DÍA.",
        "",
        "Tu cliente en CRUZ DEL SUR lee ese número como un navegante lee una brújula que se",
        "va. No está rota. Todavía no. Vale la pena mirarla, y vale la pena anotarla cada",
        "mañana en la misma columna del mismo libro, que es lo que hacen desde que Paseo Colón",
        "todavía era camino de aduana.",
        "",
        "Llevan registros a la antigua porque no le creen a nada que no se pueda verificar dos",
        "veces. Que es exactamente por qué quieren una semilla probada, no afirmada.",
        "",
        "Derivala. Consultala. Traé algo con lo que el libro mayor ya esté de acuerdo."
      ],
      "pt": [
        "{topPool} ENCONTROU {topShare}% DOS BLOCOS DO ÚLTIMO DIA.",
        "",
        "Seu cliente na CRUZ DEL SUR lê esse número como um navegador lê uma bússola que",
        "desgarra. Não está quebrada. Ainda não. Vale observar, e vale anotar toda manhã na",
        "mesma coluna do mesmo livro, que é o que fazem desde quando o Paseo Colón ainda era",
        "estrada de alfândega.",
        "",
        "Mantêm registros à moda antiga porque não acreditam em nada que não possa ser conferido",
        "duas vezes. Que é exatamente por que querem uma semente provada, não afirmada.",
        "",
        "Derive. Consulte. Traga algo com que o livro-razão já concorde."
      ],
      "ru": [
        "{topPool} НАШЁЛ {topShare}% БЛОКОВ ЗА ПОСЛЕДНИЕ СУТКИ.",
        "",
        "Ваш клиент в CRUZ DEL SUR читает эту цифру, как штурман читает уходящий компас.",
        "Не сломан. Пока нет. Стоит следить и стоит записывать каждое утро в ту же колонку",
        "той же книги — что они и делают с тех пор, когда Пасео-Колон был ещё таможенной дорогой.",
        "",
        "Они ведут записи по старинке, потому что не верят ничему, что нельзя проверить дважды.",
        "Ровно поэтому им нужен сид доказанный, а не заявленный.",
        "",
        "Выведите его. Запросите цепь. Принесите то, с чем реестр уже согласен."
      ]
    }
  },
  {
    "id": "salar-towers",
    "needs": [
      "price"
    ],
    "lines": {
      "en": [
        "CATALINAS NORTE. THE SALAR FLOOR IS LIT AND EMPTY, AS USUAL.",
        "",
        "Lithium money built these towers and lithium money is patient in a way this city",
        "finds insulting. SALAR does not trade, does not comment, and does not return calls",
        "from anyone whose name is in a newspaper.",
        "",
        "They have one instruction for you and it fits on a compliment slip: confirm the",
        "wallet exists, confirm what it has done, do not touch it. At {price} a coin they are",
        "not curious about the balance. They are curious about the history.",
        "",
        "Every address here is derived for real. Every balance is read off the live chain."
      ],
      "es": [
        "CATALINAS NORTE. EL PISO DE SALAR ESTÁ ILUMINADO Y VACÍO, COMO SIEMPRE.",
        "",
        "La plata del litio levantó estas torres, y la plata del litio es paciente de una manera",
        "que esta ciudad toma como una ofensa. SALAR no opera, no comenta, y no devuelve llamadas",
        "de nadie cuyo nombre haya salido en un diario.",
        "",
        "Tienen una sola instrucción para vos y entra en una tarjetita: confirmá que la billetera",
        "existe, confirmá qué hizo, no la toques. A {price} la moneda no les da curiosidad el",
        "saldo. Les da curiosidad la historia.",
        "",
        "Acá cada dirección se deriva de verdad. Cada saldo se lee de la cadena en vivo."
      ],
      "pt": [
        "CATALINAS NORTE. O ANDAR DA SALAR ESTÁ ACESO E VAZIO, COMO SEMPRE.",
        "",
        "Dinheiro de lítio ergueu estas torres, e dinheiro de lítio é paciente de um jeito que",
        "esta cidade acha ofensivo. A SALAR não opera, não comenta, e não retorna ligação de",
        "ninguém cujo nome tenha saído em jornal.",
        "",
        "Têm uma única instrução para você e cabe num cartãozinho: confirme que a carteira",
        "existe, confirme o que ela fez, não toque nela. A {price} a moeda, não é o saldo que",
        "lhes dá curiosidade. É o histórico.",
        "",
        "Aqui cada endereço é derivado de verdade. Cada saldo é lido da cadeia ao vivo."
      ],
      "ru": [
        "КАТАЛИНАС-НОРТЕ. ЭТАЖ SALAR ОСВЕЩЁН И ПУСТ, КАК ОБЫЧНО.",
        "",
        "Литиевые деньги построили эти башни, и литиевые деньги терпеливы так, что этот город",
        "считает это оскорблением. SALAR не торгует, не комментирует и не перезванивает никому,",
        "чьё имя попадало в газету.",
        "",
        "У них для вас одна инструкция, и она помещается на визитке: подтвердите, что кошелёк",
        "существует, подтвердите, что он делал, не трогайте его. При {price} за монету их",
        "интересует не баланс. Их интересует история.",
        "",
        "Здесь каждый адрес выводится по-настоящему. Каждый баланс читается из живой цепи."
      ]
    }
  },
  {
    "id": "sanatorio-records",
    "needs": [],
    "lines": {
      "en": [
        "SANATORIO NORTE. BARRIO NORTE, THE RECORDS FLOOR, WHICH IS A BASEMENT.",
        "",
        "Forty years of files that were never meant to be read twice, and one administrator",
        "who has decided, late in her career, that the difference between a record and a rumour",
        "is whether anyone can check it.",
        "",
        "A patient left an envelope with the front desk in the winter and did not come back",
        "for it. Inside: no name, no instruction, twelve words in block capitals.",
        "",
        "She will not hand it to a bank and she will not hand it to a lawyer. She wants to know",
        "what it is first. Derive the addresses and go and look."
      ],
      "es": [
        "SANATORIO NORTE. BARRIO NORTE, EL PISO DE ARCHIVOS, QUE ES UN SÓTANO.",
        "",
        "Cuarenta años de expedientes que nunca se pensaron para leerse dos veces, y una",
        "administradora que decidió, tarde en su carrera, que la diferencia entre un registro",
        "y un rumor es si alguien lo puede verificar.",
        "",
        "Un paciente dejó un sobre en la recepción en invierno y no volvió a buscarlo.",
        "Adentro: sin nombre, sin instrucción, doce palabras en mayúscula de imprenta.",
        "",
        "No se lo va a dar a un banco ni a un abogado. Primero quiere saber qué es.",
        "Derivá las direcciones y andá a mirar."
      ],
      "pt": [
        "SANATORIO NORTE. BARRIO NORTE, O ANDAR DOS ARQUIVOS, QUE É UM PORÃO.",
        "",
        "Quarenta anos de fichas que nunca foram feitas para serem lidas duas vezes, e uma",
        "administradora que decidiu, tarde na carreira, que a diferença entre um registro e um",
        "boato é se alguém consegue conferir.",
        "",
        "Um paciente deixou um envelope na recepção no inverno e não voltou para buscar.",
        "Dentro: sem nome, sem instrução, doze palavras em maiúsculas de forma.",
        "",
        "Ela não vai entregar isso a um banco nem a um advogado. Primeiro quer saber o que é.",
        "Derive os endereços e vá olhar."
      ],
      "ru": [
        "SANATORIO NORTE. БАРРИО-НОРТЕ, АРХИВНЫЙ ЭТАЖ, КОТОРЫЙ НА САМОМ ДЕЛЕ ПОДВАЛ.",
        "",
        "Сорок лет карточек, которые не рассчитывали читать дважды, и заведующая, решившая",
        "поздно в своей карьере, что разница между записью и слухом — в том, может ли",
        "кто-нибудь это проверить.",
        "",
        "Пациент оставил на стойке конверт зимой и не вернулся за ним.",
        "Внутри: ни имени, ни указаний, двенадцать слов печатными буквами.",
        "",
        "Она не отдаст его ни банку, ни адвокату. Сначала она хочет знать, что это.",
        "Выведите адреса и посмотрите."
      ]
    }
  },
  {
    "id": "mesa-entradas",
    "needs": [
      "height"
    ],
    "lines": {
      "en": [
        "MESA DE ENTRADAS. BALVANERA. TAKE A NUMBER; THE NUMBER MEANS NOTHING.",
        "",
        "Everything here is filed, stamped, and impossible to find. The clerk who called you",
        "has spent nineteen years learning exactly how a document goes missing while remaining,",
        "technically, on the premises.",
        "",
        "Which is why he is fascinated by block {height}. Filed once, stamped by everybody,",
        "and findable by anyone who asks — no window, no queue, no form 4-B.",
        "",
        "He has an entry in a ledger that references a wallet nobody ever indexed. He would",
        "like it looked up properly, for once."
      ],
      "es": [
        "MESA DE ENTRADAS. BALVANERA. SACÁ NÚMERO; EL NÚMERO NO SIGNIFICA NADA.",
        "",
        "Acá todo está caratulado, sellado, e imposible de encontrar. El empleado que te llamó",
        "lleva diecinueve años aprendiendo exactamente cómo se pierde un documento sin dejar,",
        "técnicamente, de estar en el edificio.",
        "",
        "Por eso lo fascina el bloque {height}. Presentado una vez, sellado por todos, y",
        "encontrable por cualquiera que pregunte — sin ventanilla, sin cola, sin formulario 4-B.",
        "",
        "Tiene un asiento en un libro que menciona una billetera que nunca nadie indexó.",
        "Le gustaría que se la buscara bien, por una vez."
      ],
      "pt": [
        "MESA DE ENTRADAS. BALVANERA. PEGUE UMA SENHA; A SENHA NÃO SIGNIFICA NADA.",
        "",
        "Aqui tudo é protocolado, carimbado e impossível de achar. O funcionário que ligou para",
        "você passou dezenove anos aprendendo exatamente como um documento some sem deixar,",
        "tecnicamente, de estar no prédio.",
        "",
        "É por isso que o bloco {height} o fascina. Protocolado uma vez, carimbado por todo",
        "mundo, e localizável por qualquer um que pergunte — sem guichê, sem fila, sem",
        "formulário 4-B.",
        "",
        "Ele tem um lançamento num livro que menciona uma carteira que ninguém jamais indexou.",
        "Gostaria que fosse consultada direito, pelo menos uma vez."
      ],
      "ru": [
        "MESA DE ENTRADAS. БАЛЬВАНЕРА. ВОЗЬМИТЕ НОМЕРОК; НОМЕРОК НИЧЕГО НЕ ЗНАЧИТ.",
        "",
        "Здесь всё подшито, проштамповано и совершенно ненаходимо. Служащий, который вам",
        "позвонил, девятнадцать лет изучал, как именно документ пропадает, формально оставаясь",
        "в здании.",
        "",
        "Поэтому его завораживает блок {height}. Подан один раз, проштампован всеми и доступен",
        "любому, кто спросит, — без окошка, без очереди, без формы 4-Б.",
        "",
        "У него есть запись в книге, ссылающаяся на кошелёк, который никто никогда не",
        "индексировал. Ему хотелось бы, чтобы хоть раз посмотрели как следует."
      ]
    }
  },
  {
    "id": "halving-clock",
    "needs": [
      "halvingDays"
    ],
    "lines": {
      "en": [
        "{halvingDays} DAYS UNTIL THE REWARD HALVES. IT WILL NOT BE PUT TO A VOTE.",
        "",
        "That is the part this city cannot get over. Everyone here has watched a currency be",
        "renamed, redenominated and quietly emptied out, always by somebody with a signature",
        "and a reason. This one just does the arithmetic it said it would do, on schedule,",
        "in public, with nobody to petition.",
        "",
        "ORACLE thought that was the only honest calendar ever printed, and he set his",
        "archive by it. Eight wallets, eight riddles, and a note that says the dates matter.",
        "",
        "Open the files. The chain keeps its own time and will not adjust it for you."
      ],
      "es": [
        "{halvingDays} DÍAS HASTA QUE LA RECOMPENSA SE PARTA AL MEDIO. NO SE VOTA.",
        "",
        "Esa es la parte que esta ciudad no puede superar. Todo el mundo acá vio una moneda",
        "cambiar de nombre, quitarse ceros y vaciarse en silencio, siempre por alguien con una",
        "firma y una razón. Esta simplemente hace la cuenta que dijo que iba a hacer, en fecha,",
        "en público, y no hay a quién presentarle un recurso.",
        "",
        "ORACLE pensaba que era el único calendario honesto jamás impreso, y ordenó su archivo",
        "con él. Ocho billeteras, ocho acertijos, y una nota que dice que las fechas importan.",
        "",
        "Abrí los archivos. La cadena lleva su propio tiempo y no lo va a ajustar por vos."
      ],
      "pt": [
        "{halvingDays} DIAS ATÉ A RECOMPENSA CAIR PELA METADE. NÃO VAI À VOTAÇÃO.",
        "",
        "É essa a parte que esta cidade não consegue superar. Todo mundo aqui já viu uma moeda",
        "ser renomeada, cortar zeros e se esvaziar em silêncio, sempre por alguém com uma",
        "assinatura e um motivo. Esta simplesmente faz a conta que disse que faria, na data,",
        "em público, e não há a quem recorrer.",
        "",
        "ORACLE achava que era o único calendário honesto já impresso, e organizou o arquivo",
        "por ele. Oito carteiras, oito enigmas, e um bilhete dizendo que as datas importam.",
        "",
        "Abra os arquivos. A cadeia guarda o próprio tempo e não vai ajustá-lo para você."
      ],
      "ru": [
        "{halvingDays} ДНЕЙ ДО ТОГО, КАК НАГРАДА УПАДЁТ ВДВОЕ. ЭТО НЕ СТАВЯТ НА ГОЛОСОВАНИЕ.",
        "",
        "Вот с чем этот город не может смириться. Здесь каждый видел, как валюту переименовывали,",
        "деноминировали и тихо опустошали — всегда кто-то с подписью и с обоснованием. А эта",
        "просто делает арифметику, которую обещала, в срок, публично, и жаловаться некому.",
        "",
        "ORACLE считал это единственным честным календарём, который когда-либо печатали, и",
        "выстроил по нему свой архив. Восемь кошельков, восемь загадок и записка: даты важны.",
        "",
        "Откройте дела. Цепь ведёт собственное время и подводить его под вас не станет."
      ]
    }
  },
  {
    "id": "block-just-landed",
    "needs": [
      "height",
      "pool",
      "fee"
    ],
    "lines": {
      "en": [
        "BLOCK {height} JUST LANDED. {pool} TOOK IT. FEES AT {fee} s/vByte.",
        "",
        "You have the window open on the second monitor the way other people leave a radio on.",
        "Ten minutes, give or take, forever, whether or not anyone is watching — which is more",
        "than can be said for the courts, the registry, or the exchange on Sarmiento.",
        "",
        "The folder on the desk is thinner than the fee you are charging for it: a photograph",
        "of a notebook page, a client who will not say how they came by it, and eight wallets",
        "that have not moved in years.",
        "",
        "Start with CASES. The chain will tell you which parts of the story are true."
      ],
      "es": [
        "ACABA DE ENTRAR EL BLOQUE {height}. LO SACÓ {pool}. COMISIONES A {fee} s/vByte.",
        "",
        "Tenés la ventana abierta en el segundo monitor como otros dejan una radio prendida.",
        "Diez minutos, más o menos, para siempre, mire alguien o no — que es más de lo que se",
        "puede decir de los tribunales, del registro, o de la casa de cambio de Sarmiento.",
        "",
        "La carpeta sobre el escritorio es más flaca que los honorarios que estás cobrando por",
        "ella: una foto de una hoja de cuaderno, un cliente que no dice cómo llegó a tenerla,",
        "y ocho billeteras que no se mueven hace años.",
        "",
        "Empezá por CASES. La cadena te va a decir qué partes de la historia son ciertas."
      ],
      "pt": [
        "O BLOCO {height} ACABOU DE ENTRAR. {pool} LEVOU. TAXAS A {fee} s/vByte.",
        "",
        "Você deixa a janela aberta no segundo monitor do jeito que outras pessoas deixam um",
        "rádio ligado. Dez minutos, mais ou menos, para sempre, com alguém olhando ou não — o",
        "que é mais do que se pode dizer dos tribunais, do cartório, ou da casa de câmbio da",
        "Sarmiento.",
        "",
        "A pasta sobre a mesa é mais fina que os honorários que você está cobrando por ela: uma",
        "foto de uma folha de caderno, um cliente que não diz como chegou a ela, e oito",
        "carteiras que não se mexem há anos.",
        "",
        "Comece por CASES. A cadeia vai dizer quais partes da história são verdade."
      ],
      "ru": [
        "ТОЛЬКО ЧТО ПРИШЁЛ БЛОК {height}. ЕГО ВЗЯЛ {pool}. КОМИССИИ — {fee} s/vByte.",
        "",
        "Окно у вас открыто на втором мониторе так, как другие оставляют включённым радио.",
        "Десять минут, плюс-минус, вечно, смотрит на это кто-нибудь или нет, — чего не скажешь",
        "ни о судах, ни о реестре, ни об обменнике на Сармьенто.",
        "",
        "Папка на столе тоньше, чем гонорар, который вы за неё берёте: фотография тетрадной",
        "страницы, клиент, который не говорит, как она к нему попала, и восемь кошельков,",
        "не двигавшихся годами.",
        "",
        "Начните с CASES. Цепь скажет, какие части этой истории правда."
      ]
    }
  },
  {
    "id": "quiet-chain",
    "needs": [
      "fee",
      "mempool"
    ],
    "lines": {
      "en": [
        "A QUIET NIGHT ON THE NETWORK: {mempool} WAITING, {fee} s/vByte TO JUMP THE LINE.",
        "",
        "Quiet is when the work gets done. No congestion, no panic, no reason for anyone to",
        "be watching a decade-old address that has not spent a satoshi since before the",
        "current government.",
        "",
        "The client's instruction was one sentence long and you have read it four times:",
        "find out whether the words are a wallet, and if they are, find out whether it is",
        "the wallet they were told it is.",
        "",
        "Those are two different questions. The checksum answers the first. The chain answers",
        "the second."
      ],
      "es": [
        "NOCHE TRANQUILA EN LA RED: {mempool} ESPERANDO, {fee} s/vByte PARA SALTEAR LA COLA.",
        "",
        "La tranquilidad es cuando se trabaja. Sin congestión, sin pánico, sin motivo para que",
        "nadie esté mirando una dirección de hace diez años que no gastó un satoshi desde antes",
        "de este gobierno.",
        "",
        "La instrucción del cliente tenía una sola oración y la leíste cuatro veces: averiguá",
        "si las palabras son una billetera, y si lo son, averiguá si es la billetera que le",
        "dijeron que era.",
        "",
        "Son dos preguntas distintas. La suma de comprobación contesta la primera. La cadena",
        "contesta la segunda."
      ],
      "pt": [
        "NOITE CALMA NA REDE: {mempool} ESPERANDO, {fee} s/vByte PARA FURAR A FILA.",
        "",
        "A calma é quando o trabalho anda. Sem congestionamento, sem pânico, sem motivo para",
        "alguém estar de olho num endereço de dez anos atrás que não gasta um satoshi desde",
        "antes do governo atual.",
        "",
        "A instrução do cliente tinha uma frase só e você leu quatro vezes: descubra se as",
        "palavras são uma carteira, e se forem, descubra se é a carteira que disseram que era.",
        "",
        "São duas perguntas diferentes. A soma de verificação responde a primeira. A cadeia",
        "responde a segunda."
      ],
      "ru": [
        "ТИХАЯ НОЧЬ В СЕТИ: {mempool} В ОЧЕРЕДИ, {fee} s/vByte ЧТОБЫ ЕЁ ОБОЙТИ.",
        "",
        "Тихо — это когда работается. Ни заторов, ни паники, ни повода кому-либо смотреть на",
        "десятилетний адрес, не потративший ни сатоши ещё до нынешнего правительства.",
        "",
        "Инструкция клиента была длиной в одно предложение, и вы прочли её четыре раза:",
        "выясните, кошелёк ли эти слова, и если да — выясните, тот ли это кошелёк, о котором",
        "ему сказали.",
        "",
        "Это два разных вопроса. На первый отвечает контрольная сумма. На второй — цепь."
      ]
    }
  },
  {
    "id": "the-ledger-remembers",
    "needs": [
      "price",
      "height"
    ],
    "lines": {
      "en": [
        "ONE COIN: {price}. LAST BLOCK: {height}. NEITHER NUMBER CARES WHO IS ASKING.",
        "",
        "That is the joke the whole trade turns on. In this city a number is a negotiating",
        "position — the official rate, the blue rate, the rate your cousin can get you before",
        "six. Then there is the ledger, which has been keeping the same accounts since 2009",
        "and has never once been persuaded of anything.",
        "",
        "Eight wallets. Eight riddles. A dead man's filing system and a client with a deadline.",
        "",
        "You do not need to trust the client. You do not need to trust ORACLE. Derive the",
        "address, ask the network, and believe only what comes back."
      ],
      "es": [
        "UNA MONEDA: {price}. ÚLTIMO BLOQUE: {height}. A NINGÚN NÚMERO LE IMPORTA QUIÉN PREGUNTA.",
        "",
        "Ese es el chiste sobre el que gira todo el oficio. En esta ciudad un número es una",
        "posición de negociación — el oficial, el blue, el que te consigue tu primo antes de",
        "las seis. Y después está el libro mayor, que lleva las mismas cuentas desde 2009 y",
        "nunca se dejó convencer de nada.",
        "",
        "Ocho billeteras. Ocho acertijos. El sistema de archivo de un muerto y un cliente con",
        "fecha límite.",
        "",
        "No hace falta que le creas al cliente. No hace falta que le creas a ORACLE. Derivá la",
        "dirección, preguntale a la red, y creé sólo lo que vuelve."
      ],
      "pt": [
        "UMA MOEDA: {price}. ÚLTIMO BLOCO: {height}. NENHUM DOS DOIS LIGA PARA QUEM PERGUNTA.",
        "",
        "É essa a piada sobre a qual gira o ofício inteiro. Nesta cidade um número é uma posição",
        "de negociação — o oficial, o paralelo, o que seu primo consegue antes das seis. E aí",
        "existe o livro-razão, que mantém as mesmas contas desde 2009 e nunca se deixou",
        "convencer de nada.",
        "",
        "Oito carteiras. Oito enigmas. O sistema de arquivo de um morto e um cliente com prazo.",
        "",
        "Você não precisa confiar no cliente. Não precisa confiar em ORACLE. Derive o endereço,",
        "pergunte à rede, e acredite só no que voltar."
      ],
      "ru": [
        "МОНЕТА: {price}. ПОСЛЕДНИЙ БЛОК: {height}. НИ ОДНОМУ ИЗ ЧИСЕЛ НЕВАЖНО, КТО СПРАШИВАЕТ.",
        "",
        "На этой шутке держится всё ремесло. В этом городе число — переговорная позиция:",
        "официальный курс, синий курс, курс, который двоюродный брат достанет до шести. А потом",
        "есть реестр, который ведёт те же счета с 2009 года и ни разу ни в чём не дал себя",
        "убедить.",
        "",
        "Восемь кошельков. Восемь загадок. Картотека покойника и клиент со сроком.",
        "",
        "Вам не нужно верить клиенту. Вам не нужно верить ORACLE. Выведите адрес, спросите",
        "сеть и верьте только тому, что вернулось."
      ]
    }
  }
];

  Object.defineProperties(__exports, {
    OPENING_VARIABLES: { get: () => OPENING_VARIABLES, enumerable: true },
    OPENINGS: { get: () => OPENINGS, enumerable: true },
  });
});

// ---- docs/js/opening.js ----
__define("docs/js/opening.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Which of the sixteen openings the page shows, and the figures that fill it.
//
// The page used to open on one fixed prologue. It now opens on one of sixteen,
// most of them written around numbers read off the chain a moment earlier: what
// a coin costs, which pool took the last block, how deep the mempool is.
//
// The rule that keeps it honest is that an opening is only offered once every
// figure it asks for has actually arrived. Four of them ask for nothing, so a
// blocked request, a rate limit or a dead explorer still opens on prose that
// reads correctly rather than on a sentence with a hole in it.

const { OPENINGS } = __require("docs/js/openings.js");

const PLACEHOLDER = /\{(\w+)\}/g;

/** 964268 -> '964 268'. Thin spaces are how a chain height is usually set. */
const group = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return Math.round(n).toLocaleString('en-US').replace(/,/g, ' ');
};

/** The openings every one of whose figures is present and non-empty. */
const available = (figures) =>
  OPENINGS.filter((o) => (o.needs || []).every((n) => figures[n]));

/**
 * One opening the given figures can actually fill.
 *
 * Never throws: the four that ask for nothing are always in the running, so an
 * empty `figures` still returns something printable.
 */
function choose(figures, random = Math.random, { mention = null } = {}) {
  const pool = available(figures);
  const fallback = pool.length
    ? pool
    : OPENINGS.filter((o) => !(o.needs || []).length);
  const about = mention
    ? fallback.filter((o) => (o.lines.en || []).join(' ').includes(mention))
    : [];
  const usable = about.length ? about : fallback;
  return usable[Math.floor(random() * usable.length)] || OPENINGS[0];
}

/** The opening in `lang`, with its placeholders filled in. */
function render(opening, lang, figures) {
  const lines = opening.lines[lang] || opening.lines.en;
  return lines.map((line) =>
    line.replace(PLACEHOLDER, (whole, name) =>
      figures[name] === undefined ? whole : String(figures[name]),
    ),
  );
}

/**
 * Read what the openings can use off the live chain.
 *
 * Every figure is fetched independently and every failure is swallowed: one
 * endpoint being slow, rate-limited or down costs its own variables and nothing
 * else, and the openings that do not need them stay available. Resolves to
 * whatever arrived, however little that is.
 */
async function figuresFromChain(explorer) {
  const figures = {};
  if (!explorer) return figures;

  const attempt = async (work) => {
    try {
      await work();
    } catch {
      /* a missing figure is not an error here — it just narrows the choice */
    }
  };

  await Promise.all([
    attempt(async () => {
      const tip = await explorer.tip();
      const heightNum = Number(tip.height);
      if (Number.isFinite(heightNum)) {
        figures.height = group(heightNum);
        const remaining = 210000 - (heightNum % 210000);
        figures.halvingDays = String(Math.floor((remaining * 10) / (60 * 24)));
      }
      const pool = tip.extras?.pool?.name;
      if (pool) figures.pool = pool;
    }),
    attempt(async () => {
      const prices = await explorer.prices();
      if (prices?.USD) figures.price = group(prices.USD);
    }),
    attempt(async () => {
      const fees = await explorer.fees();
      if (fees?.fastestFee) figures.fee = String(fees.fastestFee);
    }),
    attempt(async () => {
      const pool = await explorer.mempool();
      if (pool?.count) figures.mempool = group(pool.count);
    }),
    attempt(async () => {
      const mining = await explorer.pools();
      const pools = mining?.pools || [];
      const total = pools.reduce((sum, p) => sum + (p.blockCount || 0), 0);
      const leader = pools.reduce(
        (best, p) => ((p.blockCount || 0) > (best?.blockCount || 0) ? p : best),
        null,
      );
      if (leader && total) {
        figures.topPool = leader.name;
        figures.topShare = ((leader.blockCount * 100) / total).toFixed(1);
      }
      if (mining?.lastEstimatedHashrate) {
        figures.hashrate = `${(mining.lastEstimatedHashrate / 1e18).toFixed(1)} EH/s`;
      }
    }),
  ]);

  return figures;
}

  Object.defineProperties(__exports, {
    group: { get: () => group, enumerable: true },
    available: { get: () => available, enumerable: true },
    choose: { get: () => choose, enumerable: true },
    render: { get: () => render, enumerable: true },
    figuresFromChain: { get: () => figuresFromChain, enumerable: true },
  });
});

// ---- docs/js/engine.js ----
__define("docs/js/engine.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Game logic for the browser build. Mirrors the command set of the Python
// terminal (enigma_terminal/game.py) so both builds play identically.

const { CAMPAIGN } = __require("docs/js/campaign.js");
const { ChainClient, ChainError, formatBtc, PROVIDERS } = __require("docs/js/chain.js");
const { CLIENTS, caseById, caseForMnemonic, caseload, casesForClient, clientBySlug, completeMnemonic, contractsLoaded, LANGS, loadContracts, ProgressStore, pick, randomMnemonic, searchCases } = __require("docs/js/core.js");
const { entropyToMnemonic, indexOf, MnemonicError, mnemonicToEntropy, normalize, searchWords, wordAt } = __require("docs/js/crypto/bip39.js");
const { fromHex, toHex } = __require("docs/js/crypto/hash.js");
const { deriveWallet } = __require("docs/js/crypto/wallet.js");
const { KINDS } = __require("docs/js/mempool.js");
const { ACTA_WALLETS, actaFiled, addNote, ask, bookLookup, chainTip, cite, closeCase, collectErrand, collectNow, currentAct, debt, debtCall, draft, errandOut, errandStatus, fileActa, filedLine, filingLine, floodLeft, isUnread, markRead, notes, paperById, paperLines, papers, STORY, say, sendErrand, setRow, sheetAct, useActaHint, witnessIds } = __require("docs/js/story.js");
const { WORDLIST_SHA256 } = __require("docs/js/wordlist.js");

//: The one warning in the game that must never fall back to a language the
//: player does not read: it is what stands between them and a funded address.
const REAL_WALLET = {
  en: 'THIS IS A REAL WALLET. DO NOT FUND IT — THE PHRASE IS STORED NOWHERE.',
  ru: 'ЭТО НАСТОЯЩИЙ КОШЕЛЁК. НЕ КЛАДИ НА НЕГО ДЕНЬГИ — ФРАЗА НИГДЕ НЕ СОХРАНЯЕТСЯ.',
  es: 'ESTA ES UNA CARTERA REAL. NO LE PONGAS FONDOS — LA FRASE NO SE GUARDA EN NINGÚN LADO.',
  pt: 'ESTA É UMA CARTEIRA REAL. NÃO COLOQUE FUNDOS — A FRASE NÃO É GUARDADA EM LUGAR NENHUM.',
};

const { Journal, maskAddress, maskMnemonic, STATUS_STYLES, TOOLS } = __require("docs/js/journal.js");
const { estimate: nfEstimate, humanise: nfHumanise, validate: nfValidate, workerCount: nfWorkerCount } = __require("docs/js/nameforge.js");
const { choose: chooseOpening, figuresFromChain, render: renderOpening } = __require("docs/js/opening.js");

const OFFICIAL_WORDLIST_SHA256 =
  '2f5eed53a4727b4bf8880d8f3f199efc90e58503646d9ff8eff3a2ed3b24dbda';

const DECRYPT_LOGS = [
  '[~] decrypting master pre-image...',
  '[~] pbkdf2-hmac-sha512, 2048 rounds...',
  '[~] deriving public key coordinates (X, Y)...',
  '[~] sha256 -> ripemd160 hashing...',
  '[~] encoding base58check payload...',
  '[~] computing bech32 witness program...',
];

const NET_LOGS = [
  '[~] establishing encrypted proxy...',
  '[~] resolving explorer endpoint...',
  '[~] broadcasting address mapping to p2p network...',
  '[~] fetching unspent transaction outputs (utxo)...',
  '[~] parsing data streams...',
  '[~] reconciling mempool deltas...',
];

const HELP = {
  en: [
    ['HELP', 'this list'],
    ['LANG RU|EN|ES|PT', 'switch narrative language'],
    ['CASES', 'list every case file and its state'],
    ['CLIENTS', 'the eight employers and their contract counts'],
    ['BOARD <client>', "list one employer's thirty-two contracts"],
    ['DROP <id>', 'return an unsolved contract to the board'],
    ['OPEN <id>', 'open a case file and make it active'],
    ['BRIEF / EVIDENCE / CLUES', 're-read the active case'],
    ['HINT', 'spend a hint on the active case'],
    ['BOOK <n|page:line|word>', 'a line of the book of the Caja'],
    ['PAPERS [n]', 'the wet papers in your folder'],
    ['ACTA', 'write and file what you think happened'],
    ['ASK <who> <word>', 'question a witness with a word from the papers'],
    ['CITE <who> <n>', 'show a witness a paper from your folder'],
    ['SEND [errand|NOW]', 'send the courier; one errand at a time'],
    ['NOTE [text]', 'keep a line for yourself'],
    ['WORD <1..2048>', 'read one entry of the BIP-39 wordlist'],
    ['INDEX <word>', "find a word's position in the wordlist"],
    ['SEARCH <prefix>', 'list wordlist entries by prefix'],
    ['ARCHIVE <text>', 'full-text search across the case files'],
    ['RANDOM [12..24]', 'generate a fresh seed phrase from secure randomness'],
    [
      'COMPLETE <phrase ?>',
      'find the missing word of a phrase (one ? marks it)',
    ],
    [
      'NAMEFORGE <name>',
      'strike a stamp: an address that starts with your name',
    ],
    ['ENTROPY <hex>', 'rebuild a mnemonic from raw entropy (32 hex chars)'],
    ['DECRYPT <12 words>', 'validate a seed phrase and derive its addresses'],
    ['DERIVE', 're-print the derivation grid of the loaded seed'],
    ['SYNC_LEDGER [addr]', 'query the live Bitcoin network for a balance'],
    ['SWEEP', 'check all three derived addresses at once'],
    ['TXLOG [addr] [ALL]', 'on-chain transactions with dates; ALL lists more'],
    ['PROVIDER [name]', 'choose the explorer: blockstream|mempool|blockchain'],
    ['EXPLORER', 'open the loaded address in a block explorer'],
    ['NETINFO', 'probe all explorer nodes and show latency'],
    ['COPY', 'copy the loaded addresses to the clipboard'],
    ['JOURNAL [tool]', 'the investigation journal, newest first'],
    ['RECALL <n>', 'replay entry n from the journal'],
    ['PIN <n>', 'pin a journal entry so PURGE keeps it'],
    ['PURGE [all]', 'clear the journal (pinned entries survive unless "all")'],
    ['STATUS', 'operator status and progress'],
    ['ABOUT', 'what this program actually does'],
    ['CLEAR', 'wipe the screen'],
    ['RESET', 'erase saved progress'],
    ['EXIT', 'close the session'],
  ],
  ru: [
    ['HELP', 'этот список'],
    ['LANG RU|EN|ES|PT', 'язык повествования'],
    ['CASES', 'список дел и их состояние'],
    ['CLIENTS', 'восемь заказчиков и их счётчики'],
    ['BOARD <заказчик>', 'список из 32 контрактов одного заказчика'],
    ['DROP <id>', 'вернуть нерешённый контракт на доску'],
    ['OPEN <id>', 'открыть дело и сделать его активным'],
    ['BRIEF / EVIDENCE / CLUES', 'перечитать активное дело'],
    ['HINT', 'потратить подсказку по активному делу'],
    ['BOOK <n|стр:строка|слово>', 'строка из книги Caja'],
    ['PAPERS [n]', 'мокрые листы в вашей папке'],
    ['ACTA', 'записать и подать вашу версию событий'],
    ['ASK <кто> <слово>', 'спросить свидетеля словом с листа'],
    ['CITE <кто> <n>', 'показать свидетелю лист из папки'],
    ['SEND [поручение|NOW]', 'послать курьера; по одному поручению за раз'],
    ['NOTE [текст]', 'записать строку для себя'],
    ['WORD <1..2048>', 'показать слово словаря BIP-39'],
    ['INDEX <слово>', 'найти позицию слова в словаре'],
    ['SEARCH <префикс>', 'искать слова словаря по началу'],
    ['ARCHIVE <текст>', 'полнотекстовый поиск по делам'],
    ['RANDOM [12..24]', 'сгенерировать новую сид-фразу'],
    ['COMPLETE <фраза ?>', 'найти недостающее слово фразы (его место — ?)'],
    ['NAMEFORGE <имя>', 'отчеканить штамп: адрес, начинающийся с вашего имени'],
    ['ENTROPY <hex>', 'собрать мнемонику из энтропии (32 hex-символа)'],
    ['DECRYPT <12 слов>', 'проверить фразу и вывести адреса'],
    ['DERIVE', 'повторить сетку деривации загруженного сида'],
    ['SYNC_LEDGER [адрес]', 'запрос баланса в живой сети Bitcoin'],
    ['SWEEP', 'проверить сразу все три выведенных адреса'],
    ['TXLOG [адрес] [ALL]', 'транзакции адреса с датами; ALL покажет больше'],
    ['PROVIDER [имя]', 'выбрать эксплорер: blockstream|mempool|blockchain'],
    ['EXPLORER', 'открыть адрес в блокчейн-эксплорере'],
    ['NETINFO', 'проверить все узлы-эксплореры и показать задержку'],
    ['COPY', 'скопировать адреса в буфер обмена'],
    ['JOURNAL [инструмент]', 'журнал расследования, свежее сверху'],
    ['RECALL <n>', 'повторить запись n из журнала'],
    ['PIN <n>', 'закрепить запись, чтобы PURGE её не тронул'],
    ['PURGE [all]', 'очистить журнал (закреплённые остаются, если не "all")'],
    ['STATUS', 'статус оператора и прогресс'],
    ['ABOUT', 'что эта программа делает на самом деле'],
    ['CLEAR', 'очистить экран'],
    ['RESET', 'стереть сохранённый прогресс'],
    ['EXIT', 'закрыть сессию'],
  ],
  es: [
    ['HELP', 'esta lista'],
    ['LANG RU|EN|ES|PT', 'cambiar idioma narrativo'],
    ['CASES', 'el escritorio: campaña más contratos tomados'],
    ['CLIENTS', 'los ocho empleadores y sus contratos'],
    ['BOARD <empleador>', 'los treinta y dos contratos de un empleador'],
    ['DROP <id>', 'devolver un contrato sin resolver al tablón'],
    ['OPEN <id>', 'abrir un archivo de caso y activarlo'],
    ['BRIEF / EVIDENCE / CLUES', 'releer el caso activo'],
    ['HINT', 'gastar una pista en el caso activo'],
    ['BOOK <n|pág:línea|palabra>', 'una línea del libro de la Caja'],
    ['PAPERS [n]', 'los papeles mojados de tu carpeta'],
    ['ACTA', 'escribir y presentar lo que crees que pasó'],
    [
      'ASK <quién> <palabra>',
      'preguntar a un testigo con una palabra de los papeles',
    ],
    ['CITE <quién> <n>', 'mostrar a un testigo un papel de tu carpeta'],
    ['SEND [recado|NOW]', 'enviar al mensajero; un recado a la vez'],
    ['NOTE [texto]', 'guardar una línea para ti'],
    ['WORD <1..2048>', 'leer una entrada de la lista BIP-39'],
    ['INDEX <palabra>', 'encontrar la posición de una palabra'],
    ['SEARCH <prefijo>', 'buscar palabras por prefijo'],
    ['ARCHIVE <texto>', 'búsqueda de texto completo en los casos'],
    ['RANDOM [12..24]', 'generar frase semilla aleatoria segura'],
    ['COMPLETE <frase ?>', 'encontrar la palabra faltante (?)'],
    [
      'NAMEFORGE <nombre>',
      'acuñar un sello: una dirección que empieza con tu nombre',
    ],
    ['ENTROPY <hex>', 'reconstruir mnemotécnica desde entropía'],
    ['DECRYPT <12 palabras>', 'validar frase y derivar direcciones'],
    ['DERIVE', 'imprimir cuadrícula de derivación'],
    ['SYNC_LEDGER [addr]', 'consultar saldo en red Bitcoin'],
    ['SWEEP', 'comprobar tres direcciones a la vez'],
    [
      'TXLOG [addr] [ALL]',
      'transacciones on-chain con fechas; ALL muestra más',
    ],
    ['PROVIDER [nombre]', 'elegir explorador: blockstream|mempool|blockchain'],
    ['EXPLORER', 'abrir la dirección en un explorador de bloques'],
    ['NETINFO', 'sondear todos los nodos y mostrar latencia'],
    ['COPY', 'copiar las direcciones al portapapeles'],
    ['JOURNAL [herram.]', 'diario de investigación, recientes primero'],
    ['RECALL <n>', 'repetir entrada n del diario'],
    ['PIN <n>', 'fijar entrada para que PURGE la conserve'],
    ['PURGE [all]', 'limpiar diario (las entradas fijadas sobreviven)'],
    ['STATUS', 'estado del operador y progreso'],
    ['ABOUT', 'qué hace este programa en realidad'],
    ['CLEAR', 'limpiar pantalla'],
    ['RESET', 'borrar progreso guardado'],
    ['EXIT', 'cerrar sesión'],
  ],
  pt: [
    ['HELP', 'esta lista'],
    ['LANG RU|EN|ES|PT', 'mudar idioma da narrativa'],
    ['CASES', 'a mesa: campanha mais contratos pegos'],
    ['CLIENTS', 'os oito empregadores e seus contratos'],
    ['BOARD <empregador>', 'os trinta e dois contratos de um empregador'],
    ['DROP <id>', 'devolver um contrato não resolvido ao quadro'],
    ['OPEN <id>', 'abrir um arquivo de caso e ativá-lo'],
    ['BRIEF / EVIDENCE / CLUES', 'reler o caso ativo'],
    ['HINT', 'gastar uma dica no caso ativo'],
    ['BOOK <n|pág:linha|palavra>', 'uma linha do livro da Caja'],
    ['PAPERS [n]', 'os papéis molhados da sua pasta'],
    ['ACTA', 'escrever e apresentar o que você acha que aconteceu'],
    [
      'ASK <quem> <palavra>',
      'perguntar a uma testemunha com uma palavra dos papéis',
    ],
    ['CITE <quem> <n>', 'mostrar a uma testemunha um papel da sua pasta'],
    ['SEND [recado|NOW]', 'enviar o mensageiro; um recado de cada vez'],
    ['NOTE [texto]', 'guardar uma linha para você'],
    ['WORD <1..2048>', 'ler uma entrada da lista BIP-39'],
    ['INDEX <palavra>', 'encontrar a posição de uma palavra'],
    ['SEARCH <prefixo>', 'buscar palavras por prefixo'],
    ['ARCHIVE <texto>', 'busca de texto completo nos casos'],
    ['RANDOM [12..24]', 'gerar frase semente aleatória segura'],
    ['COMPLETE <frase ?>', 'encontrar a palavra que falta (?)'],
    [
      'NAMEFORGE <nome>',
      'cunhar um selo: um endereço que começa com o seu nome',
    ],
    ['ENTROPY <hex>', 'reconstruir mnemônica a partir da entropia'],
    ['DECRYPT <12 palavras>', 'validar frase e derivar endereços'],
    ['DERIVE', 'imprimir grade de derivação'],
    ['SYNC_LEDGER [addr]', 'consultar saldo na rede Bitcoin'],
    ['SWEEP', 'verificar três endereços de uma vez'],
    ['TXLOG [addr] [ALL]', 'transações on-chain com datas; ALL mostra mais'],
    ['PROVIDER [nome]', 'escolher explorador: blockstream|mempool|blockchain'],
    ['EXPLORER', 'abrir o endereço em um explorador de blocos'],
    ['NETINFO', 'testar todos os nós e mostrar latência'],
    ['COPY', 'copiar os endereços para a área de transferência'],
    ['JOURNAL [ferram.]', 'diário de investigação, recentes primeiro'],
    ['RECALL <n>', 'repetir a entrada n do diário'],
    ['PIN <n>', 'fixar entrada para que PURGE a mantenha'],
    ['PURGE [all]', 'limpar diário (as entradas fixadas sobrevivem)'],
    ['STATUS', 'status do operador e progresso'],
    ['ABOUT', 'o que este programa realmente faz'],
    ['CLEAR', 'limpar tela'],
    ['RESET', 'apagar progresso salvo'],
    ['EXIT', 'fechar sessão'],
  ],
};

const ABOUT = {
  en: [
    'ENIGMA TERMINAL — a detective quest played against the real network.',
    '',
    'Everything below the story is genuine:',
    '  * mnemonics are checked against the official BIP-39 English wordlist,',
    '    including the SHA-256 checksum carried by the final word;',
    '  * seeds come from PBKDF2-HMAC-SHA512 with 2048 rounds;',
    '  * keys are derived over secp256k1 through BIP-32 (BIP-44/49/84 paths);',
    '  * balances come from live calls to public block explorers.',
    '',
    'All of it runs in your browser. Nothing you type is sent anywhere except the',
    'address lookups, and those carry only the address.',
    '',
    'The eight case answers are published BIP-39 test vectors. Their wallets are',
    'known to the whole world, hold nothing worth taking, and carry years of real',
    'on-chain history — which is exactly what makes them good exhibits.',
    '',
    'This program cannot crack anyone’s wallet: it derives addresses from phrases',
    'you already know and reads public data. Never type a seed phrase that controls',
    'real funds into any program, this one included.',
  ],
  ru: [
    'ENIGMA TERMINAL — детективный квест, играющий против настоящей сети.',
    '',
    'Всё, что находится под сюжетом, — подлинное:',
    '  * мнемоники проверяются по официальному словарю BIP-39,',
    '    включая контрольную сумму SHA-256 в последнем слове;',
    '  * сид получается через PBKDF2-HMAC-SHA512, 2048 раундов;',
    '  * ключи выводятся на кривой secp256k1 по BIP-32 (пути BIP-44/49/84);',
    '  * балансы приходят живыми запросами к публичным эксплорерам.',
    '',
    'Всё это работает прямо в браузере. Ничего из введённого никуда не уходит,',
    'кроме запроса адреса — а в нём нет ничего, кроме самого адреса.',
    '',
    'Ответы восьми дел — опубликованные тестовые векторы BIP-39. Эти кошельки',
    'известны всему миру, в них нет ничего ценного, зато есть годы настоящей',
    'истории в блокчейне — именно поэтому они и годятся как вещдоки.',
    '',
    'Программа не умеет взламывать чужие кошельки: она считает адреса по уже',
    'известным фразам и читает публичные данные. Никогда не вводи в программы —',
    'включая эту — сид-фразу от кошелька с реальными деньгами.',
  ],
  es: [
    'ENIGMA TERMINAL — una aventura de detectives contra la red real.',
    '',
    'Todo lo que hay debajo de la historia es genuino:',
    '  * las mnemotécnicas se validan contra la lista oficial BIP-39 en inglés,',
    '    incluida la suma de comprobación SHA-256 en la última palabra;',
    '  * las semillas vienen de PBKDF2-HMAC-SHA512 con 2048 rondas;',
    '  * las claves se derivan sobre secp256k1 a través de BIP-32 (rutas',
    '    BIP-44/49/84);',
    '  * los saldos provienen de llamadas HTTP a exploradores de bloques',
    '    públicos.',
    '',
    'Todo esto corre en tu navegador. Nada de lo que escribes sale de aquí, salvo',
    'la consulta de dirección — y en ella no hay nada más que la dirección misma.',
    '',
    'Las respuestas de los ocho casos son vectores de prueba BIP-39 publicados.',
    'Sus carteras son conocidas mundialmente, no contienen nada de valor y tienen',
    'años de historia real en la cadena, lo que las hace excelentes pruebas.',
    '',
    'Este programa no tiene capacidad de piratear carteras y no está planeado:',
    'deriva direcciones de frases que ya conoces y lee datos públicos. Nunca',
    'ingreses una frase semilla con fondos reales en ningún programa, incluido',
    'este.',
  ],
  pt: [
    'ENIGMA TERMINAL — uma aventura de detetives jogada contra a rede',
    'real.',
    '',
    'Tudo abaixo da história é genuíno:',
    '  * as mnemônicas são validadas contra a lista oficial BIP-39 em inglês,',
    '    incluindo a soma de verificação SHA-256 na última palavra;',
    '  * as sementes vêm de PBKDF2-HMAC-SHA512 com 2048 rodadas;',
    '  * as chaves são derivadas sobre secp256k1 através de BIP-32 (caminhos',
    '    BIP-44/49/84);',
    '  * os saldos vêm de chamadas HTTP ativas para exploradores de blocos',
    '    públicos.',
    '',
    'Tudo isto roda no seu navegador. Nada do que você digita sai daqui, exceto a',
    'consulta de endereço — e nela não há nada além do próprio endereço.',
    '',
    'As respostas dos oito casos são vetores de teste BIP-39 publicados. Suas',
    'carteiras são conhecidas mundialmente, não contêm nada de valor e carregam',
    'anos de história real on-chain — o que as torna excelentes evidências.',
    '',
    'Este programa não tem capacidade de hackear carteiras e nenhuma está',
    'planejada: ele deriva endereços de frases que você já conhece e lê dados',
    'públicos. Nunca digite uma frase semente que controla fundos reais em',
    'qualquer programa, este incluído.',
  ],
};

const TEXT = {
  rootKeyTruncated: {
    en: '                  ^ both truncated on purpose: either one derives the whole wallet',
    ru: '                  ^ оба обрезаны намеренно: любой из них выводит весь кошелёк',
    es: '                  ^ ambos truncados a propósito: cualquiera deriva toda la cartera',
    pt: '                  ^ ambos truncados de propósito: qualquer um deriva a carteira toda',
  },
  noCase: {
    en: 'NO ACTIVE CASE. RUN: CASES, THEN OPEN <id>',
    ru: 'НЕТ АКТИВНОГО ДЕЛА. ВЫПОЛНИ: CASES, ЗАТЕМ OPEN <id>',
    es: 'NO HAY CASO ACTIVO. EJECUTA: CASES, LUEGO OPEN <id>',
    pt: 'NENHUM CASO ATIVO. EXECUTE: CASES, DEPOIS OPEN <id>',
  },
  noWallet: {
    en: 'NO SEED LOADED. RUN: DECRYPT <12 words>',
    ru: 'СИД НЕ ЗАГРУЖЕН. ВЫПОЛНИ: DECRYPT <12 слов>',
    es: 'NO HAY SEMILLA CARGADA. EJECUTA: DECRYPT <12 palabras>',
    pt: 'NENHUMA SEMENTE CARREGADA. EXECUTE: DECRYPT <12 palavras>',
  },
  locked: {
    en: 'CASE LOCKED. REQUIRED CASES: {req}',
    ru: 'ДЕЛО ЗАБЛОКИРОВАНО. СНАЧАЛА ЗАКРОЙ ДЕЛА: {req}',
    es: 'CASO BLOQUEADO. CASOS REQUERIDOS: {req}',
    pt: 'CASO BLOQUEADO. CASOS NECESSÁRIOS: {req}',
  },
  solved: {
    en: 'CASE {id} CLOSED — SEED MATCHES THE STORED FINGERPRINT',
    ru: 'ДЕЛО {id} ЗАКРЫТО — СИД СОВПАЛ С СОХРАНЁННЫМ ОТПЕЧАТКОМ',
    es: 'CASO {id} CERRADO — LA SEMILLA COINCIDE CON LA HUELLA',
    pt: 'CASO {id} FECHADO — A SEMENTE CORRESPONDE À IMPRESSÃO',
  },
  filedWith: {
    en: 'FILED WITH {client}.',
    ru: 'СДАНО ЗАКАЗЧИКУ: {client}.',
    es: 'ENTREGADO A {client}.',
    pt: 'ENTREGUE A {client}.',
  },
  tookIt: {
    en: 'TAKEN INTO WORK',
    ru: 'ВЗЯТО В РАБОТУ',
    es: 'TOMADO EN TRABAJO',
    pt: 'PEGADO PARA TRABALHO',
  },
  notThisCase: {
    en: 'VALID MNEMONIC, BUT IT IS NOT THE KEY TO CASE {id}.',
    ru: 'МНЕМОНИКА ВАЛИДНА, НО ЭТО НЕ КЛЮЧ К ДЕЛУ {id}.',
    es: 'MNEMOTÉCNICA VÁLIDA, PERO NO ES LA CLAVE DEL CASO {id}.',
    pt: 'MNEMÔNICA VÁLIDA, MAS NÃO É A CHAVE DO CASO {id}.',
  },
  wrongCase: {
    en: 'THIS SEED BELONGS TO CASE {id} ({name}).',
    ru: 'ЭТОТ СИД ОТНОСИТСЯ К ДЕЛУ {id} ({name}).',
    es: 'ESTA SEMILLA PERTENECE AL CASO {id} ({name}).',
    pt: 'ESTA SEMENTE PERTENCE AO CASO {id} ({name}).',
  },
  hintsDone: {
    en: 'NO HINTS LEFT ON THIS CASE.',
    ru: 'ПОДСКАЗКИ ПО ЭТОМУ ДЕЛУ ЗАКОНЧИЛИСЬ.',
    es: 'NO QUEDAN PISTAS EN ESTE CASO.',
    pt: 'NÃO RESTAM DICAS NESTE CASO.',
  },
  allDone: {
    en: 'ALL EIGHT CASES CLOSED. ORACLE’S ARCHIVE IS FULLY RECOVERED.',
    ru: 'ВСЕ ВОСЕМЬ ДЕЛ ЗАКРЫТЫ. АРХИВ ORACLE ВОССТАНОВЛЕН ПОЛНОСТЬЮ.',
    es: 'LOS OCHO CASOS ESTÁN CERRADOS. EL ARCHIVO DE ORACLE FUE RECUPERADO TOTALMENTE.',
    pt: 'TODOS OS OITO CASOS ESTÃO FECHADOS. O ARQUIVO DE ORACLE ESTÁ TOTALMENTE RECUPERADO.',
  },
};

/** HH:MM of a journal entry, the way the Python build stamps them. */
const clockOf = (at) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Engine {
  constructor(term, { lang = 'en', explorer = null } = {}) {
    this.term = term;
    this.lang = lang;
    this.chain = new ChainClient();
    //: Only the opening uses it, and only once. Passed in rather than built
    //: here so it is the same client the block clock already queues behind.
    this.explorer = explorer;
    this.campaign = CAMPAIGN;
    this.active = null;
    this.wallet = null;
    this.progress = new ProgressStore();
    this.journal = new Journal();
  }

  t(key, values = {}) {
    return Object.entries(values).reduce(
      (text, [name, value]) => text.replace(`{${name}}`, value),
      pick(TEXT[key], this.lang),
    );
  }

  /**
   * Journal a derivation, masking phrases the game does not recognise.
   *
   * Called from DECRYPT and RANDOM and never written, so every derivation the
   * terminal made threw before it could be recorded. Mirrors _record_decrypt
   * in the Python build and recordDecrypt in the GUI, which agree on the rule:
   * a phrase is kept in full only when the game already knows it (a case
   * answer, all published test vectors) or when this page generated it.
   */
  recordDecrypt(wallet, owner) {
    const storable = Boolean(owner);
    const title = storable
      ? wallet.primary.address
      : maskAddress(wallet.primary.address);
    this.log('decrypt', title, {
      status: owner ? 'ok' : 'info',
      detail: storable
        ? wallet.mnemonic
        : `${maskMnemonic(wallet.mnemonic)} — NOT STORED`,
      payload: storable ? { mnemonic: wallet.mnemonic } : { masked: true },
    });
  }

  /**
   * One line in the shared journal.
   *
   * The GUI and the terminal write to the same log — the point of the journal
   * is that it does not matter which half of the game you did the work in.
   * Same shape as GuiApp.log for that reason.
   */
  log(tool, title, { detail = '', status = 'info', payload = {} } = {}) {
    return this.journal.push({ tool, title, detail, status, payload });
  }

  // -- persistence ---------------------------------------------------------

  isSolved(id) {
    return this.progress.isSolved(id);
  }

  isUnlocked(caseFile) {
    return (caseFile.requires || []).every((req) => this.isSolved(req));
  }

  // -- boot ----------------------------------------------------------------

  async boot() {
    const term = this.term;
    term.locked = true;
    const wordlistOk = WORDLIST_SHA256 === OFFICIAL_WORDLIST_SHA256;
    const lines = [
      `[BOOT] enigma-terminal ${this.campaign.meta.version}`,
      '[BOOT] loading BIP-39 english wordlist ... 2048 entries OK',
      `[BOOT] verifying wordlist checksum ... ${wordlistOk ? 'OK' : 'MODIFIED'}`,
      '[BOOT] secp256k1 curve parameters ... LOADED',
      '[BOOT] hd derivation engine (BIP-32/44/49/84) ... ARMED',
      `[BOOT] chain provider: ${this.chain.nodeName}`,
      `[BOOT] operator: ${this.campaign.meta.operator} // seal ${this.campaign.meta.seal} // client: ${this.campaign.meta.client}`,
    ];
    for (const line of lines) {
      term.print(line, 'dark');
      await sleep(110);
    }
    term.blank();
    // One of sixteen, most written around figures read off the chain a moment
    // ago. Only the openings whose figures actually arrived are in the running,
    // so a blocked or rate-limited request still opens on prose, not a gap.
    const figures = await figuresFromChain(this.explorer);
    term.typeLines(
      renderOpening(
        chooseOpening(figures, Math.random, {
          // Someone new has to learn what the job is before who else is hiring.
          mention: this.progress.solved.length ? null : 'ORACLE',
        }),
        this.lang,
        figures,
      ),
      'white',
      260,
    );
    while (term.animating) await sleep(30);
    term.blank();
    term.print(say('deskHint', this.lang), 'cyan');
    term.blank();
    term.locked = false;
  }

  // -- command dispatch ----------------------------------------------------

  async run(line) {
    const trimmed = line.trim();
    if (!trimmed) return;
    const [head, ...rest] = trimmed.split(/\s+/);
    const argument = rest.join(' ');
    const handler = this.commands()[head.toUpperCase()];
    // Each front-end holds its own copy of the save, and a command can write.
    // Read first, so the panel's work is not undone by a copy older than it.
    this.progress.refresh();
    this.journal.refresh();
    this.reportReturn(
      collectErrand(this.progress, { height: chainTip(), lang: this.lang }),
    );
    if (!handler) {
      this.term.print(`[FATAL] UNKNOWN COMMAND: ${head.toUpperCase()}`, 'red');
      this.term.print('        TYPE HELP FOR THE COMMAND LIST.', 'grey');
      return;
    }
    try {
      await handler.call(this, argument);
    } catch (error) {
      this.term.print(`[FATAL] ${error.message || error}`, 'red');
    }
    const called = debtCall(this.progress, { lang: this.lang });
    if (called) this.printEvent({ lines: called });
  }

  commands() {
    return {
      HELP: this.cmdHelp,
      '?': this.cmdHelp,
      ABOUT: this.cmdAbout,
      LANG: this.cmdLang,
      CASES: this.cmdCases,
      LS: this.cmdCases,
      CLIENTS: this.cmdClients,
      BOARD: this.cmdBoard,
      DROP: this.cmdDrop,
      OPEN: this.cmdOpen,
      BRIEF: this.cmdBrief,
      EVIDENCE: this.cmdEvidence,
      CLUES: this.cmdClues,
      HINT: this.cmdHint,
      BOOK: this.cmdBook,
      PAPERS: this.cmdPapers,
      ACTA: this.cmdActa,
      ASK: this.cmdAsk,
      CITE: this.cmdCite,
      SEND: this.cmdSend,
      NOTE: this.cmdNote,
      WORD: this.cmdWord,
      INDEX: this.cmdIndex,
      SEARCH: this.cmdSearch,
      ARCHIVE: this.cmdArchive,
      RANDOM: this.cmdRandom,
      ROLL: this.cmdRandom,
      COMPLETE: this.cmdComplete,
      FIND: this.cmdComplete,
      NAMEFORGE: this.cmdNameforge,
      FORGE: this.cmdNameforge,
      ENTROPY: this.cmdEntropy,
      DECRYPT: this.cmdDecrypt,
      DERIVE: this.cmdDerive,
      SYNC_LEDGER: this.cmdSync,
      SYNC: this.cmdSync,
      SWEEP: this.cmdSweep,
      TXLOG: this.cmdTxlog,
      PROVIDER: this.cmdProvider,
      EXPLORER: this.cmdExplorer,
      NETINFO: this.cmdNetinfo,
      COPY: this.cmdCopy,
      JOURNAL: this.cmdJournal,
      LOG: this.cmdJournal,
      RECALL: this.cmdRecall,
      PIN: this.cmdPin,
      PURGE: this.cmdPurge,
      STATUS: this.cmdStatus,
      CLEAR: this.cmdClear,
      RESET: this.cmdReset,
      EXIT: this.cmdExit,
      QUIT: this.cmdExit,
    };
  }

  // -- informational commands ---------------------------------------------

  cmdHelp() {
    this.term.blank();
    for (const [command, description] of pick(HELP, this.lang)) {
      this.term.print([
        { text: `  ${command.padEnd(26)} `, style: 'green' },
        { text: description, style: 'grey' },
      ]);
    }
    this.term.blank();
  }

  cmdAbout() {
    this.term.blank().printLines(pick(ABOUT, this.lang), 'grey').blank();
  }

  cmdLang(argument) {
    const choice = argument.trim().toLowerCase();
    if (!LANGS.includes(choice)) {
      const usage = LANGS.map((code) => `LANG ${code.toUpperCase()}`).join(
        ' | ',
      );
      this.term.print(`[WARN] USAGE: ${usage}`, 'amber');
      return;
    }
    this.lang = choice;
    this.term.print(
      `[ OK ] NARRATIVE LANGUAGE: ${choice.toUpperCase()}`,
      'green',
    );
  }

  cmdCases() {
    const term = this.term;
    const desk = caseload(this.progress);
    term.blank();
    term.print('  CASE FILES // THE DESK', 'cyan');
    term.rule();
    for (const caseFile of desk) {
      let mark = '[  OPEN]';
      let style = 'green';
      if (this.isSolved(caseFile.id)) {
        mark = '[CLOSED]';
        style = 'dark';
      } else if (!this.isUnlocked(caseFile)) {
        mark = '[LOCKED]';
        style = 'grey';
      }
      const pointer = this.active && this.active.id === caseFile.id ? '>' : ' ';
      const name = pick(caseFile.codename, this.lang).padEnd(22);
      const client = caseFile.client ? clientBySlug(caseFile.client) : null;
      term.print(
        ` ${pointer} ${mark} ${String(caseFile.id).padStart(3, '0')}  ${name} ` +
          `${'*'.repeat(caseFile.difficulty).padEnd(5)} ` +
          (client ? pick(client.name, this.lang) : ''),
        style,
      );
    }
    const solved = desk.filter((entry) =>
      this.progress.isSolved(entry.id),
    ).length;
    term.rule();
    term.print(
      `  ${solved}/${desk.length} CLOSED · BOARD HAS 256 MORE`,
      'amber',
    );
    term.blank();
  }

  async cmdClients() {
    await loadContracts();
    const term = this.term;
    term.blank();
    term.print('  CONTRACT BOARD // EIGHT EMPLOYERS', 'cyan');
    term.rule();
    for (const client of CLIENTS) {
      const cases = casesForClient(client.slug);
      const solved = cases.filter((entry) =>
        this.progress.isSolved(entry.id),
      ).length;
      term.print([
        { text: `  ${String(client.order).padStart(2, '0')} `, style: 'dark' },
        { text: pick(client.name, this.lang).padEnd(20), style: 'magenta' },
        {
          text: `${String(solved).padStart(2)}/${cases.length} `,
          style: solved ? 'green' : 'grey',
        },
        { text: pick(client.kind, this.lang), style: 'grey' },
      ]);
      term.print(
        `     ${client.slug} · ${pick(client.district, this.lang)}`,
        'dark',
      );
    }
    term.rule();
    term.print('  BOARD <client> TO OPEN ONE', 'grey');
    term.blank();
  }

  async cmdBoard(argument) {
    const slug = argument.trim().toLowerCase();
    if (!slug) {
      this.term.print('[WARN] USAGE: BOARD <client>  (see CLIENTS)', 'amber');
      return;
    }
    await loadContracts();
    const client = clientBySlug(slug);
    if (!client) {
      this.term.print(
        `[FATAL] NO CLIENT '${slug.toUpperCase()}'. RUN CLIENTS.`,
        'red',
      );
      return;
    }
    if (!contractsLoaded()) {
      this.term.print('[FATAL] CONTRACT BOARD UNAVAILABLE.', 'red');
      return;
    }
    const term = this.term;
    term.blank();
    term.print(
      `  ${pick(client.name, this.lang)} // ${pick(client.district, this.lang)}`,
      'magenta',
    );
    term.printLines(pick(client.creed, this.lang), 'white');
    term.blank();
    term.print(`  ${pick(client.dialect, this.lang)}`, 'cyan');
    term.rule();
    for (const caseFile of casesForClient(slug)) {
      const solved = this.progress.isSolved(caseFile.id);
      const locked = (caseFile.requires || []).some(
        (req) => !this.progress.isSolved(req),
      );
      const mark = solved ? '[CLOSED]' : locked ? '[LOCKED]' : '[  OPEN]';
      term.print(
        `  ${mark} ${String(caseFile.id).padStart(3, '0')}  ` +
          `${pick(caseFile.codename, this.lang).padEnd(24)} ` +
          `${'*'.repeat(caseFile.difficulty).padEnd(5)} ${caseFile.archetype}`,
        solved ? 'dark' : locked ? 'grey' : 'green',
      );
    }
    term.rule();
    term.blank();
  }

  showCase(caseFile) {
    const term = this.term;
    term.blank();
    term.print(
      `  CASE ${String(caseFile.id).padStart(2, '0')} // ${pick(caseFile.codename, this.lang)}`,
      'magenta',
    );
    term.rule('=');
    term.typeLines(pick(caseFile.brief, this.lang), 'white', 320);
    term.blank();
    term.printLines(pick(caseFile.evidence, this.lang), 'grey');
    term.blank();
    term.print('  DECODING TABLE:', 'cyan');
    term.printLines(pick(caseFile.clues, this.lang), 'green');
    term.rule('=');
    term.blank();
  }

  cmdOpen(argument) {
    const id = parseInt(argument.trim(), 10);
    // Every case, not just the campaign's eight: CASES lists taken contracts
    // on the desk, and OPEN has to reach what the desk shows. The Python
    // build has always searched both — this was the two drifting apart.
    const caseFile = caseById(id);
    if (!caseFile) {
      this.term.print(
        `[FATAL] CASE ${argument.trim() || '?'} NOT FOUND IN ARCHIVE.`,
        'red',
      );
      return;
    }
    if (!this.isUnlocked(caseFile)) {
      const missing = (caseFile.requires || [])
        .filter((r) => !this.isSolved(r))
        .join(', ');
      this.term.print(`[FATAL] ${this.t('locked', { req: missing })}`, 'red');
      return;
    }
    this.active = caseFile;
    if (caseFile.client && this.progress.take(caseFile.id)) {
      const client = clientBySlug(caseFile.client);
      this.log('case', `Taken: ${pick(caseFile.codename, this.lang)}`, {
        detail: pick(client.name, this.lang),
        payload: { caseId: caseFile.id },
      });
      this.term.print(
        `[ OK ] ${this.t('tookIt')} — ${pick(client.name, this.lang)}`,
        'green',
      );
    }
    this.showCase(caseFile);
  }

  cmdDrop(argument) {
    const id = parseInt(argument.trim(), 10);
    if (!Number.isInteger(id)) {
      this.term.print('[WARN] USAGE: DROP <case id>', 'amber');
      return;
    }
    if (this.progress.isSolved(id)) {
      this.term.print('[WARN] CLOSED CASES STAY ON THE DESK.', 'amber');
      return;
    }
    if (!this.progress.drop(id)) {
      this.term.print(`[FATAL] CASE ${id} IS NOT ON THE DESK.`, 'red');
      return;
    }
    if (this.active && this.active.id === id) this.active = null;
    this.term.print(`[ OK ] CASE ${id} RETURNED TO THE BOARD.`, 'green');
  }

  requireCase() {
    if (!this.active) {
      this.term.print(`[WARN] ${this.t('noCase')}`, 'amber');
      return null;
    }
    return this.active;
  }

  cmdBrief() {
    const caseFile = this.requireCase();
    if (caseFile)
      this.term.printLines(pick(caseFile.brief, this.lang), 'white');
  }

  cmdEvidence() {
    const caseFile = this.requireCase();
    if (caseFile)
      this.term.printLines(pick(caseFile.evidence, this.lang), 'grey');
  }

  cmdClues() {
    const caseFile = this.requireCase();
    if (caseFile)
      this.term.printLines(pick(caseFile.clues, this.lang), 'green');
  }

  cmdHint() {
    const caseFile = this.requireCase();
    if (!caseFile) return;
    const hints = pick(caseFile.hints, this.lang);
    const used = this.progress.hintsUsed(caseFile.id);
    if (used >= hints.length) {
      this.term.print(`[WARN] ${this.t('hintsDone')}`, 'amber');
      return;
    }
    this.progress.useHint(caseFile.id);
    this.log(
      'hint',
      `${pick(caseFile.codename, this.lang)} — hint ${used + 1}/${hints.length}`,
      {
        detail: hints[used],
        payload: { caseId: caseFile.id },
      },
    );
    this.term.print(
      `[HINT ${used + 1}/${hints.length}] ${hints[used]}`,
      'amber',
    );
    if (ACTA_WALLETS.includes(caseFile.id)) {
      this.term.print(
        say('actaDebt', this.lang, { debt: debt(this.progress) }),
        'grey',
      );
    }
  }

  // -- the case file -------------------------------------------------------

  cmdBook(argument) {
    const query = argument.trim();
    if (!query) {
      this.term.print(`[WARN] ${say('bookUsage', this.lang)}`, 'amber');
      return;
    }
    const entry = bookLookup(query);
    if (!entry) {
      this.term.print(
        `[WARN] ${say('bookMissing', this.lang, { query: query.toUpperCase() })}`,
        'amber',
      );
      return;
    }
    const { term } = this;
    term.blank();
    term.print(`  ${say('bookLabel', this.lang, entry)}`, 'cyan');
    if (entry.row) {
      term.print(
        `  ${entry.row.name} · ${pick(entry.row.trade, this.lang)}`,
        'white',
      );
      term.print(`  ${pick(entry.row.note, this.lang)}`, 'grey');
    } else {
      term.print(`  ${say('bookFlooded', this.lang)}`, 'grey');
    }
    term.blank();
    this.log('book', `${entry.number} — ${entry.word}`, {
      payload: { query },
    });
  }

  cmdPapers(argument) {
    const { term, lang } = this;
    const folder = papers(this.progress);
    const wanted = argument.trim();
    if (wanted.toUpperCase() === 'NEW') {
      const unread = folder.filter((paper) => isUnread(this.progress, paper));
      if (!unread.length) {
        term.print(`[INFO] ${say('papersNone', lang)}`, 'cyan');
        return;
      }
      for (const paper of unread) this.printPaper(paper);
      return;
    }
    if (wanted) {
      const paper = folder[Number(wanted) - 1];
      if (!paper) {
        term.print(
          `[WARN] ${say('paperMissing', lang, { n: wanted })}`,
          'amber',
        );
        return;
      }
      this.printPaper(paper);
      return;
    }
    term.blank();
    term.print(`  ${say('papersTitle', lang)}`, 'cyan');
    term.rule();
    if (!folder.length) term.print(`  ${say('papersEmpty', lang)}`, 'grey');
    folder.forEach((paper, i) => {
      const mark = isUnread(this.progress, paper) ? '*' : ' ';
      term.print(
        `  ${String(i + 1).padStart(2)} ${mark} ${pick(paper.title, lang)}`,
      );
    });
    term.rule();
    if (folder.length) term.print(`  ${say('papersUsage', lang)}`, 'grey');
    term.blank();
  }

  printPaper(paper) {
    const { term, lang } = this;
    term.blank();
    term.print(`  ${pick(paper.title, lang).toUpperCase()}`, 'cyan');
    term.rule('-');
    term.printLines(paperLines(this.progress, paper, lang), 'white');
    term.rule('-');
    term.blank();
    markRead(this.progress, paper);
  }

  printNewPapers(ids) {
    for (const id of ids || []) {
      this.term.print(
        `  ${say('newPaper', this.lang, {
          title: pick(paperById(id).title, this.lang),
        })}`,
        'cyan',
      );
    }
  }

  /** A turn of the story, set apart from whatever command brought it on. */
  printEvent(event) {
    if (!event) return;
    const { term } = this;
    term.blank();
    term.rule('=');
    term.typeLines(event.lines, 'white', 320);
    term.rule('=');
  }

  /** What a witness or an errand handed over. */
  printHandover(result) {
    this.printNewPapers(result.newPapers);
    if (result.reveal) this.printEvent({ lines: result.reveal });
    this.printEvent(result.event);
    if (result.word) {
      this.term.print(
        `  ${say('newWord', this.lang, {
          word: pick(STORY.word_labels[result.word], this.lang),
        })}`,
        'cyan',
      );
    }
  }

  reportReturn(result) {
    if (!result) return;
    const { term } = this;
    term.blank();
    term.print(`  ${say('sendBack', this.lang)}`, 'cyan');
    if (result.rushed) term.print(`  ${say('rushCost', this.lang)}`, 'amber');
    term.printLines(result.lines, 'white');
    this.printHandover(result);
    term.blank();
    this.log('send', result.id, { status: 'ok', payload: { id: result.id } });
  }

  printActa() {
    const { term, lang } = this;
    const rows = draft(this.progress);
    const act = sheetAct(this.progress);
    term.blank();
    term.print(`  ${say('actaTitle', lang)}`, 'cyan');
    term.rule();
    for (const id of act.wallets) {
      const row = rows[id];
      const name = pick(caseById(id).codename, lang).padEnd(20);
      term.print(
        `  ${id}  ${name} ${
          row
            ? `${row.employer}  ${row.form}  ${row.member}  ${row.year}`
            : say('actaRowOpen', lang)
        }`,
        row ? 'white' : 'grey',
      );
    }
    term.rule();
    term.print(`  ${say('actaUsage', lang)}`, 'grey');
    term.print(`  ${say('actaRule', lang)}`, 'grey');
    term.print(`  ${say('actaLimit', lang)}`, 'grey');
    term.print(
      `  ${say('actaForms', lang, {
        forms: act.forms
          .map((form) => `${form.id} (${pick(form.label, lang)})`)
          .join(', '),
      })}`,
      'grey',
    );
    term.print(
      `  ${say('actaDebt', lang, { debt: debt(this.progress) })}`,
      'grey',
    );
    term.blank();
  }

  fileTheActa(payFavour) {
    const { term, lang } = this;
    const act = currentAct(this.progress);
    const result = fileActa(this.progress, {
      height: chainTip(),
      payFavour,
      lang,
    });
    const line = {
      already: () => term.print(`[INFO] ${say('actaAlready', lang)}`, 'cyan'),
      incomplete: () =>
        term.print(`[WARN] ${say('actaIncomplete', lang)}`, 'amber'),
      wait: () => term.print(`[WARN] ${say('actaWait', lang)}`, 'amber'),
      'needs-statute': () =>
        term.print(
          `[WARN] ${say(result.dead ? 'actaNeedsStatuteDead' : 'actaNeedsStatute', lang)}`,
          'amber',
        ),
      rejected: () => {
        term.print(
          `[FATAL] ${say('actaRejected', lang, { left: result.left })}`,
          'red',
        );
        if (result.reactions.length) {
          term.print(`  ${say('reactionsHead', lang)}`, 'grey');
        }
        for (const reaction of result.reactions) {
          term.printLines(reaction.lines, 'grey');
        }
        if (result.noiseHigh) this.printEvent({ lines: result.noiseHigh });
      },
      accepted: () => {
        term.print(`[ OK ] ${say('actaAccepted', lang)}`, 'green');
        term.print(`  ${filedLine(act.id * 500, lang)}`, 'grey');
        term.rule('=');
        term.typeLines(pick(act.accepted, lang), 'white', 320);
        term.rule('=');
        if (act.id === 1) {
          term.blank();
          term.typeLines(pick(STORY.cold_open, lang), 'white', 320);
          term.blank();
        }
        this.printNewPapers(result.newPapers);
        this.printEvent(result.event);
        if (result.actaReady) term.print(`  ${say('actaReady', lang)}`, 'cyan');
        if (result.knewIt) term.printLines([say('knewIt', lang)], 'white');
        if (result.last) term.print(`  ${say('actEnd', lang)}`, 'amber');
      },
    };
    line[result.status]();
    if (result.status === 'accepted' || result.status === 'rejected') {
      this.log('acta', result.status, {
        status: result.status === 'accepted' ? 'ok' : 'danger',
      });
    }
  }

  cmdActa(argument) {
    const { term, lang } = this;
    const [head = '', ...rest] = argument.trim().split(/\s+/);
    const verb = head.toUpperCase();
    if (!verb) {
      this.printActa();
      return;
    }
    if (verb === 'FILE') {
      this.fileTheActa(rest[0]?.toUpperCase() === 'NOW');
      return;
    }
    if (verb === 'HINT') {
      const hint = useActaHint(this.progress);
      if (!hint) {
        term.print(`[WARN] ${say('actaNoHints', lang)}`, 'amber');
        return;
      }
      term.printLines(pick(hint.text, lang), 'amber');
      term.print(say('actaDebt', lang, { debt: debt(this.progress) }), 'grey');
      return;
    }
    if (!currentAct(this.progress)) {
      term.print(`[INFO] ${say('actaAlready', lang)}`, 'cyan');
      return;
    }
    const [employer, form, member, year] = rest;
    const result = setRow(this.progress, head, {
      employer,
      form,
      member,
      year,
    });
    if (result.status === 'saved') {
      term.print(`[ OK ] ${say('actaSaved', lang, { wallet: head })}`, 'green');
    } else if (result.status === 'closed-first') {
      term.print(`[WARN] ${say('actaClosedFirst', lang)}`, 'amber');
    } else {
      const values = { wallet: head, employer, form, member, year };
      term.print(
        `[WARN] ${say('actaInvalid', lang, {
          field: result.field.toUpperCase(),
          value: String(values[result.field] ?? '—').toUpperCase(),
        })}`,
        'amber',
      );
      term.print(`       ${say('actaUsage', lang)}`, 'grey');
    }
  }

  /** The failures a witness can give, shared by ASK and CITE. */
  witnessFailure(result, who) {
    const { term, lang } = this;
    if (result.status === 'closed') {
      term.print(`[WARN] ${say('askClosed', lang)}`, 'amber');
      return true;
    }
    if (result.status === 'unknown') {
      term.print(
        `[WARN] ${say('askUnknown', lang, { who: String(who).toUpperCase() })}`,
        'amber',
      );
      term.print(
        `       ${say('askUsage', lang, { who: witnessIds().join(', ') })}`,
        'grey',
      );
      return true;
    }
    if (result.status === 'dead') {
      term.printLines(result.lines, 'grey');
      return true;
    }
    return false;
  }

  cmdAsk(argument) {
    const { term, lang } = this;
    const [who = '', ...words] = argument.trim().split(/\s+/);
    if (!who) {
      term.print(
        `[WARN] ${say('askUsage', lang, { who: witnessIds().join(', ') })}`,
        'amber',
      );
      return;
    }
    const word = words.join(' ');
    const result = ask(this.progress, who, word, { lang });
    if (this.witnessFailure(result, who)) return;
    term.blank();
    term.printLines(
      result.lines,
      result.status === 'answer' ? 'white' : 'grey',
    );
    this.printHandover(result);
    term.blank();
    this.log('ask', `${who} — ${word}`, {
      status: result.status === 'answer' ? 'ok' : 'info',
      payload: { who, word },
    });
  }

  cmdCite(argument) {
    const { term, lang } = this;
    const [who = '', paper = ''] = argument.trim().split(/\s+/);
    if (!who) {
      term.print(`[WARN] ${say('citeUsage', lang)}`, 'amber');
      return;
    }
    const result = cite(this.progress, who, paper, { lang });
    if (this.witnessFailure(result, who)) return;
    if (result.status === 'nudge') {
      term.printLines(result.lines, 'white');
      return;
    }
    if (result.status === 'no-paper') {
      term.print(`[WARN] ${say('paperMissing', lang, { n: paper })}`, 'amber');
      return;
    }
    if (result.status === 'nothing') {
      term.print(say('citeNothing', lang, { who: result.name }), 'grey');
      term.printLines(result.lines, 'white');
      return;
    }
    term.blank();
    term.printLines(result.lines, 'white');
    this.printHandover(result);
    term.blank();
  }

  printErrands() {
    const { term, lang } = this;
    const out = errandOut(this.progress);
    term.blank();
    term.print(`  ${say('sendTitle', lang)}`, 'cyan');
    term.rule();
    for (const errand of STORY.errands) {
      const status = errandStatus(this.progress, errand, {
        height: chainTip(),
      });
      const label = {
        open: 'statusOpen',
        done: 'statusDone',
        out: 'statusOut',
        flooded: 'statusFlooded',
      }[status];
      term.print(
        `  ${errand.id.padEnd(10)} ${pick(errand.district, lang)} · ${pick(errand.label, lang)} · ${say(label, lang)}`,
        status === 'open' ? 'white' : 'grey',
      );
      const left = floodLeft(this.progress, errand, { height: chainTip() });
      if (status === 'open' && left !== null) {
        term.print(
          `             ${say('floodLeft', lang, { blocks: left })}`,
          'amber',
        );
      }
    }
    term.rule();
    if (out) {
      term.print(
        `  ${say('sendBusy', lang, { label: pick(out.label, lang), blocks: out.blocks })}`,
        'grey',
      );
    }
    term.print(
      `  ${say('sendUsage', lang, { blocks: STORY.acta_rules.rush_blocks })}`,
      'grey',
    );
    term.blank();
  }

  cmdSend(argument) {
    const { term, lang } = this;
    const wanted = argument.trim();
    if (!wanted) {
      if (!actaFiled(this.progress)) {
        term.print(`[WARN] ${say('askClosed', lang)}`, 'amber');
        return;
      }
      this.printErrands();
      return;
    }
    if (wanted.toUpperCase() === 'NOW') {
      const result = collectNow(this.progress, { lang });
      if (result.status === 'idle') {
        term.print(`[INFO] ${say('sendIdle', lang)}`, 'cyan');
        return;
      }
      this.reportReturn(result);
      return;
    }
    const result = sendErrand(this.progress, wanted, {
      height: chainTip(),
      lang,
    });
    const line = {
      closed: () => term.print(`[WARN] ${say('askClosed', lang)}`, 'amber'),
      unknown: () =>
        term.print(
          `[WARN] ${say('sendUnknown', lang, { id: wanted.toUpperCase() })}`,
          'amber',
        ),
      busy: () =>
        term.print(
          `[WARN] ${say('sendBusy', lang, {
            label: pick(result.errand.label, lang),
            blocks: result.errand.blocks,
          })}`,
          'amber',
        ),
      done: () =>
        term.print(
          `[INFO] ${say('sendDone', lang, { label: pick(result.errand.label, lang) })}`,
          'cyan',
        ),
      flooded: () =>
        term.print(
          `[WARN] ${say('sendFlooded', lang, { label: pick(result.errand.label, lang) })}`,
          'amber',
        ),
      sent: () => {
        term.printLines(result.lines, 'white');
        this.log('send', wanted, { payload: { id: wanted } });
      },
    };
    line[result.status]();
  }

  cmdNote(argument) {
    const { term, lang } = this;
    const text = argument.trim();
    if (text) {
      const count = addNote(this.progress, text);
      term.print(`[ OK ] ${say('noteSaved', lang, { count })}`, 'green');
      this.log('note', text.slice(0, 60), { payload: {} });
      return;
    }
    const lines = notes(this.progress);
    if (!lines.length) {
      term.print(`[INFO] ${say('noteEmpty', lang)}`, 'cyan');
      term.print(`       ${say('noteUsage', lang)}`, 'grey');
      return;
    }
    lines.forEach((line, i) => {
      term.print(`  ${String(i + 1).padStart(2)}  ${line}`, 'white');
    });
  }

  // -- wordlist tools ------------------------------------------------------

  cmdWord(argument) {
    const position = parseInt(argument.trim(), 10);
    if (!Number.isInteger(position)) {
      this.term.print('[WARN] USAGE: WORD <1..2048>', 'amber');
      return;
    }
    try {
      this.term.keyValue(
        `WORD ${String(position).padStart(4, '0')}`,
        wordAt(position),
      );
    } catch (error) {
      this.term.print(`[FATAL] ${error.message.toUpperCase()}`, 'red');
    }
  }

  cmdIndex(argument) {
    const word = argument.trim().toLowerCase();
    if (!word) {
      this.term.print('[WARN] USAGE: INDEX <word>', 'amber');
      return;
    }
    try {
      this.term.keyValue(
        `INDEX OF ${word}`,
        String(indexOf(word)).padStart(4, '0'),
      );
    } catch {
      this.term.print(
        `[FATAL] '${word.toUpperCase()}' IS NOT IN THE BIP-39 DICTIONARY.`,
        'red',
      );
    }
  }

  cmdSearch(argument) {
    const prefix = argument.trim().toLowerCase();
    if (!prefix) {
      this.term.print('[WARN] USAGE: SEARCH <prefix>', 'amber');
      return;
    }
    const hits = searchWords(prefix);
    if (!hits.length) {
      this.term.print(
        `[WARN] NO WORDLIST ENTRY STARTS WITH '${prefix.toUpperCase()}'.`,
        'amber',
      );
      return;
    }
    this.log('search', prefix, {
      detail: `${hits.length} match(es)`,
      payload: { query: prefix },
    });
    for (let i = 0; i < hits.length; i += 4) {
      this.term.print(
        '  ' +
          hits
            .slice(i, i + 4)
            .map(
              ([index, word]) =>
                `${String(index).padStart(5)}  ${word.padEnd(14)}`,
            )
            .join(''),
        'green',
      );
    }
    this.term.print(`  ${hits.length} MATCH(ES)`, 'grey');
  }

  cmdArchive(argument) {
    const query = argument.trim();
    if (!query) {
      this.term.print('[WARN] USAGE: ARCHIVE <text>', 'amber');
      return;
    }
    const results = searchCases(query, this.lang, this.progress);
    if (!results.length) {
      this.term.print(
        `[WARN] NOTHING IN THE ARCHIVE MATCHES '${query.toUpperCase()}'.`,
        'amber',
      );
      return;
    }
    this.term.blank();
    for (const result of results) {
      this.term.print(
        `  CASE ${String(result.case.id).padStart(2, '0')} // ${pick(result.case.codename, this.lang)}`,
        'magenta',
      );
      for (const hit of result.hits.slice(0, 4)) {
        this.term.print(`      ${hit.line.trim()}`, 'grey');
      }
    }
    this.log('archive', query, {
      detail: `${results.length} case(s)`,
      payload: { query },
    });
    this.term.print(`  ${results.length} CASE(S) MATCHED`, 'grey');
    this.term.blank();
  }

  /**
   * Strike a named stamp, the same search the Nameforge panel runs.
   *
   * The estimate is printed before the workers start, never after: a name that
   * costs hours is allowed, it is simply never a surprise. STOP or any key
   * ends it.
   */
  async cmdNameforge(argument) {
    const parts = argument.trim().split(/\s+/);
    const namePart = parts[0] || '';
    const anyCase = parts.length > 1 && parts[1].toUpperCase() === 'ANY';
    const checked = nfValidate(namePart, anyCase);
    if (checked.error === 'length') {
      this.term.print(
        '[WARN] USAGE: NAMEFORGE <name> [ANY]  (2-6 base58 characters)',
        'amber',
      );
      return;
    }
    if (checked.error === 'alphabet') {
      this.term.print(
        `[FATAL] NOT IN THE BASE58 ALPHABET: ${checked.bad.join(', ')}. THERE IS NO 0, O, I OR l IN AN ADDRESS.`,
        'red',
      );
      return;
    }
    const stamp = checked.stamp;
    const workers = [];
    const stopAll = () => {
      for (const w of workers) {
        w.postMessage({ type: 'stop' });
        w.terminate();
      }
      workers.length = 0;
    };

    this.term.blank();
    this.term.print('[FORGE] MEASURING THIS DEVICE...', 'cyan');
    const rate = await this.measureForgeRate();
    const guess = nfEstimate(stamp, rate, anyCase);
    this.term.keyValue(
      'STAMP',
      anyCase ? `1${stamp} (ANY CASE)` : `1${stamp}`,
      'grey',
      'green',
    );
    this.term.keyValue('RARITY', guess.tier, 'grey', 'amber');
    this.term.keyValue(
      'EXPECTED',
      `${Math.round(guess.attempts).toLocaleString('en-US')} candidates`,
      'grey',
      'cyan',
    );
    this.term.keyValue(
      'SEARCHING',
      `${guess.bits.toFixed(1)} bits`,
      'grey',
      'cyan',
    );
    this.term.keyValue(
      'THIS DEVICE',
      `${rate.toFixed(0)}/s — ${nfHumanise(guess.seconds)}`,
      'grey',
      'cyan',
    );
    if (guess.seconds > 900) {
      this.term.blank();
      this.term.print(
        `[WARN] THIS WILL TAKE ABOUT ${nfHumanise(guess.seconds).toUpperCase()}. THE PANEL SHOWS PROGRESS AND CAN STOP IT.`,
        'amber',
      );
    }
    this.term.blank();

    const count = nfWorkerCount();
    this.term.print(`[FORGE] ${count} WORKERS RUNNING...`, 'dark');
    const struck = await new Promise((resolve) => {
      let attempts = 0;
      const started = performance.now();
      for (let i = 0; i < count; i++) {
        const worker = new Worker('js/nameforge-worker.js', { type: 'module' });
        worker.onmessage = (event) => {
          const data = event.data;
          if (data.type === 'progress') {
            attempts += data.attempts;
          } else if (data.type === 'hit') {
            attempts += data.attempts;
            stopAll();
            resolve({
              ...data,
              attempts,
              seconds: (performance.now() - started) / 1000,
            });
          }
        };
        worker.postMessage({ type: 'search', stamp, anyCase });
        workers.push(worker);
      }
    });

    const wallet = deriveWallet(struck.mnemonic);
    this.wallet = wallet;
    this.term.blank();
    this.term.print(`  STAMP STRUCK — ${guess.tier}`, 'green');
    this.term.keyValue('ADDRESS', struck.address, 'grey', 'green');
    this.term.keyValue('PATH', struck.path, 'grey', 'cyan');
    this.term.keyValue(
      'ATTEMPTS',
      `${struck.attempts.toLocaleString('en-US')} in ${struck.seconds.toFixed(1)}s`,
      'grey',
      'cyan',
    );
    this.term.type(`${'MNEMONIC'.padEnd(18)}: ${struck.mnemonic}`, 'green', 90);
    this.term.blank();
    this.term.print(
      `[WARN] ${REAL_WALLET[this.lang] || REAL_WALLET.en}`,
      'amber',
    );
    this.log('forge', struck.address, {
      status: 'ok',
      detail: `1${stamp} · ${guess.tier} · ${struck.attempts.toLocaleString('en-US')} attempts`,
      payload: { address: struck.address, stamp },
    });
  }

  /** What this device actually manages, measured rather than assumed. */
  measureForgeRate() {
    return new Promise((resolve) => {
      const worker = new Worker('js/nameforge-worker.js', { type: 'module' });
      worker.onmessage = (event) => {
        if (event.data.type === 'rate') {
          worker.terminate();
          resolve(Math.max(1, event.data.rate * nfWorkerCount()));
        }
      };
      worker.postMessage({ type: 'measure' });
    });
  }

  async cmdRandom(argument) {
    const count = argument.trim() ? parseInt(argument.trim(), 10) : 12;
    let generated;
    try {
      generated = randomMnemonic(count);
    } catch (error) {
      this.term.print(`[FATAL] ${error.message}`, 'red');
      return;
    }
    const { mnemonic, entropy } = generated;
    this.term.blank();
    this.term.print('[RNG] DRAWING FROM crypto.getRandomValues...', 'cyan');
    this.term.keyValue('ENTROPY', toHex(entropy), 'grey', 'cyan');
    this.term.keyValue('BITS', String(entropy.length * 8), 'grey', 'cyan');
    this.term.type(`${'MNEMONIC'.padEnd(18)}: ${mnemonic}`, 'green', 90);
    this.term.blank();
    this.term.print(
      `[WARN] ${REAL_WALLET[this.lang] || REAL_WALLET.en}`,
      'amber',
    );
    this.log('random', `${entropy.length * 8}-bit phrase`, {
      detail: `${maskMnemonic(mnemonic)} — NOT STORED`,
      payload: { masked: true },
    });
    this.term.print(`[INFO] RUN: DECRYPT ${mnemonic}`, 'cyan');
  }

  async cmdComplete(argument) {
    const phrase = argument.trim();
    if (!phrase) {
      this.term.print(
        '[WARN] USAGE: COMPLETE <phrase with ? in place of the missing word>',
        'amber',
      );
      return;
    }
    this.term.blank();
    let found;
    try {
      found = await this.withLogs(
        [
          '[~] enumerating candidate words...',
          '[~] verifying sha256 checksums...',
        ],
        () => completeMnemonic(phrase),
      );
    } catch (error) {
      this.term.print(`[FATAL] ${error.message}`, 'red');
      return;
    }
    const { position, candidates } = found;
    this.term.print(
      `[ OK ] POSITION ${position + 1}: ${candidates.length} WORD(S) SATISFY THE CHECKSUM.`,
      'green',
    );
    for (let i = 0; i < candidates.length; i += 6) {
      this.term.print(
        '  ' +
          candidates
            .slice(i, i + 6)
            .map((candidate) => candidate.word.padEnd(12))
            .join(''),
        'green',
      );
    }
    const hit = candidates.find((candidate) => candidate.case);
    if (hit) {
      this.term.print(
        `[HIT ] '${hit.word}' COMPLETES THE KEY TO CASE ${hit.case.id}.`,
        'magenta',
      );
    }
    this.log('complete', `? @ ${position + 1}`, {
      status: hit ? 'ok' : 'info',
      detail: hit
        ? `${candidates.length} candidates · ${hit.word} -> case ${hit.case.id}`
        : `${candidates.length} candidates`,
      payload: { pattern: phrase },
    });
    this.term.blank();
  }

  cmdEntropy(argument) {
    const raw = argument
      .trim()
      .toLowerCase()
      .replace(/^0x/, '')
      .replace(/\s+/g, '');
    if (!raw) {
      this.term.print(
        '[WARN] USAGE: ENTROPY <hex> (32 hex chars = 128 bits = 12 words)',
        'amber',
      );
      return;
    }
    let entropy;
    try {
      entropy = fromHex(raw);
    } catch {
      this.term.print('[FATAL] ENTROPY MUST BE HEXADECIMAL.', 'red');
      return;
    }
    let mnemonic;
    try {
      mnemonic = entropyToMnemonic(entropy);
    } catch (error) {
      this.term.print(`[FATAL] ${error.message}`, 'red');
      return;
    }
    this.term.blank();
    this.term.keyValue('ENTROPY', toHex(entropy), 'grey', 'cyan');
    this.term.keyValue('BITS', String(entropy.length * 8), 'grey', 'cyan');
    this.term.type(`${'MNEMONIC'.padEnd(18)}: ${mnemonic}`, 'green', 90);
    this.term.blank();
    this.term.print(`[INFO] RUN: DECRYPT ${mnemonic}`, 'cyan');
  }

  // -- the crypto core -----------------------------------------------------

  /** Show pseudo-logs while `work` runs, exactly as long as it really takes. */
  async withLogs(logs, work) {
    const term = this.term;
    term.busy = true;
    let index = 0;
    let done = false;
    const promise = (async () => {
      // Yield once so the first frame paints before the heavy synchronous work.
      await sleep(0);
      return work();
    })().finally(() => {
      done = true;
    });

    const ticker = (async () => {
      while (!done && index < logs.length) {
        term.print(logs[index++], 'dark');
        await sleep(120 + Math.random() * 90);
      }
    })();

    try {
      const result = await promise;
      await ticker;
      // Any log lines the work outran still belong on screen.
      while (index < logs.length) term.print(logs[index++], 'dark');
      return result;
    } finally {
      term.busy = false;
    }
  }

  printDerivation(wallet) {
    const term = this.term;
    term.rule('=');
    // Both of these derive every key the wallet will ever have. The seed was
    // already cut in half; the master xprv was not, and printing a root key in
    // full into scrollback that gets screenshotted is the worse of the two.
    // Enough of each to show the shape of the chain, and no more.
    term.keyValue('BIP39 SEED', `${wallet.seed.slice(0, 32)}…`, 'grey', 'dim');
    term.keyValue(
      'MASTER XPRV',
      `${wallet.masterXprv.slice(0, 20)}…`,
      'grey',
      'dim',
    );
    term.print([{ text: this.t('rootKeyTruncated'), style: 'grey' }]);
    term.rule('-');
    for (const entry of wallet.addresses) {
      term.print([
        {
          text: `PATH ${entry.path} (${entry.label})`.padEnd(44) + ': ',
          style: 'grey',
        },
        { text: entry.address, style: 'green' },
      ]);
    }
    term.rule('-');
    for (const entry of wallet.addresses) {
      term.keyValue(
        `PUBKEY m/${entry.purpose}'`,
        entry.publicKey,
        'grey',
        'dim',
      );
    }
    term.rule('=');
    term.print(
      '[STATUS] DERIVATION COMPLETE. RUN SYNC_LEDGER TO QUERY THE CHAIN.',
      'cyan',
    );
  }

  async cmdDecrypt(argument) {
    const phrase = argument.trim();
    if (!phrase) {
      this.term.print('[WARN] USAGE: DECRYPT <12 words>', 'amber');
      return;
    }
    this.term.blank();
    let wallet;
    try {
      wallet = await this.withLogs(DECRYPT_LOGS, () => deriveWallet(phrase));
    } catch (error) {
      if (error instanceof MnemonicError) {
        this.term.print(`[FATAL] ${error.message}`, 'red');
        if (error.kind === 'checksum') {
          this.term.print(
            '        THE LAST WORD CARRIES THE CHECKSUM. ONE WRONG WORD BREAKS IT.',
            'red',
          );
        }
        return;
      }
      throw error;
    }

    this.wallet = wallet;
    this.term.print('[ OK ] MNEMONIC CHECKSUM VALID.', 'green');
    this.printDerivation(wallet);

    const owner = caseForMnemonic(wallet.mnemonic);
    this.recordDecrypt(wallet, owner);
    if (this.active && owner && owner.id === this.active.id) {
      this.closeCase(this.active);
    } else if (owner && !this.isSolved(owner.id)) {
      if (this.isUnlocked(owner)) {
        this.active = owner;
        this.closeCase(owner, { blind: true });
      } else {
        this.term.print(
          `[WARN] ${this.t('wrongCase', { id: owner.id, name: pick(owner.codename, this.lang) })}`,
          'amber',
        );
      }
    } else if (this.active) {
      this.term.print(
        `[WARN] ${this.t('notThisCase', { id: this.active.id })}`,
        'amber',
      );
    }
  }

  closeCase(caseFile, { blind = false } = {}) {
    const closed = closeCase(this.progress, caseFile, {
      height: chainTip(),
      lang: this.lang,
      blind,
    });
    const firstTime = closed.first;
    if (firstTime) {
      this.log(
        'case',
        `Case ${caseFile.id} — ${pick(caseFile.codename, this.lang)}`,
        {
          status: 'ok',
          payload: { caseId: caseFile.id },
        },
      );
    }
    const term = this.term;
    term.blank();
    term.print(`  ${this.t('solved', { id: caseFile.id })}`, 'magenta');
    if (closed.filing) {
      term.print(`  ${filingLine(closed.filing, this.lang)}`, 'grey');
    }
    if (closed.incoming) {
      term.print(`  ${filedLine(closed.incoming, this.lang)}`, 'grey');
    }
    const client = caseFile.client ? clientBySlug(caseFile.client) : null;
    if (client) {
      term.print(
        `  ${this.t('filedWith', { client: pick(client.name, this.lang) })}`,
        'cyan',
      );
    }
    term.rule('=');
    const epilogue = pick(caseFile.epilogue, this.lang);
    if (firstTime) term.typeLines(epilogue, 'white', 320);
    else term.printLines(epilogue, 'white');
    term.rule('=');
    // Eight *campaign* cases, not eight solved cases of any kind: a player who
    // closes eight contracts has not finished ORACLE's archive.
    if (closed.campaignDone) {
      term.blank();
      term.print(`  ${this.t('allDone')}`, 'amber');
    }
    for (const id of closed.newPapers) {
      term.print(
        `  ${say('newPaper', this.lang, {
          title: pick(paperById(id).title, this.lang),
        })}`,
        'cyan',
      );
    }
    if (closed.actaReady)
      term.print(`  ${say('actaReady', this.lang)}`, 'cyan');
    if (closed.leveneCalls) {
      term.print(`  ${say('leveneRings', this.lang)}`, 'cyan');
    }
    this.printEvent(closed.event);
    term.blank();
  }

  cmdDerive() {
    if (!this.wallet) {
      this.term.print(`[WARN] ${this.t('noWallet')}`, 'amber');
      return;
    }
    this.printDerivation(this.wallet);
  }

  targetAddress(argument) {
    const raw = argument.trim();
    if (raw) {
      if (!KINDS.address.test(raw)) {
        this.term.print(
          `[WARN] INVALID BITCOIN ADDRESS FORMAT: ${raw}`,
          'amber',
        );
        return null;
      }
      return raw;
    }
    if (this.wallet) return this.wallet.primary.address;
    this.term.print(`[WARN] ${this.t('noWallet')}`, 'amber');
    return null;
  }

  // -- live network --------------------------------------------------------

  async cmdSync(argument) {
    const address = this.targetAddress(argument);
    if (!address) return;
    const term = this.term;
    term.blank();
    term.print(
      `[NET] ESTABLISHING ENCRYPTED PROXY TO ${this.chain.nodeName} NODE... OK`,
      'cyan',
    );
    term.print(`[NET] QUERYING ADDR: ${address}`, 'cyan');

    let stats;
    try {
      stats = await this.withLogs(NET_LOGS, () =>
        this.chain.addressStats(address),
      );
    } catch (error) {
      term.print('[FATAL] NETWORK LINK DOWN. NO EXPLORER ANSWERED.', 'red');
      term.print(`        ${error.message}`, 'red');
      return;
    }

    this.log('ledger', address, {
      status: stats.confirmedSats > 0n ? 'warn' : 'info',
      detail: `${formatBtc(stats.confirmedSats)} BTC · ${stats.txCount} tx · ${stats.provider}`,
      payload: { address },
    });
    term.print('[NET] PARSING DATA STREAMS... SUCCESS', 'cyan');
    term.rule('-');
    term.print('ADDRESS BALANCE ANALYSIS:', 'white');
    term.keyValue('CONFIRMED BALANCE', `${formatBtc(stats.confirmedSats)} BTC`);
    term.keyValue('UNCONFIRMED TXs', `${formatBtc(stats.unconfirmedSats)} BTC`);
    term.keyValue(
      'TOTAL RECEIVED',
      `${formatBtc(stats.totalReceivedSats)} BTC`,
    );
    term.keyValue('TOTAL SENT', `${formatBtc(stats.totalSentSats)} BTC`);
    term.keyValue('TX COUNT', String(stats.txCount));
    term.keyValue('UTXO COUNT', String(stats.utxoCount));
    term.keyValue('SOURCE NODE', stats.provider, 'grey', 'dim');
    term.rule('-');
    if (stats.confirmedSats > 0n) {
      term.print('[STATUS] ACCESS KEY REQUIRED FOR WITHDRAWAL.', 'amber');
    } else if (stats.txCount > 0) {
      term.print(
        '[STATUS] WALLET DRAINED. HISTORY INTACT — RUN TXLOG.',
        'amber',
      );
    } else {
      term.print('[STATUS] ADDRESS NEVER USED ON MAINNET.', 'grey');
    }
    term.blank();
  }

  /** Query every derived path — history often sits on one branch only. */
  async cmdSweep() {
    if (!this.wallet) {
      this.term.print(`[WARN] ${this.t('noWallet')}`, 'amber');
      return;
    }
    const term = this.term;
    term.blank();
    term.print(
      '[NET] SWEEPING DERIVATION GRID ACROSS THE LIVE CHAIN...',
      'cyan',
    );

    const rows = await this.withLogs(NET_LOGS, async () => {
      const results = [];
      for (const entry of this.wallet.addresses) {
        try {
          results.push({
            entry,
            stats: await this.chain.addressStats(entry.address),
          });
        } catch (error) {
          results.push({ entry, error });
        }
      }
      return results;
    });

    term.rule('-');
    term.print(
      `${'PATH'.padEnd(16)}${'ADDRESS'.padEnd(46)}${'TX'.padStart(5)}  ${'RECEIVED'.padStart(16)}`,
      'grey',
    );
    let touched = 0;
    for (const row of rows) {
      const path = `m/${row.entry.purpose}'`.padEnd(16);
      if (row.error) {
        term.print(
          `${path}${row.entry.address.padEnd(46)}  UNREACHABLE`,
          'red',
        );
        continue;
      }
      const used = row.stats.txCount > 0 || row.stats.totalReceivedSats > 0n;
      if (used) touched += 1;
      term.print(
        path +
          row.entry.address.padEnd(46) +
          String(row.stats.txCount).padStart(5) +
          '  ' +
          formatBtc(row.stats.totalReceivedSats).padStart(16),
        used ? 'green' : 'dark',
      );
    }
    term.rule('-');
    this.log('sweep', this.wallet.primary.address, {
      status: touched ? 'ok' : 'info',
      detail: `${touched}/3 paths carry history`,
      payload: { address: this.wallet.primary.address },
    });
    term.print(
      touched
        ? `[STATUS] ${touched}/3 PATHS CARRY ON-CHAIN HISTORY.`
        : '[STATUS] NO PATH OF THIS SEED HAS EVER BEEN USED.',
      touched ? 'amber' : 'grey',
    );
    term.blank();
  }

  async cmdTxlog(argument) {
    // ALL is as much as one answer holds, which reaches the first movement of
    // any address with no more than twenty-five transactions.
    const words = argument.trim().split(/\s+/).filter(Boolean);
    const all = words.some((word) => word.toUpperCase() === 'ALL');
    const address = this.targetAddress(
      words.filter((word) => word.toUpperCase() !== 'ALL').join(' '),
    );
    if (!address) return;
    const term = this.term;
    term.blank();
    term.print(`[NET] FETCHING TRANSACTION HISTORY: ${address}`, 'cyan');
    let txs;
    try {
      txs = await this.withLogs(NET_LOGS.slice(0, 3), () =>
        this.chain.transactions(address, all ? 25 : 8),
      );
    } catch (error) {
      term.print('[FATAL] TX HISTORY UNAVAILABLE.', 'red');
      term.print(`        ${error.message}`, 'red');
      return;
    }
    if (!txs.length) {
      term.print('[WARN] NO TRANSACTIONS RECORDED FOR THIS ADDRESS.', 'amber');
      return;
    }
    term.rule('-');
    for (const tx of txs) {
      const height = tx.blockHeight ? String(tx.blockHeight) : 'MEMPOOL';
      let deltaStr = '';
      if (tx.valueDeltaSats !== undefined && tx.valueDeltaSats !== null) {
        const sign = tx.valueDeltaSats >= 0n ? 'IN ' : 'OUT';
        const delta = formatBtc(
          tx.valueDeltaSats < 0n ? -tx.valueDeltaSats : tx.valueDeltaSats,
        );
        deltaStr = `  ${sign}  ${delta.padStart(16)} BTC`;
      }
      const date = tx.blockTime
        ? new Date(tx.blockTime * 1000).toISOString().slice(0, 10)
        : '----------';
      term.print(
        `  ${tx.confirmed ? 'CONFIRMED' : 'PENDING  '}  ${date}  BLOCK ${height.padStart(9)}  ${tx.txid}${deltaStr}`,
        'green',
      );
    }
    term.rule('-');
    this.log('txlog', address, {
      detail: `${txs.length} transaction(s)`,
      payload: { address },
    });
    term.print(
      all
        ? `  ${say(txs.length < 25 ? 'txlogWhole' : 'txlogPartial', this.lang, { count: txs.length })}`
        : `  ${txs.length} MOST RECENT TX(s)`,
      'grey',
    );
    term.blank();
  }

  cmdProvider(argument) {
    const name = argument.trim().toLowerCase();
    if (!name) {
      const current = this.chain.order[0];
      for (const [key, provider] of Object.entries(PROVIDERS)) {
        this.term.print(
          ` ${key === current ? '>' : ' '} ${key.padEnd(12)} ${provider.base}`,
          'green',
        );
      }
      return;
    }
    if (!PROVIDERS[name]) {
      this.term.print(
        `[FATAL] UNKNOWN PROVIDER. TRY: ${Object.keys(PROVIDERS).join(', ')}`,
        'red',
      );
      return;
    }
    this.chain.preferred = name;
    this.term.print(`[ OK ] PRIMARY NODE: ${PROVIDERS[name].name}`, 'green');
  }

  cmdExplorer(argument) {
    const address = this.targetAddress(argument);
    if (!address) return;
    const url = this.chain.explorerUrl(address);
    this.term.keyValue('EXPLORER', url, 'grey', 'cyan');
    window.open(url, '_blank', 'noopener');
  }

  async cmdNetinfo() {
    const term = this.term;
    term.blank();
    term.print('[NET] PROBING EXPLORER NODES...', 'cyan');
    let results;
    try {
      results = await this.withLogs(NET_LOGS.slice(0, 2), () =>
        this.chain.netinfo(),
      );
    } catch (error) {
      term.print(`[FATAL] PROBE FAILED: ${error.message}`, 'red');
      return;
    }
    term.rule('-');
    term.print('NETWORK NODE STATUS:', 'white');
    const current = this.chain.order[0];
    for (const [key, status] of Object.entries(results)) {
      const mark = key === current ? 'PRIMARY  ' : 'FALLBACK ';
      const style = status.startsWith('OK') ? 'green' : 'red';
      term.print(
        `  ${mark} ${key.padEnd(12)} ${PROVIDERS[key].base.padEnd(35)} ${status}`,
        style,
      );
    }
    term.rule('-');
    term.print(`[STATUS] ACTIVE PROVIDER: ${this.chain.nodeName}`, 'cyan');
    term.blank();
  }

  async cmdCopy() {
    if (!this.wallet) {
      this.term.print(`[WARN] ${this.t('noWallet')}`, 'amber');
      return;
    }
    const payload = this.wallet.addresses
      .map((entry) => `${entry.path}  ${entry.address}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(payload);
      this.term.print('[ OK ] ADDRESSES COPIED TO CLIPBOARD.', 'green');
    } catch {
      this.term.print('[WARN] CLIPBOARD BLOCKED BY THE BROWSER.', 'amber');
    }
  }

  // -- the journal ---------------------------------------------------------

  /**
   * The investigation journal, newest first.
   *
   * HELP has advertised JOURNAL, RECALL and PURGE since the web build shipped
   * and none of the three existed: the dispatch table pointed at methods that
   * were never written, so every one of them answered UNKNOWN COMMAND. Ported
   * from the Python build (cmd_journal / cmd_recall / cmd_pin / cmd_purge) so
   * the two read the same book.
   */
  cmdJournal(argument) {
    const tool = argument.trim().toLowerCase();
    if (tool && !(tool in TOOLS)) {
      this.term.print(
        `[FATAL] UNKNOWN TOOL. TRY: ${Object.keys(TOOLS).join(', ')}`,
        'red',
      );
      return;
    }
    // The GUI half of the page writes to the same storage, so re-read first.
    this.journal.refresh();
    const entries = this.journal.byTool(tool);
    if (!entries.length) {
      this.term.print('[WARN] JOURNAL EMPTY.', 'amber');
      return;
    }
    const term = this.term;
    term.blank();
    term.print('  INVESTIGATION JOURNAL', 'cyan');
    term.rule('=');
    entries.slice(0, 30).forEach((entry, index) => {
      const label = pick(
        TOOLS[entry.tool] ? TOOLS[entry.tool].label : entry.tool,
        this.lang,
      );
      term.print([
        {
          text: `${String(index + 1).padStart(3)}. ${clockOf(entry.at)} `,
          style: 'dark',
        },
        { text: String(label).toUpperCase().padEnd(12), style: 'cyan' },
        { text: entry.pinned ? '* ' : '  ', style: 'amber' },
        { text: entry.title, style: STATUS_STYLES[entry.status] || 'grey' },
      ]);
      if (entry.detail) term.print(`      ${entry.detail}`, 'dark');
    });
    term.rule('=');
    term.print(`  ${entries.length} ENTRY(S) — RECALL <n> TO REPLAY`, 'grey');
    term.blank();
  }

  /** Replay a journal entry in the tool that produced it. */
  async cmdRecall(argument) {
    const position = parseInt(argument.trim(), 10);
    if (Number.isNaN(position)) {
      this.term.print('[WARN] USAGE: RECALL <n>  (SEE JOURNAL)', 'amber');
      return;
    }
    this.journal.refresh();
    const entry = this.journal.at(position);
    if (!entry) {
      this.term.print(`[FATAL] NO JOURNAL ENTRY ${position}.`, 'red');
      return;
    }
    const payload = entry.payload || {};
    this.term.print(`[INFO] REPLAYING #${position}: ${entry.title}`, 'cyan');

    if (entry.tool === 'decrypt' || entry.tool === 'random') {
      // A phrase the game did not recognise was stored masked, so there is
      // nothing here to replay — that is the point of masking it.
      if (!payload.mnemonic) {
        this.term.print(
          '[WARN] PHRASE WAS NOT STORED — THE GAME DOES NOT KEEP UNKNOWN SEEDS.',
          'amber',
        );
        return;
      }
      await this.cmdDecrypt(payload.mnemonic);
    } else if (entry.tool === 'ledger') {
      await this.cmdSync(payload.address || '');
    } else if (entry.tool === 'sweep') {
      await this.cmdSweep('');
    } else if (entry.tool === 'txlog') {
      await this.cmdTxlog(payload.address || '');
    } else if (entry.tool === 'search') {
      this.cmdSearch(payload.query || '');
    } else if (entry.tool === 'archive') {
      this.cmdArchive(payload.query || '');
    } else if (entry.tool === 'complete') {
      this.cmdComplete(payload.pattern || '');
    } else if (entry.tool === 'forge') {
      if (payload.address) {
        this.term.keyValue('STAMP ADDRESS', payload.address, 'grey', 'green');
        if (payload.stamp)
          this.term.keyValue('STAMP', `1${payload.stamp}`, 'grey', 'cyan');
      } else {
        this.term.print('[WARN] THIS ENTRY HAS NO SAVED ADDRESS.', 'amber');
      }
    } else if (entry.tool === 'case' || entry.tool === 'hint') {
      this.cmdOpen(String(payload.caseId ?? ''));
    } else if (entry.tool === 'book') {
      this.cmdBook(payload.query || '');
    } else if (entry.tool === 'acta') {
      this.printActa();
    } else if (entry.tool === 'ask') {
      this.cmdAsk(`${payload.who || ''} ${payload.word || ''}`);
    } else if (entry.tool === 'send') {
      this.printErrands();
    } else if (entry.tool === 'note') {
      this.cmdNote('');
    } else {
      this.term.print('[WARN] THIS ENTRY HAS NOTHING TO REPLAY.', 'amber');
    }
  }

  cmdPin(argument) {
    const position = parseInt(argument.trim(), 10);
    if (Number.isNaN(position)) {
      this.term.print('[WARN] USAGE: PIN <n>  (SEE JOURNAL)', 'amber');
      return;
    }
    this.journal.refresh();
    const entry = this.journal.at(position);
    if (!entry) {
      this.term.print(`[FATAL] NO JOURNAL ENTRY ${position}.`, 'red');
      return;
    }
    this.journal.togglePin(entry.id);
    this.term.print(
      `[ OK ] ${entry.pinned ? 'PINNED: ' : 'UNPINNED: '}${entry.title}`,
      'green',
    );
  }

  cmdPurge(argument) {
    const purgeAll = argument.trim().toLowerCase() === 'all';
    this.journal.refresh();
    this.journal.clear({ keepPinned: !purgeAll });
    this.term.print(
      purgeAll
        ? '[ OK ] JOURNAL CLEARED.'
        : '[ OK ] JOURNAL CLEARED, PINNED ENTRIES KEPT.',
      'green',
    );
  }

  cmdStatus() {
    const term = this.term;
    term.blank();
    term.keyValue('OPERATOR', this.campaign.meta.operator);
    term.keyValue('CLIENT', this.campaign.meta.client);
    term.keyValue('BUILD', `${this.campaign.meta.version} (web)`);
    term.keyValue('LANGUAGE', this.lang.toUpperCase());
    term.keyValue('PRIMARY NODE', this.chain.nodeName);
    term.keyValue('MODE', 'LIVE NET');
    term.keyValue(
      'WORDLIST',
      WORDLIST_SHA256 === OFFICIAL_WORDLIST_SHA256 ? 'AUTHENTIC' : 'MODIFIED',
    );
    // Against the desk, not the campaign: solved counts contracts too, so
    // closing one used to read 9/8.
    const desk = caseload(this.progress);
    const closed = desk.filter((entry) =>
      this.progress.isSolved(entry.id),
    ).length;
    term.keyValue('CASES CLOSED', `${closed}/${desk.length}`);
    term.keyValue('JOURNAL', `${this.journal.all().length} entries`);
    term.keyValue(
      'ACTIVE CASE',
      this.active
        ? `${String(this.active.id).padStart(2, '0')} ${pick(this.active.codename, this.lang)}`
        : 'NONE',
    );
    if (this.wallet) {
      term.keyValue('LOADED ADDRESS', this.wallet.primary.address);
      try {
        term.keyValue(
          'SEED ENTROPY',
          toHex(mnemonicToEntropy(this.wallet.mnemonic)),
          'grey',
          'dim',
        );
      } catch {
        /* validated on load, so this cannot normally fail */
      }
    }
    term.blank();
  }

  cmdClear() {
    this.term.clear();
  }

  cmdReset() {
    this.progress.reset();
    this.active = null;
    this.wallet = null;
    this.term.print('[ OK ] PROGRESS ERASED. ARCHIVE SEALED AGAIN.', 'green');
  }

  cmdExit() {
    this.term.print(
      '[SYS] THIS TERMINAL HAS NO EXIT. CLOSE THE TAB, DETECTIVE.',
      'dark',
    );
  }
}



  Object.defineProperties(__exports, {
    ChainError: { get: () => ChainError, enumerable: true },
    normalize: { get: () => normalize, enumerable: true },
    Engine: { get: () => Engine, enumerable: true },
  });
});

// ---- docs/js/format.js ----
__define("docs/js/format.js", function (__exports, __require, __resolveUrl) {
'use strict';
// How the interface writes chain figures — heights, fee rates, times and ages.
//
// Shared by the web GUI and the macOS app's bridge, which cannot import
// gui/app.js (it builds DOM) but must print the same numbers the same way.

//: A fee rate as people quote it: whole numbers over ten, one decimal under.
const fmtRate = (rate) => {
  const value = Number(rate);
  if (!Number.isFinite(value)) return '—';
  return value >= 10 ? value.toFixed(0) : value.toFixed(1);
};

//: UTC, to the second, the way a chain writes its times.
const stamp = (seconds) =>
  `${new Date(Number(seconds) * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC`;

//: 964 238 rather than 964,238 — the way a chain height is usually set.
const group = (value) =>
  Number(value).toLocaleString('en-US').replace(/,/g, ' ');

const AGO = {
  en: ['just now', 'm ago', 'h ago', 'd ago'],
  ru: ['только что', ' мин назад', ' ч назад', ' дн назад'],
  es: ['ahora', ' min', ' h', ' d'],
  pt: ['agora', ' min', ' h', ' d'],
};

/** How long ago, in the coarsest unit that still says something. */
const ago = (seconds, lang) => {
  const words = AGO[lang] || AGO.en;
  const delta = Math.max(0, Math.floor(Date.now() / 1000) - Number(seconds));
  if (delta < 60) return words[0];
  if (delta < 3600) return `${Math.floor(delta / 60)}${words[1]}`;
  if (delta < 86400) return `${Math.floor(delta / 3600)}${words[2]}`;
  return `${Math.floor(delta / 86400)}${words[3]}`;
};

//: A wall-clock time, HH:MM:SS, for the journal.
const clock = (at) => new Date(at).toTimeString().slice(0, 8);

  Object.defineProperties(__exports, {
    fmtRate: { get: () => fmtRate, enumerable: true },
    stamp: { get: () => stamp, enumerable: true },
    group: { get: () => group, enumerable: true },
    AGO: { get: () => AGO, enumerable: true },
    ago: { get: () => ago, enumerable: true },
    clock: { get: () => clock, enumerable: true },
  });
});

// ---- docs/js/gui/text.js ----
__define("docs/js/gui/text.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Every fixed string the GUI shows, and the two functions that reach them.
//
// Lifted out of app.js, which had grown past 3700 lines with a quarter of that
// being these four languages. Nothing here decides anything — it is the panel
// copy, the About text and the relative-time words — so it reads better as the
// dictionary it is than as a preamble to the application class.
//
// Keys carrying {braces} are filled by `tf`.

const T = {
  read: { en: 'Read', ru: 'Прочитать', es: 'Leer', pt: 'Ler' },
  history: {
    en: 'History',
    ru: 'История',
    es: 'Historial',
    pt: 'Histórico',
  },
  loadMore: {
    en: 'Load more',
    ru: 'Ещё',
    es: 'Cargar más',
    pt: 'Carregar mais',
  },
  showingOf: {
    en: 'showing {shown} of {total}',
    ru: 'показано {shown} из {total}',
    es: 'mostrando {shown} de {total}',
    pt: 'mostrando {shown} de {total}',
  },
  threePaths: {
    en: 'The three paths',
    ru: 'Три пути',
    es: 'Los tres caminos',
    pt: 'Os três caminhos',
  },
  pathsRead: {
    en: '{n} paths read',
    ru: 'прочитано путей: {n}',
    es: '{n} caminos leídos',
    pt: '{n} caminhos lidos',
  },
  confirmed: {
    en: 'Confirmed',
    ru: 'Подтверждено',
    es: 'Confirmado',
    pt: 'Confirmado',
  },
  fee: { en: 'fee', ru: 'комиссия', es: 'comisión', pt: 'taxa' },
  mempool: { en: 'mempool', ru: 'мемпул', es: 'mempool', pt: 'mempool' },
  ledgerHelp: {
    en: 'One read: the balance, the three derivation paths when a seed is loaded, and the whole history, paged.',
    ru: 'Одно чтение: баланс, три пути вывода (если загружен сид) и вся история постранично.',
    es: 'Una lectura: el saldo, los tres caminos de derivación si hay semilla, y todo el historial paginado.',
    pt: 'Uma leitura: o saldo, os três caminhos de derivação se houver semente, e todo o histórico paginado.',
  },
  transactions: {
    en: 'Transactions',
    ru: 'Транзакции',
    es: 'Transacciones',
    pt: 'Transações',
  },
  source: { en: 'Source', ru: 'Источник', es: 'Fuente', pt: 'Fonte' },
  path: { en: 'Path', ru: 'Путь', es: 'Ruta', pt: 'Caminho' },
  address: { en: 'Address', ru: 'Адрес', es: 'Dirección', pt: 'Endereço' },
  used: { en: 'used', ru: 'использован', es: 'usado', pt: 'usado' },
  unused: { en: 'unused', ru: 'чистый', es: 'sin usar', pt: 'sem uso' },
  netDown: {
    en: 'The chain did not answer',
    ru: 'Сеть не ответила',
    es: 'La cadena no respondió',
    pt: 'A cadeia não respondeu',
  },
  forgeAlphabetAnyBody: {
    en: 'Even with case free, no address can carry: {chars}. Only 0 has no form at all — o, i and L are all fine.',
    es: 'Incluso sin importar mayúsculas, ninguna dirección puede llevar: {chars}. Solo el 0 no existe en ninguna forma — o, i y L sí valen.',
    pt: 'Mesmo sem importar maiúsculas, nenhum endereço pode levar: {chars}. Só o 0 não existe de forma alguma — o, i e L servem.',
    ru: 'Даже при свободном регистре ни один адрес не несёт: {chars}. Совсем нет только 0 — o, i и L вполне годятся.',
  },
  revealKey: {
    en: 'Reveal',
    es: 'Mostrar',
    pt: 'Mostrar',
    ru: 'Показать',
  },
  hideKey: {
    en: 'Hide',
    es: 'Ocultar',
    pt: 'Ocultar',
    ru: 'Скрыть',
  },
  rootKeyWarning: {
    en: 'The seed and the master key derive every address this wallet will ever have. Anyone who reads them owns the wallet — including whoever is looking at your screen.',
    es: 'La semilla y la clave maestra derivan todas las direcciones que esta cartera tendrá. Quien las lea es dueño de la cartera — incluido quien esté mirando tu pantalla.',
    pt: 'A semente e a chave mestra derivam todos os endereços que esta carteira terá. Quem as ler é dono da carteira — inclusive quem estiver olhando a sua tela.',
    ru: 'Сид и мастер-ключ выводят все адреса, какие у этого кошелька когда-либо будут. Кто их прочитал — владеет кошельком, включая того, кто смотрит вам в экран.',
  },
  forgeCase: {
    en: 'Case',
    es: 'Mayúsculas',
    pt: 'Maiúsculas',
    ru: 'Регистр',
  },
  forgeCaseExact: {
    en: 'Exact',
    es: 'Exacto',
    pt: 'Exato',
    ru: 'Точный',
  },
  forgeCaseAny: {
    en: 'Any case',
    es: 'Cualquiera',
    pt: 'Qualquer',
    ru: 'Свободный',
  },
  forgeCaseExactHelp: {
    en: 'Strike the name exactly as you spelled it: 1Chance and nothing else.',
    es: 'Grabar el nombre tal como lo escribiste: 1Chance y nada más.',
    pt: 'Gravar o nome exatamente como foi escrito: 1Chance e nada mais.',
    ru: 'Чеканить имя ровно так, как набрано: 1Chance и никак иначе.',
  },
  forgeCaseAnyHelp: {
    en: 'Take whichever case turns up first — 1cHAncE counts. Cheaper, and it reaches names Base58 refuses: there is no O, I or l in an address, but there is o, i and L.',
    es: 'Aceptar la primera combinación que aparezca: 1cHAncE vale. Más barato, y alcanza nombres que Base58 rechaza: no hay O, I ni l en una dirección, pero sí o, i y L.',
    pt: 'Aceitar a primeira combinação que aparecer: 1cHAncE vale. Mais barato, e alcança nomes que o Base58 recusa: não há O, I nem l num endereço, mas há o, i e L.',
    ru: 'Принять любой регистр, какой выпадет первым — 1cHAncE засчитывается. Дешевле, и берёт имена, которые Base58 отвергает: в адресе нет O, I и l, но есть o, i и L.',
  },
  forgeCheaperAny: {
    en: 'Any case would be about {times}× cheaper — {time}.',
    es: 'Cualquier mayúscula sería unas {times}× más barato — {time}.',
    pt: 'Qualquer maiúscula seria cerca de {times}× mais barato — {time}.',
    ru: 'Свободный регистр примерно в {times}× дешевле — {time}.',
  },
  forgeCheaperExact: {
    en: 'This exact spelling would be about {times}× cheaper — {time}.',
    es: 'Esta grafía exacta sería unas {times}× más barato — {time}.',
    pt: 'Esta grafia exata seria cerca de {times}× mais barato — {time}.',
    ru: 'Ровно это написание примерно в {times}× дешевле — {time}.',
  },
  forgeCaseStruck: {
    en: 'Struck in any case, so the address carries the spelling the search found.',
    es: 'Grabado en cualquier mayúscula: la dirección lleva la grafía que encontró la búsqueda.',
    pt: 'Gravado em qualquer maiúscula: o endereço leva a grafia que a busca encontrou.',
    ru: 'Чеканка в свободном регистре — адрес несёт то написание, которое нашёл поиск.',
  },
  forgeTitle: {
    en: 'Nameforge',
    ru: 'Nameforge',
    es: 'Nameforge',
    pt: 'Nameforge',
  },
  forgeIntro: {
    en: 'Strike a named stamp into the chain. The phrase is real and the address is real; the resemblance to a name is the only cosmetic part. Longer names are rarer because they are rarer, not because anything is held back.',
    ru: 'Отчеканьте именной штамп в цепи. Фраза настоящая и адрес настоящий; косметика здесь только сходство с именем. Длинные имена реже — просто потому, что реже, а не потому, что что-то придерживают.',
    es: 'Acuñá un sello con tu nombre en la cadena. La frase es real y la dirección es real; el parecido con un nombre es lo único cosmético. Los nombres largos son más raros porque lo son, no porque se retenga nada.',
    pt: 'Cunhe um selo com o seu nome na cadeia. A frase é real e o endereço é real; a semelhança com um nome é a única parte cosmética. Nomes longos são mais raros porque são, não porque algo seja retido.',
  },
  forgePlaceholder: {
    en: 'name, 2–6',
    ru: 'имя, 2–6',
    es: 'nombre, 2–6',
    pt: 'nome, 2–6',
  },
  forgeStart: {
    en: 'Strike',
    ru: 'Чеканить',
    es: 'Acuñar',
    pt: 'Cunhar',
  },
  forgeStop: {
    en: 'Stop',
    ru: 'Стоп',
    es: 'Parar',
    pt: 'Parar',
  },
  forgeStopped: {
    en: 'Stopped. Nothing was struck.',
    ru: 'Остановлено. Ничего не отчеканено.',
    es: 'Detenido. No se acuñó nada.',
    pt: 'Parado. Nada foi cunhado.',
  },
  forgeStamp: {
    en: 'Stamp',
    ru: 'Штамп',
    es: 'Sello',
    pt: 'Selo',
  },
  forgeRarity: {
    en: 'Rarity',
    ru: 'Редкость',
    es: 'Rareza',
    pt: 'Raridade',
  },
  forgeExpected: {
    en: 'Expected',
    ru: 'Ожидается',
    es: 'Esperado',
    pt: 'Esperado',
  },
  forgeCandidates: {
    en: 'candidates',
    ru: 'кандидатов',
    es: 'candidatos',
    pt: 'candidatos',
  },
  forgeSearched: {
    en: 'Entropy searched',
    ru: 'Искали энтропии',
    es: 'Entropía buscada',
    pt: 'Entropia buscada',
  },
  forgeOnThis: {
    en: 'On this device',
    ru: 'На этом устройстве',
    es: 'En este equipo',
    pt: 'Neste aparelho',
  },
  forgeAddress: {
    en: 'Address',
    ru: 'Адрес',
    es: 'Dirección',
    pt: 'Endereço',
  },
  forgePath: {
    en: 'Path',
    ru: 'Путь',
    es: 'Ruta',
    pt: 'Caminho',
  },
  forgeAttemptsTaken: {
    en: 'Attempts',
    ru: 'Попыток',
    es: 'Intentos',
    pt: 'Tentativas',
  },
  forgeStruck: {
    en: 'Stamp struck',
    ru: 'Штамп отчеканен',
    es: 'Sello acuñado',
    pt: 'Selo cunhado',
  },
  forgeShow: {
    en: 'Show',
    ru: 'Показать',
    es: 'Mostrar',
    pt: 'Mostrar',
  },
  forgeHide: {
    en: 'Hide',
    ru: 'Скрыть',
    es: 'Ocultar',
    pt: 'Ocultar',
  },
  forgeLength: {
    en: 'A name is 2 to 6 characters.',
    ru: 'Имя — от 2 до 6 символов.',
    es: 'Un nombre son de 2 a 6 caracteres.',
    pt: 'Um nome tem de 2 a 6 caracteres.',
  },
  forgeAlphabetTitle: {
    en: 'Not in the alphabet',
    ru: 'Вне алфавита',
    es: 'Fuera del alfabeto',
    pt: 'Fora do alfabeto',
  },
  forgeAlphabetBody: {
    en: 'An address has no 0, O, I or l. Cannot strike: {chars}',
    ru: 'В адресе нет 0, O, I и l. Не отчеканить: {chars}',
    es: 'Una dirección no tiene 0, O, I ni l. No se puede acuñar: {chars}',
    pt: 'Um endereço não tem 0, O, I nem l. Não dá para cunhar: {chars}',
  },
  forgeLongTitle: {
    en: 'This one is a long wait',
    ru: 'Это долго',
    es: 'Esta va a tardar',
    pt: 'Esta vai demorar',
  },
  forgeLongBody: {
    en: 'About {time} on this device. It will run if you start it — leave the tab open, or pick a shorter name.',
    ru: 'Примерно {time} на этом устройстве. Запустится, если начнёте: оставьте вкладку открытой или возьмите имя короче.',
    es: 'Cerca de {time} en este equipo. Va a correr si lo iniciás: dejá la pestaña abierta, o elegí un nombre más corto.',
    pt: 'Cerca de {time} neste aparelho. Vai rodar se você iniciar: deixe a aba aberta, ou escolha um nome mais curto.',
  },
  forgeWorkers: {
    en: '{n} workers',
    ru: 'воркеров: {n}',
    es: '{n} hilos',
    pt: '{n} threads',
  },
  forgeProgress: {
    en: '{tried} tried · {percent}% of expected · about {left} left · closest {closest}',
    ru: '{tried} проб · {percent}% от ожидаемого · осталось ~{left} · ближайший {closest}',
    es: '{tried} probadas · {percent}% de lo esperado · faltan ~{left} · más cerca {closest}',
    pt: '{tried} tentadas · {percent}% do esperado · faltam ~{left} · mais perto {closest}',
  },
  forgeHelp: {
    en: "The path is m/44'/0'/0'/0/0 and matching is case-sensitive, as Base58 is.",
    ru: "Путь m/44'/0'/0'/0/0, регистр учитывается — как и в Base58.",
    es: "La ruta es m/44'/0'/0'/0/0 y la coincidencia distingue mayúsculas, como Base58.",
    pt: "O caminho é m/44'/0'/0'/0/0 e a correspondência diferencia maiúsculas, como Base58.",
  },
  minedBy: {
    en: 'Mined by',
    ru: 'Смайнил',
    es: 'Minado por',
    pt: 'Minerado por',
  },
  minerPools: {
    en: 'Miner pools',
    ru: 'Майнинг-пулы',
    es: 'Pools de minería',
    pt: 'Pools de mineração',
  },
  blocksWord: {
    en: 'blocks',
    ru: 'блоков',
    es: 'bloques',
    pt: 'blocos',
  },
  lastDay: {
    en: 'Last 24 hours',
    ru: 'За последние 24 часа',
    es: 'Últimas 24 horas',
    pt: 'Últimas 24 horas',
  },
  fastest: {
    en: 'fastest',
    ru: 'быстро',
    es: 'rápido',
    pt: 'rápido',
  },
  economy: {
    en: 'economy',
    ru: 'эконом',
    es: 'económico',
    pt: 'econômico',
  },
  lastBlock: {
    en: 'Last block',
    ru: 'Последний блок',
    es: 'Último bloque',
    pt: 'Último bloco',
  },
  sinceLastBlock: {
    en: 'Time from last block',
    ru: 'С последнего блока',
    es: 'Desde el último bloque',
    pt: 'Desde o último bloco',
  },
  hours: {
    en: 'hours',
    ru: 'часов',
    es: 'horas',
    pt: 'horas',
  },
  minutes: {
    en: 'minutes',
    ru: 'минут',
    es: 'minutos',
    pt: 'minutos',
  },
  seconds: {
    en: 'seconds',
    ru: 'секунд',
    es: 'segundos',
    pt: 'segundos',
  },
  years: {
    en: 'years',
    ru: 'лет',
    es: 'años',
    pt: 'anos',
  },
  days: {
    en: 'days',
    ru: 'дней',
    es: 'días',
    pt: 'dias',
  },
  poolTransactions: {
    en: 'Pool transactions',
    ru: 'Транзакций в пуле',
    es: 'Transacciones en el pool',
    pt: 'Transações no pool',
  },
  bestFee: {
    en: 'Best fee',
    ru: 'Лучшая ставка',
    es: 'Mejor tasa',
    pt: 'Melhor taxa',
  },
  poolStats: {
    en: 'Pool statistics',
    ru: 'Статистика пула',
    es: 'Estadísticas del pool',
    pt: 'Estatísticas do pool',
  },
  powTitle: {
    en: 'Proof of work',
    ru: 'Proof of work',
    es: 'Prueba de trabajo',
    pt: 'Prova de trabalho',
  },
  hashrateLabel: {
    en: 'Hashrate',
    ru: 'Хешрейт',
    es: 'Hashrate',
    pt: 'Hashrate',
  },
  nextDifficultyLabel: {
    en: 'Next difficulty',
    ru: 'Следующая сложность',
    es: 'Próxima dificultad',
    pt: 'Próxima dificuldade',
  },
  retargetIn: {
    en: 'Adjusts in',
    ru: 'Пересчёт через',
    es: 'Se ajusta en',
    pt: 'Ajusta em',
  },
  averageBlockTime: {
    en: 'Average block time',
    ru: 'Среднее время блока',
    es: 'Tiempo medio de bloque',
    pt: 'Tempo médio do bloco',
  },
  blockRewardLabel: {
    en: 'Block reward',
    ru: 'Награда за блок',
    es: 'Recompensa por bloque',
    pt: 'Recompensa por bloco',
  },
  halvingIn: {
    en: 'Halving in',
    ru: 'Халвинг через',
    es: 'Halving en',
    pt: 'Halving em',
  },
  derivedHere: {
    en: 'Worked out here from the height and the header — the source publishes none of it.',
    ru: 'Посчитано здесь по высоте и заголовку — сервис этого не отдаёт.',
    es: 'Calculado aquí a partir de la altura y el encabezado — el servicio no lo publica.',
    pt: 'Calculado aqui a partir da altura e do cabeçalho — o serviço não publica nada disso.',
  },
  transactionsLabel: {
    en: 'Transactions',
    ru: 'Транзакций',
    es: 'Transacciones',
    pt: 'Transações',
  },
  sizeLabel: {
    en: 'Size',
    ru: 'Размер',
    es: 'Tamaño',
    pt: 'Tamanho',
  },
  amountLabel: {
    en: 'Amount',
    ru: 'Сумма',
    es: 'Monto',
    pt: 'Montante',
  },
  doublespendLabel: {
    en: 'Doublespend',
    ru: 'Двойные траты',
    es: 'Doble gasto',
    pt: 'Gasto duplo',
  },
  inputsOutputs: {
    en: 'Inputs / outputs',
    ru: 'Входы / выходы',
    es: 'Entradas / salidas',
    pt: 'Entradas / saídas',
  },
  explorer: {
    en: 'Explorer',
    ru: 'Эксплорер',
    es: 'Explorador',
    pt: 'Explorador',
  },
  lookUp: {
    en: 'Look up',
    ru: 'Найти',
    es: 'Buscar',
    pt: 'Buscar',
  },
  explorerTitle: {
    en: 'Chain explorer',
    ru: 'Обозреватель цепи',
    es: 'Explorador de la cadena',
    pt: 'Explorador da cadeia',
  },
  explorerPlaceholder: {
    en: 'block height, block hash, transaction id, or address',
    ru: 'высота блока, хеш блока, id транзакции или адрес',
    es: 'altura de bloque, hash, id de transacción o dirección',
    pt: 'altura do bloco, hash, id de transação ou endereço',
  },
  explorerHelp: {
    en: 'Everything here is read from the live chain. A number is a height, sixty-four hex characters are a block or a transaction, anything else is an address.',
    ru: 'Всё здесь читается из живой цепи. Число — это высота, шестьдесят четыре hex-символа — блок или транзакция, остальное — адрес.',
    es: 'Todo aquí se lee de la cadena en vivo. Un número es una altura, sesenta y cuatro caracteres hex son un bloque o una transacción, lo demás es una dirección.',
    pt: 'Tudo aqui é lido da cadeia ao vivo. Um número é uma altura, sessenta e quatro caracteres hex são um bloco ou uma transação, o resto é um endereço.',
  },
  chainTip: {
    en: 'Chain tip',
    ru: 'Вершина цепи',
    es: 'Punta de la cadena',
    pt: 'Topo da cadeia',
  },
  mempoolTitle: {
    en: 'Mempool',
    ru: 'Мемпул',
    es: 'Mempool',
    pt: 'Mempool',
  },
  blockTitle: {
    en: 'Block',
    ru: 'Блок',
    es: 'Bloque',
    pt: 'Bloco',
  },
  txTitle: {
    en: 'Transaction',
    ru: 'Транзакция',
    es: 'Transacción',
    pt: 'Transação',
  },
  addressTitle: {
    en: 'Address',
    ru: 'Адрес',
    es: 'Dirección',
    pt: 'Endereço',
  },
  height: {
    en: 'Height',
    ru: 'Высота',
    es: 'Altura',
    pt: 'Altura',
  },
  mined: {
    en: 'Mined',
    ru: 'Смайнен',
    es: 'Minado',
    pt: 'Minerado',
  },
  difficulty: {
    en: 'Difficulty',
    ru: 'Сложность',
    es: 'Dificultad',
    pt: 'Dificuldade',
  },
  nonce: {
    en: 'Nonce',
    ru: 'Nonce',
    es: 'Nonce',
    pt: 'Nonce',
  },
  merkleRoot: {
    en: 'Merkle root',
    ru: 'Корень Меркла',
    es: 'Raíz de Merkle',
    pt: 'Raiz de Merkle',
  },
  previousBlock: {
    en: 'Previous block',
    ru: 'Предыдущий блок',
    es: 'Bloque anterior',
    pt: 'Bloco anterior',
  },
  target: {
    en: 'Target',
    ru: 'Цель',
    es: 'Objetivo',
    pt: 'Alvo',
  },
  hashVerified: {
    en: 'Header hashes to the reported hash',
    ru: 'Хеш заголовка совпал с заявленным',
    es: 'El encabezado coincide con el hash informado',
    pt: 'O cabeçalho confere com o hash informado',
  },
  hashMismatch: {
    en: 'Header does NOT hash to the reported hash',
    ru: 'Хеш заголовка НЕ совпал с заявленным',
    es: 'El encabezado NO coincide con el hash informado',
    pt: 'O cabeçalho NÃO confere com o hash informado',
  },
  transactionsIn: {
    en: 'transactions',
    ru: 'транзакций',
    es: 'transacciones',
    pt: 'transações',
  },
  confirmations: {
    en: 'Confirmations',
    ru: 'Подтверждений',
    es: 'Confirmaciones',
    pt: 'Confirmações',
  },
  unconfirmed: {
    en: 'Unconfirmed',
    ru: 'Не подтверждена',
    es: 'Sin confirmar',
    pt: 'Não confirmada',
  },
  feePaid: {
    en: 'Fee',
    ru: 'Комиссия',
    es: 'Comisión',
    pt: 'Taxa',
  },
  feeRate: {
    en: 'Fee rate',
    ru: 'Ставка',
    es: 'Tasa',
    pt: 'Taxa por vByte',
  },
  sizeWeight: {
    en: 'Size / weight',
    ru: 'Размер / вес',
    es: 'Tamaño / peso',
    pt: 'Tamanho / peso',
  },
  inputs: {
    en: 'Inputs',
    ru: 'Входы',
    es: 'Entradas',
    pt: 'Entradas',
  },
  outputs: {
    en: 'Outputs',
    ru: 'Выходы',
    es: 'Saídas',
    pt: 'Saídas',
  },
  coinbaseTx: {
    en: 'Coinbase — newly issued coin',
    ru: 'Coinbase — вновь выпущенная монета',
    es: 'Coinbase — moneda recién emitida',
    pt: 'Coinbase — moeda recém-emitida',
  },
  balance: {
    en: 'Balance',
    ru: 'Баланс',
    es: 'Saldo',
    pt: 'Saldo',
  },
  received: {
    en: 'Received',
    ru: 'Получено',
    es: 'Recibido',
    pt: 'Recebido',
  },
  sent: {
    en: 'Sent',
    ru: 'Отправлено',
    es: 'Enviado',
    pt: 'Enviado',
  },
  unspentOutputs: {
    en: 'Unspent outputs',
    ru: 'Непотраченные выходы',
    es: 'Salidas sin gastar',
    pt: 'Saídas não gastas',
  },
  inMempool: {
    en: 'in the mempool',
    ru: 'в мемпуле',
    es: 'en el mempool',
    pt: 'no mempool',
  },
  feeRateSpread: {
    en: 'Fee rate spread',
    ru: 'Распределение ставок',
    es: 'Distribución de tasas',
    pt: 'Distribuição de taxas',
  },
  recommended: {
    en: 'Recommended',
    ru: 'Рекомендуется',
    es: 'Recomendado',
    pt: 'Recomendado',
  },
  pending: {
    en: 'pending',
    ru: 'в ожидании',
    es: 'pendientes',
    pt: 'pendentes',
  },
  rbfSegwit: {
    en: 'RBF / SegWit',
    ru: 'RBF / SegWit',
    es: 'RBF / SegWit',
    pt: 'RBF / SegWit',
  },
  lookingUp: {
    en: 'Reading the chain…',
    ru: 'Читаю цепь…',
    es: 'Leyendo la cadena…',
    pt: 'Lendo a cadeia…',
  },
  nothingLikeIt: {
    en: 'That is not a height, a hash, or an address.',
    ru: 'Это не высота, не хеш и не адрес.',
    es: 'Eso no es una altura, un hash ni una dirección.',
    pt: 'Isso não é uma altura, um hash nem um endereço.',
  },
  openInExplorer: {
    en: 'Open at mempool.space',
    ru: 'Открыть на mempool.space',
    es: 'Abrir en mempool.space',
    pt: 'Abrir no mempool.space',
  },
  sourceIsLive: {
    en: 'Live from mempool.space',
    ru: 'Живые данные mempool.space',
    es: 'En vivo desde mempool.space',
    pt: 'Ao vivo de mempool.space',
  },
  solved: { en: 'Closed', ru: 'Закрыто', es: 'Cerrado', pt: 'Fechado' },
  open: { en: 'Open', ru: 'Открыто', es: 'Abierto', pt: 'Aberto' },
  locked: { en: 'Locked', ru: 'Заперто', es: 'Bloqueado', pt: 'Bloqueado' },
  closedCount: { en: 'closed', ru: 'закрыто', es: 'cerrados', pt: 'fechados' },
  evidence: { en: 'Evidence', ru: 'Улики', es: 'Pruebas', pt: 'Provas' },
  clues: {
    en: 'Decoding table',
    ru: 'Таблица дешифровки',
    es: 'Tabla de descifrado',
    pt: 'Tabela de decifração',
  },
  hints: { en: 'Hints', ru: 'Подсказки', es: 'Pistas', pt: 'Dicas' },
  spendHint: {
    en: 'Spend a hint',
    ru: 'Взять подсказку',
    es: 'Gastar una pista',
    pt: 'Gastar uma dica',
  },
  noHints: {
    en: 'No hints left on this case.',
    ru: 'Подсказки по этому делу закончились.',
    es: 'No quedan pistas en este caso.',
    pt: 'Não há mais dicas neste caso.',
  },
  submit: {
    en: 'Submit seed phrase',
    ru: 'Проверить сид-фразу',
    es: 'Enviar frase semilla',
    pt: 'Enviar frase semente',
  },
  derive: { en: 'Derive', ru: 'Вывести адреса', es: 'Derivar', pt: 'Derivar' },
  lockedMsg: {
    en: 'Close these cases first:',
    ru: 'Сначала закрой дела:',
    es: 'Cierra primero estos casos:',
    pt: 'Feche estes casos primeiro:',
  },
  seedLabel: {
    en: 'Seed phrase (12 words)',
    ru: 'Сид-фраза (12 слов)',
    es: 'Frase semilla (12 palabras)',
    pt: 'Frase semente (12 palavras)',
  },
  checksumOk: {
    en: 'Mnemonic checksum valid',
    ru: 'Контрольная сумма верна',
    es: 'Suma de comprobación válida',
    pt: 'Soma de verificação válida',
  },
  derivation: {
    en: 'Derivation grid',
    ru: 'Сетка деривации',
    es: 'Cuadrícula de derivación',
    pt: 'Grade de derivação',
  },
  noWallet: {
    en: 'No seed loaded yet. Derive one in the Decrypt panel first.',
    ru: 'Сид не загружен. Сначала выведи адреса на вкладке «Дешифровка».',
    es: 'Aún no hay semilla cargada. Deriva una en el panel Descifrado.',
    pt: 'Nenhuma semente carregada ainda. Derive uma no painel Decifração.',
  },
  syncOne: {
    en: 'Query balance',
    ru: 'Запросить баланс',
    es: 'Consultar saldo',
    pt: 'Consultar saldo',
  },
  sweep: {
    en: 'Sweep all paths',
    ru: 'Проверить все пути',
    es: 'Recorrer todas las rutas',
    pt: 'Percorrer todas as rotas',
  },
  txlog: {
    en: 'Transactions',
    ru: 'Транзакции',
    es: 'Transacciones',
    pt: 'Transações',
  },
  working: {
    en: 'Querying the live chain…',
    ru: 'Запрос к живой сети…',
    es: 'Consultando la cadena en vivo…',
    pt: 'Consultando a cadeia ao vivo…',
  },
  deriving: {
    en: 'Deriving keys…',
    ru: 'Вывожу ключи…',
    es: 'Derivando claves…',
    pt: 'Derivando chaves…',
  },
  searching: { en: 'Searching…', ru: 'Ищу…', es: 'Buscando…', pt: 'Buscando…' },
  generate: { en: 'Generate', ru: 'Сгенерировать', es: 'Generar', pt: 'Gerar' },
  words: { en: 'Words', ru: 'Слов', es: 'Palabras', pt: 'Palavras' },
  copy: { en: 'Copy', ru: 'Копировать', es: 'Copiar', pt: 'Copiar' },
  copied: { en: 'Copied', ru: 'Скопировано', es: 'Copiado', pt: 'Copiado' },
  journal: { en: 'Journal', ru: 'Журнал', es: 'Diario', pt: 'Diário' },
  railTitle: {
    en: 'Tools',
    ru: 'Инструменты',
    es: 'Herramientas',
    pt: 'Ferramentas',
  },
  navTitle: { en: 'Desk', ru: 'Стол', es: 'Escritorio', pt: 'Mesa' },
  recall: { en: 'Recall', ru: 'Вернуться', es: 'Retomar', pt: 'Retomar' },
  pin: { en: 'Pin', ru: 'Закрепить', es: 'Fijar', pt: 'Fixar' },
  emptyJournal: {
    en: 'Nothing recorded yet. Every derivation, query and search lands here.',
    ru: 'Пока пусто. Сюда попадает каждая деривация, запрос и поиск.',
    es: 'Nada registrado aún. Cada derivación, consulta y búsqueda llega aquí.',
    pt: 'Nada registrado ainda. Cada derivação, consulta e busca chega aqui.',
  },
  maskedNote: {
    en: 'Phrase not stored — the game does not keep unknown seed phrases.',
    ru: 'Фраза не сохранена — игра не хранит незнакомые сид-фразы.',
    es: 'Frase no guardada: el juego no conserva frases semilla desconocidas.',
    pt: 'Frase não guardada: o jogo não conserva frases semente desconhecidas.',
  },
  exportTxt: { en: 'Export', ru: 'Выгрузить', es: 'Exportar', pt: 'Exportar' },
  purge: { en: 'Purge', ru: 'Очистить', es: 'Purgar', pt: 'Purgar' },
  keepPinned: {
    en: 'Keep pinned',
    ru: 'Кроме закреплённых',
    es: 'Salvo las fijadas',
    pt: 'Exceto as fixadas',
  },
  all: { en: 'All', ru: 'Все', es: 'Todo', pt: 'Tudo' },
  board: {
    en: 'Contract board',
    ru: 'Доска контрактов',
    es: 'Tablero de contratos',
    pt: 'Quadro de contratos',
  },
  dialect: {
    en: 'Puzzle dialect',
    ru: 'Почерк заказчика',
    es: 'Estilo del cliente',
    pt: 'Estilo do cliente',
  },
  loadingBoard: {
    en: 'Pulling the contract board…',
    ru: 'Тяну доску контрактов…',
    es: 'Cargando el tablero de contratos…',
    pt: 'Carregando o quadro de contratos…',
  },
  backToClients: {
    en: 'All clients',
    ru: 'К заказчикам',
    es: 'A los clientes',
    pt: 'Aos clientes',
  },
  campaign: {
    en: 'ORACLE archive',
    ru: 'Архив ORACLE',
    es: 'Archivo ORACLE',
    pt: 'Arquivo ORACLE',
  },
  taken: {
    en: 'Taken contracts',
    ru: 'Взятые контракты',
    es: 'Contratos tomados',
    pt: 'Contratos assumidos',
  },
  takenNone: {
    en: 'No contracts taken yet. Open one on the board and it lands here.',
    ru: 'Контрактов пока нет. Открой любой на доске — он ляжет сюда.',
    es: 'Aún no hay contratos. Abre uno en el tablero y aparecerá aquí.',
    pt: 'Ainda não há contratos. Abra um no quadro e ele aparecerá aqui.',
  },
  drop: {
    en: 'Return to board',
    ru: 'Вернуть на доску',
    es: 'Devolver al tablero',
    pt: 'Devolver ao quadro',
  },
  openBoard: {
    en: 'Open the board',
    ru: 'Открыть доску',
    es: 'Abrir el tablero',
    pt: 'Abrir o quadro',
  },

  // ---- strings the panels used to inline as ru/en ternaries ---------------
  filedWith: {
    en: 'Filed with {client}.',
    ru: 'Сдано заказчику: {client}.',
    es: 'Entregado al cliente: {client}.',
    pt: 'Entregue ao cliente: {client}.',
  },
  journalHelp: {
    ru: 'Каждый шаг записывается сюда и переживает перезагрузку страницы. Нажми «Вернуться», чтобы повторить запрос в том же инструменте. Незнакомые сид-фразы записываются в замаскированном виде и на диск не попадают.',
    en: 'Every move lands here and survives a reload. Press Recall to re-run it in the tool that made it. Seed phrases the game does not recognise are recorded masked and never written to disk.',
    es: 'Cada paso se registra aquí y sobrevive a una recarga. Pulsa Retomar para repetirlo en la herramienta que lo hizo. Las frases semilla que el juego no reconoce se registran enmascaradas y nunca llegan al disco.',
    pt: 'Cada passo é registrado aqui e sobrevive a um recarregamento. Toque em Retomar para repeti-lo na ferramenta que o fez. Frases semente que o jogo não reconhece são registradas mascaradas e nunca chegam ao disco.',
  },
  clientsHelp: {
    ru: 'У каждого заказчика свой почерк: он определяет не только тон брифа, но и способ, которым в деле спрятаны слова. Научиться читать заказчика — половина работы.',
    en: 'Every client has a hand of their own: it sets the tone of the brief and, more to the point, the way the words are hidden. Learning to read a client is half the job.',
    es: 'Cada cliente tiene su propia mano: marca el tono del informe y, sobre todo, la manera en que se ocultan las palabras. Aprender a leer a un cliente es la mitad del trabajo.',
    pt: 'Cada cliente tem a sua própria mão: define o tom do informe e, sobretudo, a maneira como as palavras ficam escondidas. Aprender a ler um cliente é metade do trabalho.',
  },
  takenLog: { en: 'Taken', ru: 'Взято', es: 'Tomado', pt: 'Assumido' },
  backToCases: {
    en: 'All cases',
    ru: 'К списку',
    es: 'A los casos',
    pt: 'Aos casos',
  },
  seedPlaceholder: {
    en: 'twelve words separated by spaces',
    ru: 'двенадцать слов через пробел',
    es: 'doce palabras separadas por espacios',
    pt: 'doze palavras separadas por espaços',
  },
  caseWord: { en: 'Case', ru: 'Дело', es: 'Caso', pt: 'Caso' },
  caseClosed: {
    en: 'Case {id} closed',
    ru: 'Дело {id} закрыто',
    es: 'Caso {id} cerrado',
    pt: 'Caso {id} fechado',
  },
  allEightClosed: {
    en: 'All eight cases closed.',
    ru: 'Все восемь дел закрыты.',
    es: 'Los ocho casos están cerrados.',
    pt: 'Os oito casos estão fechados.',
  },
  keyToOtherCase: {
    en: 'This is the key to case {id}, not this one.',
    ru: 'Это ключ к делу {id}, а не к этому.',
    es: 'Esta es la clave del caso {id}, no de este.',
    pt: 'Esta é a chave do caso {id}, não deste.',
  },
  validNotThisCase: {
    en: 'Valid phrase, but not the key to this case.',
    ru: 'Фраза валидна, но это не ключ к этому делу.',
    es: 'Frase válida, pero no es la clave de este caso.',
    pt: 'Frase válida, mas não é a chave deste caso.',
  },
  sigilOfPhrase: {
    en: 'Sigil of this phrase',
    ru: 'Знак этой фразы',
    es: 'Sello de esta frase',
    pt: 'Selo desta frase',
  },
  keysAndSeed: {
    en: 'Keys and seed',
    ru: 'Ключи и сид',
    es: 'Claves y semilla',
    pt: 'Chaves e semente',
  },
  seedOfCase: {
    en: 'Seed of case {id}',
    ru: 'Сид дела {id}',
    es: 'Semilla del caso {id}',
    pt: 'Semente do caso {id}',
  },
  fromEntropy: {
    en: 'From entropy (hex)',
    ru: 'Из энтропии (hex)',
    es: 'Desde entropía (hex)',
    pt: 'A partir da entropia (hex)',
  },
  entropyPrompt: {
    en: 'Entropy, 32 hex characters:',
    ru: 'Энтропия, 32 hex-символа:',
    es: 'Entropía, 32 caracteres hex:',
    pt: 'Entropia, 32 caracteres hex:',
  },
  decryptHelp: {
    ru: 'Проверка идёт по официальному словарю BIP-39 вместе с контрольной суммой. Всё считается здесь, в браузере, и незнакомые фразы в журнал целиком не попадают.',
    en: 'Validated against the official BIP-39 wordlist, checksum included. Everything runs in your browser, and unknown phrases are never written to the journal in full.',
    es: 'Se valida contra la lista oficial BIP-39, suma de comprobación incluida. Todo se calcula en tu navegador, y las frases desconocidas nunca llegan enteras al diario.',
    pt: 'Validado contra a lista oficial BIP-39, soma de verificação incluída. Tudo roda no seu navegador, e frases desconhecidas nunca chegam inteiras ao diário.',
  },
  walletDrained: {
    en: 'Wallet drained. History intact.',
    ru: 'Кошелёк пуст, но история на месте.',
    es: 'Cartera vaciada. El historial sigue intacto.',
    pt: 'Carteira esvaziada. O histórico continua intacto.',
  },
  neverUsed: {
    en: 'Address never used on mainnet.',
    ru: 'Адрес никогда не использовался в основной сети.',
    es: 'La dirección nunca se usó en la red principal.',
    pt: 'O endereço nunca foi usado na rede principal.',
  },
  openExplorer: {
    en: 'Open in explorer ↗',
    ru: 'Открыть в эксплорере ↗',
    es: 'Abrir en el explorador ↗',
    pt: 'Abrir no explorador ↗',
  },
  pathsCarryHistory: {
    en: 'paths carry history',
    ru: 'путей с историей',
    es: 'rutas con historial',
    pt: 'rotas com histórico',
  },
  transactionsCount: {
    en: 'transactions',
    ru: 'транзакций',
    es: 'transacciones',
    pt: 'transações',
  },
  noTransactions: {
    en: 'No transactions.',
    ru: 'Транзакций нет.',
    es: 'Sin transacciones.',
    pt: 'Sem transações.',
  },
  tabWords: {
    en: 'Wordlist',
    ru: 'Словарь',
    es: 'Lista de palabras',
    pt: 'Lista de palavras',
  },
  tabComplete: {
    en: 'Missing word',
    ru: 'Недостающее слово',
    es: 'Palabra faltante',
    pt: 'Palavra faltante',
  },
  wordPlaceholder: {
    en: 'prefix, substring, or an index 1–2048',
    ru: 'начало или часть слова, либо номер 1–2048',
    es: 'prefijo, fragmento o un índice 1–2048',
    pt: 'prefixo, fragmento ou um índice 1–2048',
  },
  typeQuery: {
    en: 'Type a query.',
    ru: 'Введи запрос.',
    es: 'Escribe una consulta.',
    pt: 'Digite uma consulta.',
  },
  matches: {
    en: 'matches',
    ru: 'совпадений',
    es: 'coincidencias',
    pt: 'correspondências',
  },
  nothingFound: {
    en: 'Nothing found.',
    ru: 'Ничего не найдено.',
    es: 'No se encontró nada.',
    pt: 'Nada encontrado.',
  },
  wordlistTitle: {
    en: 'BIP-39 wordlist',
    ru: 'Словарь BIP-39',
    es: 'Lista de palabras BIP-39',
    pt: 'Lista de palavras BIP-39',
  },
  wordlistHelp: {
    en: 'Matches by prefix and by substring; a number opens that index.',
    ru: 'Ищет по началу и по вхождению; число открывает слово по индексу.',
    es: 'Busca por prefijo y por fragmento; un número abre esa posición.',
    pt: 'Busca por prefixo e por fragmento; um número abre essa posição.',
  },
  archivePlaceholder: {
    en: 'a word from the briefs, evidence or riddles',
    ru: 'слово из улик, загадок или вводной',
    es: 'una palabra de los informes, pruebas o acertijos',
    pt: 'uma palavra dos informes, provas ou enigmas',
  },
  nothingInArchive: {
    en: 'Nothing in the archive.',
    ru: 'В архиве ничего.',
    es: 'Nada en el archivo.',
    pt: 'Nada no arquivo.',
  },
  casesCount: { en: 'case(s)', ru: 'дел', es: 'caso(s)', pt: 'caso(s)' },
  archiveTitle: {
    en: 'Full-text case search',
    ru: 'Полнотекстовый поиск по делам',
    es: 'Búsqueda de texto completo en los casos',
    pt: 'Busca de texto completo nos casos',
  },
  archiveHelp: {
    en: 'Epilogues join the index only once a case is closed — otherwise it would spoil them.',
    ru: 'Эпилоги попадают в поиск только после того, как дело закрыто — иначе это спойлер.',
    es: 'Los epílogos entran en el índice sólo cuando el caso está cerrado: de otro modo serían un spoiler.',
    pt: 'Os epílogos entram no índice só quando o caso está fechado: de outro modo seriam um spoiler.',
  },
  candidates: {
    en: 'candidates',
    ru: 'кандидатов',
    es: 'candidatas',
    pt: 'candidatas',
  },
  positionCandidates: {
    en: 'Position {position}: {count} words give a valid checksum',
    ru: 'Позиция {position}: {count} слов дают верную контрольную сумму',
    es: 'Posición {position}: {count} palabras dan una suma de comprobación válida',
    pt: 'Posição {position}: {count} palavras dão uma soma de verificação válida',
  },
  checksumCuts: {
    ru: 'Контрольная сумма отсекает примерно пятнадцать шестнадцатых словаря.',
    en: 'The checksum rules out about fifteen sixteenths of the wordlist.',
    es: 'La suma de comprobación descarta cerca de quince dieciseisavos de la lista.',
    pt: 'A soma de verificação descarta cerca de quinze dezesseis avos da lista.',
  },
  oneOpensCase: {
    en: 'One of them opens case {id}',
    ru: 'Одно из них — ключ к делу {id}',
    es: 'Una de ellas abre el caso {id}',
    pt: 'Uma delas abre o caso {id}',
  },
  completeTitle: {
    en: 'Missing-word recovery',
    ru: 'Восстановление недостающего слова',
    es: 'Recuperación de la palabra faltante',
    pt: 'Recuperação da palavra faltante',
  },
  completeHelp: {
    ru: 'Вставь фразу и поставь ? на месте забытого слова. Инструмент решает ровно одну неизвестную позицию: при двух неизвестных валидных вариантов остаются сотни тысяч, и смысла в списке уже нет.',
    en: 'Paste the phrase and put ? where the word is missing. The tool resolves exactly one unknown position: with two, hundreds of thousands of phrases stay valid and the list stops meaning anything.',
    es: 'Pega la frase y pon ? donde falte la palabra. La herramienta resuelve exactamente una posición desconocida: con dos, cientos de miles de frases siguen siendo válidas y la lista deja de significar nada.',
    pt: 'Cole a frase e ponha ? onde falta a palavra. A ferramenta resolve exatamente uma posição desconhecida: com duas, centenas de milhares de frases continuam válidas e a lista deixa de significar nada.',
  },
  findCandidates: {
    en: 'Find candidates',
    ru: 'Найти кандидатов',
    es: 'Buscar candidatas',
    pt: 'Buscar candidatas',
  },
  realWalletTitle: {
    en: 'This is a real wallet',
    ru: 'Это настоящий кошелёк',
    es: 'Esta es una cartera real',
    pt: 'Esta é uma carteira real',
  },
  realWalletBody: {
    ru: 'Фраза собрана из криптостойкой случайности браузера и управляет настоящими адресами Bitcoin. Она записана в журнал этого браузера, чтобы к ней можно было вернуться, — и стирается кнопкой «Очистить» в журнале. Не клади на эти адреса деньги.',
    en: 'The phrase comes from your browser’s cryptographic randomness and controls real Bitcoin addresses. It is written to this browser’s journal so you can come back to it, and Purge in the journal erases it. Do not fund these addresses.',
    es: 'La frase proviene de la aleatoriedad criptográfica de tu navegador y controla direcciones Bitcoin reales. Queda escrita en el diario de este navegador para que puedas volver a ella, y Purgar en el diario la borra. No pongas fondos en estas direcciones.',
    pt: 'A frase vem da aleatoriedade criptográfica do seu navegador e controla endereços Bitcoin reais. Fica escrita no diário deste navegador para que você possa voltar a ela, e Purgar no diário a apaga. Não coloque fundos nestes endereços.',
  },
  randomTitle: {
    en: 'Seed phrase generator',
    ru: 'Генератор сид-фраз',
    es: 'Generador de frases semilla',
    pt: 'Gerador de frases semente',
  },
  randomHelp: {
    ru: 'Энтропия берётся из crypto.getRandomValues — той же функции, которой пользуются настоящие кошельки. Ничего не отправляется наружу.',
    en: 'Entropy comes from crypto.getRandomValues — the same source real wallets use. Nothing leaves the page.',
    es: 'La entropía viene de crypto.getRandomValues, la misma fuente que usan las carteras reales. Nada sale de la página.',
    pt: 'A entropia vem de crypto.getRandomValues, a mesma fonte que as carteiras reais usam. Nada sai da página.',
  },
};

const ABOUT = {
  ru: [
    'Детективный квест, играющий против настоящей сети Bitcoin.',
    'Мнемоники проверяются по официальному словарю BIP-39 вместе с контрольной суммой, сид получается через PBKDF2-HMAC-SHA512 (2048 раундов), ключи выводятся на кривой secp256k1 по BIP-32, а балансы приходят живыми запросами к публичным эксплорерам.',
    'Вся криптография работает в браузере. Наружу уходит только запрос адреса — в нём нет ничего, кроме самого адреса.',
    'Журнал расследования хранится в этом браузере. Сид-фразы, которых игра не знает, записываются в него замаскированными и на диск не попадают.',
    'Ответы восьми дел — опубликованные тестовые векторы BIP-39. Их ключи известны всему миру, красть там нечего, зато история в блокчейне настоящая.',
    'Программа не умеет подбирать чужие кошельки. Никогда не вводи в программы — включая эту — сид-фразу от кошелька с реальными деньгами.',
  ],
  en: [
    'A detective quest played against the real Bitcoin network.',
    'Mnemonics are checked against the official BIP-39 wordlist including the checksum, seeds come from PBKDF2-HMAC-SHA512 over 2048 rounds, keys are derived over secp256k1 through BIP-32, and balances arrive from live calls to public explorers.',
    'All the cryptography runs in your browser. The only thing that leaves the page is an address lookup, which carries nothing but the address.',
    'The investigation journal lives in this browser. Seed phrases the game does not recognise are recorded masked and never written to disk.',
    'The eight case answers are published BIP-39 test vectors. Their keys are known worldwide, so there is nothing to steal — but the on-chain history is genuine.',
    'This program cannot crack anyone’s wallet. Never type a seed phrase that controls real funds into any program, including this one.',
  ],
  es: [
    'Una aventura detectivesca jugada contra la red Bitcoin real.',
    'Las mnemónicas se verifican contra la lista oficial BIP-39, suma de comprobación incluida; la semilla sale de PBKDF2-HMAC-SHA512 con 2048 rondas, las claves se derivan sobre secp256k1 mediante BIP-32, y los saldos llegan por consultas en vivo a exploradores públicos.',
    'Toda la criptografía corre en tu navegador. Lo único que sale de la página es una consulta de dirección, que no lleva nada más que la dirección.',
    'El diario de investigación vive en este navegador. Las frases semilla que el juego no reconoce se registran enmascaradas y nunca llegan al disco.',
    'Las respuestas de los ocho casos son vectores de prueba BIP-39 publicados. Sus claves son conocidas en todo el mundo, así que no hay nada que robar, pero el historial en la cadena es auténtico.',
    'Este programa no puede forzar la cartera de nadie. Nunca escribas en un programa —tampoco en este— una frase semilla que controle fondos reales.',
  ],
  pt: [
    'Uma aventura de detetive jogada contra a rede Bitcoin real.',
    'As mnemônicas são verificadas contra a lista oficial BIP-39, soma de verificação incluída; a semente sai de PBKDF2-HMAC-SHA512 com 2048 rodadas, as chaves são derivadas sobre secp256k1 por BIP-32, e os saldos chegam por consultas ao vivo a exploradores públicos.',
    'Toda a criptografia roda no seu navegador. A única coisa que sai da página é uma consulta de endereço, que não carrega nada além do endereço.',
    'O diário de investigação vive neste navegador. Frases semente que o jogo não reconhece são registradas mascaradas e nunca chegam ao disco.',
    'As respostas dos oito casos são vetores de teste BIP-39 publicados. Suas chaves são conhecidas no mundo todo, então não há nada a roubar, mas o histórico na cadeia é autêntico.',
    'Este programa não consegue quebrar a carteira de ninguém. Nunca digite em um programa — nem neste — uma frase semente que controle fundos reais.',
  ],
};

const t = (key, lang) => T[key][lang] || T[key].en;

/** Same as `t`, with {placeholders} filled in. */
const tf = (key, lang, fields = {}) =>
  Object.entries(fields).reduce(
    (line, [name, value]) => line.split(`{${name}}`).join(value),
    t(key, lang),
  );

  Object.defineProperties(__exports, {
    T: { get: () => T, enumerable: true },
    ABOUT: { get: () => ABOUT, enumerable: true },
    t: { get: () => t, enumerable: true },
    tf: { get: () => tf, enumerable: true },
  });
});

// ---- docs/js/heartbeat.js ----
__define("docs/js/heartbeat.js", function (__exports, __require, __resolveUrl) {
'use strict';
// The pulse: how long since the last block, and a sound when the next lands.
//
// A block roughly every ten minutes is the one clock the game shares with the
// world it is playing against, so the whole page reads it — the strip above the
// interface, the explorer's lead card, and the chime. This is the single thing
// that watches for it, because the source allows three requests every five
// seconds and a page with four independent pollers would spend that on nothing.
//
// It goes quiet while the tab is hidden. Nobody needs a countdown they cannot
// see, and the request it would cost is one the player might want back.

//: Far enough apart to cost almost nothing, close enough that a block is never
//: more than half a minute stale on screen.
const POLL_MS = 30000;
//: After a failure, back off rather than hammering a service that just said no.
const RETRY_MS = 90000;

class Heartbeat {
  constructor(
    client,
    { onBlock = null, onTick = null, now = () => Date.now() } = {},
  ) {
    this.client = client;
    this.onBlock = onBlock;
    this.onTick = onTick;
    this.now = now;
    this.block = null;
    this.timer = null;
    this.ticker = null;
    this.started = false;
  }

  /** Seconds since the block was mined, or null before the first answer. */
  age() {
    if (!this.block) return null;
    return Math.max(0, Math.floor(this.now() / 1000) - this.block.timestamp);
  }

  /**
   * Ask for the tip.
   *
   * The first answer never chimes: arriving at a page mid-block is not an
   * event, and a sound on load is exactly the thing people disable sound over.
   */
  async poll() {
    try {
      const tip = await this.client.tip();
      // The header is verified where it is shown; here it is only a fallback
      // for a timestamp the block already states.
      const next = {
        height: tip.height,
        hash: tip.id || tip.hash,
        timestamp: Number(tip.timestamp) || 0,
        transactionCount: tip.tx_count ?? null,
      };
      const first = this.block === null;
      const changed = !first && next.height !== this.block.height;
      this.block = next;
      if (this.onBlock) this.onBlock(next, { first, changed });
      return { block: next, changed };
    } catch (error) {
      return { error };
    }
  }

  /** Poll now, then keep polling; tick the countdown every second between. */
  start() {
    if (this.started) return;
    this.started = true;
    const loop = async () => {
      if (!this.started) return;
      const result = document.hidden ? {} : await this.poll();
      if (!this.started) return;
      this.timer = setTimeout(loop, result.error ? RETRY_MS : POLL_MS);
    };
    loop();
    this.ticker = setInterval(() => {
      if (this.onTick && !document.hidden) this.onTick(this.age(), this.block);
    }, 1000);
    // Coming back to the tab is the moment the countdown is most likely wrong.
    this.onVisible = () => {
      if (!document.hidden) this.poll();
    };
    document.addEventListener('visibilitychange', this.onVisible);
  }

  stop() {
    this.started = false;
    if (this.timer) clearTimeout(this.timer);
    if (this.ticker) clearInterval(this.ticker);
    if (this.onVisible)
      document.removeEventListener('visibilitychange', this.onVisible);
    this.timer = null;
    this.ticker = null;
  }
}

/** `00 · 13 · 52` split into its three fields, for a clock that shows units. */
function splitAge(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
  };
}

const pad2 = (value) => String(value).padStart(2, '0');

  Object.defineProperties(__exports, {
    POLL_MS: { get: () => POLL_MS, enumerable: true },
    RETRY_MS: { get: () => RETRY_MS, enumerable: true },
    Heartbeat: { get: () => Heartbeat, enumerable: true },
    splitAge: { get: () => splitAge, enumerable: true },
    pad2: { get: () => pad2, enumerable: true },
  });
});

// ---- docs/js/pow.js ----
__define("docs/js/pow.js", function (__exports, __require, __resolveUrl) {
'use strict';
// Proof of work, worked out rather than asked for.
//
// The explorer's source has no endpoint for any of this — no hashrate, no
// halving, no retarget countdown, no next-difficulty estimate. All of it is
// arithmetic on two things it does give: a height, and the difficulty inside a
// block header. So the game computes them, the same way it computes everything
// else it shows.
//
// Since the source became mempool.space this file is the half of proof of work
// nobody publishes: the subsidy, the halving, and the retarget countdown when
// the service's own answer is the one call that failed. The hashrate estimate
// is kept for the same reason — at difficulty D the network is expected to try
// D * 2^32 hashes per block, and blocks are aimed at 600 seconds apart.

const HALVING_INTERVAL = 210000;
const RETARGET_INTERVAL = 2016;
const TARGET_SPACING = 600;

//: 50 BTC, in sats. Every reward is this shifted right once per halving.
const INITIAL_REWARD = 5000000000n;

/** What a block at this height pays its miner, in sats. */
function blockReward(height) {
  const era = Math.floor(Number(height) / HALVING_INTERVAL);
  // After 33 halvings the shift takes it to zero, which is the real answer.
  if (era >= 64) return 0n;
  return INITIAL_REWARD >> BigInt(era);
}

/** Blocks until the subsidy halves, and roughly how long that is. */
function untilHalving(height) {
  const blocks = HALVING_INTERVAL - (Number(height) % HALVING_INTERVAL);
  return {
    blocks,
    seconds: blocks * TARGET_SPACING,
    atHeight: Number(height) + blocks,
  };
}

/** Blocks until difficulty is recalculated, and roughly how long that is. */
function untilRetarget(height) {
  const blocks = RETARGET_INTERVAL - (Number(height) % RETARGET_INTERVAL);
  return {
    blocks,
    seconds: blocks * TARGET_SPACING,
    atHeight: Number(height) + blocks,
  };
}

/**
 * Hashes per second the network is doing, from the difficulty alone.
 *
 * Returned as a Number: the value is an estimate to begin with, so carrying it
 * in BigInt would be false precision.
 */
function hashrate(difficulty, spacing = TARGET_SPACING) {
  return (Number(difficulty) * 2 ** 32) / spacing;
}

const UNITS = ['H', 'kH', 'MH', 'GH', 'TH', 'PH', 'EH', 'ZH'];

/** A hashrate at human scale: 963.1 EH/s rather than 9.6e20. */
function formatHashrate(perSecond) {
  let value = Number(perSecond);
  if (!Number.isFinite(value) || value <= 0) return '—';
  let unit = 0;
  while (value >= 1000 && unit < UNITS.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value.toFixed(value >= 100 ? 1 : 2)} ${UNITS[unit]}/s`;
}

/** A span in the units that carry it: days and hours, or hours and minutes. */
function formatSpan(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  if (days)
    return { major: days, majorUnit: 'days', minor: hours, minorUnit: 'hours' };
  if (hours)
    return {
      major: hours,
      majorUnit: 'hours',
      minor: minutes,
      minorUnit: 'minutes',
    };
  return {
    major: minutes,
    majorUnit: 'minutes',
    minor: total % 60,
    minorUnit: 'seconds',
  };
}

  Object.defineProperties(__exports, {
    HALVING_INTERVAL: { get: () => HALVING_INTERVAL, enumerable: true },
    RETARGET_INTERVAL: { get: () => RETARGET_INTERVAL, enumerable: true },
    TARGET_SPACING: { get: () => TARGET_SPACING, enumerable: true },
    blockReward: { get: () => blockReward, enumerable: true },
    untilHalving: { get: () => untilHalving, enumerable: true },
    untilRetarget: { get: () => untilRetarget, enumerable: true },
    hashrate: { get: () => hashrate, enumerable: true },
    formatHashrate: { get: () => formatHashrate, enumerable: true },
    formatSpan: { get: () => formatSpan, enumerable: true },
  });
});

// ---- macos/EnigmaTerminal/Bridge/beats.js ----
__define("macos/EnigmaTerminal/Bridge/beats.js", function (__exports, __require, __resolveUrl) {
'use strict';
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

const PRIORITY = ['story', 'errand', 'client', 'city'];
const DIGEST_LIMIT = 3;
const FEED_LIMIT = 40;

const rank = (kind) => {
  const at = PRIORITY.indexOf(kind);
  return at < 0 ? PRIORITY.length : at;
};

const emptyBeats = () => ({
  height: null,
  serial: 0,
  queue: [],
  feed: [],
  city: 0,
});

/** A hand-edited save is a fresh one, as everywhere else in the game. */
function readBeats(value) {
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
    feed: list(value.feed),
    city: Number.isInteger(value.city) ? value.city : 0,
  };
}

/** Put a beat in line. The same beat never waits twice. */
function enqueue(state, beat) {
  if (state.queue.some((item) => item.key === beat.key)) return false;
  state.queue.push(beat);
  return true;
}

/** Show a beat now: at the top of the feed, numbered, unread unless told. */
function deliver(state, beat, { height = null, read = false } = {}) {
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
function onBlock(state, height, { errand, city }) {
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

const unread = (state, who = null) =>
  state.feed.filter((item) => !item.read && (!who || item.who === who)).length;

function markRead(state, who = null) {
  let changed = false;
  for (const item of state.feed) {
    if (!item.read && (!who || item.who === who)) {
      item.read = true;
      changed = true;
    }
  }
  return changed;
}

  Object.defineProperties(__exports, {
    PRIORITY: { get: () => PRIORITY, enumerable: true },
    DIGEST_LIMIT: { get: () => DIGEST_LIMIT, enumerable: true },
    emptyBeats: { get: () => emptyBeats, enumerable: true },
    readBeats: { get: () => readBeats, enumerable: true },
    enqueue: { get: () => enqueue, enumerable: true },
    deliver: { get: () => deliver, enumerable: true },
    onBlock: { get: () => onBlock, enumerable: true },
    unread: { get: () => unread, enumerable: true },
    markRead: { get: () => markRead, enumerable: true },
  });
});

// ---- macos/EnigmaTerminal/Bridge/voices.js ----
__define("macos/EnigmaTerminal/Bridge/voices.js", function (__exports, __require, __resolveUrl) {
'use strict';
// What the Mac app's own surfaces say, in all four languages.
//
// The desk's three moves, the clients' one-line messages and the names people
// sign them with. Story facts stay in data/story.json: nothing here is a clue,
// a date or a verdict, and no line may be mistaken for one.

/** Who speaks for each employer. ALEPH and MESA have no face, on purpose. */
const FACES = {
  escribania: 'ines',
  martillero: 'levene',
  bajofondo: 'omar',
  'cruz-del-sur': 'federico',
  sanatorio: 'mabel',
  'mesa-entradas': 'mesa',
  salar: 'soledad',
  aleph: 'aleph',
};

const L = (en, ru, es, pt) => ({ en, ru, es, pt });

const PEOPLE = {
  ines: {
    name: L('Inés Rocamora', 'Инес Рокамора', 'Inés Rocamora', 'Inés Rocamora'),
    quote: L(
      'I certify. I do not explain.',
      'Я заверяю. Я не объясняю.',
      'Certifico. No explico.',
      'Eu certifico. Não explico.',
    ),
  },
  levene: {
    name: L(
      'Agustín Levene',
      'Агустин Левене',
      'Agustín Levene',
      'Agustín Levene',
    ),
    quote: L(
      'You are attributed to the amateurs.',
      'Вас приписывают к любителям.',
      'A usted lo atribuyen a los aficionados.',
      'O senhor é atribuído aos amadores.',
    ),
  },
  omar: {
    name: L('Omar Brizuela', 'Омар Брисуэла', 'Omar Brizuela', 'Omar Brizuela'),
    quote: L(
      'Shallow. Come back with depth.',
      'Мелко. Приходи с глубиной.',
      'Poco fondo. Volvé con profundidad.',
      'Raso. Volte com profundidade.',
    ),
  },
  federico: {
    name: L('Federico Val', 'Федерико Валь', 'Federico Val', 'Federico Val'),
    quote: L(
      '…yes. That was to your last question.',
      '…да. Это на прошлый вопрос.',
      '…sí. Eso era a la pregunta anterior.',
      '…sim. Isso era para a pergunta anterior.',
    ),
  },
  mabel: {
    name: L('Sister Mabel', 'Сестра Мабель', 'Hermana Mabel', 'Irmã Mabel'),
    quote: L(
      'We have already put you down.',
      'Мы вас уже записали.',
      'Ya lo anotamos.',
      'Já marcamos o senhor.',
    ),
  },
  mesa: {
    name: L('Window 3', 'Окошко 3', 'Ventanilla 3', 'Guichê 3'),
    quote: L(
      'Next. Not you.',
      'Следующий. Не вы.',
      'El siguiente. Usted no.',
      'Próximo. O senhor não.',
    ),
  },
  soledad: {
    name: L(
      'Soledad Arancibia',
      'Соледад Арансибия',
      'Soledad Arancibia',
      'Soledad Arancibia',
    ),
    quote: L(
      'Only sediment hurries.',
      'Торопятся осадочные породы.',
      'Solo el sedimento se apura.',
      'Só o sedimento tem pressa.',
    ),
  },
  aleph: {
    name: L('unsigned', 'без подписи', 'sin firma', 'sem assinatura'),
    quote: L(
      'someone else’s name was returned.',
      'чужое имя вернули.',
      'devolvieron un nombre ajeno.',
      'devolveram um nome alheio.',
    ),
  },
  abel: {
    name: L('Abel Funes', 'Абель Фунес', 'Abel Funes', 'Abel Funes'),
    quote: L('Eh? Louder.', 'А? Громче.', '¿Eh? Más fuerte.', 'Hã? Mais alto.'),
  },
  lalo: {
    name: L('Lalo Funes', 'Лало Фунес', 'Lalo Funes', 'Lalo Funes'),
    quote: L(
      'I am under an awning. The awning leaks.',
      'Я под навесом. Навес протекает.',
      'Estoy bajo un toldo. El toldo gotea.',
      'Estou debaixo de um toldo. O toldo pinga.',
    ),
  },
};

/** A client on the block after their contract closed. */
const CLOSED = {
  escribania: L(
    'Fee paid to the minute. The minute is stated.',
    'Гонорар пришёл минута в минуту. Минута указана.',
    'Honorarios pagados al minuto. El minuto consta.',
    'Honorário pago no minuto exato. O minuto consta.',
  ),
  martillero: L(
    'The lot is yours. The money is yours. The taste is under review.',
    'Лот ваш. Деньги ваши. Вкус пока под вопросом.',
    'El lote es suyo. La plata es suya. El gusto está en estudio.',
    'O lote é seu. O dinheiro é seu. O gosto está em análise.',
  ),
  bajofondo: L(
    'Clean. Paid.',
    'Чисто. Оплачено.',
    'Limpio. Pagado.',
    'Limpo. Pago.',
  ),
  'cruz-del-sur': L(
    '…received. If you were asking about yesterday, also yes.',
    '…принято. Если вы спрашивали про вчера, то тоже да.',
    '…recibido. Si preguntaba por ayer, también sí.',
    '…recebido. Se perguntava sobre ontem, também sim.',
  ),
  sanatorio: L(
    'We are so proud of you. We have moved your appointment to now.',
    'Мы так вами гордимся. Мы перенесли ваш приём на сейчас.',
    'Estamos muy orgullosos de usted. Pasamos su turno para ahora.',
    'Estamos muito orgulhosos do senhor. Passamos sua consulta para agora.',
  ),
  'mesa-entradas': L(
    'Request accepted. The answer was sent before the question.',
    'Обращение принято. Ответ был отправлен до вопроса.',
    'Solicitud aceptada. La respuesta se envió antes de la pregunta.',
    'Pedido aceito. A resposta foi enviada antes da pergunta.',
  ),
  salar: L(
    'Good work. In geology that would be called sudden.',
    'Хорошая работа. В геологии это назвали бы внезапным.',
    'Buen trabajo. En geología lo llamarían repentino.',
    'Bom trabalho. Em geologia, chamariam de súbito.',
  ),
  // Unsigned means unsigned: no line may give away who holds the pencil.
  aleph: L(
    'read it. it adds up. i counted twice.',
    'прочитано. сходится. посчитано дважды.',
    'lo leí. cierra. conté dos veces.',
    'li. fecha. contei duas vezes.',
  ),
};

/** Noise of the city: a rumour, a nuisance, a hello. Never a clue. */
const CITY = [
  [
    'sanatorio',
    L(
      'You have not had lunch today. That is not a question.',
      'Вы сегодня не обедали. Это не вопрос.',
      'Hoy no almorzó. No es una pregunta.',
      'O senhor não almoçou hoje. Não é uma pergunta.',
    ),
  ],
  [
    'mesa-entradas',
    L(
      'Your request has been received. Numbered. Waiting.',
      'Ваше обращение получено. Пронумеровано. Ждёт.',
      'Su solicitud fue recibida. Numerada. En espera.',
      'Seu pedido foi recebido. Numerado. Em espera.',
    ),
  ],
  [
    'bajofondo',
    L('Ebb. Keep it short.', 'Отлив. Говори коротко.', 'Bajante. Hablá corto.', 'Vazante. Fale curto.'),
  ],
  [
    'salar',
    L(
      'The seam can wait. It has had practice.',
      'Жила подождёт. У неё есть опыт.',
      'La veta puede esperar. Tiene práctica.',
      'O veio pode esperar. Tem prática.',
    ),
  ],
  [
    'cruz-del-sur',
    L('…hello?', '…алло?', '…¿hola?', '…alô?'),
  ],
  [
    'escribania',
    L(
      'My office is open until six. At six it is closed.',
      'Контора открыта до шести. В шесть она закрыта.',
      'La escribanía abre hasta las seis. A las seis está cerrada.',
      'O cartório abre até as seis. Às seis está fechado.',
    ),
  ],
  [
    'martillero',
    L(
      'A gentleman bid on the chair I was sitting in. I let it go to a second round.',
      'Господин сделал ставку на кресло, в котором я сидел. Я дал ему второй круг.',
      'Un señor ofertó por la silla en la que yo estaba sentado. Le di una segunda vuelta.',
      'Um senhor deu lance na cadeira em que eu estava sentado. Dei a ele uma segunda rodada.',
    ),
  ],
  [
    'mesa-entradas',
    L(
      'The window is closed for the duration of its opening hours.',
      'Окошко закрыто на время часов работы.',
      'La ventanilla permanece cerrada durante su horario de atención.',
      'O guichê fica fechado durante o horário de atendimento.',
    ),
  ],
  [
    'sanatorio',
    L(
      'We noticed your light was on. We turned it down for you.',
      'Мы заметили, что у вас горит свет. Мы его для вас убавили.',
      'Vimos que tenía la luz prendida. Se la bajamos.',
      'Vimos que sua luz estava acesa. Baixamos para o senhor.',
    ),
  ],
  [
    'bajofondo',
    L('Water rose. You did not. Good.', 'Вода поднялась. Ты нет. Хорошо.', 'Subió el agua. Vos no. Bien.', 'A água subiu. Você não. Bom.'),
  ],
  [
    'cruz-del-sur',
    L(
      '…no, thank you. Sorry, that was for the person before you.',
      '…нет, спасибо. Простите, это тому, кто был до вас.',
      '…no, gracias. Perdón, eso era para el anterior.',
      '…não, obrigado. Desculpe, isso era para quem veio antes.',
    ),
  ],
  [
    'salar',
    L(
      'It rained here. The last time, nobody had invented the word.',
      'Здесь был дождь. В прошлый раз для него ещё не было слова.',
      'Acá llovió. La última vez no existía la palabra.',
      'Choveu aqui. Da última vez, ainda não existia a palavra.',
    ),
  ],
];

const slavic = (n, one, few, many) => {
  const tens = n % 100;
  const ones = n % 10;
  if (tens > 10 && tens < 20) return many;
  if (ones === 1) return one;
  return ones > 1 && ones < 5 ? few : many;
};

/** `8 слов`, `1 word`: a counted noun in the reader's grammar. */
function count(noun, n, lang) {
  const forms = {
    word: {
      en: n === 1 ? 'word' : 'words',
      ru: slavic(n, 'слово', 'слова', 'слов'),
      es: n === 1 ? 'palabra' : 'palabras',
      pt: n === 1 ? 'palavra' : 'palavras',
    },
    block: {
      en: n === 1 ? 'block' : 'blocks',
      ru: slavic(n, 'блок', 'блока', 'блоков'),
      es: n === 1 ? 'bloque' : 'bloques',
      pt: n === 1 ? 'bloco' : 'blocos',
    },
    sheet: {
      en: n === 1 ? 'new sheet' : 'new sheets',
      ru: slavic(n, 'новый лист', 'новых листа', 'новых листов'),
      es: n === 1 ? 'hoja nueva' : 'hojas nuevas',
      pt: n === 1 ? 'folha nova' : 'folhas novas',
    },
  }[noun];
  return `${n} ${forms[lang] ?? forms.en}`;
}

const TEXT = {
  act: L('Act {n}', 'Акт {n}', 'Acto {n}', 'Ato {n}'),
  heroNew: L(
    '“{name}” is waiting on the desk',
    '«{name}» ждёт на столе',
    '«{name}» espera en el escritorio',
    '“{name}” espera na mesa',
  ),
  heroNewDetail: L(
    'Nobody has opened this folder yet.',
    'Эту папку ещё никто не открывал.',
    'Nadie abrió esta carpeta todavía.',
    'Ninguém abriu esta pasta ainda.',
  ),
  heroStarted: L(
    '“{name}” is open by {words}',
    '«{name}» приоткрыт на {words}',
    '«{name}» está abierto por {words}',
    '“{name}” está aberto por {words}',
  ),
  heroStartedDetail: L(
    '{left} to go. The last one checks itself: it carries the checksum of the whole phrase.',
    'Осталось: {left}. Последнее проверит само себя: в нём контрольная сумма всей фразы.',
    'Faltan {left}. La última se comprueba sola: lleva la suma de control de toda la frase.',
    'Faltam {left}. A última confere a si mesma: traz o checksum da frase inteira.',
  ),
  heroFull: L(
    '“{name}”: all the words are in',
    '«{name}»: все слова на месте',
    '«{name}»: están todas las palabras',
    '“{name}”: todas as palavras estão aqui',
  ),
  heroFullDetail: L(
    'Submit the phrase and the checksum will judge it.',
    'Подай фразу, и контрольная сумма её рассудит.',
    'Presenta la frase y la suma de control la juzgará.',
    'Envie a frase e o checksum vai julgá-la.',
  ),
  heroActa: L(
    'The Acta is waiting',
    'Акт ждёт',
    'El Acta espera',
    'A Ata espera',
  ),
  heroActaDetail: L(
    'The wallets are closed. Now write down who ordered what.',
    'Кошельки закрыты. Теперь запиши, кто что заказал.',
    'Las billeteras están cerradas. Ahora anota quién encargó qué.',
    'As carteiras estão fechadas. Agora anote quem encomendou o quê.',
  ),
  heroDone: L(
    'The desk is clear',
    'На столе чисто',
    'El escritorio está despejado',
    'A mesa está limpa',
  ),
  heroDoneDetail: L(
    'A good place to stop. Or take a contract off the board.',
    'Хорошее место, чтобы остановиться. Или возьми контракт с доски.',
    'Buen momento para parar. O toma un contrato del tablero.',
    'Bom momento para parar. Ou pegue um contrato do quadro.',
  ),
  askTitle: L(
    '{name} is on the line',
    '{name} на линии',
    '{name} está en línea',
    '{name} está na linha',
  ),
  askWord: L(
    'A word off a sheet: “{word}”',
    'Слово с листа: «{word}»',
    'Una palabra de una hoja: «{word}»',
    'Uma palavra de uma folha: “{word}”',
  ),
  askShow: L(
    'Show a sheet: “{title}”',
    'Предъяви лист: «{title}»',
    'Muestra una hoja: «{title}»',
    'Mostre uma folha: “{title}”',
  ),
  sendTitle: L(
    'Lalo is free and getting wet',
    'Лало свободен и мокнет',
    'Lalo está libre y se moja',
    'Lalo está livre e se molhando',
  ),
  sendDetail: L(
    '{what} · back in {blocks}',
    '{what} · в пути {blocks}',
    '{what} · vuelve en {blocks}',
    '{what} · volta em {blocks}',
  ),
  outTitle: L(
    'Lalo is on the road',
    'Лало в пути',
    'Lalo está en camino',
    'Lalo está a caminho',
  ),
  outDetail: L(
    '{what} · {blocks} left',
    '{what} · осталось {blocks}',
    '{what} · faltan {blocks}',
    '{what} · faltam {blocks}',
  ),
  readTitle: L(
    '{sheets} in the folder',
    'В папке {sheets}',
    '{sheets} en la carpeta',
    '{sheets} na pasta',
  ),
  caseTitle: L(
    'Case “{name}”',
    'Дело «{name}»',
    'Caso «{name}»',
    'Caso “{name}”',
  ),
  contractTitle: L(
    'Contract “{name}”',
    'Контракт «{name}»',
    'Contrato «{name}»',
    'Contrato “{name}”',
  ),
  levene: L(
    'Do you have a minute? Bring a word off a sheet.',
    'У вас есть минута? Приносите слово с листа.',
    '¿Tiene un minuto? Traiga una palabra de una hoja.',
    'O senhor tem um minuto? Traga uma palavra de uma folha.',
  ),
};

const fill = (text, fields = {}) =>
  Object.entries(fields).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, value),
    text,
  );

  Object.defineProperties(__exports, {
    FACES: { get: () => FACES, enumerable: true },
    PEOPLE: { get: () => PEOPLE, enumerable: true },
    CLOSED: { get: () => CLOSED, enumerable: true },
    CITY: { get: () => CITY, enumerable: true },
    count: { get: () => count, enumerable: true },
    TEXT: { get: () => TEXT, enumerable: true },
    fill: { get: () => fill, enumerable: true },
  });
});

// ---- macos/EnigmaTerminal/Bridge/play.js ----
__define("macos/EnigmaTerminal/Bridge/play.js", function (__exports, __require, __resolveUrl) {
'use strict';
// What the Mac app adds around the game: the desk, the line, the drafts.
//
// The rules stay in docs/js. This file decides nothing about them; it remembers
// what the native surfaces need between launches — which words were typed into
// a case, who said what on the line, which beats arrived — and answers the
// questions those surfaces ask: what can I do right now, and who is waiting.

const { CAMPAIGN_CASES, CLIENTS, caseById, caseload, caseState, casesForClient, contractsLoaded, META, pick } = __require("docs/js/core.js");
const { actaFiled, chainTip, currentAct, errandOut, errandStatus, floodLeft, isUnread, markRead: markPaperRead, paperById, paperLines, papers, STORY, witnessIds } = __require("docs/js/story.js");
const { WORDLIST } = __require("docs/js/wordlist.js");
const { deliver, enqueue, markRead, onBlock, readBeats, unread } = __require("macos/EnigmaTerminal/Bridge/beats.js");
const { CITY, CLOSED, count, FACES, fill, PEOPLE, TEXT } = __require("macos/EnigmaTerminal/Bridge/voices.js");

const KEY = 'enigma-terminal/mac/play/v1';
//: Every phrase in the game is twelve words.
const SLOTS = 12;
const THREAD_LIMIT = 60;
const KNOWN = new Set(WORDLIST);

const object = (value) =>
  value && typeof value === 'object' && !Array.isArray(value) ? value : {};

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
    words: Array.isArray(saved.words)
      ? saved.words.filter((word) => STORY.word_labels[word])
      : [],
    last: Number.isInteger(saved.last) ? saved.last : null,
  };
}

/** Whether two words are one word in different clothes; story.js's own rule. */
const sameWord = (a, b) => {
  let common = 0;
  while (common < a.length && a[common] === b[common]) common += 1;
  return common >= Math.max(4, Math.min(a.length, b.length) - 2);
};

class Play {
  constructor(progress) {
    this.progress = progress;
    this.state = readState();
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
    if (caseFile.client) {
      enqueue(this.state.beats, {
        kind: 'client',
        who: FACES[caseFile.client],
        key: `closed:${caseFile.client}`,
      });
    }
    this.save();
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
    const outcome = onBlock(beats, height, {
      errand: () => collect(),
      city: (n) => {
        const lines = CITY.map(([slug], i) => ({ slug, i })).filter(
          ({ slug }) => !dead || slug !== 'martillero',
        );
        const { slug, i } = lines[n % lines.length];
        return { kind: 'city', who: FACES[slug], key: `city:${i}` };
      },
    });
    this.save();
    return outcome;
  }

  beatLines(beat, lang) {
    const [kind, id, variant] = beat.key.split(':');
    if (kind === 'levene') return [pick(TEXT.levene, lang)];
    if (kind === 'closed') return CLOSED[id] ? [pick(CLOSED[id], lang)] : [];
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
    if (!actaFiled(this.progress)) return [];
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
    const out = this.state.words.map((word) =>
      String(pick(STORY.word_labels[word], lang)).toLowerCase(),
    );
    const inScript = (key) => /\p{Script=Cyrillic}/u.test(key) === (lang === 'ru');
    for (const id of witnessIds()) {
      for (const topic of STORY.witnesses[id].topics) {
        const found = topic.keys.filter((key) => seen.has(key.toLowerCase()));
        const native = found.find(inScript) || found[0];
        if (!native) continue;
        // Russian bends its nouns: `карандашом` on the sheet, `карандаш` here.
        const plain =
          lang === 'ru' && inScript(native)
            ? topic.keys.find(
                (key) => inScript(key) && sameWord(key, native),
              ) || native
            : native;
        out.push(plain.toLowerCase());
      }
    }
    const kept = [];
    for (const word of out) {
      if (!kept.some((other) => other === word || sameWord(other, word)))
        kept.push(word);
    }
    return kept;
  }

  /** Which story line an answer was, so that it can be read in any language. */
  locate(who, lines, lang) {
    const same = (entry) =>
      entry && pick(entry, lang)?.join('\n') === lines.join('\n');
    const witness = STORY.witnesses[who];
    if (!witness) return null;
    if (same(witness.intro)) return 'intro';
    if (same(witness.cite_nudge)) return 'nudge';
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
    const witness = STORY.witnesses[who];
    const [kind, i] = String(ref).split('.');
    const entry = {
      intro: () => witness?.intro,
      nudge: () => witness?.cite_nudge,
      fallback: () => witness?.fallback?.[i],
      after_death: () => witness?.after_death?.[i],
      topic: () => witness?.topics[i]?.text,
      later: () => witness?.topics[i]?.after_found,
      cite: () => STORY.cites[i]?.text,
    }[kind]?.();
    return entry ? pick(entry, lang) : [];
  }

  /** Remember an exchange: what the player put to them, and what came back. */
  exchange(who, { word = null, paper = null }, outcome, lang) {
    if (!Array.isArray(outcome.lines)) return;
    this.state.threads[who] ||= [];
    const thread = this.state.threads[who];
    const height = chainTip();
    if (word || paper) thread.push({ me: true, word, paper, height });
    const ref = this.locate(who, outcome.lines, lang);
    thread.push({
      ref,
      lines: ref ? null : outcome.lines,
      papers: outcome.newPapers || [],
      word: outcome.word || null,
      height,
    });
    if (thread.length > THREAD_LIMIT)
      thread.splice(0, thread.length - THREAD_LIMIT);
    this.learn(outcome.word);
    this.save();
  }

  known(word) {
    return KNOWN.has(String(word).trim().toLowerCase());
  }

  /** Whether an employer can be rung: a witness, once the line is open. */
  reachable(slug) {
    return actaFiled(this.progress) && witnessIds().includes(FACES[slug]);
  }

  /** Everybody the player has heard from, and the four who take questions. */
  people(lang) {
    const open = actaFiled(this.progress);
    const heard = new Set(this.state.beats.feed.map((beat) => beat.who));
    const witnesses = witnessIds();
    const ids = open
      ? [...witnesses, ...[...heard].filter((id) => !witnesses.includes(id))]
      : [...heard];
    return ids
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
          silent: id === 'levene' && Boolean(this.progress.story.leveneFound),
          unread: unread(this.state.beats, id),
          height: last?.height ?? waiting?.height ?? null,
        };
      });
  }

  thread(who, lang) {
    const said = (this.state.threads[who] || []).map((entry, i) => ({
      id: `t${i}`,
      me: Boolean(entry.me),
      ask: entry.word && entry.me ? entry.word : null,
      cite: entry.paper ? pick(paperById(entry.paper)?.title, lang) : null,
      lines: entry.me
        ? []
        : entry.ref
          ? this.spoken(who, entry.ref, lang)
          : entry.lines || [],
      papers: this.paperRefs(entry.papers, lang),
      word:
        entry.word && !entry.me ? pick(STORY.word_labels[entry.word], lang) : null,
      height: entry.height ?? null,
    }));
    const heard = this.state.beats.feed
      .filter((beat) => beat.who === who)
      .map((beat) => ({
        id: `b${beat.id}`,
        me: false,
        ask: null,
        cite: null,
        lines: [
          ...this.beatLines(beat, lang),
          ...this.letterLines(beat, lang),
        ],
        papers: this.paperRefs(beat.papers, lang),
        word: null,
        height: beat.height,
      }))
      .reverse();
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
      words: thread.filter((entry) => entry.me && entry.word).map((e) => e.word),
      papers: thread
        .filter((entry) => entry.me && entry.paper)
        .map((e) => e.paper),
    };
  }

  line(who, lang) {
    const people = this.people(lang);
    const person = people.find((entry) => entry.id === who) || people[0] || null;
    if (person && markRead(this.state.beats, person.id)) this.save();
    const asked = person ? this.asked(person.id) : { words: [], papers: [] };
    return {
      open: actaFiled(this.progress),
      people: people.map((entry) =>
        entry.id === person?.id ? { ...entry, unread: 0 } : entry,
      ),
      who: person?.id ?? null,
      messages: person ? this.thread(person.id, lang) : [],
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
    if (act?.wallets.every((id) => this.progress.isSolved(id))) {
      return {
        kind: 'acta',
        kicker,
        title: text('heroActa'),
        detail: text('heroActaDetail'),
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
    // Then cases: the campaign before the board, never the one in the hero.
    const spare = [
      ...CAMPAIGN_CASES.filter(
        (entry) => caseState(entry, this.progress) === 'open',
      ),
      ...caseload(this.progress).filter(
        (entry) => entry.client && caseState(entry, this.progress) === 'open',
      ),
      ...this.takeable().slice(0, 3),
    ].filter((entry) => entry.id !== hero.caseId);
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
    const alive = witnessIds().filter(
      (id) => id !== 'levene' || !this.progress.story.leveneFound,
    );
    // Whoever has been asked least is the one worth ringing.
    const order = [...alive].sort(
      (a, b) =>
        (this.state.threads[a]?.length || 0) -
        (this.state.threads[b]?.length || 0),
    );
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
    if (errandOut(this.progress)) return;
    const errand = STORY.errands.find(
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
    if (!errand) return null;
    const height = chainTip();
    const due = this.progress.story.errand.height;
    const left =
      height !== null && due !== null
        ? Math.max(0, due - height)
        : errand.blocks;
    return {
      title: pick(TEXT.outTitle, lang),
      detail: fill(pick(TEXT.outDetail, lang), {
        what: pick(errand.label, lang),
        blocks: count('block', left, lang),
      }),
    };
  }

  today(lang) {
    return {
      hero: this.hero(lang),
      moves: this.moves(lang),
      courier: this.courier(lang),
      daily: this.daily(lang),
      feed: this.state.beats.feed
        .slice(0, 6)
        .map((beat) => this.beatView(beat, lang)),
      act: currentAct(this.progress)?.id ?? null,
    };
  }

  readAll() {
    if (markRead(this.state.beats)) this.save();
    return true;
  }
}

/** The person, and the line, an employer is known by. */
const face = (slug, lang) => ({
  who: FACES[slug],
  person: pick(PEOPLE[FACES[slug]].name, lang),
  quote: pick(PEOPLE[FACES[slug]].quote, lang),
});

  Object.defineProperties(__exports, {
    SLOTS: { get: () => SLOTS, enumerable: true },
    Play: { get: () => Play, enumerable: true },
    face: { get: () => face, enumerable: true },
  });
});

// ---- macos/EnigmaTerminal/Bridge/bridge.js ----
__define("macos/EnigmaTerminal/Bridge/bridge.js", function (__exports, __require, __resolveUrl) {
'use strict';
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

const { ChainClient, formatBtc, PROVIDERS } = __require("docs/js/chain.js");
const { CAMPAIGN_CASES, CLIENTS, caseById, caseForMnemonic, caseload, caseState, casesForClient, clientBySlug, completeMnemonic, contractsLoaded, fingerprint, LANG_ENDONYMS, LANG_NAMES, LANGS, loadContracts, META, MnemonicError, missingRequirements, ProgressStore, pick, randomMnemonic, searchCases, searchWordlist } = __require("docs/js/core.js");
const { entropyToMnemonic, indexOf, mnemonicToEntropy, wordAt } = __require("docs/js/crypto/bip39.js");
const { fromHex, toHex } = __require("docs/js/crypto/hash.js");
const { readHeader } = __require("docs/js/crypto/header.js");
const { deriveWallet } = __require("docs/js/crypto/wallet.js");
const { Engine } = __require("docs/js/engine.js");
const { ago, clock, fmtRate, group, stamp } = __require("docs/js/format.js");
const { ABOUT, T, t, tf } = __require("docs/js/gui/text.js");
const { Heartbeat } = __require("docs/js/heartbeat.js");
const { Journal, maskAddress, maskMnemonic, TOOLS } = __require("docs/js/journal.js");
const { btc, classify, ExplorerClient } = __require("docs/js/mempool.js");
const { estimate: nfEstimate, humanise: nfHumanise, MAX_LENGTH: nfMaxLength, preview: nfPreview, validate: nfValidate, workerCount: nfWorkerCount } = __require("docs/js/nameforge.js");
const { blockReward, formatHashrate, formatSpan, hashrate, untilHalving, untilRetarget } = __require("docs/js/pow.js");
const { actaFiled, addNote, ask, bookLookup, chainTip, cite, closeCase, collectErrand, collectNow, currentAct, debt, debtCall, draft, errandOut, errandStatus, fileActa, filedLine, filingLine, floodLeft, isUnread, moreActaHints, notes, paperById, paperLines, papers, STORY, say, sendErrand, setChainTip, setRow, sheetAct, shownActaHints, useActaHint, witnessIds } = __require("docs/js/story.js");
const { unread } = __require("macos/EnigmaTerminal/Bridge/beats.js");
const { face, Play, SLOTS } = __require("macos/EnigmaTerminal/Bridge/play.js");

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
  };
}

function meta() {
  return {
    version: META.version,
    operator: META.operator,
    client: META.client,
    seal: META.seal,
    langs: LANGS,
    endonyms: LANG_ENDONYMS,
    names: LANG_NAMES,
  };
}

function desk() {
  sync();
  const load = caseload(progress);
  const closed = load.filter((entry) => progress.isSolved(entry.id)).length;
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
  };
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
      ...(closed.incoming ? [filedLine(closed.incoming, lang)] : []),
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

function hintView(caseFile, lang) {
  const hints = pick(caseFile.hints, lang) || [];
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
    locked: state === 'locked' ? missingRequirements(caseFile, progress) : null,
    brief: [],
    evidence: [],
    clues: [],
    hints: { shown: [], total: 0, more: false },
    draft: play.draft(caseFile.id),
  };
  if (state === 'locked') return view;
  return {
    ...view,
    brief: pick(caseFile.brief, lang) || [],
    evidence: pick(caseFile.evidence, lang) || [],
    clues: pick(caseFile.clues, lang) || [],
    hints: hintView(caseFile, lang),
  };
}

function useHint(id, lang) {
  sync();
  const caseFile = caseById(id);
  const hints = pick(caseFile.hints, lang) || [];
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
    if (owner && owner.id === caseFile.id) {
      out.push(...closeAndReport(caseFile, wallet, lang));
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
    };
  } catch (error) {
    log('decrypt', errorText(error), { status: 'danger' });
    return {
      notices: [note('danger', 'DECRYPTION FAILED', errorText(error))],
      entropy: null,
      wallet: null,
    };
  }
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
    items: STORY.errands.map((errand) => {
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
        canSend: status === 'open' && !out,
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
  const called = debtCall(progress, { lang });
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
  const saved = draft(progress);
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
          people: witnessIds().map((id) => ({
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
  };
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
        filedLine(act.id * 500, lang),
        ...pick(act.accepted, lang),
      ),
      ...(act.id === 1
        ? [note('info', '', ...pick(STORY.cold_open, lang))]
        : []),
      ...handover(outcome, lang),
      ...(outcome.actaReady ? [note('info', say('actaReady', lang))] : []),
      ...(outcome.knewIt ? [note('info', say('knewIt', lang))] : []),
      ...(outcome.last ? [note('info', say('actEnd', lang))] : []),
    ],
    already: () => [note('ok', say('actaAlready', lang))],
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
      ...(outcome.noiseHigh ? [note('warn', '', ...outcome.noiseHigh)] : []),
    ],
    incomplete: () => [note('warn', say('actaIncomplete', lang))],
    'needs-statute': () => [
      note(
        'warn',
        say(outcome.dead ? 'actaNeedsStatuteDead' : 'actaNeedsStatute', lang),
      ),
    ],
    wait: () => [note('warn', say('actaWait', lang))],
  };
  emit('changed', { progress: true });
  return {
    status: outcome.status,
    notices: (views[outcome.status] || (() => []))(),
    canPay: outcome.status === 'wait',
  };
}

function actaHint(lang) {
  useActaHint(progress);
  emit('changed', { progress: true });
  return actaHintsView(lang);
}

function actaAsk(who, word, lang) {
  const outcome = ask(progress, who, word, { lang });
  play.exchange(
    who,
    { word: String(word || '').trim().toLowerCase() },
    outcome,
    lang,
  );
  log('ask', `${who} — ${word}`, {
    status: outcome.status === 'answer' ? 'ok' : 'info',
    payload: { who, word },
  });
  emit('changed', { progress: true });
  return witnessAnswer(outcome, lang);
}

function actaCite(who, paper, lang) {
  const outcome = cite(progress, who, paper, { lang });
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

const engine = new Engine(sink, { lang: 'en', explorer: clockExplorer });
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
  await engine.run(String(line || ''));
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
    if (!back?.id) return null;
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
  status,
  startClock,
  today,
  line,
  paper,
  beats,
  readBeats,
  caseDraft,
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

  Object.defineProperties(__exports, {

  });
});

__require("macos/EnigmaTerminal/Bridge/bridge.js");
