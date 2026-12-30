import { Injectable, Logger } from '@nestjs/common';
import { fork } from 'node:child_process';
import { join } from 'node:path';
import {
  PluginLifecycleMessage,
  PluginRuntime,
  PluginRuntimeStartOptions,
  PluginRuntimeWorker,
} from './runtime.contract.js';

@Injectable()
export class ProcessPluginRuntime implements PluginRuntime {
  private readonly logger = new Logger(ProcessPluginRuntime.name);
  private readonly workers = new Map<string, PluginRuntimeWorker>();

  async start(
    options: PluginRuntimeStartOptions,
  ): Promise<PluginRuntimeWorker> {
    const worker = fork(
      options.workerScriptPath,
      [
        options.installationDirectory,
        options.packageName,
        JSON.stringify(options.configuration),
        options.version,
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      },
    );

    worker.stdout?.on('data', (data) =>
      this.logger.debug(`[${options.packageName}] ${String(data).trim()}`),
    );
    worker.stderr?.on('data', (data) =>
      this.logger.error(`[${options.packageName}] ${String(data).trim()}`),
    );
    worker.on('message', (message) =>
      options.onMessage(message as PluginLifecycleMessage),
    );
    worker.once('error', options.onError);
    worker.once('exit', (code) => options.onExit(code));

    const runtimeWorker: PluginRuntimeWorker = {
      handle: worker,
      stop: async () => {
        if (!worker.connected) {
          worker.kill('SIGTERM');
          return;
        }
        await new Promise<void>((resolve) => {
          const timeout = setTimeout(() => {
            worker.kill('SIGTERM');
            resolve();
          }, 5_000);
          worker.once('exit', () => {
            clearTimeout(timeout);
            resolve();
          });
          worker.send('shutdown');
        });
      },
    };

    this.workers.set(options.packageName, runtimeWorker);
    return runtimeWorker;
  }

  async stop(packageName: string): Promise<void> {
    const worker = this.workers.get(packageName);
    if (!worker) return;
    this.workers.delete(packageName);
    await worker.stop();
  }

  async inspect(packageName: string): Promise<{
    running: boolean;
    pid?: number;
  }> {
    const worker = this.workers.get(packageName);
    if (!worker) return { running: false };
    const process = worker.handle as ReturnType<typeof fork>;
    return {
      running: process.connected,
      pid: process.pid,
    };
  }
}
