import { ISensorProps, Sensor } from '@overtheairbrew/sdk';
import z from 'zod';

export class TestingSensor extends Sensor<any, any> {
  constructor() {
    super({
      schema: z.object({ int: z.number().default(0) }),
    });
  }

  async validateConfiguration(
    deviceConfig: any,
    sensorConfig: any,
  ): Promise<boolean> {
    return true;
  }
  protected process(params: ISensorProps<any, any>): Promise<number | null> {
    throw new Error('Method not implemented.');
  }
}
