import { homedir } from 'os';
import z from 'zod';

export const ConfigSchema = z.object({
  DATA_DIRECTORY: z
    .string()
    .default(`${homedir()}/brewery-management-platform`),
  UPLOAD_DIRECTORY: z
    .string()
    .default(`${homedir()}/brewery-management-platform/upload`),
  PLUGIN_NPM_REGISTRY: z.url().default('https://registry.npmjs.org'),
  PLUGIN_STARTUP_TIMEOUT_MS: z.coerce.number().positive().default(15_000),
  PLUGIN_PACKAGE_SCOPES: z.string().default('@overtheairbrew'),
  PLUGIN_PACKAGE_KEYWORD: z.string().default('brewery-platform-plugin'),
  PLUGIN_PACKAGE_ALLOWLIST: z.string().default(''),
});
