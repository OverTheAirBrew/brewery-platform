import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

export async function initializeInstallation(directory: string) {
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, 'package.json'),
    JSON.stringify({
      name: 'brewery-platform-plugin-installation',
      private: true,
      type: 'module',
    }),
  );
}

export async function runPackageInstall(directory: string, args: string[]) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn('npm', ['install', ...args], {
      cwd: directory,
      shell: false,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', (data) => (output += String(data)));
    child.stderr.on('data', (data) => (output += String(data)));
    child.once('error', reject);
    child.once('exit', (code) => {
      if (code === 0) resolve();
      else
        reject(
          new Error(`npm install failed for the plugin: ${output.trim()}`),
        );
    });
  });
}

export async function readInstalledPackage(
  directory: string,
  packageName: string,
) {
  const metadata = JSON.parse(
    await readFile(
      join(
        directory,
        'node_modules',
        ...packageName.split('/'),
        'package.json',
      ),
      'utf8',
    ),
  ) as { name?: string; version?: string };
  if (!metadata.name || !metadata.version) {
    throw new Error(
      `Package ${packageName} must declare package name and version metadata`,
    );
  }
  return {
    packageName: metadata.name,
    version: metadata.version,
  };
}
