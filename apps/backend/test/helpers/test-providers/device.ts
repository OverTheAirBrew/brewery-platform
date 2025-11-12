import {
  Actor,
  Device,
  MqttDevice,
  Sensor,
  TopicResponse,
} from '@overtheairbrew/sdk';
import { TestingSensor } from './sensor';
import { TestingActor } from './actor';
import z from 'zod';

const testConfigSchema = z.object({
  int: z.number().default(0),
  select: z.enum(['a', 'b', 'c']).default('a'),
  text: z.string(),
});

export class TestingDevice extends Device<any> {
  actors: Actor<any, any>[] = [new TestingActor()];
  sensors: Sensor<any, any>[] = [new TestingSensor()];

  constructor(maxActors: number = Infinity, maxSensors: number = Infinity) {
    super({
      maxActors,
      maxSensors,
      schema: testConfigSchema,
    });
  }

  async validateConfiguration(): Promise<boolean> {
    return true;
  }
}

export class MqttTestingDevice extends MqttDevice<any> {
  actors: Actor<any, any>[] = [new TestingActor()];
  sensors: Sensor<any, any>[] = [new TestingSensor()];

  constructor(maxActors: number = Infinity, maxSensors: number = Infinity) {
    super({
      maxActors,
      maxSensors,
      schema: testConfigSchema,
    });
  }

  async validateConfiguration(): Promise<boolean> {
    return true;
  }

  getTopics(config: any): TopicResponse {
    return {
      publishTopics: [],
      subscribeTopics: [],
    };
  }
}
