import { Inject, Injectable } from '@nestjs/common';
import { JsonSchemaGeneratorService } from '../../json-schema-generator/json-schema-generator.service';

import { Device } from '@overtheairbrew/sdk';
import { DeviceTypeNotFoundError } from './errors/device-type-not-found-error';

import {
  PLUGIN_REGISTRATIONS,
  PluginDeviceRegistration,
} from '../../plugins/plugins.abstractions';

/* istanbul ignore start */
@Injectable()
export class DeviceTypesService {
  /* istanbul ignore stop */
  constructor(
    @Inject(PLUGIN_REGISTRATIONS.devices)
    private readonly deviceRegistrations: PluginDeviceRegistration[],
    @Inject(JsonSchemaGeneratorService)
    private readonly jsonSchemaGenerator: JsonSchemaGeneratorService,
  ) {}

  async getAll() {
    const deviceNames = this.deviceRegistrations.map((device) => device.id);

    const anyOfOutput = await Promise.all(
      this.deviceRegistrations.map(async (registration) => {
        const device = registration.instance;
        const propertyConfig = await device.getConfigOptions({});

        return await this.jsonSchemaGenerator.generateIfSchema(
          {
            properties: {
              type: {
                const: registration.id,
              },
            },
          },
          propertyConfig,
        );
      }),
    );

    return await this.jsonSchemaGenerator.generateSchema(
      'Device Configuration',
      'Configuration for the selected device type',
      {
        name: {
          type: 'string',
          title: 'Device Name',
        },
        type: {
          type: 'string',
          title: 'Device Type',
          enum: deviceNames,
        },
      },
      {
        anyOf: anyOfOutput,
      },
    );
  }

  async getByNameRaw(name: string) {
    return this.resolveDevice(name);
  }

  private resolveDevice(deviceTypeId: string): Device<any> {
    const registration = this.deviceRegistrations.find(
      (entry) => entry.id === deviceTypeId,
    );
    if (!registration) {
      throw new DeviceTypeNotFoundError(deviceTypeId);
    }

    return registration.instance;
  }
}
