import { Module } from '@nestjs/common';
import { ActorIdentifier, SensorIdentifier } from '@overtheairbrew/sdk';
import { FtssDeviceActor } from './actor/index.js';
import { FtssMqttProcessor } from './controller.js';
import { FtssDevice } from './device.js';
import { FtssDeviceSensor } from './sensors/index.js';

const Actors = [FtssDeviceActor];
const Sensors = [FtssDeviceSensor];

@Module({
  providers: [
    ...Actors,
    ...Sensors,
    {
      provide: ActorIdentifier,
      useFactory: (...actors: FtssDeviceActor[]) => actors || [],
      inject: Actors,
    },
    {
      provide: SensorIdentifier,
      useFactory: (...sensors: FtssDeviceSensor[]) => sensors || [],
      inject: Sensors,
    },
    FtssDevice,
  ],
  exports: [FtssDevice],
  controllers: [FtssMqttProcessor],
})
export class FtssDeviceModule {}
