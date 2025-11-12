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
    const properties = await logic.getConfigOptions(undefined);

    return LogicTypesSchema.parse({
      name: id,
      properties,
    });
  }
}
