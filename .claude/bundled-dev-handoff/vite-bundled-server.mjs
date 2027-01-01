// Vite without the plugin. node vite-only.mjs <case>
import fs from 'node:fs'; import path from 'node:path'; import { createServer } from 'vite';
const kind = process.argv[2];
const root = path.join(import.meta.dirname, 'tmp', kind + process.pid);
const w = (n, c) => { fs.mkdirSync(path.dirname(path.join(root, n)), { recursive: true }); fs.writeFileSync(path.join(root, n), c); };
w('package.json', '{"type":"module"}'); w('index.html', '');
w('node_modules/dep/package.json', '{"name":"dep","version":"1.0.0","type":"module","main":"i.js"}'); w('node_modules/dep/i.js', 'globalThis.copies = (globalThis.copies ?? 0) + 1; export const id = {};');
const cases = {
  'static-chunk': [{ 'srv.js': `import { load } from './shared.js'; export const run = async () => (await load()).x;`, 'shared.js': `export const load = () => import('./b.js');`, 'b.js': 'export const x = "ok";' }, { experimental: { devMode: { lazy: false } }, output: { codeSplitting: { groups: [{ name: 'shared', test: /shared\.js/ }] } } }, {}],
  'static-chunk-lazy': [{ 'srv.js': `import { load } from './shared.js'; export const run = async () => (await load()).x;`, 'shared.js': `export const load = () => import('./b.js');`, 'b.js': 'export const x = "ok";' }, { output: { codeSplitting: { groups: [{ name: 'shared', test: /shared\.js/ }] } } }, {}],
  'tla-lazy': [{ 'srv.js': `export const run = async () => (await import('./b.js')).x;`, 'b.js': 'export const x = await Promise.resolve("ok");' }, {}, {}],
  external: [{ 'srv.js': `import { id } from 'dep'; export const run = async () => globalThis.copies + (id ? '' : '?');` }, {}, { external: ['dep'] }],
  'external-true': [{ 'srv.js': `import { id } from 'dep'; export const run = async () => globalThis.copies + (id ? '' : '?');` }, {}, { external: true }],
  'rolldown-external': [{ 'srv.js': `import { id } from 'dep'; export const run = async () => globalThis.copies + (id ? '' : '?');` }, { external: ['dep'] }, {}],
};
const [files, opts, resolve] = cases[kind]; for (const [n, c] of Object.entries(files)) w(n, c);
const server = await createServer({ root, configFile: false, logLevel: 'silent', server: { port: 0, host: '127.0.0.1' }, environments: { ssr: { isBundled: true, resolve, build: { rolldownOptions: { input: '/srv.js', ...opts } } } } });
await server.listen(); const b = server.environments.ssr.bundledDev; await b.waitForInitialBuildFinish();
const names = [...b.memoryFiles.files.keys()].filter((n) => !n.endsWith('.map'));
const inlined = names.some((n) => /globalThis\.copies = /.test(b.memoryFiles.get(n).source.toString()));
const r = await server.environments.ssr.runner.import('/srv.js').then((m) => m.run()).catch((e) => 'FAIL ' + e.message.slice(0, 220));
console.log(kind.padEnd(18), 'run:', r, '| dep inlined:', inlined, '|', names.length, 'files'); process.exit(0);
