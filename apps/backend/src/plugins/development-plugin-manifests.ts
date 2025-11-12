import { Logger } from '@nestjs/common';
import {
  assertPluginManifest,
  PluginManifest,
  PluginManifestValidationError,
} from '@overtheairbrew/sdk';
import { loadPluginPackage } from './load-plugin-package';

const logger = new Logger('DevelopmentPluginManifests');
const DEFAULT_DEV_PLUGIN_PACKAGES = [
  '@overtheairbrew/ftss-device-plugin',
  '@overtheairbrew/local-device-plugin',
  '@overtheairbrew/fermentation-pid-plugin',
];

export async function loadDevelopmentPluginManifests(): Promise<
  PluginManifest[]
> {
  if (process.env.NODE_ENV === 'production') {
    return [];
  }

  const packageNames = (
    process.env.DEV_PLUGIN_PACKAGES ?? DEFAULT_DEV_PLUGIN_PACKAGES.join(',')
  )
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  const manifests: PluginManifest[] = [];

  for (const packageName of packageNames) {
    try {
      const loadedPackage = await loadPluginPackage(packageName);
      const manifest = loadedPackage.default ?? loadedPackage;
      assertPluginManifest(manifest);
      manifests.push(manifest as unknown as PluginManifest);
    } catch (error) {
      if (error instanceof PluginManifestValidationError) {
        logger.warn(
          `Skipping local plugin package "${packageName}" because its manifest is invalid: ${error.message}`,
        );
        continue;
      }

      logger.warn(
        `Skipping local plugin package "${packageName}" because it could not be loaded`,
      );
    }
  }

  return manifests;
}
