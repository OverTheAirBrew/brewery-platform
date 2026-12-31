import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PluginMarketplaceDiscoveryService } from './plugin-marketplace.discovery';
import type { Cache } from '@nestjs/cache-manager';
import { PluginArtifactService } from '@overtheairbrew/plugin-marketplace';
import { PluginRepositoryService } from './plugin-repository.service';

function createService(
  overrides: Record<string, unknown> = {},
  discovered = [
    {
      source: 'github',
      packageName: '@acme/temperature-plugin',
      version: '1.2.3',
      description: 'Temperature control',
      keywords: ['brewery-platform-plugin'],
      publishedAt: '2026-01-01T00:00:00.000Z',
      links: {
        package:
          'https://github.com/acme/temperature-plugin/releases/tag/v1.2.3',
        repository: 'https://github.com/acme/temperature-plugin',
      },
    },
  ],
) {
  const cacheValues = new Map<string, unknown>();
  const cache = {
    get: vi.fn(async (key: string) => cacheValues.get(key)),
    set: vi.fn(async (key: string, value: unknown) => {
      cacheValues.set(key, value);
      return value;
    }),
  } as unknown as Cache;
  const configService = {
    getOrThrow: vi.fn(() => ({
      pluginMarketplace: {
        PLUGIN_PACKAGE_KEYWORD: 'brewery-platform-plugin',
        PLUGIN_DISCOVERY_CACHE_TTL_MS: 60_000,
        PLUGIN_DISCOVERY_LIMIT: 250,
        ...overrides,
      },
    })),
  } as unknown as ConfigService;

  const artifacts = {
    discover: vi.fn(async () => discovered),
  } as unknown as PluginArtifactService;
  const repositories = {
    list: vi.fn(async () => ['acme/temperature-plugin']),
  } as unknown as PluginRepositoryService;
  return {
    service: new PluginMarketplaceDiscoveryService(
      configService,
      cache,
      artifacts,
      repositories,
    ),
    cache,
    artifacts,
    repositories,
  };
}

describe('PluginMarketplaceDiscoveryService', () => {
  const loggerWarn = vi
    .spyOn(console, 'warn')
    .mockImplementation(() => undefined);

  afterEach(() => {
    vi.unstubAllGlobals();
    loggerWarn.mockClear();
  });

  it('discovers approved GitHub release packages', async () => {
    const { service } = createService();
    await expect(service.discover()).resolves.toEqual([
      {
        source: 'github',
        packageName: '@acme/temperature-plugin',
        version: '1.2.3',
        description: 'Temperature control',
        keywords: ['brewery-platform-plugin'],
        publishedAt: '2026-01-01T00:00:00.000Z',
        links: {
          package:
            'https://github.com/acme/temperature-plugin/releases/tag/v1.2.3',
          repository: 'https://github.com/acme/temperature-plugin',
        },
      },
    ]);
  });

  it('returns no results without registered repositories', async () => {
    const { service, artifacts, repositories } = createService();
    repositories.list.mockResolvedValue([]);

    await expect(service.discover()).resolves.toEqual([]);
    expect(artifacts.discover).not.toHaveBeenCalled();
  });

  it('caches results within the configured TTL', async () => {
    const { service, cache, artifacts } = createService();

    await service.discover();
    await service.discover();

    expect(artifacts.discover).toHaveBeenCalledTimes(1);
    expect(cache.set).toHaveBeenCalledTimes(1);
  });

  it('coalesces concurrent refreshes', async () => {
    const { service, artifacts } = createService();

    await Promise.all([service.discover(), service.discover()]);

    expect(artifacts.discover).toHaveBeenCalledTimes(1);
  });

  it('does not cache an empty result set', async () => {
    const { service, cache } = createService({}, []);

    await expect(service.discover()).resolves.toEqual([]);

    expect(cache.set).not.toHaveBeenCalled();
  });

  it('reports artifact source failures explicitly', async () => {
    const { service, artifacts } = createService();
    artifacts.discover.mockRejectedValue(new Error('offline'));
    await expect(service.discover()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('reports non-error artifact source failures explicitly', async () => {
    const { service, artifacts } = createService();
    artifacts.discover.mockRejectedValue('offline');
    await expect(service.discover()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('continues discovery when cache read fails', async () => {
    const { service, cache, artifacts } = createService();
    cache.get = vi.fn(async () => {
      throw new Error('cache offline');
    });

    await expect(service.discover()).resolves.toHaveLength(1);
    expect(artifacts.discover).toHaveBeenCalledTimes(1);
  });

  it('continues discovery when cache read throws non-error values', async () => {
    const { service, cache, artifacts } = createService();
    cache.get = vi.fn(async () => {
      throw 'cache offline';
    });

    await expect(service.discover()).resolves.toHaveLength(1);
    expect(artifacts.discover).toHaveBeenCalledTimes(1);
  });

  it('returns discovery data when cache write fails', async () => {
    const { service, cache } = createService();
    cache.set = vi.fn(async () => {
      throw new Error('cache write failed');
    });

    await expect(service.discover()).resolves.toHaveLength(1);
  });

  it('returns discovery data when cache write throws non-error values', async () => {
    const { service, cache } = createService();
    cache.set = vi.fn(async () => {
      throw 'cache write failed';
    });

    await expect(service.discover()).resolves.toHaveLength(1);
  });
});
