import Docker from 'dockerode';
import { Injectable, Logger } from '@nestjs/common';
import { PassThrough } from 'node:stream';
import type {
  PluginLifecycleMessage,
  PluginRuntime,
  PluginRuntimeStartOptions,
  PluginRuntimeWorker,
} from './runtime.contract.js';

type DockerContainerHandle = { id: string };

export interface DockerPluginRuntimeOptions {
  socketPath?: string;
  image: string;
  workerScriptPath: string;
  hostDistPath: string;
  hostNodeModulesPath: string;
  memory?: string;
  cpus?: string;
  pidsLimit?: number;
  heartbeatIntervalMs?: number;
  env?: Record<string, string>;
}

type ResolvedDockerPluginRuntimeOptions = {
  socketPath: string;
  image: string;
  workerScriptPath: string;
  hostDistPath: string;
  hostNodeModulesPath: string;
  memory: string;
  cpus: string;
  pidsLimit: number;
  heartbeatIntervalMs: number;
  env?: Record<string, string>;
};

const DEFAULT_DOCKER_PLUGIN_RUNTIME_OPTIONS = {
  socketPath: '/var/run/docker.sock',
  memory: '256m',
  cpus: '0.5',
  pidsLimit: 128,
  heartbeatIntervalMs: 15_000,
} as const;

@Injectable()
export class DockerPluginRuntime implements PluginRuntime {
  private readonly logger = new Logger(DockerPluginRuntime.name);
  private readonly docker: Docker;
  private readonly containers = new Map<string, DockerContainerHandle>();
  private readonly options: ResolvedDockerPluginRuntimeOptions;

  constructor(options: DockerPluginRuntimeOptions) {
    this.options = {
      ...DEFAULT_DOCKER_PLUGIN_RUNTIME_OPTIONS,
      ...options,
    };
    this.docker = new Docker({ socketPath: this.options.socketPath });
  }

  async start(
    options: PluginRuntimeStartOptions,
  ): Promise<PluginRuntimeWorker> {
    const containerName = `brewery-plugin-${options.packageName.replace(
      /[^a-zA-Z0-9_.-]/g,
      '-',
    )}`;

    await this.removeExistingContainer(containerName);

    const container = await this.docker.createContainer({
      name: containerName,
      Image: this.options.image,
      Tty: false,
      OpenStdin: false,
      AttachStdout: true,
      AttachStderr: true,
      Cmd: [
        'node',
        this.options.workerScriptPath,
        '/app/plugin-installation',
        options.packageName,
        JSON.stringify(options.configuration),
        options.version,
        String(this.options.heartbeatIntervalMs),
      ],
      HostConfig: {
        Binds: [
          `${options.installationDirectory}:/app/plugin-installation:ro`,
          `${this.options.hostDistPath}:/app/dist/src:ro`,
          `${this.options.hostNodeModulesPath}:/app/node_modules:ro`,
        ],
        Memory: this.parseMemory(this.options.memory),
        NanoCpus: this.parseCpus(this.options.cpus),
        PidsLimit: this.options.pidsLimit,
        ReadonlyRootfs: true,
        CapDrop: ['ALL'],
        SecurityOpt: ['no-new-privileges'],
        NetworkMode: 'host',
      },
      Env: Object.entries(this.options.env ?? {}).map(
        ([key, value]) => `${key}=${value}`,
      ),
      Labels: {
        'brewery-platform.plugin': options.packageName,
        'brewery-platform.plugin-version': options.version,
      },
    });

    const handle = { id: container.id };
    this.containers.set(options.packageName, handle);

    const attachStream = await container.attach({
      stream: true,
      stdout: true,
      stderr: true,
    });
    const stdout = new PassThrough();
    const stderr = new PassThrough();
    this.docker.modem.demuxStream(attachStream, stdout, stderr);
    stdout.on('data', (chunk: Buffer) => {
      const text = chunk.toString('utf8');
      for (const line of text.split('\n')) {
        if (line.startsWith('__BREWERY_PLUGIN_IPC__:')) {
          try {
            options.onMessage(
              JSON.parse(
                line.slice('__BREWERY_PLUGIN_IPC__:'.length),
              ) as PluginLifecycleMessage,
            );
          } catch (error) {
            options.onError(
              error instanceof Error ? error : new Error(String(error)),
            );
          }
        } else if (line.trim()) {
          this.logger.debug(`[${options.packageName}] ${line.trim()}`);
        }
      }
    });
    stderr.on('data', (chunk: Buffer) =>
      this.logger.error(
        `[${options.packageName}] ${chunk.toString('utf8').trim()}`,
      ),
    );

    await container.start();

    const runtimeWorker: PluginRuntimeWorker = {
      handle,
      stop: async () => {
        await this.stopContainer(container);
        await container.remove({ force: true }).catch(() => undefined);
        this.containers.delete(options.packageName);
      },
    };

    this.attachContainerExit(container, options);
    return runtimeWorker;
  }

  async stop(packageName: string): Promise<void> {
    const handle = this.containers.get(packageName);
    if (!handle) return;
    const container = this.docker.getContainer(handle.id);
    await this.stopContainer(container);
    await container.remove({ force: true }).catch(() => undefined);
    this.containers.delete(packageName);
  }

  async inspect(packageName: string): Promise<{
    running: boolean;
    pid?: number;
  }> {
    const handle = this.containers.get(packageName);
    if (!handle) return { running: false };
    const details = await this.docker.getContainer(handle.id).inspect();
    return {
      running: details.State?.Running ?? false,
      pid: details.State?.Pid,
    };
  }

  private async removeExistingContainer(name: string) {
    const existing = this.docker.getContainer(name);
    await existing.remove({ force: true }).catch(() => undefined);
  }

  private async stopContainer(container: Docker.Container) {
    await container
      .stop({ t: 5 })
      .catch(() => container.kill().catch(() => undefined));
  }

  private attachContainerExit(
    container: Docker.Container,
    options: PluginRuntimeStartOptions,
  ) {
    container
      .wait()
      .then((result) => {
        this.containers.delete(options.packageName);
        options.onExit(
          typeof result.StatusCode === 'number' ? result.StatusCode : null,
        );
      })
      .catch(options.onError);
  }

  private parseMemory(memory: string): number {
    const match = /^(\d+(?:\.\d+)?)\s*(m|mb|g|gb)$/i.exec(memory);
    if (!match) return 256 * 1024 * 1024;
    const value = Number(match[1]);
    const unit = match[2].toLowerCase();
    if (unit.startsWith('g')) return value * 1024 * 1024 * 1024;
    return value * 1024 * 1024;
  }

  private parseCpus(cpus: string): number {
    return Math.round(Number(cpus) * 1_000_000_000);
  }
}
