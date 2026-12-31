import { DynamicModule, Module } from '@nestjs/common';
import { DataModule } from '../../data/data.module';
import { PluginMarketplaceController } from './plugin-marketplace.controller';
import { PluginMarketplaceService } from './plugin-marketplace.service';
import { PluginPackagePolicyService } from './plugin-package-policy';
import { PluginRepositoryService } from './plugin-repository.service';
import { ConfigService } from '@nestjs/config';
import { ConfigType } from '../../config';
import { PluginMarketplaceDiscoveryService } from './plugin-marketplace.discovery';
import {
  createPluginRuntime,
  PluginMarketplaceModule as RuntimePluginMarketplaceModule,
  PluginMarketplaceOptions,
} from '@overtheairbrew/plugin-marketplace';
import { join } from 'path';
import type { PluginMarketplaceModuleAsyncOptions } from '@overtheairbrew/plugin-marketplace';

async function createMarketplaceOptions(
  configService: ConfigService,
): Promise<PluginMarketplaceOptions> {
  const config = configService.getOrThrow<ConfigType>('CONFIG');
  const marketplaceConfig = config.pluginMarketplace;
  return {
    runtime: await createPluginRuntime({
      preferredRuntime: marketplaceConfig.PLUGIN_RUNTIME,
      dockerRuntimeOptions: {
        socketPath: marketplaceConfig.PLUGIN_DOCKER_SOCKET,
        image: marketplaceConfig.PLUGIN_DOCKER_IMAGE,
        workerScriptPath: '/app/dist/src/api/plugins/plugin-worker.js',
        hostDistPath: join(process.cwd(), 'dist/src'),
        hostNodeModulesPath: join(process.cwd(), '../../node_modules'),
        memory: marketplaceConfig.PLUGIN_DOCKER_MEMORY,
        cpus: marketplaceConfig.PLUGIN_DOCKER_CPUS,
        pidsLimit: marketplaceConfig.PLUGIN_DOCKER_PIDS_LIMIT,
        heartbeatIntervalMs: marketplaceConfig.PLUGIN_HEARTBEAT_INTERVAL_MS,
        env: {
          MQTT_URL: config.mqtt.MQTT_URL,
          REDIS_URL: config.redis.REDIS_URL,
        },
      },
      loggerContext: PluginMarketplaceModule.name,
    }),
    workerScriptPath: join(__dirname, 'plugin-worker.js'),
    startupTimeoutMs: marketplaceConfig.PLUGIN_STARTUP_TIMEOUT_MS,
    maxRestartCount: marketplaceConfig.PLUGIN_MAX_RESTART_COUNT,
    heartbeatIntervalMs: marketplaceConfig.PLUGIN_HEARTBEAT_INTERVAL_MS,
  };
}

/* istanbul ignore start */
@Module({})
export class PluginMarketplaceModule {
  /* istanbul ignore stop */
  static registerAsync(
    options: Pick<PluginMarketplaceModuleAsyncOptions, 'sources'>,
  ): DynamicModule {
    return {
      module: PluginMarketplaceModule,
      imports: [
        DataModule,
        RuntimePluginMarketplaceModule.registerAsync({
          inject: [ConfigService],
          useFactory: createMarketplaceOptions,
          sources: options.sources,
        }),
      ],
      controllers: [PluginMarketplaceController],
      providers: [
        PluginMarketplaceService,
        PluginMarketplaceDiscoveryService,
        PluginPackagePolicyService,
        PluginRepositoryService,
      ],
      exports: [PluginPackagePolicyService],
    };
  }
}
