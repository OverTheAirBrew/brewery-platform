import { beforeEach, describe, expect, it, vi } from 'vitest';

const dockerConstructorMock = vi.hoisted(() => vi.fn());
const createContainerMock = vi.hoisted(() => vi.fn());
const getContainerMock = vi.hoisted(() => vi.fn());
const demuxStreamMock = vi.hoisted(() => vi.fn());

const attachMock = vi.hoisted(() => vi.fn());
const startMock = vi.hoisted(() => vi.fn());
const waitMock = vi.hoisted(() => vi.fn());
const removeMock = vi.hoisted(() => vi.fn());
const stopMock = vi.hoisted(() => vi.fn());
const killMock = vi.hoisted(() => vi.fn());
const inspectMock = vi.hoisted(() => vi.fn());

const containerRef = vi.hoisted(() => ({
  id: 'container-id',
  attach: attachMock,
  start: startMock,
  wait: waitMock,
  remove: removeMock,
  stop: stopMock,
  kill: killMock,
  inspect: inspectMock,
}));

vi.mock('dockerode', () => ({
  default: class DockerMock {
    modem = {
      demuxStream: demuxStreamMock,
    };

    constructor(options: unknown) {
      dockerConstructorMock(options);
    }

    createContainer = createContainerMock;

    getContainer = getContainerMock;
  },
}));

import { PassThrough } from 'node:stream';
import { DockerPluginRuntime } from './docker.runtime.js';

describe('DockerPluginRuntime', () => {
  beforeEach(() => {
    dockerConstructorMock.mockReset();
    createContainerMock.mockReset();
    getContainerMock.mockReset();
    demuxStreamMock.mockReset();
    attachMock.mockReset();
    startMock.mockReset();
    waitMock.mockReset();
    removeMock.mockReset();
    stopMock.mockReset();
    killMock.mockReset();
    inspectMock.mockReset();

    attachMock.mockResolvedValue(new PassThrough());
    startMock.mockResolvedValue(undefined);
    waitMock.mockReturnValue(new Promise(() => undefined));
    removeMock.mockResolvedValue(undefined);
    stopMock.mockResolvedValue(undefined);
    killMock.mockResolvedValue(undefined);
    inspectMock.mockResolvedValue({ State: { Running: true, Pid: 101 } });

    createContainerMock.mockResolvedValue(containerRef);
    getContainerMock.mockReturnValue(containerRef);
  });

  it('applies documented defaults when optional options are omitted', async () => {
    const runtime = new DockerPluginRuntime({
      image: 'node:24-alpine',
      workerScriptPath: '/app/dist/src/api/plugins/plugin-worker.js',
      hostDistPath: '/srv/backend/dist/src',
      hostNodeModulesPath: '/srv/node_modules',
    });

    await runtime.start({
      packageName: '@acme/plugin',
      version: '1.0.0',
      installationDirectory: '/tmp/plugin-install',
      workerScriptPath: '/ignored/by/docker/runtime.js',
      configuration: {},
      onMessage: vi.fn(),
      onError: vi.fn(),
      onExit: vi.fn(),
    });

    expect(dockerConstructorMock).toHaveBeenCalledWith({
      socketPath: '/var/run/docker.sock',
    });

    const createContainerInput = createContainerMock.mock.calls[0][0];
    expect(createContainerInput.Cmd.at(-1)).toBe('15000');
    expect(createContainerInput.HostConfig.Memory).toBe(256 * 1024 * 1024);
    expect(createContainerInput.HostConfig.NanoCpus).toBe(500_000_000);
    expect(createContainerInput.HostConfig.PidsLimit).toBe(128);
  });
});
