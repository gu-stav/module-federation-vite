import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
// Prints a hash of every response of a normal dev server (flag off). Run it once per plugin build, one after the other, and diff:
// FIXTURES=<worktree>/integration/fixtures LIB=<worktree>/lib node dev-output.mjs [vite package]
const port = 5601; const { createServer, version } = await import(process.argv[2] ?? 'vite');
const { federation } = await import(pathToFileURL(path.resolve(process.env.LIB, 'index.js')).href);
const F = path.resolve(process.env.FIXTURES); const tmp = path.resolve(import.meta.dirname, 'crawl');
const rem = (e) => ({ remote1: { name: 'remote1', type: 'module', entry: `http://x/${e}` } });
const m = { exposes: { './Module': './exposed-module.js' } };
const cases = {
  basic: ['basic-remote', { ...m, manifest: true }],
  hmr: ['basic-remote', { ...m, manifest: true, dev: { remoteHmr: true } }],
  chained: ['chained-shares-remote', { ...m, shared: { alpha: {}, beta: { singleton: true }, gamma: {} }, manifest: true, varFilename: 'var.js' }],
  consume: ['chained-shares-remote', { ...m, shared: { alpha: {}, gamma: { import: false } } }],
  css: ['css-remote', { ...m, manifest: true, bundleAllCSS: true }],
  host: ['loaded-first-static-host', { remotes: rem('remoteEntry.js'), shareStrategy: 'loaded-first' }],
  hostM: ['version-first-singleton-host', { remotes: rem('mf-manifest.json'), shared: { 'shared-lib': { singleton: true } } }],
  hostEntry: ['version-first-singleton-host', { remotes: rem('remoteEntry.js'), shared: { 'shared-lib': { singleton: true } }, hostInitInjectLocation: 'entry' }],
  skew: ['react-skew-host', { remotes: rem('remoteEntry.js'), shared: { react: { singleton: true }, 'react-dom/client': { singleton: true } } }],
};
const clean = (s) => s.replace(/([?&])(v|t|token)=[\w-]+/g, '$1$2=X').replace(/wsToken = "[^"]*"/, '').replace(/\/\/# sourceMappingURL=.*/g, (x) => x.slice(0, 40));
const out = {}; const plugins = {};
for (const [name, [fixture, opts]] of Object.entries(cases)) {
  const root = path.join(tmp, name); fs.rmSync(root, { recursive: true, force: true }); fs.cpSync(path.join(F, fixture), root, { recursive: true });
  const s = await createServer({ root, configFile: false, logLevel: 'silent', cacheDir: path.join(root, 'node_modules/.vite'), server: { host: '127.0.0.1', port: +port, strictPort: true, hmr: { port: +port + 1000 } }, plugins: [federation({ name, filename: 'remoteEntry.js', dts: false, ...opts })] });
  await s.listen(); await new Promise((r) => setTimeout(r, 1500));
  const o = `http://127.0.0.1:${port}`; const seen = new Set(); const q = ['/', '/remoteEntry.js', '/mf-manifest.json', '/mf-stats.json', '/var.js', '/__mf_ssr__/remoteEntry.ssr.js', '/index.html'];
  while (q.length && seen.size < 400) { const u = q.shift(); const k = clean(u); if (seen.has(k)) continue; seen.add(k);
    const r = await fetch(o + u, { headers: { accept: u === '/' ? 'text/html' : '*/*' } }); const t = await r.text(); const c = clean(t);
    out[`${name} ${k}`] = [r.status, r.headers.get('content-type'), r.headers.get('access-control-allow-origin'), createHash('sha1').update(c).digest('hex'), process.env.FULL ? c : undefined];
    for (const x of t.matchAll(/(?:from\s*|import\s*\(?\s*|src=)["'](\/[^"'\s]+)["']/g)) q.push(x[1]); }
  await s.close();
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ version, out }, null, 1)); process.exit(0);
