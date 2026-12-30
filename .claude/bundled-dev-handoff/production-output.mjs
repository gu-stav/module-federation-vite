import { createHash } from 'node:crypto'; import path from 'node:path';
import { pathToFileURL } from 'node:url';
// Prints a hash of every output file. Run it once per plugin build and diff the two results:
// FIXTURES=<worktree>/integration/fixtures LIB=<worktree>/lib node production-output.mjs [vite package]
const { build, version } = await import(process.argv[2] ?? 'vite');
const { federation } = await import(pathToFileURL(path.resolve(process.env.LIB, 'index.js')).href);
const F = path.resolve(process.env.FIXTURES);
import fs from 'node:fs'; const ssrEntry = (r) => ['exposed-module.js','entry.js','main.js','src/main.js','app.js'].find((f) => fs.existsSync(path.join(r, f)));
const cases = {
  basic: ['basic-remote', { exposes: { './Module': './exposed-module.js' }, manifest: true }],
  chained: ['chained-shares-remote', { exposes: { './Module': './exposed-module.js' }, shared: { alpha: {}, beta: {}, gamma: {} }, manifest: true }],
  chainedVar: ['chained-shares-remote', { exposes: { './Module': './exposed-module.js' }, shared: { alpha: { singleton: true }, beta: {}, gamma: { import: false } }, varFilename: 'var.js' }],
  css: ['css-remote', { exposes: { './Module': './exposed-module.js' }, bundleAllCSS: true, manifest: true }],
  styled: ['styled-shares-remote', { exposes: { './Module': './exposed-module.js' } }],
  host: ['loaded-first-static-host', { remotes: { remote1: { name: 'remote1', type: 'module', entry: 'http://x/remoteEntry.js' } }, shareStrategy: 'loaded-first' }],
  hostM: ['version-first-singleton-host', { remotes: { remote1: { name: 'remote1', type: 'module', entry: 'http://x/mf-manifest.json' } }, shared: { 'shared-lib': { singleton: true } } }],
  hostEntry: ['version-first-singleton-host', { remotes: { remote1: { name: 'remote1', type: 'module', entry: 'http://x/remoteEntry.js' } }, shared: { 'shared-lib': { singleton: true } }, hostInitInjectLocation: 'entry' }],
  skew: ['react-skew-host', { remotes: { remote: { name: 'remote', type: 'module', entry: 'http://x/remoteEntry.js' } }, shared: { react: { singleton: true }, 'react-dom/client': { singleton: true } } }],
  skewR: ['react-skew-remote', { exposes: { './Module': './exposed-module.js' }, shared: { react: { singleton: true } }, treeShaking: undefined }],
};
const out = {};
for (const [name, [fixture, opts]] of Object.entries(cases)) for (const ssr of [false, true]) {
  const root = path.join(F, fixture);
  try {
    const r = await build({ root, logLevel: 'silent', configFile: false, build: { write: false, target: 'chrome107', ...(ssr ? { ssr: true, rollupOptions: { input: path.join(root, ssrEntry(root)) } } : {}) }, plugins: [federation({ name, filename: 'remoteEntry.js', dts: false, ...opts })] });
    for (const f of [r].flat()[0].output) out[`${name}${ssr ? '/ssr' : ''}/${f.fileName}`] = [createHash('sha1').update(f.code ?? f.source).digest('hex'), (f.code ?? f.source).length];
  } catch (e) { out[`${name}${ssr ? '/ssr' : ''}/ERR`] = [String(e.message).slice(0, 120).replace(/\d+/g,'#'), 0]; }
}
console.log(JSON.stringify({ version, out }, null, 1));
