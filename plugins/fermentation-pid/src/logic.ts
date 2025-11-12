import { Injectable } from '@nestjs/common';
import { Logic, LogicReturnType, ThermalAction } from '@overtheairbrew/sdk';
import z from 'zod';

export type FermentationPidState = {
  readonly kp: number;
  readonly ki: number;
  readonly kd: number;
  readonly previousError?: number;
  readonly integral?: number;
  readonly lastTimestamp?: number;
};

const FermentationPidConfigSchema = z
  .object({
    kp: z.number().nonnegative(),
    ki: z.number().nonnegative(),
    kd: z.number().nonnegative(),
  })
  .strict();

@Injectable()
export class FermentationPid extends Logic<FermentationPidState> {
  private readonly cycleTimeSeconds = 10;
  private readonly maxOutput = 1;
  private readonly integralLimit = 20;
  private readonly deadBand = 0.02;

  constructor() {
    super(FermentationPidConfigSchema);
  }

  protected async process(
    state: FermentationPidState,
    currentTemp: number,
    targetTemp: number,
  ): Promise<LogicReturnType<FermentationPidState>> {
    const now = Date.now();
    const { previousError = 0, integral = 0, lastTimestamp = 0 } = state;
    const error = targetTemp - currentTemp;
    const dt = lastTimestamp !== 0 ? (now - lastTimestamp) / 1000 : 0;
    const rawIntegral = dt > 0 ? integral + error * dt : integral;
    const newIntegral = Math.max(
      -this.integralLimit,
      Math.min(this.integralLimit, rawIntegral),
    );
    const derivative = dt > 0 ? (error - previousError) / dt : 0;
    const rawOutput =
      state.kp * error + state.ki * newIntegral + state.kd * derivative;
    const output = Math.max(
      -this.maxOutput,
      Math.min(this.maxOutput, rawOutput),
    );
    const duty = Math.abs(output) / this.maxOutput;

    let type: ThermalAction;
    let actionDurationSeconds: number;
    let waitSeconds: number;

    if (duty <= this.deadBand) {
      type = ThermalAction.IDLE;
      actionDurationSeconds = 0;
      waitSeconds = this.cycleTimeSeconds;
    } else if (output > 0) {
      type = ThermalAction.HEAT;
      actionDurationSeconds = this.cycleTimeSeconds;
      waitSeconds = duty < 1 ? (this.cycleTimeSeconds * (1 - duty)) / duty : 0;
    } else {
      type = ThermalAction.COOL;
      actionDurationSeconds = this.cycleTimeSeconds;
      waitSeconds = duty < 1 ? (this.cycleTimeSeconds * (1 - duty)) / duty : 0;
    }

    return {
      type,
      actionDurationSeconds,
      waitSeconds: Number(waitSeconds.toFixed(3)),
      nextState: {
        ...state,
        previousError: error,
        integral: newIntegral,
        lastTimestamp: now,
      },
    };
  }
}
