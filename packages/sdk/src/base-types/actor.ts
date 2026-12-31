import { ClassType } from '../class-type.js';
import {
  ConfigurationSchema,
  configurationToJsonSchema,
  validateConfiguration,
} from '../configuration-schema.js';
import { CommunicationType, TopicResponse } from './abstractions.js';

export interface IActorProps<TDevice, TProps> {
  device: TDevice;
  actor: TProps;
}

export interface IActor<TDevice, TProps> {
  on(params: IActorProps<TDevice, TProps>): Promise<void>;
  off(params: IActorProps<TDevice, TProps>): Promise<void>;
  getCurrentState(
    params: IActorProps<TDevice, TProps>,
  ): Promise<{ state: ActorState }>;
  getConfigOptions(config: TDevice): Promise<any>;
}

export const IActor = class Dummy {} as ClassType<IActor<any, any>>;

export type ActorState = 'on' | 'off' | 'idle';

type ActorConfigOptions<TDevice, TProps> = {
  schema?: ConfigurationSchema<TProps, TDevice>;
  communicationType?: CommunicationType;
};

export abstract class Actor<TDevice, TProps> implements IActor<
  TDevice,
  TProps
> {
  public name: string;
  private readonly schema: ConfigurationSchema<TProps, TDevice> | undefined;
  public readonly communicationType: CommunicationType;

  constructor(configOptions: ActorConfigOptions<TDevice, TProps>) {
    this.name = this.constructor.name;
    this.schema = configOptions.schema;
    this.communicationType =
      configOptions.communicationType ?? CommunicationType.None;
  }

  public async on(params: IActorProps<TDevice, TProps>) {
    await this.processOn(params);
  }

  public async off(params: IActorProps<TDevice, TProps>) {
    await this.processOff(params);
  }

  public async getCurrentState(params: IActorProps<TDevice, TProps>) {
    return await this.processCurrentState(params);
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
    actorConfig: TProps,
  ): Promise<boolean> {
    return await validateConfiguration(this.schema, actorConfig, deviceConfig);
  }

  protected abstract processOn(
    params: IActorProps<TDevice, TProps>,
  ): Promise<void>;
  protected abstract processOff(
    params: IActorProps<TDevice, TProps>,
  ): Promise<void>;
  protected abstract processCurrentState(
    params: IActorProps<TDevice, TProps>,
  ): Promise<{ state: ActorState }>;
}

export abstract class MqttActor<TDevice, TProps> extends Actor<
  TDevice,
  TProps
> {
  constructor(
    configOptions: Omit<
      ActorConfigOptions<TDevice, TProps>,
      'communicationType'
    >,
  ) {
    super({
      ...configOptions,
      communicationType: CommunicationType.MQTT,
    });
  }

  abstract getTopics(params: IActorProps<TDevice, TProps>): TopicResponse;
}
