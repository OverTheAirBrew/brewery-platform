import { describe, expect, it } from 'vitest';
import config from './index.js';
import { FtssDeviceActor } from './actor/index.js';
import { FtssMqttProcessor } from './controller.js';
import { FtssDevice } from './device.js';
import { FtssDeviceModule } from './module.js';
import { FtssDeviceSensor } from './sensors/index.js';

describe('plugin manifest', () => {
  it('exports expected plugin metadata and capabilities', () => {
    expect(config.apiVersion).toBe(1);
    expect(config.id).toBe('@overtheairbrew/ftss-device-plugin');
    expect(config.name).toBe('FTSS device plugin');
    expect(config.module).toBe(FtssDeviceModule);
    expect(config.capabilities.devices).toEqual([
      { id: 'FtssDevice', provider: FtssDevice },
    ]);
    expect(config.capabilities.actors).toEqual([
      { id: 'FtssDeviceActor', provider: FtssDeviceActor },
    ]);
    expect(config.capabilities.sensors).toEqual([
      { id: 'FtssDeviceSensor', provider: FtssDeviceSensor },
    ]);
  });
});

describe('FtssDeviceModule', () => {
  it('is defined with plugin controller', () => {
    expect(FtssMqttProcessor).toBeDefined();
    expect(FtssDeviceModule).toBeDefined();
  });
});
