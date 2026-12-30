import { z } from 'zod';

export const PluginRepositorySchema = z
  .object({
    repository: z
      .string()
      .regex(
        /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/,
        'repository must use owner/name format',
      ),
  })
  .strict();

export const InstallPluginSchema = z
  .object({
    version: z
      .string()
      .regex(/^[A-Za-z0-9*^~.+_-]+$/, 'version must be a valid release tag')
      .default('latest'),
    config: z.record(z.string(), z.unknown()).default({}),
    repository: PluginRepositorySchema.shape.repository,
  })
  .strict();

export const PluginPackageSchema = z
  .object({
    packageName: z
      .string()
      .regex(
        /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/,
        'packageName must be a valid package name',
      ),
  })
  .strict();

export type InstallPluginRequest = z.infer<typeof InstallPluginSchema>;
export type PluginPackageRequest = z.infer<typeof PluginPackageSchema>;

export const UpdatePluginSchema = z
  .object({
    packageName: PluginPackageSchema.shape.packageName,
    version: InstallPluginSchema.shape.version,
  })
  .strict();

export type UpdatePluginRequest = z.infer<typeof UpdatePluginSchema>;
export type PluginRepositoryRequest = z.infer<typeof PluginRepositorySchema>;
