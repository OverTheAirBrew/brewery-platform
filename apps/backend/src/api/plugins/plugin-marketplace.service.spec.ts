import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  PluginArtifactService,
  PluginMarketplaceService as RuntimePluginMarketplaceService,
} from '@overtheairbrew/plugin-marketplace';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PluginInstallation } from '../../data/entities/plugin-installation.entity';
import { PluginMarketplaceDiscoveryService } from './plugin-marketplace.discovery';
import { PluginMarketplaceService } from './plugin-marketplace.service';
import { PluginPackagePolicyService } from './plugin-package-policy';
import { PluginRepositoryService } from './plugin-repository.service';

vi.mock('fs/promises', () => ({
  mkdir: vi.fn(async () => undefined),
  readFile: vi.fn(async () =>
    JSON.stringify({
      name: '@acme/plugin',
      version: '1.2.3',
    }),
  ),
  rename: vi.fn(async () => undefined),
  rm: vi.fn(async () => undefined),
}));

type InstallationRecord = {
  id: string;
  packageName: string;
  version: string;
  repository: string | null;
  status: 'starting' | 'inactive' | 'active' | 'degraded' | 'error';
  config: Record<string, unknown>;
  error: string | null;
  activatedAt: Date | null;
  save: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
};

function createInstallation(
  overrides: Partial<InstallationRecord> = {},
): InstallationRecord {
  return {
    id: 'installation-1',
    packageName: '@acme/plugin',
    version: '1.0.0',
    repository: 'acme/plugin',
    status: 'inactive',
    config: { enabled: true },
    error: null,
    activatedAt: null,
    save: vi.fn(async function (this: InstallationRecord) {
      return this;
    }),
    destroy: vi.fn(async () => undefined),
    ...overrides,
  };
}

function createService() {
  const installation = createInstallation();
  const repository = {
    findAll: vi.fn(async () => [installation]),
    findOne: vi.fn(async () => installation),
    create: vi.fn(async (value) => createInstallation(value)),
  } as unknown as typeof PluginInstallation;
  const configService = {
    getOrThrow: vi.fn(() => ({
      global: {
        DATA_DIRECTORY: '/tmp/data',
      },
    })),
  } as unknown as ConfigService;
  const packagePolicy = {
    validate: vi.fn(async () => undefined),
  } as unknown as PluginPackagePolicyService;
  const runtimeMarketplace = {
    activate: vi.fn(async () => undefined),
    deactivate: vi.fn(async () => undefined),
    health: vi.fn(() => ({
      state: 'running',
      pid: 123,
      uptimeMs: 1000,
      restartCount: 0,
      lastHeartbeatAt: new Date().toISOString(),
      lastError: null,
      capabilities: {
        devices: [],
        sensors: [],
        actors: [],
        logics: [],
      },
    })),
    healthList: vi.fn(() => []),
  } as unknown as RuntimePluginMarketplaceService;
  const discovery = {
    discover: vi.fn(async () => [
      {
        source: 'github',
        packageName: '@acme/plugin',
        version: '1.2.3',
        repository: 'acme/plugin',
      },
    ]),
  } as unknown as PluginMarketplaceDiscoveryService;
  const artifacts = {
    install: vi.fn(async () => undefined),
  } as unknown as PluginArtifactService;
  const repositories = {
    requirePackageName: vi.fn(async () => '@acme/plugin'),
  } as unknown as PluginRepositoryService;

  return {
    service: new PluginMarketplaceService(
      repository,
      configService,
      packagePolicy,
      runtimeMarketplace,
      discovery,
      artifacts,
      repositories,
    ),
    repository,
    packagePolicy,
    runtimeMarketplace,
    discovery,
    artifacts,
    repositories,
    installation,
  };
}

