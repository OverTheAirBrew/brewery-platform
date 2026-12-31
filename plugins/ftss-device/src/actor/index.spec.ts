import { describe, expect, it, vi } from 'vitest';
import { FtssDeviceActor } from './index.js';

describe('FtssDeviceActor', () => {
  it('publishes on command payloads', async () => {
    const mqttPublisher = {
      publish: vi.fn().mockResolvedValue(undefined),
    };
    const actor = new FtssDeviceActor(mqttPublisher);
    const params = {
      device: { device_id: 'device-1' },
      actor: { id: 'actor-1' },
    } as never;

    await (actor as any).processOn(params);

    expect(mqttPublisher.publish).toHaveBeenCalledWith({
      topic: 'ftss/device-1/actor/switch',
      payload: {
        actor_id: 'actor-1',
        device_id: 'device-1',
        state: 'on',
      },
      qos: 0,
      retain: false,
    });
  });

  it('publishes off command payloads', async () => {
    const mqttPublisher = {
      publish: vi.fn().mockResolvedValue(undefined),
    };
    const actor = new FtssDeviceActor(mqttPublisher);
    const params = {
      device: { device_id: 'device-1' },
      actor: { id: 'actor-1' },
    } as never;

    await (actor as any).processOff(params);

    expect(mqttPublisher.publish).toHaveBeenCalledWith({
      topic: 'ftss/device-1/actor/switch',
      payload: {
        actor_id: 'actor-1',
        device_id: 'device-1',
        state: 'off',
      },
      qos: 0,
      retain: false,
    });
  });

  it('reports actor subscribe topics', () => {
    const actor = new FtssDeviceActor({
      publish: vi.fn(),
    } as never);

    expect(
      actor.getTopics({
        device: { device_id: 'device-1' },
      } as never),
    ).toEqual({
      publishTopics: [],
      subscribeTopics: ['ftss/device-1/actor/switch'],
    });
  });

  it('throws for current state processing', () => {
    const actor = new FtssDeviceActor({
      publish: vi.fn(),
    } as never);

    expect(() =>
      (actor as any).processCurrentState({
        device: { device_id: 'device-1' },
        actor: { id: 'actor-1' },
      }),
    ).toThrow('Method not implemented.');
  });
});
