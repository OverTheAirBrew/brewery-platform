import { z } from 'zod';

export const InstallPluginSchema = z.object({
  packageName: z
    .string()
    .regex(
      /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
      'packageName must be an npm package name',
    ),
  version: z
    .string()
    .regex(/^[A-Za-z0-9*^~.+_-]+$/, 'version must be an npm version range')
    .default('latest'),
  config: z.record(z.string(), z.unknown()).default({}),
});

export const PluginPackageSchema = z.object({
  packageName: InstallPluginSchema.shape.packageName,
});

export type InstallPluginRequest = z.infer<typeof InstallPluginSchema>;
export type PluginPackageRequest = z.infer<typeof PluginPackageSchema>;
