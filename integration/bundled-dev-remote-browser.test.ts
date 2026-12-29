import { describe, expect, it } from 'vitest';
import { createFederationTest, type AppOptions } from './helpers/federation';
import { showStaticWidget, showWidget, widget } from './helpers/recordPageLoad';
import { pkg } from './helpers/workspace';

type App = Omit<AppOptions, 'federation'> & { federation?: Partial<AppOptions['federation']> };

const unbundled = { experimental: { bundledDev: false } };

async function serveRemoteAndHost(remoteApp: App, hostApp: App = {}, entry?: string) {
  const { devApp, open } = await createFederationTest();
  const remote = await devApp({
    ...widget,
    ...remoteApp,
    files: { ...widget.files, ...remoteApp.files },
    federation: { name: 'remote', ...widget.federation, ...remoteApp.federation },
  });
  const host = await devApp({
    ...hostApp,
    files: { 'main.js': showWidget, ...hostApp.files },
    remotes: { remote: { ...remote, entry } },
    federation: { name: 'host', ...hostApp.federation },
  });

  async function readPage() {
    const { page, pageErrors, waitFor } = await open(host);
    await waitFor(() => document.body.innerText);
    const text = await page.innerText('body');
    await page.close();
    expect(pageErrors).toEqual([]);
    return text;
  }

  return { remote, readPage };
}

describe('a bundled dev remote', { timeout: 60_000 }, () => {
  it.each<[string, App, string?]>([
    ['no index.html', { remove: ['index.html'] }],
    ['a page without scripts', { files: { 'index.html': '<!doctype html>' } }],
    [
      'a script with a relative path',
      { files: { 'index.html': '<script type="module" src="./main.js"></script>' } },
    ],
    [
      'an entry in a directory',
      { federation: { filename: 'static/remoteEntry.js' } },
      'static/remoteEntry.js',
    ],
    ['a base', { viteConfig: { base: '/app/' } }, 'app/remoteEntry.js'],
    ['a manifest', { federation: { manifest: true } }, 'mf-manifest.json'],
  ])('loads with %s', async (_, remoteApp, entry) => {
    const { readPage } = await serveRemoteAndHost(remoteApp, {}, entry);

    expect(await readPage()).toBe('widget');
  });

  it.each([
    ['an unbundled remote in a bundled host', unbundled, {}],
    ['a bundled remote in an unbundled host', {}, unbundled],
  ])('loads %s', async (_, remoteConfig, hostConfig) => {
    const { readPage } = await serveRemoteAndHost(
      { viteConfig: remoteConfig },
      { viteConfig: hostConfig, files: { 'main.js': showStaticWidget } }
    );

    expect(await readPage()).toBe('widget');
  });

  it('serves the current code to a host that is opened after an edit', async () => {
    const { remote, readPage } = await serveRemoteAndHost({});
    expect(await readPage()).toBe('widget');

    await remote.writeFiles({ 'widget.js': `export const value = 'edited';` });

    await expect.poll(readPage, { timeout: 15_000 }).toBe('edited');
  });

  it('answers with an error while the build is broken, and recovers', async () => {
    const { remote, readPage } = await serveRemoteAndHost({
      files: { 'widget.js': 'export const value = ;' },
    });
    const fetchEntry = () => fetch(`${remote.origin}/remoteEntry.js`);

    const broken = await fetchEntry();
    expect(broken.status).toBe(500);
    expect(await broken.text()).toContain('widget.js');

    await remote.writeFiles(widget.files!);
    await expect.poll(async () => (await fetchEntry()).status, { timeout: 15_000 }).toBe(200);
    expect(await readPage()).toBe('widget');
  });

  it('registers a share that only a dependency imports', async () => {
    const files = {
      ...pkg(
        'kit',
        { version: '1.0.0', type: 'module' },
        { 'part.js': `export const part = 'part';` }
      ),
      ...pkg(
        'ui',
        { version: '1.0.0', type: 'module', exports: './index.js' },
        { 'index.js': `export { part } from 'kit/part.js';` }
      ),
    };
    const shared = { 'kit/': { singleton: true } };
    const { readPage } = await serveRemoteAndHost(
      {
        files: { ...files, 'widget.js': `export { part as value } from 'ui';` },
        federation: { shared },
      },
      { files, federation: { shared } }
    );

    expect(await readPage()).toBe('part');
  });

  it('shares the packages of a hostProvidesAllShared host with a built remote', async () => {
    const { builtApp, devApp, open } = await createFederationTest();
    const kit = pkg(
      'kit',
      { version: '1.0.0', type: 'module', exports: './index.js' },
      { 'index.js': 'export const instance = {};' }
    );
    const options = { shared: { kit: {} }, experiments: { hostProvidesAllShared: true } };
    const remote = await builtApp({
      files: { ...kit, 'widget.js': `export { instance } from 'kit';` },
      federation: { name: 'remote', ...widget.federation, ...options },
    });
    const host = await devApp({
      files: {
        ...kit,
        'main.js': `import { instance } from 'kit';
          import { instance as remoteInstance } from 'remote/Widget';
          document.body.textContent = remoteInstance === instance ? 'same' : 'different';`,
      },
      federation: {
        name: 'host',
        remotes: { remote: `${remote.origin}/mf-manifest.json` },
        ...options,
      },
    });

    const { page, waitFor } = await open(host);
    await waitFor(() => document.body.innerText);
    expect(await page.innerText('body')).toBe('same');
  });
});
