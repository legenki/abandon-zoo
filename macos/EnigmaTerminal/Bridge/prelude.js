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
