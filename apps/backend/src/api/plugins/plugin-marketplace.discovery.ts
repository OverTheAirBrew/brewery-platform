import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Cache } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { ConfigType } from '../../config';
import {
  DEFAULT_PLUGIN_PACKAGE_KEYWORDS,
  mergeCsvDefaults,
} from './plugin-package-defaults';
import {
  PluginArtifactService,
  PluginArtifactSummary,
} from '@overtheairbrew/plugin-marketplace';
import { PluginRepositoryService } from './plugin-repository.service';

export type AvailablePluginPackage = PluginArtifactSummary;

/* istanbul ignore start */
@Injectable()
export class PluginMarketplaceDiscoveryService {
  /* istanbul ignore stop */
  private readonly logger = new Logger(PluginMarketplaceDiscoveryService.name);
  private refresh?: Promise<AvailablePluginPackage[]>;

  constructor(
    private readonly configService: ConfigService,
    @Inject(Cache) private readonly cache: Cache,
    private readonly artifacts: PluginArtifactService,
    private readonly repositories: PluginRepositoryService,
  ) {}

  async discover(): Promise<AvailablePluginPackage[]> {
    const config = this.getConfig();
    const repositories = await this.repositories.list();
    if (repositories.length === 0) return [];
    const cacheKey = this.cacheKey(config.pluginMarketplace, repositories);
    const cached = await this.readCache(cacheKey);
    if (cached) {
      return cached;
    }

    if (!this.refresh) {
      this.refresh = this.refreshFromSources(
        config.pluginMarketplace,
        cacheKey,
        repositories,
      ).finally(() => {
        this.refresh = undefined;
      });
    }

    return this.refresh;
  }

  private async refreshFromSources(
    config: ConfigType['pluginMarketplace'],
    cacheKey: string,
    repositories: string[],
  ): Promise<AvailablePluginPackage[]> {
    const keywords = mergeCsvDefaults(
      config.PLUGIN_PACKAGE_KEYWORD,
      DEFAULT_PLUGIN_PACKAGE_KEYWORDS,
    );
    let packages: AvailablePluginPackage[];
    try {
      packages = await this.artifacts.discover({
        repositories,
        keyword: keywords[0],
        limit: config.PLUGIN_DISCOVERY_LIMIT,
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Plugin artifact discovery failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }

    if (packages.length > 0) {
      await this.writeCache(
        cacheKey,
        packages,
        config.PLUGIN_DISCOVERY_CACHE_TTL_MS,
      );
    }
    return packages;
  }

  private async readCache(
    cacheKey: string,
  ): Promise<AvailablePluginPackage[] | undefined> {
    try {
      return await this.cache.get<AvailablePluginPackage[]>(cacheKey);
    } catch (error) {
      this.logger.warn(
        `Unable to read plugin discovery cache: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return undefined;
    }
  }

  private async writeCache(
    cacheKey: string,
    packages: AvailablePluginPackage[],
    ttlMs: number,
  ) {
    try {
      await this.cache.set(cacheKey, packages, ttlMs);
    } catch (error) {
      this.logger.warn(
        `Unable to update plugin discovery cache: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  private cacheKey(
    config: ConfigType['pluginMarketplace'],
    repositories: string[],
  ) {
    const keyMaterial = JSON.stringify({
      repositories,
      keyword: config.PLUGIN_PACKAGE_KEYWORD,
      limit: config.PLUGIN_DISCOVERY_LIMIT,
    });
    const hash = createHash('sha256').update(keyMaterial).digest('hex');
    return `plugin-marketplace:discovery:${hash}`;
  }

  private getConfig() {
    return this.configService.getOrThrow<ConfigType>('CONFIG');
  }
}
