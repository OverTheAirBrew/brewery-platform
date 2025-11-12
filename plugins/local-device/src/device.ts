import { Inject, Injectable } from '@nestjs/common';
import {
  Actor,
  ActorIdentifier,
  Device,
  Sensor,
  SensorIdentifier,
} from '@overtheairbrew/sdk';
import { LocalDeviceConfig } from './interfaces.js';
import z from 'zod';

const LocalDeviceConfigSchema = z.object({}).strict();

@Injectable()
export class LocalDevice extends Device<LocalDeviceConfig> {
  constructor(
    @Inject(ActorIdentifier) public actors: Actor<any, any>[],
    @Inject(SensorIdentifier) public sensors: Sensor<any, any>[],
  ) {
    super({
      schema: LocalDeviceConfigSchema,
    });
  }
}
