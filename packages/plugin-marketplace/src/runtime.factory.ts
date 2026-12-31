import {
  DockerPluginRuntime,
  DockerPluginRuntimeOptions,
} from './docker.runtime.js';
import { ProcessPluginRuntime } from './process.runtime.js';
import type { PluginRuntime } from './runtime.contract.js';
import { selectPluginRuntime } from './runtime.selection.js';

export interface CreatePluginRuntimeOptions {
  preferredRuntime: 'process' | 'docker';
  dockerRuntimeOptions: DockerPluginRuntimeOptions;
  loggerContext?: string;
}

export async function createPluginRuntime(
  options: CreatePluginRuntimeOptions,
): Promise<PluginRuntime> {
  const processRuntime = new ProcessPluginRuntime();
  const dockerRuntime = new DockerPluginRuntime(options.dockerRuntimeOptions);

  return selectPluginRuntime({
    preferredRuntime: options.preferredRuntime,
    dockerSocketPath:
      options.dockerRuntimeOptions.socketPath ?? '/var/run/docker.sock',
    processRuntime,
    dockerRuntime,
    loggerContext: options.loggerContext,
  });
}
