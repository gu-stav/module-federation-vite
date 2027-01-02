import { describe, expect, it } from 'vitest';
import { getBundledDev } from '../src/plugins/pluginBundledDev';
import { createFederationTest, type AppOptions } from './helpers/federation';
import { showStaticWidget, showWidget, widget } from './helpers/recordPageLoad';

const unbundled = { experimental: { bundledDev: false } };

async function serveRemoteAndHost(
  remoteApp: Omit<AppOptions, 'federation'>,
  hostApp: Omit<AppOptions, 'federation'> = {}
) {
  const { devApp, open } = await createFederationTest();
  const remote = await devApp({
    ...widget,
    ...remoteApp,
    files: { ...widget.files, ...remoteApp.files },
    federation: { name: 'remote', ...widget.federation },
  });
  const host = await devApp({
    ...hostApp,
    files: { 'main.js': showWidget, ...hostApp.files },
    remotes: { remote },
    federation: { name: 'host' },
  });

  async function expectPage(text: string) {
    const { page, pageErrors, waitFor } = await open(host);
    await waitFor(`document.body.innerText === ${JSON.stringify(text)}`);
    await page.close();
    expect(pageErrors).toEqual([]);
  }

  return { remote, expectPage };
}

describe('a bundled dev remote', { timeout: 60_000 }, () => {
  it.each([
    ['an unbundled remote in a bundled host', unbundled, {}],
    ['a bundled remote in an unbundled host', {}, unbundled],
  ])('loads %s', async (_, remoteConfig, hostConfig) => {
    const { expectPage } = await serveRemoteAndHost(
      { viteConfig: remoteConfig },
      { viteConfig: hostConfig, files: { 'main.js': showStaticWidget } }
    );

    await expectPage('widget');
  });

  it('serves the current code to a host that is opened after an edit', async () => {
    const { remote, expectPage } = await serveRemoteAndHost({});
    await expectPage('widget');

    await remote.writeFiles({ 'widget.js': `export const value = 'edited';` });
    const { devEngine } = getBundledDev(remote.server) as any;
    await expect
      .poll(async () => (await devEngine.getBundleState()).hasStaleOutput, { timeout: 15_000 })
      .toBe(true);

    await expectPage('edited');
  });

  it('answers with an error while the build is broken, and recovers', async () => {
    const broken = { 'widget.js': 'export const value = ;' };
    const { remote, expectPage } = await serveRemoteAndHost({ files: broken });
    const fetchEntry = () => fetch(`${remote.origin}/remoteEntry.js`);
    const expectStatus = (status: number) =>
      expect.poll(async () => (await fetchEntry()).status, { timeout: 15_000 }).toBe(status);

    const response = await fetchEntry();
    expect(response.status).toBe(500);
    expect(await response.text()).toContain('widget.js');

    await remote.writeFiles(widget.files!);
    await expectStatus(200);
    await expectPage('widget');

    await remote.writeFiles(broken);
    await expectStatus(500);
  });

  it('closes without waiting for an app that has no index.html', async () => {
    const { devApp } = await createFederationTest();
    const { server } = await devApp({
      remove: ['index.html'],
      remotes: { remote: { origin: 'http://127.0.0.1:9' } },
      federation: { name: 'host' },
    });

    await server.close();
  }, 5_000);
});
