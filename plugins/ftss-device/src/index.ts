import { definePlugin, PLUGIN_API_VERSION } from '@overtheairbrew/sdk';
import { FtssDeviceActor } from './actor/index.js';
import { FtssDevice } from './device.js';
import { FtssDeviceModule } from './module.js';
import { FtssDeviceSensor } from './sensors/index.js';

const config = definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@overtheairbrew/ftss-device-plugin',
  name: 'FTSS device plugin',
  module: FtssDeviceModule,
  capabilities: {
    devices: [FtssDevice],
    actors: [FtssDeviceActor],
    sensors: [FtssDeviceSensor],
  },
});

export default config;
