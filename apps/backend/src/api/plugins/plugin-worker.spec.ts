import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  loadPluginPackage: vi.fn(),
  assertPluginManifest: vi.fn(),
  createApplicationContext: vi.fn(),
  close: vi.fn(async () => undefined),
  configForRoot: vi.fn(() => ({ module: 'config' })),
  registerInternalEvents: vi.fn(() => ({ module: 'internal-events' })),
}));

vi.mock('../../plugins/load-plugin-package', () => ({
  loadPluginPackage: mocks.loadPluginPackage,
}));

vi.mock('@nestjs/core', () => ({
  NestFactory: {
    createApplicationContext: mocks.createApplicationContext,
  },
}));

vi.mock('@nestjs/config', async () => {
  const actual = await vi.importActual('@nestjs/config');
  return {
    ...actual,
    ConfigModule: {
      forRoot: mocks.configForRoot,
    },
  };
});

vi.mock('../../mqtt-client/mqtt-client.module', () => ({
  MqttClientModule: { module: 'mqtt-client' },
}));

vi.mock('../../internal-events/internal-events.module', () => ({
  InternalEventsModule: {
    register: mocks.registerInternalEvents,
  },
}));

vi.mock('../../api/telemetry/telemetry.abstractions', () => ({
  QUEUE_NAME: 'test-queue',
}));

vi.mock('@overtheairbrew/sdk', async () => {
  const actual = await vi.importActual('@overtheairbrew/sdk');
  return {
    ...actual,
    assertPluginManifest: mocks.assertPluginManifest,
  };
});

function createManifest(id = '@acme/plugin') {
  class DeviceProvider {}
  class SensorProvider {}
  class ActorProvider {}
  class LogicProvider {}
  return {
    id,
    module: class TestPluginModule {},
    capabilities: {
      devices: [DeviceProvider],
      sensors: [SensorProvider],
      actors: [ActorProvider],
      logics: [LogicProvider],
    },
  };
}

