import { Inject, Injectable } from '@nestjs/common';
import { LogicTypesSchema } from '@overtheairbrew/models';

import { Logic } from '@overtheairbrew/sdk';
import { LogicTypeNotFoundError } from './errors/logic-type-not-found-error';
import {
  PLUGIN_REGISTRATIONS,
  PluginLogicRegistration,
} from '../../plugins/plugins.abstractions';

/* istanbul ignore start */
@Injectable()
export class LogicTypesService {
  /* istanbul ignore stop */
  constructor(
    @Inject(PLUGIN_REGISTRATIONS.logics)
    private readonly logicRegistrations: PluginLogicRegistration[],
  ) {}

  async getAll() {
    return await Promise.all(
      this.logicRegistrations.map((registration) =>
        this.mapDeviceType(registration.id, registration.instance),
      ),
    );
  }

  async getByNameRaw(name: string) {
    const registration = this.logicRegistrations.find(
      (entry) => entry.id === name,
    );
    if (!registration) {
      throw new LogicTypeNotFoundError(name);
    }
    return registration.instance;
  }

  private async mapDeviceType(id: string, logic: Logic<any>) {
    const configuration = await logic.getConfigOptions(undefined);
    const properties = Object.entries(
      configuration.properties as Record<
        string,
        {
          type?: string;
          title?: string;
          enum?: string[];
          default?: unknown;
        }
      >,
    ).map(([name, property]) => {
      if (property.enum) {
        return {
          name,
          type: 'select-box' as const,
          values: property.enum,
          defaultValue:
            typeof property.default === 'string'
              ? property.default
              : (property.enum[0] ?? ''),
          required: configuration.required.includes(name),
        };
      }
      if (property.type === 'number') {
        return {
          name,
          type: 'number' as const,
          required: configuration.required.includes(name),
          defaultValue:
            typeof property.default === 'number' ? property.default : 0,
        };
      }
      return {
        name,
        type: 'string' as const,
        required: configuration.required.includes(name),
        placeholder: '',
      };
    });

    return LogicTypesSchema.parse({
      name: id,
      properties,
    });
  }
}
