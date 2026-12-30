// Builds two projects with different versions of a shared package, first one by one, then in parallel.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

process.env.MFE_VITE_NO_TEST_ENV_CHECK = 'true';
const { federation } = await import(pathToFileURL(path.resolve(process.env.LIB, 'index.js')).href);
const temporary = path.resolve('integration/.tmp');
fs.mkdirSync(temporary, { recursive: true });
const workspace = fs.mkdtempSync(path.join(temporary, 'parallel-builds-'));

const projects = {
  a: { version: '1.2.3', exportName: 'onlyA' },
  b: { version: '4.5.6', exportName: 'onlyB' },
};

for (const [name, { version, exportName }] of Object.entries(projects)) {
  const files = {
    'package.json': JSON.stringify({ name, type: 'module', dependencies: { lib: version } }),
    'index.html': '<script type="module" src="/main.js"></script>',
    'main.js': `import { ${exportName} } from 'lib'; console.log(${exportName});`,
    'expose.js': `export { ${exportName} } from 'lib';`,
    'node_modules/lib/package.json': JSON.stringify({
      name: 'lib',
      version,
      type: 'module',
      exports: './index.js',
    }),
    'node_modules/lib/index.js': `export const ${exportName} = '${exportName}'; export default 1;`,
  };
  for (const [file, content] of Object.entries(files)) {
    const target = path.join(workspace, name, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  }
}

async function run(name) {
  try {
    await build({
      configFile: false,
      logLevel: 'silent',
      root: path.join(workspace, name),
      build: { write: false },
      plugins: [
        federation({
          name,
          filename: 'remoteEntry.js',
          dts: false,
          exposes: { './expose': './expose.js' },
          shared: { lib: { singleton: true } },
        }),
      ],
    });
    return 'ok';
  } catch (error) {
    return error.message.replace(/\s+/g, ' ').slice(0, 110);
  }
}

try {
  console.log('one by one', { a: await run('a'), b: await run('b') });
  const [a, b] = await Promise.all([run('a'), run('b')]);
  console.log('parallel  ', { a, b });
} finally {
  fs.rmSync(workspace, { recursive: true, force: true });
}
