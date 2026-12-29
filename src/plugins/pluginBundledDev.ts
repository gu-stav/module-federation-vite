/**
 * Serves Vite's bundled dev (`experimental.bundledDev`), which bundles the client like a build.
 *
 * - `module-federation-bundled-dev-eager` bundles the whole app up front, instead of compiling
 *   modules when they are first requested.
 * - `module-federation-bundled-dev-server` serves the files of a remote that a host requests, always
 *   from the latest bundle, and keeps the dev runtimes of host and remotes apart.
 */
import { existsSync } from 'node:fs';
import * as path from 'node:path';
import { resolveHashPlaceholderFileName } from '../utils/buildPaths';
import { BUNDLED_DEV_CLIENT, bundledDevOnly, getBundledDev } from '../utils/bundling';
import { sha256 } from '../utils/hash';
import { createModuleFederationError } from '../utils/logger';
import {
  isRemoteContainer,
  type NormalizedModuleFederationOptions,
} from '../utils/normalizeModuleFederationOptions';
import { isDevFileRequest, stripQueryAndHash } from '../utils/pathNormalization';
import type { DevServer, VitePlugin } from '../utils/viteTypes';
import { getManifestFileNames } from './pluginMFManifest';

const ROLLDOWN_RUNTIME_GLOBAL = '__rolldown_runtime__';

/**
 * Rolldown's dev runtime lives on `globalThis.__rolldown_runtime__`, and its
 * module registry is keyed by cwd-relative ids (`src/App.jsx`). A bundledDev
 * remote loaded into a bundledDev host would share the host's runtime, so the
 * remote's modules, hot contexts and HMR factories would collide with the
 * host's. Give each remote its own same-length global (sourcemaps stay valid)
 * in every chunk and HMR patch it serves.
 */
function renameBundledDevRuntime(
  req: { url?: string },
  res: { end: (...args: any[]) => unknown },
  remoteName: string
) {
  if (!req.url || !/\.m?js$/.test(stripQueryAndHash(req.url))) return;
  const hash = sha256(remoteName);
  const runtimeGlobal = `__mf_rt_${hash.slice(0, ROLLDOWN_RUNTIME_GLOBAL.length - 10)}__`;
  const end = res.end;
  res.end = function (this: unknown, chunk?: unknown, ...args: unknown[]) {
    if (typeof chunk === 'string' || chunk instanceof Uint8Array) {
      const code = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8');
      if (code.includes(ROLLDOWN_RUNTIME_GLOBAL)) {
        chunk = code.replace(/\b__rolldown_runtime__\b/g, runtimeGlobal);
      }
    }
    return end.call(this, chunk, ...args);
  };
}

async function getFreshOutput(server: DevServer) {
  const bundledDev = getBundledDev(server);
  await bundledDev.waitForInitialBuildFinish();
  if (await bundledDev.prepareOutputForPageLoad()) await bundledDev.waitForInitialBuildFinish();
  return bundledDev;
}

const pluginEagerBundling: VitePlugin = {
  name: 'module-federation-bundled-dev-eager',
  ...bundledDevOnly,
  // Under `experimental.bundledDev` the host bootstrap reaches the app entry
  // through a dynamic import, so Rolldown lazy-compiles it. Lazy compilation
  // registers every module as a synchronous factory, which turns any
  // top-level await in the entry graph into a SyntaxError (#1386). Bundle the
  // dev graph eagerly instead, as pure Vite does for the entry.
  config(config) {
    const rolldownOptions = ((config.build ??= {}).rolldownOptions ??= {});
    const devMode = ((rolldownOptions.experimental ??= {}).devMode ??= {});
    if (typeof devMode === 'object') devMode.lazy ??= false;
  },
};

export default function pluginBundledDev(options: NormalizedModuleFederationOptions): VitePlugin[] {
  if (!isRemoteContainer(options)) return [pluginEagerBundling];

  const remoteEntryFile = resolveHashPlaceholderFileName(options.filename);
  const publicFiles = [...getManifestFileNames(options.manifest), options.varFilename].filter(
    (file): file is string => !!file
  );
  let base = '/';
  let root: string;

  return [
    pluginEagerBundling,
    {
      name: 'module-federation-bundled-dev-server',
      ...bundledDevOnly,
      configResolved(config) {
        base = config.base;
        root = config.root;
      },
      options(inputOptions) {
        const { input } = inputOptions;
        if (typeof input !== 'string' || existsSync(path.resolve(root, input))) return;
        return { ...inputOptions, input: [] };
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          renameBundledDevRuntime(req, res, options.name);

          const isRequested = (file: string) => isDevFileRequest(req.url, base, file);
          const isPublicFile = publicFiles.some(isRequested);
          if (!isPublicFile && !isRequested(remoteEntryFile)) return next();

          if (isPublicFile) res.setHeader('Access-Control-Allow-Origin', '*');
          // Vite bug workaround: bundled dev only refreshes stale output for HTML requests, and
          // answers a request for a missing file with the HTML fallback and status 200. A host
          // requests these files directly, so it would keep old code or parse HTML as JavaScript.
          getFreshOutput(server).then(({ lastBuildError }) => {
            if (!lastBuildError) return next();
            res.statusCode = 500;
            res.end(
              createModuleFederationError(
                `Bundling "${options.name}" failed: ${lastBuildError.message}`
              ).message
            );
          }, next);
        });
      },
      generateBundle(_outputOptions, bundle) {
        const chunks = Object.values(bundle).filter((output) => output.type === 'chunk');
        // Vite >= 8.3 defines the dev runtime in its HTML-injected client
        // instead of a chunk; a host page never loads the remote's HTML.
        if (chunks.some(({ code }) => code.includes('new ViteDevRuntime('))) return;
        const importRuntime = `import ${JSON.stringify(base + BUNDLED_DEV_CLIENT)};`;
        for (const chunk of chunks) {
          if (chunk.code.includes(ROLLDOWN_RUNTIME_GLOBAL)) chunk.code = importRuntime + chunk.code;
        }
      },
    },
  ];
}
