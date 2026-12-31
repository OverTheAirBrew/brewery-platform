import { ThermalAction } from '@overtheairbrew/sdk';
import { describe, expect, it, vi } from 'vitest';
import { FermentationPid } from './logic.js';

describe('FermentationPid', () => {
  it('returns idle action inside deadband', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1000);
    const logic = new FermentationPid();

    await expect(
      (logic as any).process({ kp: 1, ki: 0, kd: 0 }, 20, 20.01),
    ).resolves.toEqual({
      type: ThermalAction.IDLE,
      actionDurationSeconds: 0,
      waitSeconds: 10,
      nextState: {
        kp: 1,
        ki: 0,
        kd: 0,
        previousError: 0.010000000000001563,
        integral: 0,
        lastTimestamp: 1000,
      },
    });
  });

  it('returns heat action for positive output', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(2000);
    const logic = new FermentationPid();

    await expect(
      (logic as any).process(
        {
          kp: 0.2,
          ki: 0,
          kd: 0,
          previousError: 0,
          integral: 0,
          lastTimestamp: 1000,
        },
        18,
        20,
      ),
    ).resolves.toMatchObject({
      type: ThermalAction.HEAT,
      actionDurationSeconds: 10,
      waitSeconds: 15,
      nextState: {
        previousError: 2,
        lastTimestamp: 2000,
      },
    });
  });

  it('returns cool action for negative output', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(3000);
    const logic = new FermentationPid();

    await expect(
      (logic as any).process(
        {
          kp: 0.5,
          ki: 0,
          kd: 0,
          previousError: 0,
          integral: 0,
          lastTimestamp: 2000,
        },
        22,
        20,
      ),
    ).resolves.toMatchObject({
      type: ThermalAction.COOL,
      actionDurationSeconds: 10,
      waitSeconds: 0,
      nextState: {
        previousError: -2,
        lastTimestamp: 3000,
      },
    });
  });

  it('clamps integral term to configured bounds', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(25000);
    const logic = new FermentationPid();

    const result = await (logic as any).process(
      {
        kp: 0,
        ki: 1,
        kd: 0,
        previousError: 0,
        integral: 0,
        lastTimestamp: 1000,
      },
      0,
      10,
    );

    expect(result.nextState.integral).toBe(20);
  });
});
