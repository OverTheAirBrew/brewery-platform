import {
  ConflictException,
  Injectable,
  NotFoundException,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  ServiceUnavailableException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, readFile, rename, rm } from 'fs/promises';
import { join } from 'path';
import { ConfigType } from '../../config';
import { REPOSITORIES } from '../../data/data.abstractions';
import { PluginInstallation } from '../../data/entities/plugin-installation.entity';
import {
  InstallPluginRequest,
  UpdatePluginRequest,
} from './plugin-marketplace.types';
import {
  PluginPackageMetadata,
  PluginPackagePolicyService,
} from './plugin-package-policy';
import {
  PluginArtifactService,
  PluginMarketplaceService as RuntimePluginMarketplaceService,
  PluginRuntimeStatus,
} from '@overtheairbrew/plugin-marketplace';
import { PluginMarketplaceDiscoveryService } from './plugin-marketplace.discovery';
import { CORE_PLUGIN_PACKAGES } from '../../plugins/core-plugin-manifests';
import { PluginRepositoryService } from './plugin-repository.service';

/* istanbul ignore start */
@Injectable()
export class PluginMarketplaceService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  /* istanbul ignore stop */
  constructor(
    @Inject(REPOSITORIES.PluginInstallationRepository)
    private readonly repository: typeof PluginInstallation,
    private readonly configService: ConfigService,
    private readonly packagePolicy: PluginPackagePolicyService,
    private readonly runtimeMarketplace: RuntimePluginMarketplaceService,
    private readonly discovery: PluginMarketplaceDiscoveryService,
    private readonly artifacts: PluginArtifactService,
    private readonly repositories: PluginRepositoryService,
  ) {}

  async onApplicationBootstrap() {
    const installations = await this.repository.findAll({
      where: { status: 'active' },
    });

    for (const installation of installations) {
      try {
        await this.runtimeMarketplace.activate(
          this.toWorkerDescriptor(installation),
        );
      } catch (error) {
        await this.markError(installation, error);
      }
    }
  }

  async onApplicationShutdown() {
    const activeRuntimes = this.runtimeMarketplace.healthList();
    await Promise.all(
      activeRuntimes.map((runtime) =>
        this.runtimeMarketplace.deactivate(runtime.packageName),
      ),
    );
  }

  async list() {
    const installations = await this.repository.findAll({
      order: [['createdAt', 'ASC']],
    });

    return installations.map((installation) => this.serialize(installation));
  }

  async available() {
    const [availablePackages, installations] = await Promise.all([
      this.discovery.discover(),
      this.repository.findAll(),
    ]);
    const installationsByPackage = new Map(
      installations.map((installation) => [
        installation.packageName,
        installation,
      ]),
    );

    return availablePackages.map((availablePackage) => {
      const installation = installationsByPackage.get(
        availablePackage.packageName,
      );
      return {
        ...availablePackage,
        installed: Boolean(installation),
        installedVersion: installation?.version,
        installationStatus: installation?.status,
      };
    });
  }

  async health(packageName: string) {
    const installation = await this.getInstallation(packageName);
    const runtime = this.runtimeMarketplace.health(packageName);
    return {
      packageName,
      installed: true,
      status: installation.status,
      state: runtime.state,
      version: installation.version,
      pid: runtime.pid,
      uptimeMs: runtime.uptimeMs,
      restartCount: runtime.restartCount,
      lastHeartbeatAt: runtime.lastHeartbeatAt,
      lastError: runtime.lastError ?? installation.error,
      capabilities: runtime.capabilities,
    };
  }

  async healthList(): Promise<PluginRuntimeStatus[]> {
    return this.runtimeMarketplace.healthList();
  }

  async install(input: InstallPluginRequest) {
    const packageName = await this.repositories.requirePackageName(
      input.repository,
    );
    if (
      CORE_PLUGIN_PACKAGES.includes(
        packageName as (typeof CORE_PLUGIN_PACKAGES)[number],
      )
    ) {
      throw new ConflictException(
        `${packageName} is provided as a core plugin`,
      );
    }
    const existing = await this.repository.findOne({
      where: { packageName },
    });

    if (existing) {
      throw new ConflictException(`${packageName} is already installed`);
    }
    const installationDirectory = this.installationDirectory(packageName);
    await mkdir(installationDirectory, { recursive: true });

    try {
      await this.artifacts.install(
        {
          source: 'github',
          packageName,
          version: input.version,
          repository: input.repository,
        },
        installationDirectory,
      );

      const installed = await this.readInstalledPackage(
        installationDirectory,
        packageName,
      );
      await this.validatePackage(packageName, installed);

      return this.serialize(
        await this.repository.create({
          packageName,
          version: installed.version,
          repository: input.repository ?? null,
          status: 'inactive',
          config: input.config,
          activatedAt: null,
          error: null,
        }),
      );
    } catch (error) {
      await rm(installationDirectory, { recursive: true, force: true });
      throw error;
    }
  }

  async activate(packageName: string) {
    const installation = await this.getInstallation(packageName);

    try {
      await this.runtimeMarketplace.activate(
        this.toWorkerDescriptor(installation),
      );
      installation.status = 'active';
      installation.error = null;
      installation.activatedAt = new Date();
      await installation.save();
      return this.serialize(installation);
    } catch (error) {
      await this.markError(installation, error);
      throw new ServiceUnavailableException(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async deactivate(packageName: string) {
    const installation = await this.getInstallation(packageName);
    await this.runtimeMarketplace.deactivate(packageName);
    installation.status = 'inactive';
    installation.error = null;
    installation.activatedAt = null;
    await installation.save();
    return this.serialize(installation);
  }

  async update(input: UpdatePluginRequest) {
    const installation = await this.getInstallation(input.packageName);
    await this.runtimeMarketplace.deactivate(input.packageName);

    const directory = this.installationDirectory(input.packageName);
    const backupDirectory = `${directory}.backup`;
    await mkdir(directory, { recursive: true });
    await rm(backupDirectory, { recursive: true, force: true });

    try {
      await rename(directory, backupDirectory);
      await mkdir(directory, { recursive: true });
      await this.artifacts.install(
        {
          source: 'github',
          repository: installation.repository ?? undefined,
          packageName: installation.packageName,
          version: input.version,
        },
        directory,
      );

      const installed = await this.readInstalledPackage(
        directory,
        input.packageName,
      );
      await this.validatePackage(input.packageName, installed);

      installation.version = installed.version;
      installation.status = 'inactive';
      installation.error = null;
      installation.activatedAt = null;
      await installation.save();

      await this.runtimeMarketplace.activate(
        this.toWorkerDescriptor(installation),
      );
      installation.status = 'active';
      installation.error = null;
      installation.activatedAt = new Date();
      await installation.save();

      await rm(backupDirectory, { recursive: true, force: true });
      return this.serialize(installation);
    } catch (error) {
      await this.runtimeMarketplace.deactivate(input.packageName);
      await rm(directory, { recursive: true, force: true });
      await rename(backupDirectory, directory).catch(() => undefined);
      await this.markError(
        installation,
        error instanceof Error ? error : new Error(String(error)),
      );
      throw new ServiceUnavailableException(
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  async uninstall(packageName: string) {
    const installation = await this.getInstallation(packageName);
    await this.runtimeMarketplace.deactivate(packageName);
    await rm(this.installationDirectory(packageName), {
      recursive: true,
      force: true,
    });
    await installation.destroy();
  }

  private async readInstalledPackage(
    directory: string,
    packageName: string,
  ): Promise<PluginPackageMetadata> {
    const packageJsonPath = join(
      directory,
      'node_modules',
      ...packageName.split('/'),
      'package.json',
    );
    const packageJson = JSON.parse(await readFile(packageJsonPath, 'utf8'));

    if (
      typeof packageJson.name !== 'string' ||
      typeof packageJson.version !== 'string'
    ) {
      throw new Error(
        `Package ${packageName} must declare package name and version metadata`,
      );
    }

    return packageJson as PluginPackageMetadata;
  }

  private async validatePackage(
    packageName: string,
    metadata: PluginPackageMetadata,
  ) {
    await this.packagePolicy.validate(metadata, packageName);
  }

  private async getInstallation(packageName: string) {
    const installation = await this.repository.findOne({
      where: { packageName },
    });
    if (!installation) {
      throw new NotFoundException(`Plugin ${packageName} is not installed`);
    }
    return installation;
  }

  private async markError(installation: PluginInstallation, error: unknown) {
    installation.status = 'error';
    installation.error = error instanceof Error ? error.message : String(error);
    installation.activatedAt = null;
    await installation.save();
  }

  private serialize(installation: PluginInstallation) {
    return {
      id: installation.id,
      packageName: installation.packageName,
      version: installation.version,
      repository: installation.repository ?? undefined,
      status: installation.status,
      config: installation.config,
      error: installation.error ?? undefined,
      activatedAt: installation.activatedAt ?? undefined,
    };
  }

  private installationDirectory(packageName: string) {
    return join(
      this.getConfig().global.DATA_DIRECTORY,
      'plugins',
      encodeURIComponent(packageName),
    );
  }

  private getConfig() {
    return this.configService.getOrThrow<ConfigType>('CONFIG');
  }

  private toWorkerDescriptor(installation: PluginInstallation) {
    return {
      packageName: installation.packageName,
      version: installation.version,
      installationDirectory: this.installationDirectory(
        installation.packageName,
      ),
      configuration: installation.config ?? {},
    };
  }
}
