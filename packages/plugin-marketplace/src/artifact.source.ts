export type PluginArtifactReference = {
  source: string;
  version?: string;
  packageName?: string;
  repository?: string;
};

export type PluginArtifactSummary = {
  source: string;
  packageName: string;
  version: string;
  repository?: string;
  description?: string;
  keywords: string[];
  publishedAt?: string;
  links?: {
    package?: string;
    homepage?: string;
    repository?: string;
  };
};

export interface PluginArtifactDiscoveryContext {
  repositories?: string[];
  keyword: string;
  limit: number;
}

export interface PluginArtifactSource {
  readonly id: string;
  discover(
    context: PluginArtifactDiscoveryContext,
  ): Promise<PluginArtifactSummary[]>;
  install(options: {
    reference: PluginArtifactReference;
    installationDirectory: string;
  }): Promise<{
    packageName: string;
    version: string;
  }>;
}
