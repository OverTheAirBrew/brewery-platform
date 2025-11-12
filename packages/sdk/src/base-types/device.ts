import { ClassType } from '../class-type.js';
import {
  ConfigurationSchema,
  configurationToJsonSchema,
  validateConfiguration,
} from '../configuration-schema.js';
import { Actor } from './actor.js';
import { CommunicationType, TopicResponse } from './abstractions.js';
import { Sensor } from './sensor.js';

export interface IDevice<T> {
  getConfigOptions(config: T): Promise<any>;
  validateConfiguration(config: T): Promise<boolean>;
  actors: Actor<any, any>[];
  sensors: Sensor<any, any>[];
}

export const IDevice = class Dummy {} as ClassType<IDevice<any>>;

type DeviceConfigOptions<T> = {
  schema?: ConfigurationSchema<T, unknown>;
  maxActors?: number;
  maxSensors?: number;
  connectionType?: CommunicationType;
};

export abstract class Device<T> implements IDevice<T> {
  public name: string;
  private readonly schema: ConfigurationSchema<T, unknown> | undefined;
  private readonly maxActors: number;
  private readonly maxSensors: number;
  public readonly connectionType: CommunicationType;

  constructor(configOptions: DeviceConfigOptions<T>) {
    this.name = this.constructor.name;
    this.schema = configOptions.schema;
    this.maxActors = configOptions.maxActors ?? Infinity;
    this.maxSensors = configOptions.maxSensors ?? Infinity;
    this.connectionType =
      configOptions.connectionType ?? CommunicationType.None;
  }

  abstract actors: Actor<any, any>[];
  abstract sensors: Sensor<any, any>[];

  async getConfigOptions(
    config: T,
  ): Promise<{ properties: Record<string, any>; required: string[] }> {
    const jsonSchema = await configurationToJsonSchema(this.schema, config);
    return {
      properties: jsonSchema.properties ?? {},
      required: jsonSchema.required ?? [],
    };
  }

  validateActorCount(currentCount: number): boolean {
    return currentCount >= this.maxActors;
  }

  validateSensorCount(currentCount: number): boolean {
    return currentCount >= this.maxSensors;
  }

  async validateConfiguration(config: T): Promise<boolean> {
    return await validateConfiguration(this.schema, config, config);
  }
}

export abstract class MqttDevice<T> extends Device<T> {
  constructor(configOptions: Omit<DeviceConfigOptions<T>, 'connectionType'>) {
    super({
      ...configOptions,
      connectionType: CommunicationType.MQTT,
    });
  }

  abstract getTopics(config: T): TopicResponse;
}
