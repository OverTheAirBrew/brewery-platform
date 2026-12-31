import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import Docker from 'dockerode';
import { afterEach, describe, expect, it } from 'vitest';
import { DockerPluginRuntime } from './docker.runtime.js';
import { ProcessPluginRuntime } from './process.runtime.js';
import { PluginRuntimeRegistry } from './runtime.registry.js';
import { PluginMarketplaceService } from './service.js';

const WORKER_SCRIPT_CONTENT = `
const send = (message) => {
  if (process.send) {
    process.send(message);
    return;
  }
  process.stdout.write('__BREWERY_PLUGIN_IPC__:' + JSON.stringify(message) + '\\n');
};

const [, packageName, , version, heartbeatArgument] = process.argv.slice(2);
const heartbeatIntervalMs = Number(heartbeatArgument || 25);

send({
  type: 'register',
  pluginId: packageName,
  version,
  capabilities: {
    devices: [],
    sensors: [],
    actors: [],
    logics: [],
  },
});
send({ type: 'ready', pluginId: packageName, version });

const startedAt = Date.now();
const heartbeat = setInterval(() => {
  send({
    type: 'heartbeat',
    pluginId: packageName,
    pid: process.pid,
    uptimeMs: Date.now() - startedAt,
  });
}, heartbeatIntervalMs);

const shutdown = () => {
  clearInterval(heartbeat);
  process.exit(0);
};

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
process.on('message', (message) => {
  if (message === 'shutdown') shutdown();
});
`;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('runtime mode e2e', () => {
  const tmpRoots: string[] = [];

  afterEach(async () => {
    await Promise.all(
      tmpRoots
        .splice(0, tmpRoots.length)
        .map((path) => rm(path, { recursive: true, force: true })),
    );
  });

  async function createFixture() {
    const root = await mkdtemp(join(tmpdir(), 'plugin-marketplace-e2e-'));
    tmpRoots.push(root);

    const hostDistPath = join(root, 'dist-src');
    const hostNodeModulesPath = join(root, 'node_modules');
    const installationDirectory = join(root, 'installation');
    const workerRelativePath = join('api', 'plugins', 'plugin-worker.js');
    const processWorkerScriptPath = join(hostDistPath, workerRelativePath);

    await mkdir(join(hostDistPath, 'api', 'plugins'), { recursive: true });
    await mkdir(hostNodeModulesPath, { recursive: true });
    await mkdir(installationDirectory, { recursive: true });
    await writeFile(processWorkerScriptPath, WORKER_SCRIPT_CONTENT);

    return {
      hostDistPath,
      hostNodeModulesPath,
      installationDirectory,
      processWorkerScriptPath,
    };
  }

  function createDescriptor(installationDirectory: string) {
    return {
      packageName: '@e2e/runtime-plugin',
      version: '1.0.0',
      installationDirectory,
      configuration: {},
    };
  }

  async function ensureImage(docker: Docker, image: string) {
    const images = await docker.listImages();
    const found = images.some((entry) =>
      (entry.RepoTags ?? []).includes(image),
    );
    if (found) return;

    const stream = await docker.pull(image);
    await new Promise<void>((resolve, reject) => {
      docker.modem.followProgress(stream, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  it('activates and deactivates using in-process runtime', async () => {
    const fixture = await createFixture();
    const runtime = new ProcessPluginRuntime();
    const service = new PluginMarketplaceService(
      {
        runtime,
        workerScriptPath: fixture.processWorkerScriptPath,
        startupTimeoutMs: 2_000,
        heartbeatIntervalMs: 25,
      },
      new PluginRuntimeRegistry(),
    );
    const descriptor = createDescriptor(fixture.installationDirectory);

    const status = await service.activate(descriptor);
    expect(status.state).toBe('active');

    await wait(60);
    expect(
      service.health(descriptor.packageName).lastHeartbeatAt,
    ).toBeDefined();

    await service.deactivate(descriptor.packageName);
    expect(service.health(descriptor.packageName).state).toBe('inactive');
  });

  it('activates and deactivates using docker runtime', async () => {
    const fixture = await createFixture();
    const docker = new Docker({ socketPath: '/var/run/docker.sock' });
    await docker.ping();
    await ensureImage(docker, 'node:24-alpine');

    const runtime = new DockerPluginRuntime({
      image: 'node:24-alpine',
      workerScriptPath: '/app/dist/src/api/plugins/plugin-worker.js',
      hostDistPath: fixture.hostDistPath,
      hostNodeModulesPath: fixture.hostNodeModulesPath,
    });
    const service = new PluginMarketplaceService(
      {
        runtime,
        workerScriptPath: fixture.processWorkerScriptPath,
        startupTimeoutMs: 10_000,
        heartbeatIntervalMs: 25,
      },
      new PluginRuntimeRegistry(),
    );
    const descriptor = createDescriptor(fixture.installationDirectory);

    const status = await service.activate(descriptor);
    expect(status.state).toBe('active');
    expect(service.health(descriptor.packageName).lastError).toBeUndefined();
    await expect(runtime.inspect(descriptor.packageName)).resolves.toEqual(
      expect.objectContaining({ running: true }),
    );

    await wait(1_000);
    await service.deactivate(descriptor.packageName);
    expect(service.health(descriptor.packageName).state).toBe('inactive');
  }, 30_000);
});
