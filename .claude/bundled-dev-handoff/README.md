# Bundled dev in `@module-federation/vite`: handoff

Written 2026-12-29, updated 2027-01-01. The work is now in a draft PR: [#1820](https://github.com/module-federation/vite/pull/1820), branch `feat/bundled-dev` on the fork `gu-stav/module-federation-vite`, based on #1840. **Its description is the current state.** This branch, `feat/bundled-environments`, only keeps these notes and the measuring scripts; sections 1 and 4 describe the older version of the code.

- **Tested with:** the latest versions only: Vite 8.4.6, `@vitejs/plugin-react` 6.4.0, Node 24.24.0.

"Bundled dev" is Vite's `experimental.bundledDev: true`: the dev server bundles the client with Rolldown instead of serving single modules.

## Rules for this work

- Everything specific to bundled dev is opt-in through Vite's experimental flag. Nothing changes without it.
- Bundled dev only has to work with the latest Vite. The plugin itself still supports Vite 5 to 8.
- Architecture matters most: generalise, fewer conditionals, better types. SvelteKit's Vite plugin is the style reference.
- No new code comments, except a clear one where the code works around a Vite bug.
- No PR until the maintainer asks for it. Remove this folder before opening one.

## Pull requests for `main`

**Open (2027-01-01).** CI of all of them waits for a maintainer's approval. #1841 to #1846 are ready for review. Each was checked for changes it doesn't need, and the tests of #1842, #1843 and #1845 moved into suites that cover a whole area (`framework-apps-browser`, `css-remote-entry`).

- [#1841](https://github.com/module-federation/vite/pull/1841), ready for review: a host keeps rendering production remotes after its dev server restarts. It makes `importFile()` always use Node, which removes the special case of #1840. It merges cleanly with #1820.
- [#1842](https://github.com/module-federation/vite/pull/1842): in dev, a shared singleton that a framework resolves itself (Nuxt with `vue`) imported its own wrapper on the server.
- [#1843](https://github.com/module-federation/vite/pull/1843): Nuxt and SvelteKit start in dev only after the host is ready. Conflicts with #1820 in `pluginAddEntry.ts`.
- [#1844](https://github.com/module-federation/vite/pull/1844): `remoteHmr: 'full-reload'` works when the remote runs on another port than configured (2.6).
- [#1845](https://github.com/module-federation/vite/pull/1845): with `bundleAllCSS`, the remote entry gets a new name when only its CSS changes.
- [#1846](https://github.com/module-federation/vite/pull/1846), ready for review: in dev, a lazy route waits for the remotes that it imports statically. Has a browser test and a request waterfall. Conflicts with #1820 in `pluginRemoteNamedExports.ts` (one argument list).
- [#1847](https://github.com/module-federation/vite/pull/1847), draft, tests only: common app setups in builds and dev (branch `test/app-setups`), 7 tests. Contains the commits of #1846, so rebase it once #1846 is merged.
- [#1820](https://github.com/module-federation/vite/pull/1820), draft, bundled dev. Built on #1840; unit, integration, bundled dev and e2e tests pass, and output without the flag is identical to `main`. Its title check fails until the `WIP:` prefix is removed.

#1830 to #1836 and [#1839](https://github.com/module-federation/vite/pull/1839) (removes the rewriting of CommonJS proxy chunks) come from another session and are merged.

**Merged:** [#1840](https://github.com/module-federation/vite/pull/1840) (servers that Vite bundles in dev), [#1838](https://github.com/module-federation/vite/pull/1838) (server rendering in dev crashed after an edit in the host), [#1837](https://github.com/module-federation/vite/pull/1837) (test edits are written in one step), [#1819](https://github.com/module-federation/vite/pull/1819) (stable waterfalls, 30 s limit), [#1823](https://github.com/module-federation/vite/pull/1823) (a scope for each `federation()` call, 2.5, most of 3.1, relative roots in a monorepo), [#1829](https://github.com/module-federation/vite/pull/1829) (dead code), [#1811](https://github.com/module-federation/vite/pull/1811) (persistent cache), [#1813](https://github.com/module-federation/vite/pull/1813) (CommonJS shares in dev), [#1815](https://github.com/module-federation/vite/pull/1815) (flaky hot update tests), [#1817](https://github.com/module-federation/vite/pull/1817) (native scan of components), [#1818](https://github.com/module-federation/vite/pull/1818) (React islands, Vue hot updates), [#1809](https://github.com/module-federation/vite/pull/1809) (`TargetEnvironment`), [#1810](https://github.com/module-federation/vite/pull/1810) (dead branches, type check in CI), [#1812](https://github.com/module-federation/vite/pull/1812) (ESM-only shares, 2.8), [#1798](https://github.com/module-federation/vite/pull/1798) and [#1806](https://github.com/module-federation/vite/pull/1806) (integration tests), [#1799](https://github.com/module-federation/vite/pull/1799) (crash while types are generated), [#1800](https://github.com/module-federation/vite/pull/1800) (one plugin per purpose instead of a large `src/index.ts`), [#1801](https://github.com/module-federation/vite/pull/1801) (failed builds stall), [#1802](https://github.com/module-federation/vite/pull/1802) (stale server-rendered output of a remote).

## Next steps

1. **Merge #1841, then finish #1820.**
2. **Merge #1842 to #1846, then #1847.** Rebase #1820 after #1843 and #1846, and #1847 after #1846.
3. **Decide about the late share bug** (below, "Still open").
4. **After that:** the remaining gaps in the description of #1820, then the structural work in section 3, starting with 3.2 or 3.3.

## Real frameworks, Vite 8.5 beta and hot updates (2027-01-01)

- **Frameworks in normal dev,** tried with SvelteKit 3.7.1 and Nuxt 4.7.1, each with a real remote. With #1842, #1843 and #1846, components of a remote render on the server and are interactive in the browser, imported statically or with `import()`.
- **Frameworks with the flag:** neither works with `experimental.bundledDev` yet, also without this plugin.
- **Still open, late share bug on `main`:** in dev, a shared singleton is empty while its consumer evaluates, if the page first needs it after the host has started and the dev server didn't know it before. In SvelteKit with `svelte/` shared, the first page load after a server start fails with `$.state is not a function`; a reload fixes it. Listing `svelte/internal/client` explicitly doesn't help. Cause: the wrapper loads the local copy in the background (`__mfTrackPendingShareLoad`), and nothing waits for it after the start. Awaiting it in the wrapper fixes SvelteKit, but it needs top-level `await`, which `main` removed on purpose because of deadlocks (#638), and four unit tests forbid it. Alternative to try: let the server generate the wrapper with a static local fallback (`serveLocalFallback`) when the share map was already served without that share. `late-share-browser.test.ts.txt` is a failing test.
- **The official Nuxt module** (`@module-federation/nuxt` 0.2.0) adds this plugin after Nuxt's own `vue` resolver, so each page logs `Failed to bridge external shared module "vue"`. The fix belongs there: `addVitePlugin(…, { prepend: true })`.
- **Local remotes in bundled dev** are feasible: bundle the host, keep the local remotes unbundled. The local branch `wip/bundled-local-remotes` (not pushed) passed 15 of 22 tests. Make it a PR of its own after #1820.
- **Vite 8.5.0-beta.0:** all tests pass, but it closes none of the gaps of #1820. New hooks that could help:
  - `renderBundle` runs when all chunks exist and before their hashes are computed. The plugin edits chunks in `generateBundle`, after hashing, which caused the bug of #1845. Needs Vite 8.5, so the current code has to stay for older versions.
  - `renderBuiltUrl` as a plugin hook lets other plugins rewrite asset URLs. `pluginAddEntry.ts` only reads the config option `experimental.renderBuiltUrl`, so it would miss those. Vite 8.5 exports `renderBuiltUrlForHtml()` for this.
- **Hot updates:** the socket options of `server.ws` and `server.hmr` are both read correctly. `server.hmr: false` in a remote doesn't switch off an explicit `dev.remoteHmr`.

## Test coverage of #1820 (2027-01-01)

- **E2e tests on a Mac without Playwright's own browser:** every spec fails with `Executable doesn't exist`. Run them with a temporary config that spreads the real one and sets `use.channel: 'chrome'`, as the integration tests do. The two e2e configs share ports, so run them one after the other.
- **Lines:** with the flag on, integration tests run 176 of the 181 lines that #1820 changes. Not run: the `chunkImportMap` warning in `pluginBundledDev.ts`, two lines in `pluginProxySharedModule_preBuild.ts`, and two in `pluginMFManifest.ts` that run without the flag.
- **Ordinary setups run in every mode.** Nine cases that only ran in bundled dev moved to `dev-remote-setups-browser`, `tree-shaken-share-browser`, `host-provides-all-shared` and `share-dependents-browser`. `bundled-dev.test.ts` is unchanged from `main`. Without the flag, every existing test checks the same as on `main`. Tests only for bundled dev cover a mix of bundled and unbundled apps, edits, broken builds, several pages and the number of requests.
- **Integration tests run about 88.7% of all lines.** The largest blocks they miss are error fallbacks (`collectFromRegex`, temporary files in `ssrEntryLoader.ts`), code for Vite 5 to 7 (`esbuildOptions`, `manualChunks`) and `nativeEntryScan.ts`, which is tested in a child process that coverage doesn't see.
- **Maybe dead code on `main`, not proven:** the `proxyPreBuildShared:resolve-prebuild` part that handles `PREBUILD_TAG` in `pluginProxySharedModule_preBuild.ts` never ran in the integration tests, with or without the flag.
- **Not investigated:** the module of a shared singleton can be evaluated up to three times in builds and in bundled dev, although all apps use one instance.

## Found on 2027-01-01

- **Bug on `main`, normal dev, fixed by #1841:** if a host had rendered a production remote and its dev server restarted, the next dynamic import of that remote failed with "Vite module runner has been closed". Cause: the `ssrEntryLoader` runs inside Vite's module runner, so the remote's saved files and their own `import()` calls belonged to that runner. The federation runtime keeps loaded remotes, and with them the closed runner. Now Node imports these files. `ssr-restart.mjs` shows the bug.
- **When you compare builds of the plugin, swap the whole `lib/` folder.** The loader always comes from the worktree's own `lib/`, whatever `LIB` says.
- **CSS files in bundled dev are Vite's job.** Vite plans them: "Emit CSS as real CSS files, with CSS HMR on them" in rolldown/rolldown#10022, and Phase 3 of vitejs/vite discussion 22746. Neither says what plugins should do, so Gustav decided to leave the gap and not work around it.
- **A bundled server keeps the code of an unbundled one (#1820).** The parse barrier is one object per plugin, and the client and server of a dev server are bundled at the same time. Running both through it broke remotes that bundle their server, and made a host hang that only bundles its server.
- **Two Vite problems with servers that Vite bundles in dev.** The second one doesn't block this plugin, because `importFile()` works around it.
  - **Nested dynamic import, a bug, reported as vitejs/vite#24679.** With lazy compilation off, a chunk that is imported statically and imports another chunk dynamically fails with "Cannot find module 'page-….js'". Cause: `dynamicRequest` in Vite's `module-runner/runner.ts` resolves against `url`, which is only the specifier (`./router-….js`) for such a chunk. Using `mod.url` fixes it. Reproduction: https://github.com/gu-stav/vite-bundled-ssr-nested-import.
  - **Files outside the bundle, probably a known limit.** `import()` of a `file://` URL fails with "was not bundled". Vite's design notes list a similar limit, and the draft vitejs/vite#23323 (native module runner) should lift it. `importFile()` works around it. Reproduction: https://github.com/gu-stav/vite-bundled-ssr-external-file.
- **Opt-outs are in the tests now**, each with a comment that says why. `vitest.config.ts` has no list any more.

## Found on 2026-12-31

- **Vite bundles scripts inside `<template>` tags**, in builds and in bundled dev, also without this plugin. A script that doesn't exist fails the build, so `html-markup-dev-browser` is opted out.
- **CommonJS packages in `ssr.noExternal` fail in dev** with `exports is not defined`, with and without the flag. Only builds convert them, so `ssr-loader-strategies` is opted out.
- **Vite doesn't watch the project root in bundled dev**, so `dev.remoteHmr`, type generation and server rendering missed edits. #1820 adds the root to the watcher.
- **Vite only refreshes stale output for page requests.** Rolldown marks the output stale within about 45 ms of an edit. #1820 refreshes it when a host requests the remote entry.
- **Vite regression, not reported yet:** since 8.2.0 (vitejs/vite#22979), dev returns the whole `module.exports` as the default import of a CommonJS package with `__esModule`, if the importer is a virtual module whose id starts with `\0`. Builds and 8.1.5 return `exports.default`. Reproduction: https://github.com/gu-stav/vite-virtual-module-cjs-interop. Vite doesn't accept issues written by an LLM, so Gustav has to write it.
- **Vitest's bundled mode** can't be judged yet: the newest beta (5.2.0-beta.3) is older than that feature.
- **Untested switches:** I undid 47 switches of #1820 one by one. Most of those that no test notices only keep parity with a build, such as `pluginEntryScan`, `pluginUntangleShareChunks` and `pluginSsrRuntimeInit`.

- **Flaky unit test:** "warns when a slow moduleParsed hook looks like a failure" in `pluginModuleParseEnd.test.ts` failed once under heavy load and passed in every later run. It depends on a real 700 ms delay.
- **Flaky test:** `ssr-dev-remote-edit.test.ts` can fail under load with "render 1" instead of "render 2". Only seen on macOS: the watcher reports files that the test has just created as changed, so the remote announces an edit. #1837 doesn't fix this.
- **Flaky test, fixed by #1837:** `react-host-refresh-browser.test.ts`. The test helper emptied a file before it wrote the content. Vite read the empty file, and its watcher dropped the second change within 50 ms.
- **Flaky test, fixed by #1822:** `local-remotes.test.ts` failed with an unhandled "Failed to write to output file … deps_temp" error. Runs that started before #1822 was merged can still show it.
- **One place to select the project:** moving `selectProject()` into the first `config` hook breaks 23 unit tests in `src/__tests__/index.test.ts`, because they run single `config` hooks.

## 1. What the branch does

The plugin used to decide most things by command (`build` or `serve`). The branch decides by Vite's own `isBundled`, so bundled dev runs the production pipeline, plus a small dev adapter.

Three commits, plus one for this folder:

| Commit                                                                      | Content                                                                                                                            |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `refactor: describe the target environment of generated code in one object` | #1809. Generated code takes a `TargetEnvironment` with `isBundled`, the export conditions and the extensions                       |
| `feat: run production's federation pipeline in bundled dev`                 | Plugins ask whether Vite bundles, not whether it builds. 35 files, 40 lines more. `pluginAddEntry.ts` alone gets 130 lines shorter |
| `test: run the browser tests in bundled dev too`                            | The `bundled-dev` test project, its helpers and new tests. Updates `plugin-react` in one example (section 4)                       |

The rebase dropped the branch's own split of `src/index.ts`, its fix for stalled builds and its six integration tests, because `main` has all of them now.

Start reading here:

- `src/utils/bundling.ts`: the whole gating. A plugin spreads one of three objects:
  - `bundledOnly`: builds, and dev when any environment is bundled.
  - `unbundledDevOnly`: a normal dev server.
  - `bundledDevOnly`: the flag is on.
- `src/plugins/pluginBundledDev.ts`: the only code specific to bundled dev. It:
  - turns off Rolldown's lazy compilation;
  - gives each remote its own dev runtime global;
  - imports Vite's bundled dev client into every chunk that uses the runtime;
  - serves an up-to-date `remoteEntry.js` and manifest, or status 500 when the build is broken.
- `src/virtualModules/targetEnvironment.ts`: describes the environment that code is generated for, so a bundled client and an unbundled server can share one plugin instance. Generators only read the result. `isBundled` comes from Vite here, and from the command on `main`.

### Evidence that nothing changes without the flag

All with Vite 8.4.6, after the rebase:

| Check, `main` against the branch                               | Result                |
| -------------------------------------------------------------- | --------------------- |
| Production output, 10 fixtures, client and SSR                 | Byte-identical        |
| Every response of a normal dev server, 9 setups, 167 responses | Byte-identical        |
| Unit tests                                                     | 2,374 pass, 1 skipped |
| Integration tests                                              | 565 pass, 1 skipped   |
| Bundled dev tests                                              | 129 pass, 3 skipped   |

Vite 5 to 7 were not run after the rebase. Before it, their output was byte-identical as well. The CI of a PR runs them.

## 2. Bugs that can be fixed on `main` today

2.1, 2.2 and 2.7 are fixed on `main` and were removed from this list.

### 2.3 Integration tests fail on macOS with Vite 5 to 7

- **Symptom:** "fileName ... must be strings that are neither absolute nor relative paths", or "Failed to load url /entry.js".
- **Likely cause:** `tmpdir()` returns `/var/...`, a symlink to `/private/var/...`, and older Vite mixes the two.
- **Files:** `host-provided-share-extensionless-exports-target.test.ts:63`, `host-provides-all-shared.test.ts:44`, `share-provider-preload-browser.test.ts:62`.
- **Suggested fix, not tried:** wrap `mkdtemp` in `realpath`, as `ssr-workspace-conditional-exports.test.ts` does. Or use `createWorkspace()` from the helpers.

### 2.4 Bundled dev bugs on `main`, fixed on the branch

Only projects that set `experimental.bundledDev` are affected. Of the branch's 132 bundled dev tests, `main` passes 60, fails 69 and skips 3; the branch passes all 129.

| Bug on `main`                                                                                             | Cause                                                             |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Hosts keep getting old code after a remote is edited                                                      | Vite refreshes its output only for HTML requests                  |
| With a broken build, `remoteEntry.js` returns 200 instead of an error                                     | Vite's fallback page, or the old output                           |
| A remote fails with no `index.html`, no script, a script with a relative path, or an entry in a directory | A separate dev-only remote entry was built around the HTML script |
| Shares that only deep imports reach are missing                                                           | Share discovery ran only for the `build` command                  |
| Fast Refresh does nothing when the host has no React (`remoteHmr: true`)                                  | The bundled React adapter never installed the refresh runtime     |
| A `hostProvidesAllShared` host fails with "Failed to resolve module specifier"                            | The import map was not written for bundled dev                    |
| Several federation instances on one page do not start                                                     | Not isolated; fixed by running the production pipeline            |

Disabled runtime capabilities (`disableShared` and similar) of one remote also switched them off for the others on the page. #1807 fixed that for normal dev, the branch for bundled dev.

These fixes depend on #1809. Shipping the branch is easier than porting them one by one.

### 2.5 Parallel builds in one process break each other. Fixed by #1823.

- **Symptom:** two projects that build on their own fail when they build at the same time in one Node process: `"onlyA" is not exported by "...__loadShare__lib..."`. Project A gets the exports of project B's copy of the shared package.
- **Who is affected:** scripts that run `Promise.all([build(a), build(b)])` with different roots. The same state is also shared by several dev servers in one process: a remote then lists the shares of the host that started last. With a share that only a dependency installs, the page stays blank.
- **Reproduce:** `parallel-builds.mjs`, or as a test `known-bug-tests.patch`. Both still fail on `main` at `2aacb00` and on the branch.
- **Cause:** the project root and the export conditions belong to the whole process. The `config` hook sets them, so the last build wins.
- **Fix:** `src/utils/containerScope.ts` (#1793) already keeps both apart for local remotes, but every other instance shares one `processScope`. Give each federation instance its own scope, see 3.1.

### 2.6 `remoteHmr: 'full-reload'` stops working when the port of the remote is taken. Fixed by #1844.

- **Symptom:** Vite starts the remote on the next free port. Edits to the remote then never reload the host. The host logs `Remote HMR socket error`.
- **Reproduce:** `remote-hmr-taken-port.test.ts` in `known-bug-tests.patch`. It still fails.
- **Cause:** `getRemoteHmrWsUrl` (`hmr/fullReload.ts:39`) reads the configured port, and `setupRemoteMetadataEndpoint` builds the URL once, before the server listens.
- **Fix:** build the URL when `/__mf_hmr` is requested, from the address the server listens on. `getLocalFallbackOrigin` also reads the configured port; check it in the same PR.

### 2.8 Shared packages that `require()` cannot resolve. Fixed by #1812.

- **Symptom:** a package with only an `import` condition or a `module` field blanks the page in dev when it uses CommonJS. If a parent folder has another version, that version is loaded, in builds too.
- **Cause:** the plugin asked `require.resolve` whether Vite can import a share.
- **Checked nearby and fine:** server rendering, and `hostProvidesAllShared`.

### Smaller observations on `main`

- Vite warns that `lib/index.js` uses `__filename`, which the future `configLoader: 'native'` does not support.
- With Vite 5 to 7, a `runtimePlugins` path such as `./plugin.js` is resolved from the working directory instead of the Vite root. It only matters when Vite is started from another directory.
- With Vite 7, `local-remotes.test.ts` reported an unhandled esbuild error in 3 of about 95 runs under load with #1800, and in none on `main`. Vite 7 deletes its optimizer folder when a server closes. It did not appear in 150 sequential starts on either build.

### 2.9 `require()` of a shared function returns an object in builds (Vite 8)

`require('kit')()` in a CommonJS dependency fails in builds when `kit` is shared and `module.exports` is a function. `main` does this on purpose since #1143. #1813 fixes it in dev for packages that only have a CommonJS version. For packages with an ESM and a CommonJS version, dev now behaves like the build. Not fixed, no test.

### Checked and not bugs

- The scanner that reads the exports of shared packages agrees with Vite's own parser. See "Not worth doing" in section 3.

- jsdom tests with the plugin work in the released Vitest 5.1.2. An earlier report was about an unreleased build.
- A manifest with `base: '/app/'` fails in production too. Set `publicPath: 'auto'`.
- React version mismatches appeared only with the fake React packages of the fixtures.

## 3. Structural improvements

Done: the split of `src/index.ts` (#1800, with a file header that states the purpose of each plugin). On the branch: one set of gating objects, no separate chunking or remote entry for bundled dev, and one manifest generator for builds and bundled dev.

Still open, most useful first. Everything below except 3.6 also applies to `main`. **Line numbers in this section and in the list of broken conditions in section 6 are from before the rebase.** Search for the names.

### 3.1 State of a federation instance. Mostly done in #1823.

- **Done:** every `federation()` call has its own project root and export conditions (`bindPluginsToScope()`), and `createInstanceState()` replaces 18 hand-written `WeakMap` lookups.
- **Why not one context object:** state stays next to the code that uses it, and no signature or existing test had to change. Passing a context through every function would have touched most of `src`.
- **Callbacks outside of hooks:** a callback that Vite or a bundler calls later, such as a dev server middleware, needs `bindContainerScope()` if it looks up packages. Without it, the lookup uses the working directory.
- **Left:** `localSourcePackages` in `packageUtils.ts` still belongs to the whole process, and an instance still has two ids (`getLocalOwnerKey` and `getFederationScopeKey`).

### 3.2 Move browser code out of template strings

- **Today:** 2,383 of the 3,237 lines of `virtualRemoteEntry.ts` (74%) are browser code inside template strings. TypeScript, the formatter and coverage do not see them. The unit tests check them mostly by comparing text: 349 `toContain` or `toMatch` calls for this file alone.
- Only 75 of the 1,217 lines in the main template of `generateRemoteEntry` contain an interpolation.
- **Proposal:** a real module that exports `createRemoteEntry(config)`. The generated entry then only holds the imports and a config literal. `ssrEntryLoader.ts` already ships as a real module in this way.
- **Care:** the output must not grow, and `isBundled` branches must still be removed from builds. Compare with `production-output.mjs`, and start with one self-contained part such as `generateRuntimeSharedCacheSeedCode` (line 1018).

### 3.3 Decide the share wrapper once. Patch is ready.

- **Today:** `writeLoadShareModule` (`virtualShared_preBuild.ts:2372`) is the most complex function (cyclomatic complexity 111, 399 lines). It computes overlapping booleans, has two identical branches, and derives the same decision again three times below.
- **Patch:** `share-wrapper.patch` replaces this with one value, `lazy`, `entry-lazy`, `eager` or `static`. It removes 26 lines net and applies to the branch. On `main` it needs #1809 first.
- **Checked:** it still applies after the rebase, and types and all unit tests pass. Before the rebase, 235 related integration tests passed. The generated code is the same for 3,580 of 3,584 combinations of options.
- **The other 4** are a host's `react-dom/client` in a build. `main` counts a local import that it never writes, and so inlines the cache helpers instead of importing them. In a real React 19 build the patch saves 0 to 20 bytes, and the page still works.
- **Next step:** split the function by wrapper kind, and pass an object to `generateLazyWorkspaceSingletonExports`, which has 10 parameters.

### 3.4 Framework adapters

- **Today:** 57 lines of `pluginAddEntry.ts` mention a framework. The check for Vinext or Astro exists twice (`pluginProxySharedModule_preBuild.ts:864`, `virtualRemoteEntry.ts:130`). The `transform` hook has a complexity of 81.
- `pluginAddEntry.ts` also returns two plugins that are both named `add-entry`.
- **Proposal:** give the two plugins their own names and files. Move Vinext, Nuxt, SvelteKit, TanStack Start and React Router into adapters with a shared interface, like `src/plugins/hmr/`: "is this the client entry" and "how to start host init".
- **First:** add tests with the real frameworks (section 6). The current tests only imitate their module ids.

### 3.5 Small cleanups, each a separate PR

- **`PromiseStore` does nothing.** Its only use (`pluginProxySharedModule_preBuild.ts:1223`) stores a value and reads it on the next line. Resolve `result` directly and delete the class.
- **Options without effect:** `library`, `runtime` and `ignoreOrigin` are accepted, but nothing reads them. `virtualModuleDir` only excludes a directory from remote HMR. Deprecate them, or warn as `hostProvidesAllShared` does.
- **One list of federation module ids.** Five places keep their own: `index.ts:165`, `pluginAddEntry.ts:945`, `pluginFederationChunks.ts:70`, `pluginNormalizeEntryChunks.ts:20` and `sharedOptimizer.ts:25`.
- **Vite version:** five files parse it themselves. `getSsrCapabilities` can do it.
- **Import cycles:** six. Three are between `pluginDevRemoteHmr.ts` and `hmr/`; moving the shared types and `shouldIgnoreFile` to their own file ends them.
- **`explicitSharedKeys`** (`normalizeModuleFederationOptions.ts:844`) is a global only because `normalizeShared` does not return it.
- **Rollup and Rolldown** are mixed in `applyFederationChunking` (`pluginFederationChunks.ts:242`).
- **Two conditions are redundant:** `!provideExternalRuntime` (`pluginAddEntry.ts:751`), because that option always adds a runtime plugin, which the next condition already checks; and `!disableAssetsAnalyze` (`pluginMFManifest.ts:444`), because the result is only used when it is true.

### 3.6 Only after the branch is merged

- Merge the `load` hooks of `pluginVirtualModules.ts` and `pluginEsmShims.ts`. Which one answers depends only on `isBundled`.
- Keep the resolved config in the context from 3.1. 18 plugin files keep their own `command`, `root` or `viteConfig`.

### Not worth doing now: type-aware lint rules

oxlint's `no-unnecessary-condition` and `no-useless-default-assignment` gave 206 reports. About 100 are optional chains on the Vite config that older Vite versions need, and some are wrong, for example for flags set in callbacks. #1810 uses the useful ones. No rule finds a parameter that has the same value at every call; a one-off script did.

### Not worth doing now: replacing the export scanner

About 700 lines find the exports of shared packages by hand, and about 15 PRs fixed them. Vite 8 has a parser for this (`parseSync`), so replacing them looked obvious. The measurement says otherwise:

- On 11,919 ES modules from `node_modules`, the scanner and the parser disagree on 2, and neither case is likely to matter.
- The scanner is not slower: 2.9 s against 3.9 s.
- Vite 5 to 7 have no such parser, so the scanner would have to stay next to it.

Do it when Vite 7 support ends. Most of these files are published JavaScript. The past bugs were often in TypeScript and JSX sources of workspace packages, which this sample hardly covers.

## 4. What bundled dev still needs

Remaining differences from production:

| Gap                             | Detail                                                                                                                                    | Where to fix                        |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| No CSS files                    | Vite injects styles with JavaScript. The manifest lists no CSS, and `cssInjection: 'manual'` has no effect (documented as build only)     | Mostly Vite                         |
| Asset URLs                      | Vite ignores `base: './'` in dev, so `?url` assets point at the host. Set `server.origin`                                                 | Vite, or a rewrite in the plugin    |
| `hostProvidesAllShared` remotes | Only builds emit them; a remote's dev server has no manifest in any dev mode. Try `bundledOnly` on `pluginHostProvidesAllSharedRemote.ts` | Plugin                              |
| Manifest content                | 15 lines differ from production in a test app (68 in normal dev): the SSR entry, extra entry chunks, no CSS                               | Small                               |
| More requests                   | 5 to 6 more than production per page (section 5)                                                                                          | Vite's dev client and runtime files |
| Local remotes                   | `experiments.localRemotes` is new on `main` and documented as unsupported with the flag. The configured entries are used                  | Plugin                              |
| `build.chunkImportMap`          | Vite switches it off in bundled dev                                                                                                       | None needed                         |

Bundled SSR (`environments.ssr.isBundled`, not set by the flag) is fixed by #1840. All 20 combinations of hosts and remotes load one copy of a singleton, and with #1820 edits arrive in all 12 that I tried. With #1840 alone, edits in a remote with a bundled client do not reach the server of the host. What remains: a statically imported remote is `undefined` in the first render of a bundled server, as in production builds.

Before a PR:

1. **Remove this folder** by dropping its commit.
2. **Vitest's own bundled mode** (vitest-dev/vitest#11740): not tested since the first investigation, when the plugin failed in it. The plugin is off under test runners unless `MFE_VITE_NO_TEST_ENV_CHECK=true`.

**No version check, decided by the maintainer on 2026-12-30.** What that leaves, both only with the flag on:

- **Vite 8.0 to 8.3** have the flag but not `prepareOutputForPageLoad()`, so `remoteEntry.js` and the manifest of a remote return 500. Name the needed version, 8.4, in the changelog.
- **Vite 5 to 7** do not have the flag. If someone sets it anyway, the plugin still takes its bundled path. Found by reading the code, not tested.

### Vite and Rolldown problems

None were reported by us. A short search of Vite's issues found nothing matching except #22968.

| Problem                                                                                                        | Effect                                                                                    | On the branch                                          |
| -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Bundled dev refreshes stale output only for HTML requests, and answers a missing file with HTML and status 200 | Hosts load old code, or parse HTML as JavaScript                                          | Worked around, with a comment in `pluginBundledDev.ts` |
| `server.transformRequest` runs `buildStart` a second time (vitejs/vite#22968, open)                            | Resets the plugin's state                                                                 | The warmup only runs in normal dev                     |
| `bundledDevClient.mjs:916` calls `ws.send` before a socket exists                                              | With console forwarding on and no websocket connection, every log throws "reading 'send'" | Tests set `server.forwardConsole: false`               |
| The dev runtime is one page-wide global, defined only by the script in Vite's HTML                             | Two bundled apps on one page collide, and a remote has no runtime                         | Renamed per remote, and imported in each chunk         |
| Rolldown calls no hook when a module fails to load                                                             | Plugins that wait for modules hang                                                        | Solved on `main` by #1795 and #1801                    |
| `@vitejs/plugin-react` 6.0.2 with a `base`: "Could not resolve '/remote/@react-refresh'"                       | The bundle fails, also without this plugin                                                | Fixed in 6.4.0. The example that the tests use has it  |

- **Vite 8, not reported:** `isFilePathESM()` treats ids that start with `\0` as ES module files in dev, but not in builds. The default import of a package compiled from ESM is then the whole `module.exports`. Worked around with a comment in `virtualShared_preBuild.ts` (#1813).

## 5. Performance

Remote with 800 modules, host with a static import, Chrome, Apple silicon laptop. Median of 4 runs, alternating between the variants. Script: `dev-performance.mjs`.

|                             | Normal dev, `main` | Normal dev, branch | Bundled, `main` | Bundled, branch |
| --------------------------- | ------------------ | ------------------ | --------------- | --------------- |
| Start of the remote         | 109 ms             | 110 ms             | 190 ms          | 214 ms          |
| Start of the host           | 19 ms              | 25 ms              | 36 ms           | 64 ms           |
| First page load             | 345 ms             | 354 ms             | 70 ms           | 53 ms           |
| Second page load            | 187 ms             | 214 ms             | 49 ms           | 45 ms           |
| Requests                    | 817                | 817                | 15              | 15              |
| Edit visible after a reload | 294 ms             | 308 ms             | never           | 141 ms          |

- **Flag on, compared with off (branch):** first load 85% faster, 98% fewer requests, edits visible 54% sooner. The remote starts in about twice the time.
- **Normal dev:** the differences between `main` and the branch are within the noise of 4 runs. The served files are identical.
- **Plugin size:** `lib/index.js` grows by 0.2%.

These modules are tiny. An earlier measurement of `main` on the same day showed slower absolute times (first load 2.2 to 4.6 s in normal dev, 0.3 s bundled), so compare ratios, not milliseconds.

Requests and round trips per page load:

| Case                    | Production         | Bundled dev        |
| ----------------------- | ------------------ | ------------------ |
| Remote without shares   | 9 to 10 in 3 to 6  | 15 to 16 in 6 to 8 |
| Host has newer shares   | 15 to 17 in 4 to 7 | 20 to 22 in 7 to 9 |
| Remote has newer shares | 15 to 16 in 4 to 7 | 20 to 21 in 7 to 9 |

## 6. Tests

### How it works

`vitest.config.ts` now has three projects, like Vite's own repository:

| Project       | Runs                                                                  | Script                                                                         |
| ------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `unit`        | `src/**/*.test.ts`                                                    | `pnpm test`                                                                    |
| `integration` | `integration/*.test.ts`                                               | `pnpm test:integration`                                                        |
| `bundled-dev` | `integration/*-browser.test.ts` again, with the flag on (Vite 8 only) | `pnpm test:integration`, or only this one: `pnpm test:integration:bundled-dev` |

In `bundled-dev`, the helpers `app()` and `devApp()` both start a bundled dev server. **To add a regression test for both modes**, write a normal `*-browser.test.ts` with `app()` or `devApp()`. For bundled dev alone, name the file `bundled-dev-*-browser.test.ts`. Use `it.skipIf(bundledDev)` for one case that cannot apply, and `excludedFromBundledDev` in the config for a whole file. `builtApp()` always builds.

CI needs no change: `test:integration` runs both projects.

### Added

| Test                                       | Gap it closes                                                                                         | On `main`    |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------- | ------------ |
| `bundled-dev-remote-browser.test.ts` (12)  | See the next table                                                                                    | 7 of 12 fail |
| `bundled-dev-requests-browser.test.ts` (3) | Loads and request counts for 36 combinations of entry, import type, share strategy and share versions | Fails        |
| `ssr-bundled-environment.test.ts` (1)      | Bundled SSR with an unbundled client. The branch broke this at first and no test noticed              | Passes       |
| `bundled-dev` project (132 tests)          | The existing browser tests never ran in bundled dev                                                   | 69 fail      |

Cases of `bundled-dev-remote-browser.test.ts`:

| Case                                                | On `main` |
| --------------------------------------------------- | --------- |
| Remote without an `index.html`                      | Fails     |
| Remote whose page has no scripts                    | Fails     |
| Remote whose script has a relative path             | Fails     |
| Remote with its entry in a directory                | Fails     |
| Remote with a `base`                                | Passes    |
| Remote with a manifest                              | Passes    |
| Unbundled remote in a bundled host                  | Passes    |
| Bundled remote in an unbundled host                 | Passes    |
| Current code after an edit                          | Fails     |
| Status 500 while the build is broken, then recovery | Fails     |
| Share that only a dependency imports                | Passes    |
| `hostProvidesAllShared` host with a built remote    | Fails     |

### Changed

- Two tests of remotes without a `main.js` got an empty one. Their default `index.html` points at it, and a bundle fails on a missing script.
- `bundled-dev.test.ts`, `dev-singleton-react.test.ts` and `dev-version-first-bound-share.test.ts` got the suffix `-browser`, so that they also run in bundled dev.
- The remotes in the "two registered remotes" test have no `index.html` anymore. It pointed at a missing script, which fails in every bundled mode.
- `countCombinations()` moved from `request-combinations-browser.test.ts` to the helpers, and both request tests use it.
- The unit test for lazy compilation now also checks that the plugin is off without the flag.

### Remaining test gaps

Measured with Vite 8.4.6 before the rebase. All suites together ran 95.5% of the lines on the branch, the integration tests alone 81.4% with #1798.

**Missing in CI.** These are cheap:

- `pnpm typecheck` runs only in the pre-commit hook. #1810 adds it to a workflow.
- `pnpm e2e:external` is in no workflow. Its 4 tests pass in 14 s.
- Node 20.19 is supported, but only 22, 24 and 25 are tested. Nothing runs on Windows or macOS.
- The e2e tests only use built apps, never a dev server.
- No check that output without the flag is unchanged. `production-output.mjs` and `dev-output.mjs` do it by hand.

**Missing tests:**

| Area                            | What is missing                                                                                                                                                                                                       |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Several projects in one process | Nothing. This is how 2.5 stayed hidden. Test: `known-bug-tests.patch`                                                                                                                                                 |
| Real frameworks                 | Nuxt, Astro, Vinext, SvelteKit, Nitro, Svelte, Solid and Preact are not installed in any test. `pluginVinext.ts` has 28% coverage                                                                                     |
| SystemJS output                 | `rewriteSystemProxyConsumers` and `collectSystemProxyInfos` (`bundleHelpers.ts:131`) never ran, although a bug fix added them (#685). They only matter for Vite 5 to 7; check there first                             |
| Options                         | No integration test uses `getPublicPath`, `ssrExternals`, `ssrFilename`, `treeShakingDir`, `injectTreeShakingUsedExports`, the two `treeShakingShared*Plugins` options, `experiments.ssrMode` or `moduleParseTimeout` |
| Bundled dev                     | `host-provides-all-shared`, `expose-preload` and `share-provider-preload` do not use the shared helpers. CSS and optimizer tests are excluded                                                                         |
| SSR                             | No test for a bundled client and server together                                                                                                                                                                      |

- Hot updates of Vue components: `hmr/vue.ts` had 17% coverage in integration tests, and `@vitejs/plugin-vue` is not installed.
- `ssrEntryLoader.ts` is loaded from `lib/` in tests, so its integration coverage reads too low, and changes to it need `pnpm build` first.

### Known bugs without a test

`known-bug-tests.patch` has a test for 2.5 and one for 2.6. Both fail until the bugs are fixed, so add each with its fix.

### Broken conditions that no test notices

231 conditions in `src` were broken one at a time, in two random samples. Each was run against the unit tests, and then against every integration and bundled dev test in which it could make a difference.

|                                                | First sample, 9 plugin files | Second sample, all of `src` | Total     |
| ---------------------------------------------- | ---------------------------- | --------------------------- | --------- |
| Broken conditions                              | 81                           | 150                         | 231       |
| Caught by unit tests                           | 56                           | 106                         | 162 (70%) |
| Caught only by integration tests               | 3                            | 7                           | 10        |
| Caught by nothing                              | 22                           | 37                          | 59        |
| Of these, caught by the first version of #1798 | 4                            | 1                           | 5         |

The other 54 do not justify an integration test:

- **No effect on users.** Some conditions are redundant or only guard against malformed input. For seven others a test was written to show a difference, and none appeared: `pluginAddEntry.ts:1215`, `virtualShared_preBuild.ts:101`, `:579` and `:2518`, `pluginVirtualModules.ts:153`, `sharedOptimizer.ts:113`, `virtualRemotes.ts:204`.
- **Only Nuxt, vinext or TanStack Start.** For example `pluginSSRRemoteEntry.ts:348` and `pluginAddEntry.ts:1231`, `:1628`, `:1670`. A test with the real framework covers them, see 3.4.
- **Only Vite 5 to 7.** `pluginVirtualModules.ts:480`, `bundleHelpers.ts:328`, `pluginSSRRemoteEntry.ts:766`. CI runs those versions, but this was not measured: six integration files on Vite 7 did not notice the first one.
- **Rare syntax in the code and HTML scanners.** `codePositionMap.ts:52` and `:286`, `htmlEntryUtils.ts:352`, `importAnalysis.ts:223`, `typeArgumentScanner.ts:32`, `virtualShared_preBuild.ts:958`. A row in an existing unit test table is enough.
- **Judged from the code, not tried.** `pluginVirtualModules.ts:313`, `:329` and `:428`, `virtualRemoteEntry.ts:1043`, `virtualShared_preBuild.ts:2539`, `pluginEarlyInit.ts:330` and `:750`, `pluginAddEntry.ts:1368`. All but the last made a difference inside existing tests, and those tests still passed.

About a third of the unit assertions (1,625 of 4,397) compare text of generated code. They break on harmless changes. With 3.2, they can call the code instead.

## 7. Scripts in this folder

They were run with Vite 8.4.6, the version in the lockfile. Do not run two at the same time, because they use fixed ports. Run them from the root of the repository, after `pnpm install`.

```sh
pnpm build
export LIB=$PWD/lib FIXTURES=$PWD/integration/fixtures

node .claude/bundled-dev-handoff/dev-performance.mjs bundled     # or: unbundled
node --experimental-vm-modules .claude/bundled-dev-handoff/ssr-matrix.mjs
node .claude/bundled-dev-handoff/production-output.mjs > output.json
node .claude/bundled-dev-handoff/dev-output.mjs > dev.json
node .claude/bundled-dev-handoff/parallel-builds.mjs             # see 2.5
git apply .claude/bundled-dev-handoff/share-wrapper.patch        # see 3.3
git apply .claude/bundled-dev-handoff/known-bug-tests.patch      # see 2.5 and 2.6
```

To compare with `main`, build it, copy its `lib` to another folder inside the repository, such as `integration/.tmp`, which git ignores, and run `production-output.mjs` and `dev-output.mjs` again with `LIB` set to that folder.

Use Node 24. With Node 20.10, Rolldown fails on a missing `styleText` export.
