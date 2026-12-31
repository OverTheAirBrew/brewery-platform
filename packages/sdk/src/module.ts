import { DynamicModule, Module } from '@nestjs/common';
import { assertPluginManifest } from './define-plugin.js';
import { PluginManifest } from './types.js';

export const PluginManifestCollection = Symbol.for(
  '@overtheairbrew/sdk/plugin-manifests',
);

export interface PluginSdkModuleOptions {
  manifests?: readonly PluginManifest[];
}

@Module({})
export class PluginSdkModule {
  static register(options: PluginSdkModuleOptions = {}): DynamicModule {
    const manifests = options.manifests ?? [];

    for (const manifest of manifests) {
      assertPluginManifest(manifest);
    }

    return {
      global: true,
      module: PluginSdkModule,
      providers: [
        {
          provide: PluginManifestCollection,
          useValue: Object.freeze([...manifests]),
        },
      ],
      exports: [PluginManifestCollection],
    };
  }
}
