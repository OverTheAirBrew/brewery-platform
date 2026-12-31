import { Injectable } from '@nestjs/common';
import { Actor, ActorState, IActor, IActorProps } from '@overtheairbrew/sdk';
import { LocalDeviceConfig } from './interfaces.js';
import z from 'zod';

interface LocalDeviceActorConfig {}

@Injectable()
export class LocalDeviceDummyActor
  extends Actor<LocalDeviceConfig, LocalDeviceActorConfig>
  implements IActor<LocalDeviceConfig, LocalDeviceActorConfig>
{
  private currentState: 'on' | 'off' = 'off';

  constructor() {
    super({
      schema: z.object({}).strict(),
    });
  }

  protected async processOn(
    _params: IActorProps<LocalDeviceConfig, LocalDeviceActorConfig>,
  ): Promise<void> {
    this.currentState = 'on';
  }

  protected async processOff(
    _params: IActorProps<LocalDeviceConfig, LocalDeviceActorConfig>,
  ): Promise<void> {
    this.currentState = 'off';
  }

  protected async processCurrentState(
    _params: IActorProps<LocalDeviceConfig, LocalDeviceActorConfig>,
  ): Promise<{ state: ActorState }> {
    return { state: this.currentState };
  }
}