describe('PluginMarketplaceService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists installations', async () => {
    const { service } = createService();
    await expect(service.list()).resolves.toEqual([
      expect.objectContaining({
        packageName: '@acme/plugin',
        version: '1.0.0',
      }),
    ]);
  });

  it('combines available packages with installation state', async () => {
    const { service } = createService();
    await expect(service.available()).resolves.toEqual([
      expect.objectContaining({
        packageName: '@acme/plugin',
        installed: true,
        installedVersion: '1.0.0',
        installationStatus: 'inactive',
      }),
    ]);
  });

  it('returns health for installed plugin', async () => {
    const { service } = createService();
    await expect(service.health('@acme/plugin')).resolves.toEqual(
      expect.objectContaining({
        packageName: '@acme/plugin',
        installed: true,
        version: '1.0.0',
      }),
    );
  });

  it('returns runtime health list', async () => {
    const { service, runtimeMarketplace } = createService();
    runtimeMarketplace.healthList = vi.fn(() => [
      {
        packageName: '@acme/plugin',
      },
    ]);

    await expect(service.healthList()).resolves.toEqual([
      {
        packageName: '@acme/plugin',
      },
    ]);
  });

  it('installs a plugin from repository metadata', async () => {
    const { service, repository, artifacts, packagePolicy } = createService();
    repository.findOne = vi.fn(async () => null);
    await expect(
      service.install({
        repository: 'acme/plugin',
        version: '1.2.3',
        config: { alpha: true },
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        packageName: '@acme/plugin',
        version: '1.2.3',
        repository: 'acme/plugin',
      }),
    );
    expect(artifacts.install).toHaveBeenCalled();
    expect(packagePolicy.validate).toHaveBeenCalled();
  });

  it('stores null repository when install input omits it', async () => {
    const { service, repository } = createService();
    repository.findOne = vi.fn(async () => null);

    await service.install({
      version: '1.2.3',
      config: {},
    } as never);

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        repository: null,
      }),
    );
  });

  it('rejects duplicate installations', async () => {
    const { service } = createService();
    await expect(
      service.install({
        repository: 'acme/plugin',
        version: '1.2.3',
        config: {},
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects installing core plugins through marketplace', async () => {
    const { service, repositories } = createService();
    repositories.requirePackageName = vi.fn(
      async () => '@overtheairbrew/local-device-plugin',
    );

    await expect(
      service.install({
        repository: 'acme/plugin',
        version: '1.2.3',
        config: {},
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('cleans up installation directory when install fails', async () => {
    const { rm } = await import('fs/promises');
    const { service, repository, artifacts } = createService();
    repository.findOne = vi.fn(async () => null);
    artifacts.install = vi.fn(async () => {
      throw new Error('download failed');
    });

    await expect(
      service.install({
        repository: 'acme/plugin',
        version: '1.2.3',
        config: {},
      }),
    ).rejects.toThrow('download failed');
    expect(rm).toHaveBeenCalled();
  });

  it('activates and updates installation state', async () => {
    const { service, installation } = createService();
    await expect(service.activate('@acme/plugin')).resolves.toEqual(
      expect.objectContaining({
        packageName: '@acme/plugin',
        status: 'active',
      }),
    );
    expect(installation.save).toHaveBeenCalled();
  });

  it('marks installation as errored when activation fails', async () => {
    const { service, runtimeMarketplace, installation } = createService();
    runtimeMarketplace.activate = vi.fn(async () => {
      throw new Error('boom');
    });

    await expect(service.activate('@acme/plugin')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(installation.status).toBe('error');
  });

  it('serializes non-error activation failures', async () => {
    const { service, runtimeMarketplace, installation } = createService();
    runtimeMarketplace.activate = vi.fn(async () => {
      throw 'boom';
    });

    await expect(service.activate('@acme/plugin')).rejects.toMatchObject({
      message: 'boom',
    });
    expect(installation.error).toBe('boom');
  });

  it('deactivates an installation', async () => {
    const { service, installation } = createService();
    installation.status = 'active';
    await expect(service.deactivate('@acme/plugin')).resolves.toEqual(
      expect.objectContaining({
        status: 'inactive',
      }),
    );
    expect(installation.activatedAt).toBeNull();
  });

  it('updates plugin version and reactivates', async () => {
    const { service, installation } = createService();
    installation.status = 'active';
    await expect(
      service.update({
        packageName: '@acme/plugin',
        version: '2.0.0',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        packageName: '@acme/plugin',
        version: '1.2.3',
        status: 'active',
      }),
    );
  });

  it('rolls back update and surfaces service errors', async () => {
    const { service, artifacts, installation } = createService();
    installation.status = 'active';
    artifacts.install = vi.fn(async () => {
      throw new Error('install failed');
    });

    await expect(
      service.update({
        packageName: '@acme/plugin',
        version: '2.0.0',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(installation.status).toBe('error');
  });

  it('rolls back update and serializes non-error failures', async () => {
    const { service, artifacts, installation } = createService();
    installation.status = 'active';
    artifacts.install = vi.fn(async () => {
      throw 'install failed';
    });

    await expect(
      service.update({
        packageName: '@acme/plugin',
        version: '2.0.0',
      }),
    ).rejects.toMatchObject({
      message: 'install failed',
    });
    expect(installation.error).toBe('install failed');
  });

  it('rolls back update when restore rename fails', async () => {
    const { rename } = await import('fs/promises');
    const { service, artifacts, installation } = createService();
    installation.status = 'active';
    artifacts.install = vi.fn(async () => {
      throw new Error('install failed');
    });
    vi.mocked(rename)
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('restore failed'));

    await expect(
      service.update({
        packageName: '@acme/plugin',
        version: '2.0.0',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('passes undefined repository and empty config defaults during update', async () => {
    const { service, artifacts, installation } = createService();
    installation.repository = null;
    installation.config = null as never;
    installation.status = 'active';

    await service.update({
      packageName: '@acme/plugin',
      version: '2.0.0',
    });

    expect(artifacts.install).toHaveBeenCalledWith(
      expect.objectContaining({
        repository: undefined,
      }),
      expect.any(String),
    );
  });

  it('uninstalls plugin and removes persisted installation', async () => {
    const { rm } = await import('fs/promises');
    const { service, installation } = createService();
    await service.uninstall('@acme/plugin');
    expect(rm).toHaveBeenCalled();
    expect(installation.destroy).toHaveBeenCalled();
  });

  it('throws NotFoundException when installation is missing', async () => {
    const { service, repository } = createService();
    repository.findOne = vi.fn(async () => null);
    await expect(service.health('@acme/missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('loads active installations on bootstrap and deactivates on shutdown', async () => {
    const { service, runtimeMarketplace } = createService();
    await service.onApplicationBootstrap();
    runtimeMarketplace.healthList = vi.fn(() => [
      {
        packageName: '@acme/plugin',
      },
    ]);
    await service.onApplicationShutdown();
    expect(runtimeMarketplace.activate).toHaveBeenCalled();
    expect(runtimeMarketplace.deactivate).toHaveBeenCalledWith('@acme/plugin');
  });

  it('marks active installation as error when bootstrap activation fails', async () => {
    const { service, runtimeMarketplace, installation } = createService();
    runtimeMarketplace.activate = vi.fn(async () => {
      throw new Error('startup failed');
    });

    await service.onApplicationBootstrap();

    expect(installation.status).toBe('error');
    expect(installation.error).toBe('startup failed');
  });

  it('serializes undefined repository, error, and activation when absent', async () => {
    const { service, repository } = createService();
    repository.findAll = vi.fn(async () => [
      createInstallation({
        repository: null,
        error: null,
        activatedAt: null,
      }),
    ]);

    await expect(service.list()).resolves.toEqual([
      expect.objectContaining({
        repository: undefined,
        error: undefined,
        activatedAt: undefined,
      }),
    ]);
  });

  it('fails install when downloaded package metadata is invalid', async () => {
    const { readFile } = await import('fs/promises');
    const { service, repository } = createService();
    repository.findOne = vi.fn(async () => null);
    vi.mocked(readFile).mockResolvedValue(
      JSON.stringify({
        name: '@acme/plugin',
      }),
    );

    await expect(
      service.install({
        repository: 'acme/plugin',
        version: '1.2.3',
        config: {},
      }),
    ).rejects.toThrow('must declare package name and version metadata');
  });
});
