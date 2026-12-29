import type { version as ViteVersion } from 'vite';
import { defineConfig, type ProjectConfig } from 'vitest/config';

const vitePackage = process.env.MFE_VITE_PACKAGE;
const { version } = (await import(vitePackage ?? 'vite')) as { version: typeof ViteVersion };
const supportsBundledDev = Number.parseInt(version, 10) >= 8;

const excludedFromBundledDev = {
  'has CSS files': ['css-*', 'manifest-prefetch'],
  'uses a feature that is off in bundled dev': ['chunk-import-map', 'local-remotes*'],
  'uses the dependency optimizer': ['dev-warm-cache-prebundled-share'],
  'serves a build from disk': ['expose-preload', 'share-provider-preload'],
  'expects the requests of a build': ['requests', 'request-combinations'],
};

const createProject = (name: string, bundledDev: boolean, test: ProjectConfig) => ({
  extends: true as const,
  test: { ...test, name, provide: { bundledDev } },
});

export default defineConfig({
  resolve: vitePackage
    ? {
        alias: [{ find: /^vite(?=\/|$)/, replacement: vitePackage }],
      }
    : undefined,
  test: {
    globals: true,
    env: {
      MFE_VITE_NO_TEST_ENV_CHECK: 'true',
    },
    // vm.SourceTextModule (used by the ssrEntryLoader 'vm' strategy) is gated
    // behind this flag; the vm strategy tests skip themselves when it's absent.
    execArgv: ['--experimental-vm-modules'],
    projects: [
      createProject('unit', false, { include: ['src/**/*.test.ts'] }),
      createProject('integration', false, {
        include: ['integration/*.test.ts'],
        exclude: ['integration/bundled-dev-*'],
      }),
      ...(supportsBundledDev
        ? [
            createProject('bundled-dev', true, {
              include: ['integration/*-browser.test.ts'],
              exclude: Object.values(excludedFromBundledDev)
                .flat()
                .map((name) => `integration/${name}-browser.test.ts`),
            }),
          ]
        : []),
    ],
  },
});
