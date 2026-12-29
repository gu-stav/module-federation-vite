import type { UserConfig } from 'vite';
import type { MfCommand } from './ssrCapabilities';
import type { DevServer, HookContext, ViteConfig, VitePlugin } from './viteTypes';

export const BUNDLED_DEV_CLIENT = 'bundledDevClient.mjs';

type BundlingConfig = Pick<UserConfig, 'environments' | 'experimental'> | ViteConfig;

export function isClientBundled(config: BundlingConfig, command: MfCommand): boolean {
  return (
    config.environments?.client?.isBundled ??
    (command === 'build' || Boolean(config.experimental?.bundledDev))
  );
}

function isAnyEnvironmentBundled(config: BundlingConfig, command: MfCommand): boolean {
  const environments = Object.values(config.environments ?? {});
  return isClientBundled(config, command) || environments.some(({ isBundled }) => isBundled);
}

export function isGraphBundled(ctx: HookContext | null | undefined, command: MfCommand): boolean {
  return ctx?.environment?.config?.isBundled ?? command === 'build';
}

export const bundledOnly = {
  apply: (config, { command }) => isAnyEnvironmentBundled(config, command),
  applyToEnvironment: ({ config }) => config.isBundled ?? config.command === 'build',
} satisfies Pick<VitePlugin, 'apply' | 'applyToEnvironment'>;

export const unbundledDevOnly = {
  apply: (config, { command }) => !isClientBundled(config, command),
} satisfies Pick<VitePlugin, 'apply'>;

export const bundledDevOnly = {
  apply: (config, { command }) => command === 'serve' && isClientBundled(config, command),
  applyToEnvironment: ({ name }) => name === 'client',
} satisfies Pick<VitePlugin, 'apply' | 'applyToEnvironment'>;

interface BundledDev {
  lastBuildError: Error | null;
  waitForInitialBuildFinish(): Promise<void>;
  prepareOutputForPageLoad(): Promise<boolean>;
}

export function getBundledDev(
  server: Pick<DevServer, 'environments'>,
  environment = 'client'
): BundledDev {
  const { bundledDev } = server.environments![environment] as unknown as { bundledDev: BundledDev };
  return bundledDev;
}
