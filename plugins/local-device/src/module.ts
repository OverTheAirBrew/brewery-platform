import { Module } from '@nestjs/common';
import { ActorIdentifier, SensorIdentifier } from '@overtheairbrew/sdk';
import { LocalDeviceDummyActor } from './actor.js';
import { LocalDevice } from './device.js';
import { LocalDeviceDummySensor } from './sensor.js';

const Actors = [LocalDeviceDummyActor];
const Sensors = [LocalDeviceDummySensor];

@Module({
  providers: [
    ...Actors,
    ...Sensors,
    {
      provide: ActorIdentifier,
      useFactory: (...actors: LocalDeviceDummyActor[]) => actors,
      inject: Actors,
    },
    {
      provide: SensorIdentifier,
      useFactory: (...sensors: LocalDeviceDummySensor[]) => sensors,
      inject: Sensors,
    },
    LocalDevice,
  ],
  exports: [LocalDevice],
})
export class LocalDeviceModule {}
