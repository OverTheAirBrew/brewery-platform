import { describe, expect, it, vi } from 'vitest';
import { FtssMqttProcessor } from './controller.js';

describe('FtssMqttProcessor', () => {
  it('publishes parsed readings', async () => {
    const telemetryPublisher = {
      publishReading: vi.fn().mockResolvedValue(undefined),
    };
    const processor = new FtssMqttProcessor(telemetryPublisher);

    await processor.processSensorReading(
      { getTopic: () => 'ftss/device-1/sensor/sensor-1/reading' } as never,
      { payload: { value: 18.5 } },
    );

    expect(telemetryPublisher.publishReading).toHaveBeenCalledWith({
      deviceId: 'device-1',
      sensorId: 'sensor-1',
      value: 18.5,
    });
  });

  it('logs and swallows invalid payloads', async () => {
    const telemetryPublisher = {
      publishReading: vi.fn().mockResolvedValue(undefined),
    };
    const processor = new FtssMqttProcessor(telemetryPublisher);
    const loggerError = vi
      .spyOn((processor as any).logger, 'error')
      .mockImplementation(() => undefined);

    await processor.processSensorReading(
      { getTopic: () => 'ftss/device-1/sensor/sensor-1/reading' } as never,
      { payload: { value: 'invalid' } } as never,
    );

    expect(telemetryPublisher.publishReading).not.toHaveBeenCalled();
    expect(loggerError).toHaveBeenCalledWith(
      'Failed to process FTSS sensor reading',
      expect.anything(),
    );
  });
});
