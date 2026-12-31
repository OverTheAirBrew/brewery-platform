import { describe, expect, it } from 'vitest';
import { LocalDevice } from './device.js';

describe('LocalDevice', () => {
  it('stores injected actor and sensor references', () => {
    const actors = [{ id: 'a-1' }];
    const sensors = [{ id: 's-1' }];
    const device = new LocalDevice(actors as never, sensors as never);

    expect(device.actors).toBe(actors);
    expect(device.sensors).toBe(sensors);
  });

  it('validates strict empty configuration', async () => {
    const device = new LocalDevice([], []);

    await expect(device.validateConfiguration({})).resolves.toBe(true);
    await expect(
      device.validateConfiguration({ extra: true } as never),
    ).resolves.toBe(false);
  });
});
