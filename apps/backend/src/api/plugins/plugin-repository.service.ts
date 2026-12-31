import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { REPOSITORIES } from '../../data/data.abstractions';
import { PluginRepository } from '../../data/entities/plugin-repository.entity';
import {
  PluginArtifactService,
  PluginArtifactSummary,
} from '@overtheairbrew/plugin-marketplace';
import { DEFAULT_PLUGIN_PACKAGE_KEYWORDS } from './plugin-package-defaults';

/* istanbul ignore start */
@Injectable()
export class PluginRepositoryService {
  /* istanbul ignore stop */
  constructor(
    @Inject(REPOSITORIES.PluginRepositoryRepository)
    private readonly repositoryModel: typeof PluginRepository,
    private readonly artifacts: PluginArtifactService,
  ) {}

  async list() {
    const repositories = await this.repositoryModel.findAll({
      order: [['repository', 'ASC']],
    });
    return repositories.map((entry) => entry.repository);
  }

  async add(repository: string) {
    const normalizedRepository = normalizeRepository(repository);
    const existing = await this.repositoryModel.findOne({
      where: { repository: normalizedRepository },
    });
    if (existing) {
      throw new ConflictException(
        `Plugin repository ${normalizedRepository} is already registered`,
      );
    }

    const plugin = await this.resolveRepository(normalizedRepository);
    await this.repositoryModel.create({
      repository: normalizedRepository,
      createdAt: new Date(),
    });
    return plugin;
  }

  async remove(repository: string) {
    const normalizedRepository = normalizeRepository(repository);
    const removed = await this.repositoryModel.destroy({
      where: { repository: normalizedRepository },
    });
    if (!removed) {
      throw new NotFoundException(
        `Plugin repository ${normalizedRepository} is not registered`,
      );
    }
  }

  async requirePackageName(repository: string) {
    const normalizedRepository = normalizeRepository(repository);
    const registered = await this.repositoryModel.findOne({
      where: { repository: normalizedRepository },
    });
    if (!registered) {
      throw new NotFoundException(
        `Plugin repository ${normalizedRepository} is not registered`,
      );
    }
    const plugin = await this.resolveRepository(normalizedRepository);
    return plugin.packageName;
  }

  private async resolveRepository(
    repository: string,
  ): Promise<PluginArtifactSummary> {
    try {
      const [plugin] = await this.artifacts.discover({
        repositories: [repository],
        keyword: DEFAULT_PLUGIN_PACKAGE_KEYWORDS[0],
        limit: 1,
      });
      if (!plugin) {
        throw new Error('repository has no valid plugin releases');
      }
      return plugin;
    } catch (error) {
      throw new ServiceUnavailableException(
        `Unable to load plugin repository ${repository}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}

function normalizeRepository(repository: string) {
  return repository.trim().toLowerCase();
}
