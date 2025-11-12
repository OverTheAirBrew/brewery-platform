import { Actor, ActorState, IActorProps } from '@overtheairbrew/sdk';
import z from 'zod';

export class TestingActor extends Actor<unknown, unknown> {
  constructor() {
    super({
      schema: z.object({ test: z.string() }),
    });
  }

  async validateConfiguration(
    deviceConfig: unknown,
    sensorConfig: unknown,
  ): Promise<boolean> {
    return true;
  }
  protected processOn(params: IActorProps<unknown, unknown>): Promise<void> {
    throw new Error('Method not implemented.');
  }
  protected processOff(params: IActorProps<unknown, unknown>): Promise<void> {
    throw new Error('Method not implemented.');
  }
  protected processIdle(params: IActorProps<unknown, unknown>): Promise<void> {
    throw new Error('Method not implemented.');
  }
  protected processCurrentState(
    params: IActorProps<unknown, unknown>,
  ): Promise<{ state: ActorState }> {
    throw new Error('Method not implemented.');
  }
}
