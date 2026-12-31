import { describe, expect, it } from 'vitest';
import { LocalDeviceDummyActor } from './actor.js';

describe('LocalDeviceDummyActor', () => {
  it('switches on and off state', async () => {
    const actor = new LocalDeviceDummyActor();
    const params = {
      device: {},
      actor: {},
    } as never;

    await (actor as any).processOn(params);
    await expect((actor as any).processCurrentState(params)).resolves.toEqual({
      state: 'on',
    });

    await (actor as any).processOff(params);
    await expect((actor as any).processCurrentState(params)).resolves.toEqual({
      state: 'off',
    });
  });
});
