import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CORE_PLUGIN_PACKAGES } from './core-plugin-manifests';

describe('core plugin manifests', () => {
  it('loads every package in the plugins workspace', async () => {
    const pluginsDirectory = resolve(__dirname, '../../../../plugins');
    const entries = await readdir(pluginsDirectory, { withFileTypes: true });
    const packageNames = await Promise.all(
      entries
        .filter((entry) => entry.isDirectory())
        .map(async (entry) => {
          const metadata = JSON.parse(
            await readFile(
              join(pluginsDirectory, entry.name, 'package.json'),
              'utf8',
            ),
          ) as { name: string };
          return metadata.name;
        }),
    );

    expect([...CORE_PLUGIN_PACKAGES].sort()).toEqual(packageNames.sort());
  });
});
