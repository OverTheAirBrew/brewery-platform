import { describe, expect, it, vi } from 'vitest';
import { PluginMarketplaceModule } from './module.js';
import { PLUGIN_MARKETPLACE_OPTIONS } from './options.js';
import { PLUGIN_RUNTIME } from './runtime.contract.js';
import { PluginMarketplaceService } from './service.js';
import { PluginRuntimeRegistry } from './runtime.registry.js';
import { PLUGIN_ARTIFACT_SOURCES } from './options.js';

describe('PluginMarketplaceModule', () => {
  it('register wires providers and exports', () => {
    const runtime = {
      start: vi.fn(),
      stop: vi.fn(),
      inspect: vi.fn(),
    };

    const module = PluginMarketplaceModule.register({
      runtime,
      workerScriptPath: '/tmp/plugin-worker.js',
      sources: [],
    });

    expect(module.providers).toContainEqual(PluginRuntimeRegistry);
    expect(module.providers).toContainEqual(PluginMarketplaceService);
    expect(module.providers).toContainEqual({
      provide: PLUGIN_MARKETPLACE_OPTIONS,
      useValue: {
        runtime,
        workerScriptPath: '/tmp/plugin-worker.js',
      },
    });
    expect(module.exports).toContain(PLUGIN_RUNTIME);
    expect(module.exports).toContain(PLUGIN_ARTIFACT_SOURCES);
  });

  it('registerAsync exposes async option factory', () => {
    const useFactory = vi.fn(async () => ({
      runtime: {
        start: vi.fn(),
        stop: vi.fn(),
        inspect: vi.fn(),
      },
      workerScriptPath: '/tmp/plugin-worker.js',
    }));

    const module = PluginMarketplaceModule.registerAsync({
      imports: ['test-import' as never],
      inject: ['dep-token'],
      useFactory,
      sources: [],
    });

    expect(module.imports).toEqual(['test-import']);
    expect(module.providers).toContainEqual(
      expect.objectContaining({
        provide: PLUGIN_MARKETPLACE_OPTIONS,
        useFactory,
        inject: ['dep-token'],
      }),
    );
    expect(module.exports).toContain(PLUGIN_RUNTIME);
    expect(module.exports).toContain(PLUGIN_ARTIFACT_SOURCES);
  });
});
