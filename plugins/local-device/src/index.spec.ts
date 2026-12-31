import { describe, expect, it } from 'vitest';
import config from './index.js';
import { LocalDeviceDummyActor } from './actor.js';
import { LocalDevice } from './device.js';
import { LocalDeviceModule } from './module.js';
import { LocalDeviceDummySensor } from './sensor.js';

describe('plugin manifest', () => {
  it('exports expected plugin metadata and capabilities', () => {
    expect(config.apiVersion).toBe(1);
    expect(config.id).toBe('@overtheairbrew/local-device-plugin');
    expect(config.name).toBe('Local device plugin');
    expect(config.module).toBe(LocalDeviceModule);
    expect(config.capabilities.devices).toEqual([
      { id: 'LocalDevice', provider: LocalDevice },
    ]);
    expect(config.capabilities.actors).toEqual([
      { id: 'LocalDeviceDummyActor', provider: LocalDeviceDummyActor },
    ]);
    expect(config.capabilities.sensors).toEqual([
      { id: 'LocalDeviceDummySensor', provider: LocalDeviceDummySensor },
    ]);
  });
});
