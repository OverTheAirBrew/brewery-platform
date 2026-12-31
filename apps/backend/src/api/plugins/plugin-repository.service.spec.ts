import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Mocked, TestBed } from '@suites/unit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PluginArtifactService } from '@overtheairbrew/plugin-marketplace';
import { REPOSITORIES } from '../../data/data.abstractions';
import { PluginRepository } from '../../data/entities/plugin-repository.entity';
import { PluginRepositoryService } from './plugin-repository.service';

describe('PluginRepositoryService', () => {
  let service: PluginRepositoryService;
  let repository: Mocked<typeof PluginRepository>;
  let artifacts: Mocked<PluginArtifactService>;

  beforeEach(async () => {
    const { unit, unitRef } = await TestBed.solitary(
      PluginRepositoryService,
    ).compile();

    service = unit;
    repository = unitRef.get<typeof PluginRepository>(
      REPOSITORIES.PluginRepositoryRepository,
    );
    artifacts = unitRef.get<PluginArtifactService>(PluginArtifactService);

    repository.findAll.mockResolvedValue([
      { repository: 'acme/temperature-plugin' } as never,
    ]);
    repository.findOne.mockResolvedValue(null);
    repository.create.mockImplementation(async (value) => value as never);
    repository.destroy.mockResolvedValue(1);
    artifacts.discover.mockResolvedValue([
      {
        source: 'github',
        packageName: '@acme/temperature-plugin',
        version: 'v1.0.0',
        repository: 'acme/temperature-plugin',
        keywords: ['brewery-platform-plugin'],
      },
    ]);
  });

  it('lists registered repositories', async () => {
    await expect(service.list()).resolves.toEqual(['acme/temperature-plugin']);
  });

  it('validates release configuration before registering a repository', async () => {
    await expect(service.add('Acme/temperature-plugin')).resolves.toMatchObject(
      {
        packageName: '@acme/temperature-plugin',
      },
    );
    expect(repository.create).toHaveBeenCalledWith({
      repository: 'acme/temperature-plugin',
      createdAt: expect.any(Date),
    });
    expect(artifacts.discover).toHaveBeenCalled();
  });

  it('rejects duplicate repositories', async () => {
    repository.findOne.mockResolvedValue({
      repository: 'acme/temperature-plugin',
    });

    await expect(service.add('acme/temperature-plugin')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('does not store repositories with invalid release configuration', async () => {
    artifacts.discover.mockRejectedValue(new Error('missing manifest'));

    await expect(service.add('acme/temperature-plugin')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });

  it('surfaces non-error artifact failures', async () => {
    artifacts.discover.mockRejectedValue('offline');

    await expect(service.add('acme/temperature-plugin')).rejects.toThrow(
      'offline',
    );
  });

  it('rejects repositories without valid plugin releases', async () => {
    artifacts.discover.mockResolvedValue([]);

    await expect(service.add('acme/temperature-plugin')).rejects.toThrow(
      'repository has no valid plugin releases',
    );
  });

  it('removes a registered repository', async () => {
    await expect(
      service.remove('acme/temperature-plugin'),
    ).resolves.toBeUndefined();
    expect(repository.destroy).toHaveBeenCalledWith({
      where: { repository: 'acme/temperature-plugin' },
    });
  });

  it('fails removal for non-registered repositories', async () => {
    repository.destroy.mockResolvedValue(0);

    await expect(service.remove('acme/unknown-plugin')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('requires repository registration before resolving package name', async () => {
    repository.findOne.mockResolvedValue(null);

    await expect(
      service.requirePackageName('acme/temperature-plugin'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(artifacts.discover).not.toHaveBeenCalled();
  });

  it('returns package name for a registered repository', async () => {
    repository.findOne.mockResolvedValue({
      repository: 'acme/temperature-plugin',
    });

    await expect(
      service.requirePackageName('Acme/Temperature-Plugin'),
    ).resolves.toBe('@acme/temperature-plugin');
  });
});
