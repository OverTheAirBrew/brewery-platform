import { DynamicModule, Module } from '@nestjs/common';
import { MqttMessage } from '@overtheairbrew/mqtt';
import {
  PluginManifest,
  PluginMqttMessage,
  PluginMqttPublisher,
  PluginMqttPublisherToken,
  PluginTelemetryPublisher,
  PluginTelemetryPublisherToken,
} from '@overtheairbrew/sdk';
import { MqttService } from '../mqtt-client/mqtt-client.service';
import { CustomQueue } from '../internal-events/internal-events.service';
import { SensorReading } from '../internal-events/events/sensor-reading';
import { QUEUE_NAME } from '../api/telemetry/telemetry.abstractions';
import { MqttClientModule } from '../mqtt-client/mqtt-client.module';
import { InternalEventsModule } from '../internal-events/internal-events.module';
import {
  PLUGIN_REGISTRATIONS,
  PluginDeviceRegistration,
  PluginLogicRegistration,
} from './plugins.abstractions';

class PluginHostMqttMessage extends MqttMessage<unknown> {
  constructor(private readonly outgoingMessage: PluginMqttMessage) {
    super(outgoingMessage.payload, {
      qos: outgoingMessage.qos,
      retain: outgoingMessage.retain,
    });
  }

  protected topic = () => this.outgoingMessage.topic;
}

@Module({})
export class PluginHostModule {
  static register(manifests: readonly PluginManifest[]): DynamicModule {
    const modules = manifests.map((manifest) => manifest.module);
    const deviceProviders = manifests.flatMap((manifest) =>
      manifest.capabilities.devices.map(
        (contribution) => contribution.provider,
      ),
    );
    const logicProviders = manifests.flatMap((manifest) =>
      manifest.capabilities.logics.map((contribution) => contribution.provider),
    );
    const deviceDefinitions = manifests.flatMap((manifest) =>
      manifest.capabilities.devices.map(({ id, provider }) => ({
        id,
        provider,
      })),
    );
    const logicDefinitions = manifests.flatMap((manifest) =>
      manifest.capabilities.logics.map(({ id, provider }) => ({
        id,
        provider,
      })),
    );

    return {
      global: true,
      module: PluginHostModule,
      imports: [
        MqttClientModule,
        InternalEventsModule.register(QUEUE_NAME),
        ...modules,
      ],
      providers: [
        {
          provide: PluginMqttPublisherToken,
          useFactory: (mqttService: MqttService) =>
            ({
              publish: async (message: PluginMqttMessage) => {
                mqttService.sendMessage(new PluginHostMqttMessage(message));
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
        {
          provide: PLUGIN_REGISTRATIONS.devices,
          useFactory: (
            ...instances: PluginDeviceRegistration['instance'][]
          ): PluginDeviceRegistration[] =>
            deviceDefinitions.map((definition, index) => ({
              id: definition.id,
              instance: instances[index],
            })),
          inject: deviceProviders,
        },
        {
          provide: PLUGIN_REGISTRATIONS.logics,
          useFactory: (
            ...instances: PluginLogicRegistration['instance'][]
          ): PluginLogicRegistration[] =>
            logicDefinitions.map((definition, index) => ({
              id: definition.id,
              instance: instances[index],
            })),
          inject: logicProviders,
        },
      ],
      exports: [
        PluginMqttPublisherToken,
        PluginTelemetryPublisherToken,
        PLUGIN_REGISTRATIONS.devices,
        PLUGIN_REGISTRATIONS.logics,
      ],
    };
  }
}
