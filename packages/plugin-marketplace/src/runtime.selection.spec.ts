import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PluginRuntime } from './runtime.contract.js';

const dockerConstructorMock = vi.hoisted(() => vi.fn());
const dockerPingMock = vi.hoisted(() => vi.fn());
const loggerWarnMock = vi.hoisted(() => vi.fn());

vi.mock('dockerode', () => ({
  default: class DockerMock {
    constructor(options: unknown) {
      dockerConstructorMock(options);
    }

    ping() {
      return dockerPingMock();
    }
  },
}));

vi.mock('@nestjs/common', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@nestjs/common')>();
  return {
    ...actual,
    Logger: class LoggerMock {
      warn = loggerWarnMock;
    },
  };
});

import { selectPluginRuntime } from './runtime.selection.js';

function createRuntimeMock(): PluginRuntime {
  return {
    start: vi.fn(),
    stop: vi.fn(),
    inspect: vi.fn(),
  };
}

describe('selectPluginRuntime', () => {
  beforeEach(() => {
    dockerConstructorMock.mockReset();
    dockerPingMock.mockReset();
    loggerWarnMock.mockReset();
  });

  it('returns process runtime when configured', async () => {
    const processRuntime = createRuntimeMock();
    const dockerRuntime = createRuntimeMock();

    const runtime = await selectPluginRuntime({
      preferredRuntime: 'process',
      dockerSocketPath: '/custom.sock',
      processRuntime,
      dockerRuntime,
    });

    expect(runtime).toBe(processRuntime);
    expect(dockerConstructorMock).not.toHaveBeenCalled();
  });

  it('returns docker runtime when docker ping succeeds', async () => {
    dockerPingMock.mockResolvedValue(undefined);
    const processRuntime = createRuntimeMock();
    const dockerRuntime = createRuntimeMock();

    const runtime = await selectPluginRuntime({
      preferredRuntime: 'docker',
      dockerSocketPath: '/custom.sock',
      processRuntime,
      dockerRuntime,
    });

    expect(runtime).toBe(dockerRuntime);
    expect(dockerConstructorMock).toHaveBeenCalledWith({
      socketPath: '/custom.sock',
    });
  });

  it('falls back to process runtime when docker ping fails', async () => {
    dockerPingMock.mockRejectedValue(new Error('docker not available'));
    const processRuntime = createRuntimeMock();
    const dockerRuntime = createRuntimeMock();

    const runtime = await selectPluginRuntime({
      preferredRuntime: 'docker',
      dockerSocketPath: '/custom.sock',
      processRuntime,
      dockerRuntime,
      loggerContext: 'TestContext',
    });

    expect(runtime).toBe(processRuntime);
    expect(loggerWarnMock).toHaveBeenCalledWith(
      expect.stringContaining('falling back to process runtime'),
    );
  });
});
