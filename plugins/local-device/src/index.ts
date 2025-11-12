import { definePlugin, PLUGIN_API_VERSION } from '@overtheairbrew/sdk';
import { LocalDeviceDummyActor } from './actor.js';
import { LocalDevice } from './device.js';
import { LocalDeviceModule } from './module.js';
import { LocalDeviceDummySensor } from './sensor.js';

export default definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@overtheairbrew/local-device-plugin',
  name: 'Local device plugin',
  module: LocalDeviceModule,
  capabilities: {
    devices: [LocalDevice],
    actors: [LocalDeviceDummyActor],
    sensors: [LocalDeviceDummySensor],
  },
});
