export interface PluginTelemetryReading {
  deviceId: string;
  sensorId: string;
  value: number;
  recordedAt?: Date;
}

export abstract class PluginTelemetryPublisher {
  abstract publishReading(reading: PluginTelemetryReading): Promise<void>;
}

export interface PluginMqttMessage {
  topic: string;
  payload: unknown;
  retain?: boolean;
  qos?: 0 | 1 | 2;
}

export abstract class PluginMqttPublisher {
  abstract publish(message: PluginMqttMessage): Promise<void>;
}

export abstract class PluginContext {
  abstract readonly pluginId: string;
  abstract readonly version: string;
  abstract getConfiguration<T>(): T;
}

export type PluginCapabilitiesSummary = {
  devices: string[];
  sensors: string[];
  actors: string[];
  logics: string[];
};

export type PluginWorkerLifecycleMessage =
  | {
      type: 'register';
      pluginId: string;
      version: string;
      capabilities: PluginCapabilitiesSummary;
    }
  | {
      type: 'ready';
      pluginId: string;
      version: string;
    }
  | {
      type: 'heartbeat';
      pluginId: string;
      pid: number;
      uptimeMs: number;
    }
  | {
      type: 'error';
      pluginId?: string;
      error: string;
    };
