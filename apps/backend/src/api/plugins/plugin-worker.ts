import { NestFactory } from '@nestjs/core';
import {
  assertPluginManifest,
  PluginConfiguration,
  PluginContext,
  PluginContextToken,
  PluginMqttMessage,
  PluginMqttPublisher,
  PluginMqttPublisherToken,
  PluginTelemetryPublisher,
  PluginTelemetryPublisherToken,
} from '@overtheairbrew/sdk';
import { ConfigModule } from '@nestjs/config';
import config from '../../config';
import { MqttClientModule } from '../../mqtt-client/mqtt-client.module';
import { MqttService } from '../../mqtt-client/mqtt-client.service';
import { InternalEventsModule } from '../../internal-events/internal-events.module';
import { QUEUE_NAME } from '../../api/telemetry/telemetry.abstractions';
import { CustomQueue } from '../../internal-events/internal-events.service';
import { SensorReading } from '../../internal-events/events/sensor-reading';
import { MqttMessage } from '@overtheairbrew/mqtt';
import { loadPluginPackage } from '../../plugins/load-plugin-package';
import { PluginWorkerLifecycleMessage } from '@overtheairbrew/sdk';

class PluginWorkerMqttMessage extends MqttMessage<unknown> {
  constructor(private readonly outgoingMessage: PluginMqttMessage) {
    super(outgoingMessage.payload, {
      qos: outgoingMessage.qos,
      retain: outgoingMessage.retain,
    });
  }

  protected topic = () => this.outgoingMessage.topic;
}

async function run() {
  const [
    installationDirectory,
    packageName,
    encodedConfig,
    version,
    heartbeatIntervalArgument,
  ] = process.argv.slice(2);
  const heartbeatIntervalMs = Number(heartbeatIntervalArgument || 15_000);

  const loadedPackage = await loadPluginPackage(
    packageName,
    installationDirectory,
  );
  const manifest = loadedPackage.default;

  assertPluginManifest(manifest);

  if (!manifest || manifest.id !== packageName) {
    throw new Error(
      `Package ${packageName} must default-export a plugin manifest with the same id`,
    );
  }

  const configuration = JSON.parse(encodedConfig);
  const contextValue = {
    pluginId: manifest.id,
    version,
    getConfiguration: () => configuration,
  };

  const app = await NestFactory.createApplicationContext(
    {
      module: class PluginWorkerRootModule {},
      global: true,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [config],
        }),
        MqttClientModule,
        InternalEventsModule.register(QUEUE_NAME),
        manifest.module,
      ],
      providers: [
        {
          provide: PluginContext,
          useValue: contextValue,
        },
        {
          provide: PluginContextToken,
          useValue: contextValue,
        },
        {
          provide: PluginConfiguration,
          useValue: configuration,
        },
        {
          provide: PluginMqttPublisherToken,
          useFactory: (mqttService: MqttService) =>
            ({
              publish: async (message: PluginMqttMessage) => {
                mqttService.sendMessage(new PluginWorkerMqttMessage(message));
              },
            }) satisfies PluginMqttPublisher,
          inject: [MqttService],
        },
        {
          provide: PluginTelemetryPublisherToken,
          useFactory: (queue: CustomQueue) =>
            ({
              publishReading: async (reading) => {
                await queue.sendMessage(
                  new SensorReading({
                    device_id: reading.deviceId,
                    sensor_id: reading.sensorId,
                    value: reading.value,
                  }),
                );
              },
            }) satisfies PluginTelemetryPublisher,
          inject: [QUEUE_NAME],
        },
      ],
      exports: [
        PluginContext,
        PluginContextToken,
        PluginConfiguration,
        PluginMqttPublisherToken,
        PluginTelemetryPublisherToken,
      ],
    },
    { logger: ['error', 'warn'] },
  );

  const sendLifecycle = (message: PluginWorkerLifecycleMessage) => {
    if (process.send) {
      process.send(message);
    } else {
      process.stdout.write(
        `__BREWERY_PLUGIN_IPC__:${JSON.stringify(message)}\n`,
      );
    }
  };

  sendLifecycle({
    type: 'register',
    pluginId: manifest.id,
    version,
    capabilities: {
      devices: (manifest.capabilities?.devices ?? []).map(
        (provider) => provider.name,
      ),
      sensors: (manifest.capabilities?.sensors ?? []).map(
        (provider) => provider.name,
      ),
      actors: (manifest.capabilities?.actors ?? []).map(
        (provider) => provider.name,
      ),
      logics: (manifest.capabilities?.logics ?? []).map(
        (provider) => provider.name,
      ),
    },
  });
  sendLifecycle({ type: 'ready', pluginId: manifest.id, version });

  const heartbeatStartedAt = Date.now();
  const heartbeat = setInterval(() => {
    sendLifecycle({
      type: 'heartbeat',
      pluginId: manifest.id,
      pid: process.pid,
      uptimeMs: Date.now() - heartbeatStartedAt,
    });
  }, heartbeatIntervalMs);
  heartbeat.unref();

  const shutdown = async () => {
    clearInterval(heartbeat);
    await app.close();
    process.exit(0);
  };

  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  process.once('message', (message) => {
    if (message === 'shutdown') {
      void shutdown();
    }
  });
}

run().catch((error: unknown) => {
  process.send?.({
    type: 'error',
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
