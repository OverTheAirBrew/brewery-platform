import { Inject, Injectable } from '@nestjs/common';
import {
  Actor,
  ActorIdentifier,
  MqttDevice,
  Sensor,
  SensorIdentifier,
} from '@overtheairbrew/sdk';
import { FtssDeviceConfig } from './interfaces.js';
import z from 'zod';

export const FtssDeviceConfigSchema = z
  .object({
    device_id: z
      .string({
        error: 'Device ID is required',
      })
      .min(1),
  })
  .strict();

@Injectable()
export class FtssDevice extends MqttDevice<FtssDeviceConfig> {
  constructor(
    @Inject(ActorIdentifier) public actors: Actor<any, any>[],
    @Inject(SensorIdentifier) public sensors: Sensor<any, any>[],
  ) {
    super({
      schema: FtssDeviceConfigSchema,
      maxSensors: 1,
      maxActors: 2,
    });
  }

  getTopics() {
    return {
      publishTopics: [],
      subscribeTopics: [],
    };
  }
}
