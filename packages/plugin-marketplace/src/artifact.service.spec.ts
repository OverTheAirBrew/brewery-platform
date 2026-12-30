import { describe, expect, it, vi } from 'vitest';
import { PluginArtifactService } from './artifact.service.js';
import type { PluginArtifactSource } from './artifact.source.js';

describe('PluginArtifactService', () => {
  it('aggregates discovery across registered sources', async () => {
    const catalog: PluginArtifactSource = {
      id: 'catalog',
      discover: vi.fn(async () => [
        {
          source: 'catalog',
          packageName: '@acme/catalog-plugin',
          version: '1.0.0',
          keywords: ['brewery-platform-plugin'],
        },
      ]),
      install: vi.fn(),
    };
    const github: PluginArtifactSource = {
      id: 'github',
      discover: vi.fn(async () => [
        {
          source: 'github',
          packageName: 'community/github-plugin',
          repository: 'community/github-plugin',
          version: 'v1.0.0',
          keywords: ['brewery-platform-plugin'],
        },
      ]),
      install: vi.fn(),
    };
    const service = new PluginArtifactService([catalog, github]);

    await expect(
      service.discover({ keyword: 'brewery-platform-plugin', limit: 250 }),
    ).resolves.toHaveLength(2);
  });

  it('installs through the selected source', async () => {
    const install = vi.fn(async () => ({
      packageName: '@acme/github-plugin',
      version: '1.0.0',
    }));
    const service = new PluginArtifactService([
      { id: 'github', discover: vi.fn(), install },
    ]);

    await service.install(
      {
        source: 'github',
        packageName: '@acme/github-plugin',
        version: '1.0.0',
      },
      '/tmp/plugin',
    );

    expect(install).toHaveBeenCalledWith({
      reference: {
        source: 'github',
        packageName: '@acme/github-plugin',
        version: '1.0.0',
      },
      installationDirectory: '/tmp/plugin',
    });
  });
});
