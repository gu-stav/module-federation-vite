/**
 * Describes the Vite environment that a module is generated for.
 *
 * One `federation()` call can serve several environments, so these values can't be part of its
 * options. They are worked out here, once per hook, and the generators only read the result.
 */
import type { UserConfig } from 'vite';
import { isClientBundled, isGraphBundled } from '../utils/bundling';
import { getSharedExportConditions } from '../utils/sharedExportConditions';
import { isServerContext } from '../utils/remoteConsumerTarget';
import type { MfCommand } from '../utils/ssrCapabilities';
import type { HookContext, ViteConfig } from '../utils/viteTypes';

export interface TargetEnvironment {
  isBundled: boolean;
  exportConditions?: string[];
  resolveExtensions?: string[];
}

/** For hooks that run before Vite has created its environments. */
export function getClientEnvironment(
  config: UserConfig | ViteConfig,
  command: MfCommand
): TargetEnvironment {
  return { isBundled: isClientBundled(config, command) };
}

export function isSsrBuild(config: ViteConfig): boolean {
  return config.command === 'build' && Boolean(config.build?.ssr);
}

export function getTargetEnvironment(
  config: ViteConfig,
  context: HookContext,
  { ssr = false }: { ssr?: boolean } = {}
) {
  const environmentConfig = context.environment?.config;
  return {
    isBundled: isGraphBundled(context, config.command),
    exportConditions: getSharedExportConditions({
      environmentConditions: environmentConfig?.resolve?.conditions,
      isProduction: environmentConfig?.isProduction ?? config.isProduction,
      isSsr: isServerContext(context, ssr || isSsrBuild(config)),
      rootConditions: config.resolve?.conditions,
      ssrConditions: config.ssr?.resolve?.conditions,
      ssrTarget: config.ssr?.target,
    }),
    resolveExtensions: environmentConfig?.resolve?.extensions,
  } satisfies TargetEnvironment;
}
