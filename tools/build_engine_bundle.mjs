// Bundles the web build's game core for the native macOS app.
//
// The macOS app runs the very modules GitHub Pages serves — the campaign, the
// contracts board, the Acta, the journal, the terminal's command engine — in
// JavaScriptCore, and draws its own SwiftUI interface over them. One core
// means one set of rules: a case closed in the native app is closed by the same
// code that closes it in the browser.
//
// JavaScriptCore evaluates scripts, not ES modules, so this is a small module
// linker rather than a general bundler. It understands exactly the syntax the
// web build writes — named imports, named exports, `export { a, b }` — and
// refuses anything else loudly instead of guessing. Each module becomes a
// strict-mode function with its own scope, so two modules may both declare a
// `read` or a `t` without colliding.
//
// Two bundles come out:
//   enigma_engine.js       prelude + Bridge/bridge.js and everything it imports
//   enigma_forge_worker.js worker prelude + docs/js/nameforge-worker.js

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BRIDGE = join(ROOT, 'macos/EnigmaTerminal/Bridge');
const OUT = join(ROOT, 'macos/EnigmaTerminal/Resources');

const IMPORT_RE = /^import\s*\{([^}]*)\}\s*from\s*['"]([^'"]+)['"];?[ \t]*$/gm;
const EXPORT_LIST_RE = /^export\s*\{([^}]*)\};?[ \t]*$/gm;
const EXPORT_DECL_RE =
  /^export\s+(async\s+function\*?|function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm;
const URL_RE = /new URL\(\s*([^,()]+?)\s*,\s*import\.meta\.url\s*\)/g;

/** `a, b as c` → [['a', 'a'], ['b', 'c']]. */
function parseBindings(list, where) {
  return list
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^([\w$]+)(?:\s+as\s+([\w$]+))?$/);
      if (!match) throw new Error(`${where}: cannot read binding "${part}"`);
      return [match[1], match[2] || match[1]];
    });
}

const keyOf = (file) => relative(ROOT, file).split('\\').join('/');

/** Rewrite one module's imports and exports; answer its body and its deps. */
function transform(file) {
  const id = keyOf(file);
  let source = readFileSync(file, 'utf8');
  const deps = [];
  const exported = [];

  source = source.replace(IMPORT_RE, (_, names, spec) => {
    if (!spec.startsWith('.')) {
      throw new Error(`${id}: bare import "${spec}" is not supported`);
    }
    const target = resolve(dirname(file), spec);
    deps.push(target);
    const fields = parseBindings(names, id).map(([imported, local]) =>
      imported === local ? imported : `${imported}: ${local}`,
    );
    return `const { ${fields.join(', ')} } = __require(${JSON.stringify(keyOf(target))});`;
  });

  source = source.replace(EXPORT_LIST_RE, (_, names) => {
    for (const [local, name] of parseBindings(names, id)) {
      exported.push([name, local]);
    }
    return '';
  });

  source = source.replace(EXPORT_DECL_RE, (match, _kind, name) => {
    exported.push([name, name]);
    return match.replace(/^export\s+/, '');
  });

  source = source.replace(
    URL_RE,
    (_, spec) => `__resolveUrl(${spec}, ${JSON.stringify(id)})`,
  );

  for (const [pattern, what] of [
    [/^\s*import\s/m, 'an import this linker does not understand'],
    [/^\s*export\s/m, 'an export this linker does not understand'],
    [/import\.meta/, 'import.meta outside new URL(…, import.meta.url)'],
  ]) {
    if (pattern.test(source)) throw new Error(`${id}: ${what}`);
  }

  const getters = exported
    .map(
      ([name, local]) =>
        `    ${name}: { get: () => ${local}, enumerable: true },`,
    )
    .join('\n');
  const body = `__define(${JSON.stringify(id)}, function (__exports, __require, __resolveUrl) {
'use strict';
${source}
  Object.defineProperties(__exports, {
${getters}
  });
});
`;
  return { id, body, deps };
}

/** Every module the entry reaches, dependencies before dependants. */
function link(entry) {
  const done = new Map();
  const order = [];
  const visit = (file, trail) => {
    const id = keyOf(file);
    if (done.has(id)) return;
    if (trail.includes(id)) {
      throw new Error(`import cycle: ${[...trail, id].join(' → ')}`);
    }
    const mod = transform(file);
    for (const dep of mod.deps) visit(dep, [...trail, id]);
    done.set(id, mod);
    order.push(mod);
  };
  visit(entry, []);
  return order;
}

const RUNTIME = `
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
`;

function bundle({ prelude, entry, banner }) {
  const modules = link(entry);
  const parts = [
    banner,
    readFileSync(prelude, 'utf8'),
    RUNTIME,
    ...modules.map((mod) => `// ---- ${mod.id} ----\n${mod.body}`),
    `__require(${JSON.stringify(keyOf(entry))});\n`,
  ];
  return { text: parts.join('\n'), count: modules.length };
}

const BANNER =
  '// GENERATED FILE — run tools/build_engine_bundle.mjs instead of editing.\n';

const outputs = [
  {
    out: join(OUT, 'enigma_engine.js'),
    prelude: join(BRIDGE, 'prelude.js'),
    entry: join(BRIDGE, 'bridge.js'),
  },
  {
    out: join(OUT, 'enigma_forge_worker.js'),
    prelude: join(BRIDGE, 'worker_prelude.js'),
    entry: join(ROOT, 'docs/js/nameforge-worker.js'),
  },
];

//: `--check` builds in memory and fails if the committed bundles are stale —
//: the same promise CI makes for the web build's generated data.
const checkOnly = process.argv.includes('--check');
let stale = 0;

for (const target of outputs) {
  const { text, count } = bundle({ ...target, banner: BANNER });
  if (checkOnly) {
    let current = '';
    try {
      current = readFileSync(target.out, 'utf8');
    } catch {
      current = '';
    }
    if (current !== text) {
      stale += 1;
      console.error(
        `stale: ${keyOf(target.out)} — run tools/build_engine_bundle.mjs`,
      );
    }
    continue;
  }
  writeFileSync(target.out, text, 'utf8');
  console.log(
    `bundled ${count} modules → ${keyOf(target.out)} (${(text.length / 1024).toFixed(0)} KB)`,
  );
}

if (checkOnly) {
  if (stale) process.exit(1);
  console.log('engine bundles are up to date');
}
