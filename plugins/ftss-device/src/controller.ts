import { Controller, Inject, Logger } from '@nestjs/common';
import { Ctx, MqttContext, Payload } from '@nestjs/microservices';
import {
  MessagePattern,
  PluginTelemetryPublisher,
  PluginTelemetryPublisherToken,
} from '@overtheairbrew/sdk';
import z from 'zod';

const TemperatureReadingEnvelopeSchema = z
  .object({
    payload: z
      .object({
        value: z.number(),
        device_id: z.string().optional(),
        sensor_id: z.string().optional(),
      })
      .passthrough(),
  })
  .passthrough();

type TemperatureReadingEnvelope = z.infer<
  typeof TemperatureReadingEnvelopeSchema
>;

@Controller()
export class FtssMqttProcessor {
  private readonly logger = new Logger(FtssMqttProcessor.name);

  constructor(
    @Inject(PluginTelemetryPublisherToken)
    private readonly telemetryPublisher: PluginTelemetryPublisher,
  ) {}

  @MessagePattern('ftss/+/sensor/+/reading')
  async processSensorReading(
    @Ctx() context: MqttContext,
    @Payload() message: TemperatureReadingEnvelope,
  ) {
    try {
      const parsed = TemperatureReadingEnvelopeSchema.parse(message);
      const [, deviceId, , sensorId] = context.getTopic().split('/');

      await this.telemetryPublisher.publishReading({
        deviceId,
        sensorId,
        value: parsed.payload.value,
      });
    } catch (error) {
      this.logger.error('Failed to process FTSS sensor reading', error);
    }
  }
}
