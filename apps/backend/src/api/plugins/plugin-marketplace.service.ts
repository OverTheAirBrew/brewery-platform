import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  ServiceUnavailableException,
  Inject,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChildProcess, fork } from 'child_process';
import { mkdir, readFile, rm, writeFile } from 'fs/promises';
import { join } from 'path';
import { spawn } from 'child_process';
import { ConfigType } from '../../config';
import { REPOSITORIES } from '../../data/data.abstractions';
import { PluginInstallation } from '../../data/entities/plugin-installation.entity';
import { InstallPluginRequest } from './plugin-marketplace.types';
import {
  PluginPackageMetadata,
  PluginPackagePolicyService,
} from './plugin-package-policy';

type WorkerMessage =
  | { type: 'ready'; pluginId: string; version: string }
  | { type: 'error'; error: string };

/* istanbul ignore start */
@Injectable()
export class PluginMarketplaceService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  /* istanbul ignore stop */
  private readonly logger = new Logger(PluginMarketplaceService.name);
  private readonly workers = new Map<string, ChildProcess>();

  constructor(
    @Inject(REPOSITORIES.PluginInstallationRepository)
    private readonly repository: typeof PluginInstallation,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(PluginPackagePolicyService)
    private readonly packagePolicy: PluginPackagePolicyService,
  ) {}

  async onApplicationBootstrap() {
    const installations = await this.repository.findAll({
      where: { status: 'active' },
    });

    for (const installation of installations) {
      try {
        await this.startWorker(installation);
      } catch (error) {
        await this.markError(installation, error);
      }
    }
  }

  async onApplicationShutdown() {
    await Promise.all(
      [...this.workers.keys()].map((packageName) =>
        this.stopWorker(packageName),
      ),
    );
  }

  async list() {
    const installations = await this.repository.findAll({
      order: [['createdAt', 'ASC']],
    });

    return installations.map((installation) => this.serialize(installation));
  }

  async install(input: InstallPluginRequest) {
    const existing = await this.repository.findOne({
      where: { packageName: input.packageName },
    });

    if (existing) {
      throw new ConflictException(`${input.packageName} is already installed`);
    }

    const installationDirectory = this.installationDirectory(input.packageName);
    await mkdir(installationDirectory, { recursive: true });

    try {
      await writeFile(
        join(installationDirectory, 'package.json'),
        JSON.stringify({
          name: 'brewery-platform-plugin-installation',
          private: true,
          type: 'module',
        }),
      );

      await this.runNpm(installationDirectory, [
        'install',
        '--no-audit',
        '--no-fund',
        '--ignore-scripts',
        '--registry',
        this.getConfig().global.PLUGIN_NPM_REGISTRY,
        `${input.packageName}@${input.version}`,
      ]);

      const installed = await this.readInstalledPackage(
        installationDirectory,
        input.packageName,
      );
      this.validatePackage(input.packageName, installed);

      return this.serialize(
        await this.repository.create({
          packageName: input.packageName,
          version: installed.version,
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

    if (installation.status === 'active' && this.workers.has(packageName)) {
      return this.serialize(installation);
    }

    try {
      await this.startWorker(installation);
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
    await this.stopWorker(packageName);
    installation.status = 'inactive';
    installation.error = null;
    installation.activatedAt = null;
    await installation.save();
    return this.serialize(installation);
  }

  async uninstall(packageName: string) {
    const installation = await this.getInstallation(packageName);
    await this.stopWorker(packageName);
    await rm(this.installationDirectory(packageName), {
      recursive: true,
      force: true,
    });
    await installation.destroy();
  }

  private async startWorker(installation: PluginInstallation) {
    if (this.workers.has(installation.packageName)) {
      return;
    }

    const config = this.getConfig();
    const worker = fork(
      join(__dirname, 'plugin-worker.js'),
      [
        this.installationDirectory(installation.packageName),
        installation.packageName,
        JSON.stringify(installation.config ?? {}),
        installation.version,
      ],
      {
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
      },
    );

    this.workers.set(installation.packageName, worker);
    worker.stdout?.on('data', (data) =>
      this.logger.debug(`[${installation.packageName}] ${String(data).trim()}`),
    );
    worker.stderr?.on('data', (data) =>
      this.logger.error(`[${installation.packageName}] ${String(data).trim()}`),
    );

    await new Promise<void>((resolve, reject) => {
      let ready = false;
      const timeout = setTimeout(() => {
        void this.stopWorker(installation.packageName);
        reject(
          new Error(
            `Plugin ${installation.packageName} did not start within ${config.global.PLUGIN_STARTUP_TIMEOUT_MS}ms`,
          ),
        );
      }, config.global.PLUGIN_STARTUP_TIMEOUT_MS);

      worker.once('message', (message: WorkerMessage) => {
        clearTimeout(timeout);
        if (message.type === 'ready') {
          ready = true;
          resolve();
        } else {
          reject(new Error(message.error));
        }
      });

      worker.once('exit', (code) => {
        clearTimeout(timeout);
        if (!ready) {
          this.workers.delete(installation.packageName);
          reject(new Error(`Plugin process exited with code ${code}`));
        }
      });
    });

    worker.once('exit', (code) => {
      if (this.workers.get(installation.packageName) !== worker) {
        return;
      }
      this.workers.delete(installation.packageName);
      void this.repository
        .findOne({ where: { packageName: installation.packageName } })
        .then((persistedInstallation) => {
          if (persistedInstallation) {
            return this.markError(
              persistedInstallation,
              new Error(`Plugin process exited unexpectedly with code ${code}`),
            );
          }
        })
        .catch((error) =>
          this.logger.error(
            `Failed to persist plugin crash state for ${installation.packageName}`,
            error,
          ),
        );
    });
  }

  private async stopWorker(packageName: string) {
    const worker = this.workers.get(packageName);
    if (!worker) return;

    this.workers.delete(packageName);
    if (!worker.connected) {
      worker.kill('SIGTERM');
      return;
    }

    await new Promise<void>((resolve) => {
      const timeout = setTimeout(() => {
        worker.kill('SIGTERM');
        resolve();
      }, 5_000);

      worker.once('exit', () => {
        clearTimeout(timeout);
        resolve();
      });
      worker.send('shutdown');
    });
  }

  private async runNpm(directory: string, args: string[]) {
    await new Promise<void>((resolve, reject) => {
      const child = spawn('npm', args, {
        cwd: directory,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let output = '';

      child.stdout.on('data', (data) => (output += String(data)));
      child.stderr.on('data', (data) => (output += String(data)));
      child.once('error', reject);
      child.once('exit', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(
            new InternalServerErrorException(
              `npm install failed for the plugin: ${output.trim()}`,
            ),
          );
        }
      });
    });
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

  private validatePackage(
    packageName: string,
    metadata: PluginPackageMetadata,
  ) {
    this.packagePolicy.validate(metadata, packageName);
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
}
