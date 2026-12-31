import { readFile } from 'fs/promises';
import { createRequire } from 'module';
import { join, resolve } from 'path';

type PackageJson = {
  exports?: string | Record<string, unknown>;
  module?: string;
};

export async function loadPluginPackage(
  packageName: string,
  installationDirectory = process.cwd(),
) {
  if (
    process.env.NODE_ENV !== 'production' &&
    packageName.startsWith('@overtheairbrew/')
  ) {
    const workspacePackageName = packageName.split('/')[1];
    const workspaceDirectoryName = workspacePackageName.replace(/-plugin$/, '');
    const workspacePackageDirectory = resolve(
      installationDirectory,
      '..',
      '..',
      'plugins',
      workspaceDirectoryName,
    );
    const workspacePackageJsonPath = join(
      workspacePackageDirectory,
      'package.json',
    );

    await readFile(workspacePackageJsonPath, 'utf8');
    const workspacePackageJson = JSON.parse(
      await readFile(workspacePackageJsonPath, 'utf8'),
    ) as PackageJson;
    const rootExport =
      typeof workspacePackageJson.exports === 'object'
        ? workspacePackageJson.exports['.']
        : undefined;
    const requireEntry =
      typeof rootExport === 'object' &&
      rootExport !== null &&
      'require' in rootExport &&
      typeof rootExport.require === 'string'
        ? rootExport.require
        : undefined;

    if (!requireEntry) {
      throw new Error(
        `Package ${packageName} does not expose a CommonJS entrypoint`,
      );
    }
    const requireFromWorkspace = createRequire(workspacePackageJsonPath);
    return requireFromWorkspace(
      join(workspacePackageDirectory, requireEntry),
    ) as Record<string, unknown>;
  }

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
  const requireEntry =
    typeof rootExport === 'object' &&
    rootExport !== null &&
    'require' in rootExport &&
    typeof rootExport.require === 'string'
      ? rootExport.require
      : undefined;
  if (!requireEntry) {
    throw new Error(
      `Package ${packageName} does not expose a CommonJS entrypoint`,
    );
  }
  return requireFromInstallation(packageName) as Record<string, unknown>;
}
