import { describe, expect, it } from 'vitest';
import { FtssDevice, FtssDeviceConfigSchema } from './device.js';

describe('FtssDevice', () => {
  it('validates strict device configuration', () => {
    expect(
      FtssDeviceConfigSchema.safeParse({ device_id: 'device-1' }).success,
    ).toBe(true);
    expect(
      FtssDeviceConfigSchema.safeParse({
        device_id: 'device-1',
        extra: true,
      }).success,
    ).toBe(false);
  });

  it('returns empty topic arrays', () => {
    const device = new FtssDevice([], []);
    expect(device.getTopics()).toEqual({
      publishTopics: [],
      subscribeTopics: [],
    });
  });
});
