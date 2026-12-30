import z from 'zod';

export const PluginMarketplaceSchema = z.object({
  PLUGIN_STARTUP_TIMEOUT_MS: z.coerce.number().positive().default(15_000),
  PLUGIN_PACKAGE_KEYWORD: z.string().default('brewery-platform-plugin'),
  PLUGIN_DISCOVERY_CACHE_TTL_MS: z.coerce
    .number()
    .positive()
    .default(5 * 60 * 1_000),
  PLUGIN_DISCOVERY_LIMIT: z.coerce
    .number()
    .int()
    .positive()
    .max(250)
    .default(250),
  PLUGIN_MAX_RESTART_COUNT: z.coerce.number().int().nonnegative().default(3),
  PLUGIN_HEARTBEAT_INTERVAL_MS: z.coerce.number().positive().default(15_000),
  PLUGIN_RUNTIME: z.enum(['process', 'docker']).default('docker'),
  PLUGIN_DOCKER_SOCKET: z.string().default('/var/run/docker.sock'),
  PLUGIN_DOCKER_IMAGE: z.string().default('node:24-alpine'),
  PLUGIN_DOCKER_MEMORY: z.string().default('256m'),
  PLUGIN_DOCKER_CPUS: z.string().default('0.5'),
  PLUGIN_DOCKER_PIDS_LIMIT: z.coerce.number().int().positive().default(128),
});

export type PluginMarketplaceConfigType = z.infer<
  typeof PluginMarketplaceSchema
>;
