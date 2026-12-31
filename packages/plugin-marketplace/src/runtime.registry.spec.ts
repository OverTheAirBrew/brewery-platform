import { describe, expect, it } from 'vitest';
import { PluginRuntimeRegistry } from './runtime.registry.js';

describe('PluginRuntimeRegistry', () => {
  it('registers default runtime status', () => {
    const registry = new PluginRuntimeRegistry();
    registry.register('@acme/plugin');

    expect(registry.get('@acme/plugin')).toEqual({
      packageName: '@acme/plugin',
      state: 'starting',
      uptimeMs: 0,
      restartCount: 0,
      capabilities: {
        devices: [],
        sensors: [],
        actors: [],
        logics: [],
      },
    });
  });

  it('updates and increments restart counters', () => {
    const registry = new PluginRuntimeRegistry();
    registry.register('@acme/plugin');
    registry.update('@acme/plugin', {
      state: 'degraded',
      lastError: 'boom',
      capabilities: {
        devices: ['DeviceProvider'],
        sensors: [],
        actors: [],
        logics: [],
      },
    });

    expect(registry.incrementRestartCount('@acme/plugin')).toBe(1);
    expect(registry.get('@acme/plugin')).toEqual(
      expect.objectContaining({
        state: 'degraded',
        lastError: 'boom',
        restartCount: 1,
        capabilities: expect.objectContaining({
          devices: ['DeviceProvider'],
        }),
      }),
    );
  });
});
