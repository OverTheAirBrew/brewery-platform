export * from './define-plugin.js';
export * from './host.js';
export * from './module.js';
export * from './tokens.js';
export * from './types.js';
export * from './base-types/index.js';
export * from './configuration-schema.js';
export * from './message-pattern.js';

export const SensorIdentifier = Symbol.for(
  '@overtheairbrew/sdk/sensor-identifier',
);
export const ActorIdentifier = Symbol.for(
  '@overtheairbrew/sdk/actor-identifier',
);
