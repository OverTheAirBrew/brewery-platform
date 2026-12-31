import { Injectable } from '@nestjs/common';
import { ISensorProps, MqttSensor } from '@overtheairbrew/sdk';
import { FtssDeviceConfig, FtssSensorConfig } from '../interfaces.js';
import z from 'zod';

const sensorConfigSchema = z.object({}).strict();

@Injectable()
export class FtssDeviceSensor extends MqttSensor<
  FtssDeviceConfig,
  FtssSensorConfig
> {
  constructor() {
    super({
      schema: sensorConfigSchema,
    });
  }

  protected async process(): Promise<number | null> {
    return null;
  }

  getTopics(params: ISensorProps<FtssDeviceConfig, FtssSensorConfig>) {
    return {
      publishTopics: [
        `ftss/${params.device.device_id}/sensor/${params.sensor.id}/reading`,
      ],
      subscribeTopics: [],
    };
  }
}
