import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer, mergeConfig } from 'vite';

// LIB is the lib/ directory of a built plugin, e.g. LIB=/path/to/worktree/lib
const { federation } = await import(pathToFileURL(path.resolve(process.env.LIB, 'index.js')).href);
const tmp = path.resolve(import.meta.dirname, 'tmp', String(process.pid));
process.on('exit', () => fs.rmSync(tmp, { recursive: true, force: true }));
let apps = 0;

export const logs = [];
export const remote = (name, origin) => ({
  [name]: { name, type: 'module', entry: `${origin}/remoteEntry.js` },
});

export async function dev(files, options, { bundled = true, config = {} } = {}) {
  const root = path.join(tmp, `app${++apps}`);
  for (const [name, code] of Object.entries({ 'package.json': '{"type":"module"}', ...files })) {
    fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    fs.writeFileSync(path.join(root, name), code);
  }
  const log = (message) => logs.push(message);
  const server = await createServer(
    mergeConfig(
      {
        root,
        configFile: false,
        cacheDir: `${root}/.cache`,
        customLogger: { info() {}, warn: log, warnOnce: log, error: log, clearScreen() {}, hasErrorLogged: () => false, hasWarned: false },
        server: { host: '127.0.0.1', port: 0, cors: true, forwardConsole: false },
        experimental: { bundledDev: bundled },
        plugins: [federation({ filename: 'remoteEntry.js', dts: false, ...options })],
      },
      config
    )
  );
  await server.listen();
  await server.environments.client.bundledDev?.waitForInitialBuildFinish();
  return { server, root, origin: `http://127.0.0.1:${server.httpServer.address().port}` };
}
