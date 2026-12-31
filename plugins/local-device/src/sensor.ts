import { Injectable } from '@nestjs/common';
import { ISensorProps, Sensor } from '@overtheairbrew/sdk';
import { LocalDeviceConfig } from './interfaces.js';
import z from 'zod';

interface LocalDeviceSensorConfig {
  values: string;
}

@Injectable()
export class LocalDeviceDummySensor extends Sensor<
  LocalDeviceConfig,
  LocalDeviceSensorConfig
> {
  constructor() {
    super({
      schema: z
        .object({
          values: z
            .string()
            .min(1)
            .refine(
              (values) =>
                values.split(',').every((value) => {
                  const parsed = Number(value);
                  return Number.isFinite(parsed) && parsed !== 0;
                }),
              'values must be a comma-separated list of non-zero numbers',
            ),
        })
        .strict(),
    });
  }

  protected async process(
    params: ISensorProps<LocalDeviceConfig, LocalDeviceSensorConfig>,
  ): Promise<number | null> {
    const values = params.sensor.values.split(',').map(Number);
    return values[Math.floor(Math.random() * values.length)];
  }
}
