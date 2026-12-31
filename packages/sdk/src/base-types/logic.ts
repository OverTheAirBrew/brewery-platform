import { ClassType } from '../class-type.js';
import {
  ConfigurationSchema,
  configurationToJsonSchema,
  validateConfiguration,
} from '../configuration-schema.js';

export enum ThermalAction {
  HEAT = 'heat',
  COOL = 'cool',
  IDLE = 'idle',
}

export type LogicReturnType<T> = Promise<{
  type: ThermalAction;
  actionDurationSeconds: number;
  waitSeconds: number;
  nextState: T;
}>;

export interface ILogic<T> {
  run: (
    state: T,
    currentTemp: number,
    targetTemp: number,
  ) => LogicReturnType<T>;
  getConfigOptions(config: T): Promise<any>;
}

export const ILogic = class Dummy {} as ClassType<ILogic<any>>;

export abstract class Logic<T> implements ILogic<T> {
  public name: string;

  constructor(private schema?: ConfigurationSchema<T, unknown>) {
    this.name = this.constructor.name;
  }

  public async run(params: T, currentTemp: number, targetTemp: number) {
    return await this.process(params, currentTemp, targetTemp);
  }

  public async getConfigOptions(config: T) {
    const jsonSchema = await configurationToJsonSchema(this.schema, config);
    return {
      properties: jsonSchema.properties ?? {},
      required: jsonSchema.required ?? [],
    };
  }

  protected abstract process(
    state: T,
    currentTemp: number,
    targetTemp: number,
  ): Promise<LogicReturnType<T>>;

  async validateConfiguration(logicConfig: T): Promise<boolean> {
    return await validateConfiguration(this.schema, logicConfig, logicConfig);
  }
}
