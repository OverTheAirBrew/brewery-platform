import { Logger } from '@nestjs/common';
import Docker from 'dockerode';
import type { PluginRuntime } from './runtime.contract.js';

export async function selectPluginRuntime(options: {
  preferredRuntime: 'process' | 'docker';
  dockerSocketPath: string;
  processRuntime: PluginRuntime;
  dockerRuntime: PluginRuntime;
  loggerContext?: string;
}): Promise<PluginRuntime> {
  if (options.preferredRuntime === 'process') {
    return options.processRuntime;
  }

  try {
    const docker = new Docker({ socketPath: options.dockerSocketPath });
    await docker.ping();
    return options.dockerRuntime;
  } catch (error) {
    new Logger(options.loggerContext ?? 'PluginMarketplaceModule').warn(
      `Docker runtime unavailable; falling back to process runtime: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return options.processRuntime;
  }
}
