import { ClassType } from '../class-type.js';
import {
  ConfigurationSchema,
  configurationToJsonSchema,
  validateConfiguration,
} from '../configuration-schema.js';
import { CommunicationType, TopicResponse } from './abstractions.js';

export interface ISensorProps<TDevice, TProps> {
  device: TDevice;
  sensor: TProps;
}

export interface ISensor<TDevice, TProps> {
  run(params: ISensorProps<TDevice, TProps>): Promise<number | null>;
  getConfigOptions(config: TDevice): Promise<any>;
}

export const ISensor = class Dummy {} as ClassType<ISensor<any, any>>;

type SensorConfigOptions<TDevice, TProps> = {
  schema?: ConfigurationSchema<TProps, TDevice>;
  connectionType?: CommunicationType;
};

export abstract class Sensor<TDevice, TProps> implements ISensor<
  TDevice,
  TProps
> {
  public name: string;
  private readonly schema: ConfigurationSchema<TProps, TDevice> | undefined;
  public readonly connectionType: CommunicationType;

  constructor(options: SensorConfigOptions<TDevice, TProps>) {
    this.name = this.constructor.name;
    this.schema = options?.schema;
    this.connectionType = options.connectionType ?? CommunicationType.None;
  }

  public async run(params: ISensorProps<TDevice, TProps>) {
    return await this.process(params);
  }

  public async getConfigOptions(config: TDevice) {
    const jsonSchema = await configurationToJsonSchema(this.schema, config);
    return {
      properties: jsonSchema.properties ?? {},
      required: jsonSchema.required ?? [],
    };
  }

  async validateConfiguration(
    deviceConfig: TDevice,
    sensorConfig: TProps,
  ): Promise<boolean> {
    return await validateConfiguration(this.schema, sensorConfig, deviceConfig);
  }

  protected abstract process(
    params: ISensorProps<TDevice, TProps>,
  ): Promise<number | null>;
}

export abstract class MqttSensor<TDevice, TProps> extends Sensor<
  TDevice,
  TProps
> {
  constructor(
    options: Omit<SensorConfigOptions<TDevice, TProps>, 'connectionType'>,
  ) {
    super({
      ...options,
      connectionType: CommunicationType.MQTT,
    });
  }

  abstract getTopics(params: ISensorProps<TDevice, TProps>): TopicResponse;
}
