import { Inject, Injectable } from '@nestjs/common';
import type {
  PluginArtifactDiscoveryContext,
  PluginArtifactReference,
  PluginArtifactSource,
} from './artifact.source.js';
import { PLUGIN_ARTIFACT_SOURCES } from './options.js';

@Injectable()
export class PluginArtifactService {
  private readonly sources: Map<string, PluginArtifactSource>;

  constructor(
    @Inject(PLUGIN_ARTIFACT_SOURCES)
    sources: PluginArtifactSource[],
  ) {
    this.sources = new Map(sources.map((source) => [source.id, source]));
  }

  async discover(context: PluginArtifactDiscoveryContext) {
    const results = await Promise.all(
      [...this.sources.values()].map((source) => source.discover(context)),
    );
    return results
      .flat()
      .sort((a, b) => a.packageName.localeCompare(b.packageName));
  }

  async install(
    reference: PluginArtifactReference,
    installationDirectory: string,
  ) {
    return this.source(reference.source).install({
      reference,
      installationDirectory,
    });
  }

  private source(id: string) {
    const source = this.sources.get(id);
    if (!source) throw new Error(`Unknown plugin artifact source: ${id}`);
    return source;
  }
}
