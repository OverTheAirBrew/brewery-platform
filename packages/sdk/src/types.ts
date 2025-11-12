import type { Actor, Device, Logic, Sensor } from './base-types/index.js';
import type { Type } from '@nestjs/common';

export const PLUGIN_API_VERSION = 1 as const;
export const PLUGIN_SDK_VERSION = '0.1.0' as const;
export type PluginApiVersion = typeof PLUGIN_API_VERSION;

export interface PluginContribution<T> {
  id: string;
  provider: Type<T>;
}

export interface PluginCapabilities {
  readonly devices: readonly PluginContribution<Device<any>>[];
  readonly sensors: readonly PluginContribution<Sensor<any, any>>[];
  readonly actors: readonly PluginContribution<Actor<any, any>>[];
  readonly logics: readonly PluginContribution<Logic<any>>[];
}

export interface PluginCapabilitiesInput {
  devices?: Type<Device<any>>[];
  sensors?: Type<Sensor<any, any>>[];
  actors?: Type<Actor<any, any>>[];
  logics?: Type<Logic<any>>[];
}

export interface PluginManifest {
  apiVersion: PluginApiVersion;
  id: string;
  name: string;
  module: Type;
  capabilities: PluginCapabilities;
  description?: string;
}

export interface PluginManifestInput {
  apiVersion: PluginApiVersion;
  id: string;
  name: string;
  module: Type;
  capabilities?: PluginCapabilitiesInput;
  description?: string;
}
