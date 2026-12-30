import { ConflictException, ServiceUnavailableException } from '@nestjs/common';
import { PluginArtifactService } from '@overtheairbrew/plugin-marketplace';
import { describe, expect, it, vi } from 'vitest';
import { PluginRepository } from '../../data/entities/plugin-repository.entity';
import { PluginRepositoryService } from './plugin-repository.service';

function createService(existing = false) {
  const repository = {
    findAll: vi.fn(async () => [{ repository: 'acme/temperature-plugin' }]),
    findOne: vi.fn(async () =>
      existing ? { repository: 'acme/temperature-plugin' } : null,
    ),
    create: vi.fn(async (value) => value),
    destroy: vi.fn(async () => 1),
  } as unknown as typeof PluginRepository;
  const artifacts = {
    discover: vi.fn(async () => [
      {
        source: 'github',
        packageName: '@acme/temperature-plugin',
        version: 'v1.0.0',
        repository: 'acme/temperature-plugin',
        keywords: ['brewery-platform-plugin'],
      },
    ]),
  } as unknown as PluginArtifactService;

  return {
    service: new PluginRepositoryService(repository, artifacts),
    repository,
    artifacts,
  };
}

describe('PluginRepositoryService', () => {
  it('validates release configuration before registering a repository', async () => {
    const { service, repository, artifacts } = createService();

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
    const { service } = createService(true);

    await expect(service.add('acme/temperature-plugin')).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('does not store repositories with invalid release configuration', async () => {
    const { service, repository, artifacts } = createService();
    artifacts.discover.mockRejectedValue(new Error('missing manifest'));

    await expect(service.add('acme/temperature-plugin')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(repository.create).not.toHaveBeenCalled();
  });
});
