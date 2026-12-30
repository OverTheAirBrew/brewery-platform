import { Inject, Injectable, Logger } from '@nestjs/common';
import { PLUGIN_MARKETPLACE_OPTIONS } from './options.js';
import type { PluginMarketplaceOptions } from './options.js';
import {
  PluginLifecycleMessage,
  PluginRuntime,
  PluginRuntimeWorker,
} from './runtime.contract.js';
import { PluginRuntimeRegistry } from './runtime.registry.js';

export type PluginWorkerDescriptor = {
  packageName: string;
  version: string;
  installationDirectory: string;
  configuration: Record<string, unknown>;
};

@Injectable()
export class PluginMarketplaceService {
  private readonly logger = new Logger(PluginMarketplaceService.name);
  private readonly workers = new Map<string, PluginRuntimeWorker>();
  private readonly restarting = new Set<string>();

  constructor(
    @Inject(PLUGIN_MARKETPLACE_OPTIONS)
    private readonly options: PluginMarketplaceOptions,
    private readonly registry: PluginRuntimeRegistry,
  ) {}

  async activate(descriptor: PluginWorkerDescriptor) {
    if (this.workers.has(descriptor.packageName)) {
      return this.health(descriptor.packageName);
    }

    this.registry.register(descriptor.packageName, {
      version: descriptor.version,
      state: 'starting',
    });

    let ready = false;
    let rejectStartup: ((error: Error) => void) | undefined;

    const runtime: PluginRuntime = this.options.runtime;
    const worker = await runtime.start({
      packageName: descriptor.packageName,
      version: descriptor.version,
      installationDirectory: descriptor.installationDirectory,
      workerScriptPath: this.options.workerScriptPath,
      configuration: descriptor.configuration,
      onMessage: (message) =>
        this.handleMessage(descriptor, message, () => {
          ready = true;
        }),
      onError: (error) => rejectStartup?.(error),
      onExit: (code) => {
        if (!this.workers.has(descriptor.packageName)) return;
        this.workers.delete(descriptor.packageName);
        this.registry.update(descriptor.packageName, {
          state: 'degraded',
          lastError: `Plugin process exited unexpectedly with code ${code}`,
        });
        if (!ready && rejectStartup) {
          rejectStartup(new Error(`Plugin process exited with code ${code}`));
        }
        this.scheduleRestart(descriptor);
      },
    });

    this.workers.set(descriptor.packageName, worker);

    await new Promise<void>((resolve, reject) => {
      rejectStartup = reject;
      const timeout = setTimeout(() => {
        void this.deactivate(descriptor.packageName);
        reject(
          new Error(
            `Plugin ${descriptor.packageName} did not start within ${
              this.options.startupTimeoutMs ?? 15_000
            }ms`,
          ),
        );
      }, this.options.startupTimeoutMs ?? 15_000);

      const checkReady = setInterval(() => {
        if (ready) {
          clearTimeout(timeout);
          clearInterval(checkReady);
          resolve();
        }
      }, 10);
      checkReady.unref();
    });

    return this.health(descriptor.packageName);
  }

  async deactivate(packageName: string) {
    const worker = this.workers.get(packageName);
    if (worker) {
      this.workers.delete(packageName);
      await worker.stop();
    }
    this.registry.update(packageName, {
      state: 'inactive',
      pid: undefined,
      uptimeMs: 0,
      lastError: undefined,
    });
  }

  health(packageName: string) {
    return (
      this.registry.get(packageName) ?? {
        packageName,
        state: 'inactive' as const,
        uptimeMs: 0,
        restartCount: 0,
        capabilities: {
          devices: [],
          sensors: [],
          actors: [],
          logics: [],
        },
      }
    );
  }

  healthList() {
    return this.registry.list();
  }

  private handleMessage(
    descriptor: PluginWorkerDescriptor,
    message: PluginLifecycleMessage,
    markReady: () => void,
  ) {
    if (message.type === 'register') {
      this.registry.update(descriptor.packageName, {
        version: message.version,
        state: 'starting',
        capabilities: message.capabilities,
      });
    } else if (message.type === 'heartbeat') {
      this.registry.heartbeat(
        descriptor.packageName,
        message.pid,
        message.uptimeMs,
      );
    } else if (message.type === 'ready') {
      this.registry.update(descriptor.packageName, {
        version: message.version,
        state: 'active',
        lastError: undefined,
      });
      markReady();
    } else if (message.type === 'error') {
      this.registry.update(descriptor.packageName, {
        state: 'error',
        lastError: message.error,
      });
    }
  }

  private scheduleRestart(descriptor: PluginWorkerDescriptor) {
    if (this.restarting.has(descriptor.packageName)) return;
    const restartCount = this.registry.incrementRestartCount(
      descriptor.packageName,
    );
    if (restartCount > (this.options.maxRestartCount ?? 3)) {
      this.registry.update(descriptor.packageName, {
        state: 'error',
        lastError: 'Plugin exceeded the maximum restart count',
      });
      return;
    }

    this.restarting.add(descriptor.packageName);
    const delay = 1_000 * 2 ** (restartCount - 1);
    setTimeout(() => {
      this.restarting.delete(descriptor.packageName);
      void this.activate(descriptor).catch((error) =>
        this.logger.error(
          `Failed to restart plugin ${descriptor.packageName}`,
          error,
        ),
      );
    }, delay);
  }
}
