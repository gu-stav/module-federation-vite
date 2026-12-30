// LIB=<worktree>/lib node --experimental-vm-modules ssr-matrix.mjs
import fs from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { dev, logs, remote } from './dev-server.mjs';

const html = '<script type="module" src="/m.js"></script>';
const dep = {
  'node_modules/dep/package.json': '{"name":"dep","version":"1.0.0","type":"module","main":"i.js"}',
  'node_modules/dep/i.js': 'export const id = {};',
};
const shared = { dep: { singleton: true } };
const ssr = (isBundled, input) =>
  isBundled ? { environments: { ssr: { isBundled, build: { rolldownOptions: { input } } } } } : {};
const attempt = (promise) =>
  Promise.race([promise, delay(8000).then(() => 'TIMEOUT')]).catch((e) => `FAIL ${e.message.slice(0, 200)}`);

const cases = [
  { client: false, remoteSsr: false, hostSsr: false },
  { client: true, remoteSsr: false, hostSsr: false },
  { client: false, remoteSsr: false, hostSsr: true },
  { client: false, remoteSsr: true, hostSsr: true },
  { client: true, remoteSsr: true, hostSsr: true },
];
for (const [i, { client, remoteSsr, hostSsr }] of cases.entries()) {
  const name = `r${i}`;
  const app = await dev(
    { ...dep, 'index.html': html, 'm.js': '', 'rs.js': '', 'a.js': 'import { id } from "dep"; export default { id, v: "v1" };' },
    { name, exposes: { './a': './a.js' }, shared },
    { bundled: client, config: ssr(remoteSsr, '/rs.js') }
  );
  const page = (source) => ({ 'index.html': html, 'm.js': '', 'srv.js': source });
  const host = await dev(
    { ...dep, ...page(`import { id } from "dep"; export const run = async () => { const m = (await import("${name}/a")).default; return m.v + (m.id === id ? " same" : " DIFFERENT"); };`) },
    { name: `h${i}`, remotes: remote(name, app.origin), shared },
    { bundled: client, config: ssr(hostSsr, '/srv.js') }
  );
  const statics = await dev(
    page(`import a from "${name}/a"; export const run = () => a?.v;`),
    { name: `s${i}`, remotes: remote(name, app.origin) },
    { bundled: client, config: ssr(hostSsr, '/srv.js') }
  );
  for (const { server } of [app, host, statics])
    await server.environments.ssr.bundledDev?.waitForInitialBuildFinish();
  const run = ({ server }) => attempt(server.environments.ssr.runner.import('/srv.js').then((m) => m.run()));
  const first = await run(host);
  const staticFirst = await run(statics);
  const staticSecond = await run(statics);
  fs.writeFileSync(`${app.root}/a.js`, 'import { id } from "dep"; export default { id, v: "v2" };');
  await delay(700);
  console.log(JSON.stringify({ client, remoteSsr, hostSsr, first, afterEdit: await run(host), staticFirst, staticSecond }));
}
if (process.env.LOGS) console.log(logs);
process.exit(0);
