import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalDeviceDummySensor } from './sensor.js';

describe('LocalDeviceDummySensor', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('validates comma-separated non-zero number values', async () => {
    const sensor = new LocalDeviceDummySensor();

    await expect(
      sensor.validateConfiguration({}, { values: '1,2.5,-3' }),
    ).resolves.toBe(true);
    await expect(
      sensor.validateConfiguration({}, { values: '1,0,2' }),
    ).resolves.toBe(false);
    await expect(sensor.validateConfiguration({}, {} as never)).resolves.toBe(
      false,
    );
  });

  it('returns a sampled numeric value', async () => {
    const sensor = new LocalDeviceDummySensor();
    vi.spyOn(Math, 'random').mockReturnValue(0.7);

    await expect(
      (sensor as any).process({
        device: {},
        sensor: { values: '10,20,30' },
      }),
    ).resolves.toBe(30);
  });
});
