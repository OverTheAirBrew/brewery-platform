import { Inject, Injectable } from '@nestjs/common';
import {
  ActorState,
  IActorProps,
  MqttActor,
  PluginMqttPublisher,
  PluginMqttPublisherToken,
} from '@overtheairbrew/sdk';
import { FtssActorConfig, FtssDeviceConfig } from '../interfaces.js';
import z from 'zod';

const actorConfigSchema = z.object({}).strict();

@Injectable()
export class FtssDeviceActor extends MqttActor<
  FtssDeviceConfig,
  FtssActorConfig
> {
  constructor(
    @Inject(PluginMqttPublisherToken)
    private readonly mqttPublisher: PluginMqttPublisher,
  ) {
    super({
      schema: actorConfigSchema,
    });
  }

  protected async processOn(
    params: IActorProps<FtssDeviceConfig, FtssActorConfig>,
  ): Promise<void> {
    await this.mqttPublisher.publish({
      topic: `ftss/${params.device.device_id}/actor/switch`,
      payload: {
        actor_id: params.actor.id,
        device_id: params.device.device_id,
        state: 'on',
      },
      qos: 0,
      retain: false,
    });
  }

  protected async processOff(
    params: IActorProps<FtssDeviceConfig, FtssActorConfig>,
  ): Promise<void> {
    await this.mqttPublisher.publish({
      topic: `ftss/${params.device.device_id}/actor/switch`,
      payload: {
        actor_id: params.actor.id,
        device_id: params.device.device_id,
        state: 'off',
      },
      qos: 0,
      retain: false,
    });
  }

  protected processCurrentState(
    _params: IActorProps<FtssDeviceConfig, FtssActorConfig>,
  ): Promise<{ state: ActorState }> {
    throw new Error('Method not implemented.');
  }

  getTopics(params: IActorProps<FtssDeviceConfig, FtssActorConfig>) {
    return {
      publishTopics: [],
      subscribeTopics: [`ftss/${params.device.device_id}/actor/switch`],
    };
  }
}
