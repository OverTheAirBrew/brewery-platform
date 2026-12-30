import { DynamicModule, Provider } from '@nestjs/common';
import {
  PLUGIN_ARTIFACT_SOURCES,
  PLUGIN_MARKETPLACE_OPTIONS,
} from './options.js';
import type {
  PluginMarketplaceModuleAsyncOptions,
  PluginMarketplaceOptions,
  PluginMarketplaceRegistrationOptions,
} from './options.js';
import { PluginMarketplaceService } from './service.js';
import { PluginRuntimeRegistry } from './runtime.registry.js';
import { PLUGIN_RUNTIME } from './runtime.contract.js';
import { PluginArtifactService } from './artifact.service.js';

export class PluginMarketplaceModule {
  static register(
    options: PluginMarketplaceRegistrationOptions,
  ): DynamicModule {
    const { sources, ...marketplaceOptions } = options;
    return {
      module: PluginMarketplaceModule,
      providers: [
        this.runtimeProvider(),
        PluginRuntimeRegistry,
        {
          provide: PLUGIN_MARKETPLACE_OPTIONS,
          useValue: marketplaceOptions,
        },
        {
          provide: PLUGIN_ARTIFACT_SOURCES,
          useValue: sources,
        },
        PluginMarketplaceService,
        PluginArtifactService,
      ],
      exports: [
        PluginMarketplaceService,
        PluginRuntimeRegistry,
        PLUGIN_RUNTIME,
        PluginArtifactService,
        PLUGIN_ARTIFACT_SOURCES,
      ],
    };
  }

  static registerAsync(
    options: PluginMarketplaceModuleAsyncOptions,
  ): DynamicModule {
    return {
      module: PluginMarketplaceModule,
      imports: options.imports,
      providers: [
        this.runtimeProvider(),
        PluginRuntimeRegistry,
        {
          provide: PLUGIN_MARKETPLACE_OPTIONS,
          useFactory: options.useFactory,
          inject: options.inject ?? [],
        },
        Array.isArray(options.sources)
          ? {
              provide: PLUGIN_ARTIFACT_SOURCES,
              useValue: options.sources,
            }
          : {
              provide: PLUGIN_ARTIFACT_SOURCES,
              useFactory: options.sources.useFactory,
              inject: options.sources.inject ?? [],
            },
        PluginMarketplaceService,
        PluginArtifactService,
      ],
      exports: [
        PluginMarketplaceService,
        PluginRuntimeRegistry,
        PLUGIN_RUNTIME,
        PluginArtifactService,
        PLUGIN_ARTIFACT_SOURCES,
      ],
    };
  }

  private static runtimeProvider(): Provider {
    return {
      provide: PLUGIN_RUNTIME,
      useFactory: (options: PluginMarketplaceOptions) => options.runtime,
      inject: [PLUGIN_MARKETPLACE_OPTIONS],
    };
  }
}