describe('plugin-worker entrypoint', () => {
  const originalArgv = [...process.argv];
  const originalSend = process.send;
  const handlers: Record<string, (message?: unknown) => unknown> = {};

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    Object.keys(handlers).forEach((key) => delete handlers[key]);
    mocks.createApplicationContext.mockResolvedValue({
      close: mocks.close,
    });
    mocks.loadPluginPackage.mockResolvedValue({
      default: createManifest(),
    });
    mocks.assertPluginManifest.mockImplementation(() => undefined);
    process.argv = [
      'node',
      'plugin-worker',
      '/tmp/plugins',
      '@acme/plugin',
      '{"mode":"auto"}',
      '1.2.3',
      '100',
    ];
  });

  afterEach(() => {
    process.argv = [...originalArgv];
    (process as NodeJS.Process & { send?: NodeJS.Process['send'] }).send =
      originalSend;
    vi.restoreAllMocks();
  });

  it('emits register/ready/heartbeat and handles shutdown with ipc', async () => {
    const sendSpy = vi.fn();
    (process as NodeJS.Process & { send?: typeof sendSpy }).send = sendSpy;
    vi.spyOn(global, 'setInterval').mockImplementation(((
      callback: () => void,
    ) => {
      handlers.interval = callback;
      return { unref: vi.fn() } as unknown as NodeJS.Timeout;
    }) as typeof setInterval);
    const clearIntervalSpy = vi.spyOn(global, 'clearInterval');
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation(
        ((code?: number) => code as never) as typeof process.exit,
      );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    const rootModule = mocks.createApplicationContext.mock.calls[0]?.[0] as {
      providers: Array<{
        useValue?: {
          getConfiguration?: () => unknown;
        };
        useFactory?: (...args: unknown[]) => unknown;
        inject?: unknown[];
      }>;
    };
    const contextProvider = rootModule.providers.find(
      (provider) =>
        provider.useValue &&
        typeof provider.useValue.getConfiguration === 'function',
    );
    const mqttProvider = rootModule.providers.find(
      (provider) =>
        provider.inject?.length === 1 &&
        provider.inject[0] &&
        typeof provider.inject[0] === 'function' &&
        'name' in provider.inject[0] &&
        provider.inject[0].name === 'MqttService',
    );
    const telemetryProvider = rootModule.providers.find(
      (provider) =>
        provider.inject?.length === 1 && provider.inject[0] === 'test-queue',
    );
    const sendMessage = vi.fn();
    const queueSendMessage = vi.fn(async () => undefined);
    const mqttPublisher = mqttProvider?.useFactory?.({
      sendMessage,
    }) as { publish: (message: unknown) => Promise<void> };
    const telemetryPublisher = telemetryProvider?.useFactory?.({
      sendMessage: queueSendMessage,
    }) as {
      publishReading: (reading: {
        deviceId: string;
        sensorId: string;
        value: number;
      }) => Promise<void>;
    };

    expect(contextProvider?.useValue?.getConfiguration?.()).toEqual({
      mode: 'auto',
    });
    await mqttPublisher.publish({
      topic: 'device/data',
      payload: { value: 42 },
      qos: 0,
      retain: false,
    });
    const mqttMessage = sendMessage.mock.calls[0]?.[0] as {
      topic?: () => string;
    };
    expect(mqttMessage.topic?.()).toBe('device/data');
    await telemetryPublisher.publishReading({
      deviceId: '11111111-1111-4111-8111-111111111111',
      sensorId: '22222222-2222-4222-8222-222222222222',
      value: 42,
    });
    expect(sendMessage).toHaveBeenCalled();
    expect(queueSendMessage).toHaveBeenCalled();

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'register',
        pluginId: '@acme/plugin',
      }),
    );
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ready',
        pluginId: '@acme/plugin',
      }),
    );

    handlers.interval?.();
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'heartbeat',
        pluginId: '@acme/plugin',
      }),
    );

    handlers.message?.('not-shutdown');
    await handlers.message?.('shutdown');
    await handlers.SIGTERM?.();
    await handlers.SIGINT?.();
    expect(mocks.close).toHaveBeenCalled();
    expect(clearIntervalSpy).toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(0);
  });

  it('writes lifecycle messages to stdout when ipc is unavailable', async () => {
    (process as NodeJS.Process & { send?: NodeJS.Process['send'] }).send =
      undefined;
    const stdoutSpy = vi.spyOn(process.stdout, 'write').mockReturnValue(true);
    vi.spyOn(global, 'setInterval').mockImplementation(
      (() =>
        ({
          unref: vi.fn(),
        }) as unknown as NodeJS.Timeout) as typeof setInterval,
    );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);
    vi.spyOn(process, 'exit').mockImplementation(
      ((code?: number) => code as never) as typeof process.exit,
    );

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(stdoutSpy).toHaveBeenCalledWith(
      expect.stringContaining('__BREWERY_PLUGIN_IPC__:'),
    );
  });

  it('reports startup failures and exits with status 1', async () => {
    const sendSpy = vi.fn();
    (process as NodeJS.Process & { send?: typeof sendSpy }).send = sendSpy;
    vi.spyOn(global, 'setInterval').mockImplementation(
      (() =>
        ({
          unref: vi.fn(),
        }) as unknown as NodeJS.Timeout) as typeof setInterval,
    );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);
    const exitSpy = vi
      .spyOn(process, 'exit')
      .mockImplementation(
        ((code?: number) => code as never) as typeof process.exit,
      );
    mocks.loadPluginPackage.mockResolvedValue({
      default: createManifest('@acme/different'),
    });

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'error',
      }),
    );
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('uses default heartbeat interval when not provided', async () => {
    process.argv = [
      'node',
      'plugin-worker',
      '/tmp/plugins',
      '@acme/plugin',
      '{"mode":"auto"}',
      '1.2.3',
    ];
    const sendSpy = vi.fn();
    (process as NodeJS.Process & { send?: typeof sendSpy }).send = sendSpy;
    const setIntervalSpy = vi.spyOn(global, 'setInterval').mockImplementation(
      (() =>
        ({
          unref: vi.fn(),
        }) as unknown as NodeJS.Timeout) as typeof setInterval,
    );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);
    vi.spyOn(process, 'exit').mockImplementation(
      ((code?: number) => code as never) as typeof process.exit,
    );

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(setIntervalSpy).toHaveBeenCalledWith(expect.any(Function), 15_000);
  });

  it('registers empty capability arrays when manifest omits capabilities', async () => {
    const sendSpy = vi.fn();
    (process as NodeJS.Process & { send?: typeof sendSpy }).send = sendSpy;
    mocks.loadPluginPackage.mockResolvedValue({
      default: {
        id: '@acme/plugin',
        module: class TestPluginModule {},
      },
    });
    vi.spyOn(global, 'setInterval').mockImplementation(
      (() =>
        ({
          unref: vi.fn(),
        }) as unknown as NodeJS.Timeout) as typeof setInterval,
    );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);
    vi.spyOn(process, 'exit').mockImplementation(
      ((code?: number) => code as never) as typeof process.exit,
    );

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'register',
        capabilities: {
          devices: [],
          sensors: [],
          actors: [],
          logics: [],
        },
      }),
    );
  });

  it('serializes non-error startup failures', async () => {
    const sendSpy = vi.fn();
    (process as NodeJS.Process & { send?: typeof sendSpy }).send = sendSpy;
    vi.spyOn(global, 'setInterval').mockImplementation(
      (() =>
        ({
          unref: vi.fn(),
        }) as unknown as NodeJS.Timeout) as typeof setInterval,
    );
    vi.spyOn(process, 'once').mockImplementation(((
      event: string,
      callback: (message?: unknown) => unknown,
    ) => {
      handlers[event] = callback;
      return process;
    }) as typeof process.once);
    vi.spyOn(process, 'exit').mockImplementation(
      ((code?: number) => code as never) as typeof process.exit,
    );
    mocks.loadPluginPackage.mockRejectedValue('offline');

    await import('./plugin-worker');
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(sendSpy).toHaveBeenCalledWith({
      type: 'error',
      error: 'offline',
    });
  });
});
