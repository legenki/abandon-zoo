// A Web Worker's globals, for one Nameforge searcher on its own thread.
//
// The worker module runs unmodified: `self.onmessage` in, `self.postMessage`
// out, and WebCrypto's PBKDF2 answered by CommonCrypto on the native side —
// the same 2048 rounds and the same seed, without paying for it in JavaScript.

((g) => {
  g.self = g;
  g.console = {
    log: () => {},
    info: () => {},
    warn: () => {},
    error: (...args) => __nativeLog(args.map(String).join(' ')),
    debug: () => {},
  };

  let nextTimer = 1;
  const timers = new Map();
  g.setTimeout = (fn, ms = 0, ...args) => {
    const id = nextTimer++;
    timers.set(id, { fn, args });
    __nativeTimer(id, Math.max(0, Number(ms) || 0));
    return id;
  };
  g.clearTimeout = (id) => {
    timers.delete(id);
  };
  g.__fireTimer = (id) => {
    const timer = timers.get(id);
    if (!timer) return;
    timers.delete(id);
    if (typeof timer.fn === 'function') timer.fn(...timer.args);
  };

  g.performance = { now: () => __nativeNow() };

  g.TextEncoder = class TextEncoder {
    encode(text) {
      return new Uint8Array(__nativeUtf8(String(text)));
    }
  };

  const bytes = (view) =>
    Array.from(
      new Uint8Array(
        view.buffer || view,
        view.byteOffset || 0,
        view.byteLength,
      ),
    );

  g.crypto = {
    getRandomValues(array) {
      const view = new Uint8Array(
        array.buffer,
        array.byteOffset,
        array.byteLength,
      );
      const random = __nativeRandom(view.length);
      for (let i = 0; i < view.length; i++) view[i] = random[i];
      return array;
    },
    subtle: {
      importKey(_format, keyData) {
        return Promise.resolve({ raw: bytes(keyData) });
      },
      deriveBits(params, key, length) {
        const out = __nativePbkdf2(
          key.raw,
          bytes(params.salt),
          Number(params.iterations),
          Math.ceil(Number(length) / 8),
        );
        return Promise.resolve(new Uint8Array(out).buffer);
      },
    },
  };

  g.postMessage = (message) => __nativePost(JSON.stringify(message ?? null));
  g.__deliver = (json) => {
    if (typeof g.onmessage !== 'function') return;
    g.onmessage({ data: JSON.parse(json) });
  };
})(globalThis);
