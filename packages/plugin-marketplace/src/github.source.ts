import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type {
  PluginArtifactDiscoveryContext,
  PluginArtifactReference,
  PluginArtifactSource,
  PluginArtifactSummary,
} from './artifact.source.js';
import {
  initializeInstallation,
  readInstalledPackage,
  runPackageInstall,
} from './artifact.install.js';

type GitHubRelease = {
  tag_name: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url: string;
  assets: Array<{
    name: string;
    browser_download_url: string;
    content_type?: string;
  }>;
};

type GitHubPluginManifest = {
  packageName: string;
  description?: string;
  keywords?: string[];
};

export class GitHubReleasePluginArtifactSource implements PluginArtifactSource {
  readonly id = 'github';

  constructor(
    private readonly options: {
      apiBaseUrl?: string;
    } = {},
  ) {}

  async discover(
    context: PluginArtifactDiscoveryContext,
  ): Promise<PluginArtifactSummary[]> {
    const releases = await Promise.all(
      (context.repositories ?? []).map(async (repository) => {
        const [release] = await this.fetchReleases(repository);
        if (!release) return undefined;
        const manifest = await this.readReleaseManifest(release);
        return {
          source: this.id,
          packageName: manifest.packageName,
          version: release.tag_name,
          repository,
          description: manifest.description ?? release.name ?? release.body,
          keywords: manifest.keywords ?? [context.keyword],
          publishedAt: release.published_at,
          links: {
            package: release.html_url,
            repository: `https://github.com/${repository}`,
          },
        } satisfies PluginArtifactSummary;
      }),
    );
    return releases.filter(
      (release): release is NonNullable<typeof release> =>
        release !== undefined,
    );
  }

  async install(options: {
    reference: PluginArtifactReference;
    installationDirectory: string;
  }) {
    if (!options.reference.repository) {
      throw new Error('GitHub artifact references require repository');
    }
    const releases = await this.fetchReleases(options.reference.repository);
    const release = options.reference.version
      ? releases.find(
          (candidate) => candidate.tag_name === options.reference.version,
        )
      : releases[0];
    if (!release) {
      throw new Error(
        `No GitHub release found for ${options.reference.repository}`,
      );
    }
    const manifest = await this.readReleaseManifest(release);
    const asset = release.assets.find(
      (candidate) =>
        candidate.name === 'plugin.tgz' ||
        candidate.content_type === 'application/gzip',
    );
    if (!asset) {
      throw new Error(
        `GitHub release ${release.tag_name} must contain a plugin.tgz asset`,
      );
    }

    await initializeInstallation(options.installationDirectory);
    const archivePath = join(options.installationDirectory, 'plugin.tgz');
    await this.download(asset.browser_download_url, archivePath);
    await runPackageInstall(options.installationDirectory, [
      '--no-audit',
      '--no-fund',
      '--ignore-scripts',
      archivePath,
    ]);

    const packageName = options.reference.packageName ?? manifest.packageName;
    if (
      options.reference.packageName &&
      options.reference.packageName !== manifest.packageName
    ) {
      throw new Error(
        `Release manifest packageName "${manifest.packageName}" does not match requested package "${options.reference.packageName}"`,
      );
    }
    return readInstalledPackage(options.installationDirectory, packageName);
  }

  private async fetchReleases(repository: string): Promise<GitHubRelease[]> {
    const response = await fetch(
      `${this.options.apiBaseUrl ?? 'https://api.github.com'}/repos/${repository}/releases`,
      { headers: this.headers() },
    );
    if (!response.ok) {
      throw new Error(
        `GitHub release discovery failed for ${repository} with status ${response.status}`,
      );
    }
    return (await response.json()) as GitHubRelease[];
  }

  private async readReleaseManifest(release: GitHubRelease) {
    const manifestAsset = release.assets.find(
      (asset) => asset.name === 'brewery-plugin.json',
    );
    if (!manifestAsset) {
      throw new Error(
        `GitHub release ${release.tag_name} must contain a brewery-plugin.json asset`,
      );
    }
    const response = await fetch(manifestAsset.browser_download_url, {
      headers: this.headers(),
    });
    if (!response.ok) {
      throw new Error(
        `GitHub release manifest download failed with status ${response.status}`,
      );
    }
    const manifest = (await response.json()) as Partial<GitHubPluginManifest>;
    if (typeof manifest.packageName !== 'string') {
      throw new Error('GitHub release manifest must declare packageName');
    }
    if (
      manifest.description !== undefined &&
      typeof manifest.description !== 'string'
    ) {
      throw new Error('GitHub release manifest description must be a string');
    }
    if (
      manifest.keywords !== undefined &&
      (!Array.isArray(manifest.keywords) ||
        manifest.keywords.some((keyword) => typeof keyword !== 'string'))
    ) {
      throw new Error('GitHub release manifest keywords must be strings');
    }
    return manifest as GitHubPluginManifest;
  }

  private async download(url: string, destination: string) {
    const response = await fetch(url, { headers: this.headers() });
    if (!response.ok || !response.body) {
      throw new Error(
        `GitHub release download failed with status ${response.status}`,
      );
    }
    await writeFile(destination, new Uint8Array(await response.arrayBuffer()));
  }

  private headers() {
    return {
      Accept: 'application/vnd.github+json',
    };
  }
}
