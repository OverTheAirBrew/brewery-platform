import type { FactoryProvider, ModuleMetadata } from '@nestjs/common';
import { PluginRuntime } from './runtime.contract.js';
import type { PluginArtifactSource } from './artifact.source.js';

export const PLUGIN_MARKETPLACE_OPTIONS = Symbol.for(
  '@overtheairbrew/plugin-marketplace/options',
);
export const PLUGIN_ARTIFACT_SOURCES = Symbol.for(
  '@overtheairbrew/plugin-marketplace/artifact-sources',
);

export interface PluginMarketplaceOptions {
  runtime: PluginRuntime;
  startupTimeoutMs?: number;
  maxRestartCount?: number;
  heartbeatIntervalMs?: number;
  workerScriptPath: string;
}

export interface PluginMarketplaceRegistrationOptions extends PluginMarketplaceOptions {
  sources: PluginArtifactSource[];
}

export interface PluginMarketplaceModuleAsyncOptions extends Pick<
  ModuleMetadata,
  'imports'
> {
  inject?: FactoryProvider<PluginMarketplaceOptions>['inject'];
  useFactory: NonNullable<
    FactoryProvider<PluginMarketplaceOptions>['useFactory']
  >;
  sources:
    | PluginArtifactSource[]
    | {
        inject?: FactoryProvider<PluginArtifactSource[]>['inject'];
        useFactory: NonNullable<
          FactoryProvider<PluginArtifactSource[]>['useFactory']
        >;
      };
}
