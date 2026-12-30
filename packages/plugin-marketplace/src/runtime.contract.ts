import { ChildProcess } from 'node:child_process';

export const PLUGIN_RUNTIME = Symbol.for(
  '@overtheairbrew/plugin-marketplace/runtime',
);

export type PluginLifecycleMessage =
  | {
      type: 'register';
      pluginId: string;
      version: string;
      capabilities: {
        devices: string[];
        sensors: string[];
        actors: string[];
        logics: string[];
      };
    }
  | { type: 'ready'; pluginId: string; version: string }
  | {
      type: 'heartbeat';
      pluginId: string;
      pid: number;
      uptimeMs: number;
    }
  | { type: 'error'; pluginId?: string; error: string };

export type PluginRuntimeWorker = {
  handle: ChildProcess | { id: string };
  stop(): Promise<void>;
};

export type PluginRuntimeStartOptions = {
  packageName: string;
  version: string;
  installationDirectory: string;
  workerScriptPath: string;
  configuration: Record<string, unknown>;
  onMessage(message: PluginLifecycleMessage): void;
  onError(error: Error): void;
  onExit(code: number | null): void;
};

export interface PluginRuntime {
  start(options: PluginRuntimeStartOptions): Promise<PluginRuntimeWorker>;
  stop(packageName: string): Promise<void>;
  inspect(packageName: string): Promise<{
    running: boolean;
    pid?: number;
  }>;
}
