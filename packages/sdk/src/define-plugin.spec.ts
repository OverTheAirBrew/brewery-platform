import { describe, expect, it } from 'vitest';
import z from 'zod';
import {
  Device,
  definePlugin,
  PLUGIN_API_VERSION,
  PluginManifestValidationError,
  PluginManifestCollection,
  PluginSdkModule,
  Sensor,
} from './index.js';

class ExampleModule {}

class ExampleDevice extends Device<{ address: string }> {
  actors = [];
  sensors = [];

  constructor() {
    super({});
  }

  async validateConfiguration(config: { address: string }) {
    return config.address.length > 0;
  }
}

class SchemaDevice extends Device<{ deviceId: string }> {
  actors = [];
  sensors = [];

  constructor() {
    super({
      schema: z
        .object({
          deviceId: z.string().min(1),
        })
        .strict(),
    });
  }
}

class ExampleSensor extends Sensor<{ address: string }, { channel: number }> {
  constructor() {
    super({});
  }

  async validateConfiguration(
    device: { address: string },
    sensor: { channel: number },
  ) {
    return device.address.length > 0 && sensor.channel >= 0;
  }

  protected async process() {
    return null;
  }
}

describe('definePlugin', () => {
  it('creates a versioned manifest with normalized capabilities', () => {
    const manifest = definePlugin({
      apiVersion: PLUGIN_API_VERSION,
      id: '@example/temperature',
      name: 'Example temperature plugin',
      module: ExampleModule,
      capabilities: {
        devices: [ExampleDevice],
      },
    });

    expect(manifest.capabilities.devices).toHaveLength(1);
    expect(manifest.capabilities.sensors).toEqual([]);
    expect(Object.isFrozen(manifest)).toBe(true);
    expect(Object.isFrozen(manifest.capabilities)).toBe(true);
  });

  it('rejects invalid plugin identifiers', () => {
    expect(() =>
      definePlugin({
        apiVersion: PLUGIN_API_VERSION,
        id: 'Example Plugin',
        name: 'Example plugin',
        module: ExampleModule,
      }),
    ).toThrow(PluginManifestValidationError);
  });

  it('rejects duplicate contribution identifiers', () => {
    expect(() =>
      definePlugin({
        apiVersion: PLUGIN_API_VERSION,
        id: '@example/temperature',
        name: 'Example temperature plugin',
        module: ExampleModule,
        capabilities: {
          sensors: [ExampleSensor, ExampleSensor],
        },
      }),
    ).toThrow('duplicate id "ExampleSensor"');
  });

  it('derives a contribution id from the provider class name', () => {
    const manifest = definePlugin({
      apiVersion: PLUGIN_API_VERSION,
      id: '@example/temperature',
      name: 'Example temperature plugin',
      module: ExampleModule,
      capabilities: {
        devices: [ExampleDevice],
      },
    });

    expect(manifest.capabilities.devices[0].id).toBe('ExampleDevice');
  });

  it('rejects unsupported API versions', () => {
    expect(() =>
      definePlugin({
        apiVersion: 2 as never,
        id: '@example/temperature',
        name: 'Example plugin',
        module: ExampleModule,
      }),
    ).toThrow('apiVersion must be 1');
  });
});

describe('PluginSdkModule', () => {
  it('initializes an empty global manifest collection', () => {
    const module = PluginSdkModule.register();

    expect(module.global).toBe(true);
    expect(module.providers).toContainEqual({
      provide: PluginManifestCollection,
      useValue: [],
    });
  });

  describe('configuration schemas', () => {
    it('generates JSON Schema and validates configuration from Zod', async () => {
      const device = new SchemaDevice();

      await expect(device.getConfigOptions({} as never)).resolves.toEqual(
        expect.objectContaining({
          properties: {
            deviceId: {
              type: 'string',
              minLength: 1,
            },
          },
          required: ['deviceId'],
        }),
      );
      await expect(
        device.validateConfiguration({ deviceId: 'device-1' }),
      ).resolves.toBe(true);
      await expect(
        device.validateConfiguration({ deviceId: '' }),
      ).resolves.toBe(false);
    });
  });
});
