import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { PluginHostModule } from './plugin-host.module';
import { MqttService } from '../mqtt-client/mqtt-client.service';
import { QUEUE_NAME } from '../api/telemetry/telemetry.abstractions';
import { assertPluginManifest } from '@overtheairbrew/sdk';
import { PLUGIN_REGISTRATIONS as HOST_PLUGIN_REGISTRATIONS } from './plugins.abstractions';
import { ConfigModule } from '@nestjs/config';

describe('PluginHostModule', () => {
  it('resolves SDK host adapters for an ESM-only FTSS plugin', async () => {
    const loadedPackage =
      await import('../../../../plugins/ftss-device/dist/index.mjs');
    const manifest = loadedPackage.default;
    assertPluginManifest(manifest);
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [
            () => ({
              CONFIG: {
                mqtt: { MQTT_URL: 'mqtt://localhost:1883' },
                redis: { REDIS_URL: 'redis://localhost:6379' },
              },
            }),
          ],
        }),
        PluginHostModule.register([manifest]),
      ],
    })
      .overrideProvider(MqttService)
      .useValue({ sendMessage: () => undefined })
      .overrideProvider(QUEUE_NAME)
      .useValue({ sendMessage: () => undefined })
      .compile();

    const registrations = module.get(HOST_PLUGIN_REGISTRATIONS.devices) as {
      id: string;
    }[];

    expect(registrations).toHaveLength(1);
    expect(registrations[0].id).toBe('FtssDevice');
  });
});
