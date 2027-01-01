// LIB=… node probe.mjs <remote: u|s|c|cs|prod> <host: u|s|c|cs|prod> : u=unbundled s=ssr bundled c=client bundled
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { build } from 'vite';
import { dev, logs, remote } from './dev-server.mjs';
import http from 'node:http';
const [, , R, H] = process.argv;
const { federation } = await import(pathToFileURL(path.resolve(process.env.LIB, 'index.js')).href);
const html = '<script type="module" src="/m.js"></script>';
const dep = (v) => ({
  'node_modules/dep/package.json': `{"name":"dep","version":"${v}","type":"module","main":"i.js"}`,
  'node_modules/dep/i.js': `globalThis.copies = (globalThis.copies ?? 0) + 1; export const id = { v: "${v}" };`,
});
const shared = { dep: { singleton: true } };
const cfg = (m, input) => (m.includes('s') ? { environments: { ssr: { isBundled: true, build: { rolldownOptions: { input } } } } } : {});
const files = (v, x) => ({ ...dep(v), 'index.html': html, 'm.js': '', ...x });
const T = (p, n = 8000) => Promise.race([Promise.resolve().then(() => p), delay(n).then(() => 'TIMEOUT')]).catch((e) => `FAIL ${String(e.message).slice(0, 160)}`);
process.on('uncaughtException', (e) => { console.log(R, H, 'CRASH', String(e.stack).split('\n').slice(0, 3).join(' | ').slice(0, 300)); process.exit(1); });
const remoteFiles = files('1.0.0', { 'rs.js': 'export const own = 1;', 'a.js': 'import { id } from "dep"; export const product = import.meta.env.SSR ? "Lamp" : "BROWSER"; export { id }; export default "Lamp";', 'bad.js': 'throw new Error("bad on server"); export default 1;' });
const remoteOpts = { name: 'cat', exposes: { './a': './a.js', './bad': './bad.js' }, shared };
const hostFiles = files('1.0.0', {
  'srv.js': `import { id } from "dep"; import def, { product } from "cat/a"; export const stat = () => [def, product];
    export const dyn = async () => { const m = await import("cat/a"); return m.product + (m.id === id ? " same" : " DIFFERENT") + " copies=" + globalThis.copies; };
    export const bad = async () => (await import("cat/bad")).default;`,
});
async function prod(f, o, input) {
  const root = path.join(import.meta.dirname, 'tmp', String(process.pid), o.name);
  for (const [n, c] of Object.entries({ 'package.json': '{"type":"module"}', ...f })) { fs.mkdirSync(path.dirname(path.join(root, n)), { recursive: true }); fs.writeFileSync(path.join(root, n), c); }
  for (const ssr of [undefined, input]) await build({ root, configFile: false, logLevel: 'silent', build: { emptyOutDir: false, ssr }, plugins: [federation({ filename: 'remoteEntry.js', dts: false, ...o })] });
  return path.join(root, 'dist');
}
let origin;
if (R === 'prod') {
  const out = await prod(remoteFiles, remoteOpts, 'rs.js');
  const s = http.createServer((q, r) => { const f = path.join(out, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', 'text/javascript'); r.end(fs.readFileSync(f)); }).listen(0);
  origin = `http://127.0.0.1:${s.address().port}`;
} else origin = (await dev(remoteFiles, remoteOpts, { bundled: R.includes('c'), config: cfg(R, '/rs.js') })).origin;
const hostOpts = { name: 'shop', remotes: remote('cat', origin), shared };
let load;
if (H === 'prod') { const out = await prod(hostFiles, hostOpts, 'srv.js'); load = () => import(pathToFileURL(path.join(out, 'srv.js')).href); }
else { const { server } = await dev(hostFiles, hostOpts, { bundled: H.includes('c'), config: cfg(H, '/srv.js') }); if (process.env.USE) await (await server.environments.ssr.runner.import('/srv.js')).dyn(); await server.restart(); await server.environments.client.bundledDev?.waitForInitialBuildFinish(); load = () => server.environments.ssr.runner.import('/srv.js'); }
const m = await T(load());
if (typeof m === 'string') console.log(R, H, 'IMPORT', m);
else {
  const stat = await T(m.stat()); await delay(600);
  console.log(R.padEnd(4), H.padEnd(4), JSON.stringify({ firstStatic: stat, later: await T(m.stat()), dyn: await T(m.dyn()), bad: await T(m.bad()) }));
}
if (process.env.LOGS) console.log([...new Set(logs)].join('\n').slice(0, 2500));
process.exit(0);
