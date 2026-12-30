// LIB=<worktree>/lib node dev-performance.mjs bundled|unbundled
import fs from 'node:fs';
import { chromium } from '@playwright/test';
import { dev, remote } from './dev-server.mjs';

const bundled = process.argv[2] === 'bundled';
const N = 800;
const html = '<script type="module" src="/m.js"></script>';
const files = { 'index.html': html, 'm.js': '' };
const child = (name, i) => (i < N ? `import ${name} from "./m${i}.js";` : `const ${name} = 0;`);
for (let i = 0; i < N; i++)
  files[`src/m${i}.js`] = `${child('a', 2 * i + 1)}${child('b', 2 * i + 2)}export default a + b + 1;`;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const elapsed = (start) => Math.round(performance.now() - start);

let start = performance.now();
const big = await dev(files, { name: 'big', exposes: { './a': './src/m0.js' } }, { bundled });
const remoteStart = elapsed(start);
start = performance.now();
const host = await dev(
  { 'index.html': html, 'm.js': 'import a from "big/a"; document.body.dataset.n = a;' },
  { name: 'host', remotes: remote('big', big.origin) },
  { bundled }
);
const hostStart = elapsed(start);

async function load() {
  const page = await browser.newPage();
  let requests = 0;
  page.on('request', () => requests++);
  const start = performance.now();
  await page.goto(host.origin);
  await page.waitForFunction('document.body.dataset.n', null, { timeout: 30_000 });
  const ms = elapsed(start);
  const value = await page.evaluate('document.body.dataset.n');
  await page.close();
  return { ms, requests, value };
}

const cold = await load();
const warm = await load();
start = performance.now();
fs.writeFileSync(`${big.root}/src/m799.js`, 'export default 1001;');
let edit = 'never';
while (edit === 'never' && elapsed(start) < 6000)
  if ((await load()).value !== '800') edit = elapsed(start);

console.log(JSON.stringify({ remoteStart, hostStart, coldLoad: cold.ms, warmLoad: warm.ms, requests: cold.requests, editVisible: edit }));
process.exit(0);
