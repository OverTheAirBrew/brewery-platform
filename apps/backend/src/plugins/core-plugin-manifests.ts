import { Logger } from '@nestjs/common';
import {
  assertPluginManifest,
  PluginManifest,
  PluginManifestValidationError,
} from '@overtheairbrew/sdk';
import { loadPluginPackage } from './load-plugin-package';

const logger = new Logger('CorePluginManifests');

export const CORE_PLUGIN_PACKAGES = [
  '@overtheairbrew/ftss-device-plugin',
  '@overtheairbrew/local-device-plugin',
  '@overtheairbrew/fermentation-pid-plugin',
] as const;

export async function loadCorePluginManifests(): Promise<PluginManifest[]> {
  const manifests: PluginManifest[] = [];

  for (const packageName of CORE_PLUGIN_PACKAGES) {
    try {
      const loadedPackage = await loadPluginPackage(packageName);
      const manifest = loadedPackage.default ?? loadedPackage;
      assertPluginManifest(manifest);
      manifests.push(manifest as unknown as PluginManifest);
    } catch (error) {
      if (error instanceof PluginManifestValidationError) {
        logger.error(
          `Core plugin "${packageName}" has an invalid manifest: ${error.message}`,
        );
      } else {
        logger.error(
          `Core plugin "${packageName}" could not be loaded: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }
      throw error;
    }
  }

  return manifests;
}
