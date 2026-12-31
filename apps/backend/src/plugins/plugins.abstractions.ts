import { Device, Logic } from '@overtheairbrew/sdk';

export type PluginDeviceRegistration = {
  id: string;
  instance: Device<any>;
};

export type PluginLogicRegistration = {
  id: string;
  instance: Logic<any>;
};

export const PLUGIN_REGISTRATIONS = {
  devices: Symbol.for('@overtheairbrew/backend/plugin-devices'),
  logics: Symbol.for('@overtheairbrew/backend/plugin-logics'),
};
