import { ModelCtor } from 'sequelize-typescript';
import { ApiKey } from './entities/api-key.entity';
import { Device } from './entities/device.entity';
import { Sensor } from './entities/sensor.entity';

import { Telemetry } from './entities/telemetry.entity';
import { Vessel } from './entities/vessel.entity';
import { Actor } from './entities/actor.entity';
import { SingleUseCodes } from './entities/single-use-code.entity';
import { PluginInstallation } from './entities/plugin-installation.entity';
import { PluginRepository } from './entities/plugin-repository.entity';

export const REPOSITORIES = {
  ApiKeyRepository: Symbol('API_KEY_REPOSITORY'),
  DeviceRepository: Symbol('DEVICE_REPOSITORY'),
  SensorRepository: Symbol('SENSOR_REPOSITORY'),
  TelemetryRepository: Symbol('TELEMETRY_REPOSITORY'),
  VesselRepository: Symbol('VESSEL_REPOSITORY'),
  ActorRepository: Symbol('ACTOR_REPOSITORY'),
  SingleUseCodesRepository: Symbol('SINGLE_USE_CODE_REPOSITORY'),
  PluginInstallationRepository: Symbol('PLUGIN_INSTALLATION_REPOSITORY'),
  PluginRepositoryRepository: Symbol('PLUGIN_REPOSITORY_REPOSITORY'),
};

type ValueOf<T> = T[keyof T];

export const REPOSITORY_ENTITIES: {
  provide: ValueOf<typeof REPOSITORIES>;
  useValue: ModelCtor;
}[] = [
  {
    provide: REPOSITORIES.ApiKeyRepository,
    useValue: ApiKey,
  },
  {
    provide: REPOSITORIES.DeviceRepository,
    useValue: Device,
  },
  {
    provide: REPOSITORIES.SensorRepository,
    useValue: Sensor,
  },
  {
    provide: REPOSITORIES.TelemetryRepository,
    useValue: Telemetry,
  },
  {
    provide: REPOSITORIES.VesselRepository,
    useValue: Vessel,
  },
  {
    provide: REPOSITORIES.ActorRepository,
    useValue: Actor,
  },
  {
    provide: REPOSITORIES.SingleUseCodesRepository,
    useValue: SingleUseCodes,
  },
  {
    provide: REPOSITORIES.PluginInstallationRepository,
    useValue: PluginInstallation,
  },
  {
    provide: REPOSITORIES.PluginRepositoryRepository,
    useValue: PluginRepository,
  },
];
