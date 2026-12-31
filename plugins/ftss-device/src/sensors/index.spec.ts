import { describe, expect, it } from 'vitest';
import { FtssDeviceSensor } from './index.js';

describe('FtssDeviceSensor', () => {
  it('returns null from process handler', async () => {
    const sensor = new FtssDeviceSensor();
    await expect((sensor as any).process()).resolves.toBeNull();
  });

  it('reports publish topics for readings', () => {
    const sensor = new FtssDeviceSensor();

    expect(
      sensor.getTopics({
        device: { device_id: 'device-1' },
        sensor: { id: 'sensor-1' },
      } as never),
    ).toEqual({
      publishTopics: ['ftss/device-1/sensor/sensor-1/reading'],
      subscribeTopics: [],
    });
  });
});
