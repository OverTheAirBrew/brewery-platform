import { readFile } from 'fs/promises';
import { createRequire } from 'module';
import { dirname, join } from 'path';
import { pathToFileURL } from 'url';

type PackageJson = {
  exports?: string | Record<string, unknown>;
  module?: string;
};

const nativeImport = new Function('specifier', 'return import(specifier)') as (
  specifier: string,
) => Promise<Record<string, unknown>>;

export async function loadPluginPackage(
  packageName: string,
  installationDirectory = process.cwd(),
) {
  const requireFromInstallation = createRequire(
    join(installationDirectory, 'package.json'),
  );
  const packageJsonPath = requireFromInstallation.resolve(
    `${packageName}/package.json`,
  );
  const packageJson = JSON.parse(
    await readFile(packageJsonPath, 'utf8'),
  ) as PackageJson;
  const rootExport =
    typeof packageJson.exports === 'object'
      ? packageJson.exports['.']
      : undefined;
  const importEntry =
    typeof rootExport === 'object' &&
    rootExport !== null &&
    'import' in rootExport &&
    typeof rootExport.import === 'string'
      ? rootExport.import
      : packageJson.module;

  if (!importEntry) {
    throw new Error(`Package ${packageName} does not expose an ESM entrypoint`);
  }

  return nativeImport(
    pathToFileURL(join(dirname(packageJsonPath), importEntry)).href,
  );
}
