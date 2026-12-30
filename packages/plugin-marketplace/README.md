# `@overtheairbrew/plugin-marketplace`

Storage-free plugin runtime and lifecycle module for NestJS applications.

This package does not create, store, migrate, or query installation records.
The host application owns package persistence, artifact installation, configuration
storage, and package policy.

## Registration

```ts
import {
  PluginMarketplaceModule,
  ProcessPluginRuntime,
} from '@overtheairbrew/plugin-marketplace';

@Module({
  imports: [
    PluginMarketplaceModule.register({
      runtime: new ProcessPluginRuntime(),
      workerScriptPath: '/app/dist/src/plugins/plugin-worker.js',
      startupTimeoutMs: 15_000,
      maxRestartCount: 3,
      heartbeatIntervalMs: 15_000,
      sources: [new GitHubReleasePluginArtifactSource()],
    }),
  ],
})
export class AppModule {}
```

### Async registration

```ts
PluginMarketplaceModule.registerAsync({
  inject: [ConfigService],
  useFactory: async (configService: ConfigService) => ({
    runtime: new ProcessPluginRuntime(),
    workerScriptPath: '/app/dist/src/plugins/plugin-worker.js',
    startupTimeoutMs: 15_000,
    maxRestartCount: 3,
    heartbeatIntervalMs: 15_000,
  }),
  sources: {
    inject: [ConfigService],
    useFactory: () => [new GitHubReleasePluginArtifactSource()],
  },
});
```

## Runtime interface

The package depends on an application-provided `PluginRuntime`:

```ts
interface PluginRuntime {
  start(options: PluginRuntimeStartOptions): Promise<PluginRuntimeWorker>;
  stop(packageName: string): Promise<void>;
  inspect(packageName: string): Promise<{ running: boolean; pid?: number }>;
}
```

The process runtime is included. Applications may provide Docker or other
runtime implementations behind the same interface.

## Artifact sources

Runtime lifecycle is independent from artifact acquisition. Register one or
more `PluginArtifactSource` implementations:

```ts
PluginMarketplaceModule.register({
  runtime: new ProcessPluginRuntime(),
  workerScriptPath: '/app/dist/plugins/plugin-worker.js',
  sources: [
    new GitHubReleasePluginArtifactSource(),
  ],
});
```

The included GitHub source expects releases to publish:

- `plugin.tgz`
- `brewery-plugin.json` with at least a `packageName` field

Hosts can implement additional sources such as internal registries or private
catalogs without changing runtime lifecycle or worker handling.

The package also ships a Docker runtime and a runtime-selection helper:

```ts
const runtime = await selectPluginRuntime({
  preferredRuntime: 'docker',
  dockerSocketPath: '/var/run/docker.sock',
  processRuntime: new ProcessPluginRuntime(),
  dockerRuntime: new DockerPluginRuntime({
    image: 'node:24-alpine',
    workerScriptPath: '/app/dist/src/api/plugins/plugin-worker.js',
    hostDistPath: '/srv/backend/dist/src',
    hostNodeModulesPath: '/srv/node_modules',
  }),
});
```

`DockerPluginRuntime` defaults:
- `socketPath`: `/var/run/docker.sock`
- `memory`: `256m`
- `cpus`: `0.5`
- `pidsLimit`: `128`
- `heartbeatIntervalMs`: `15000`

## Storage responsibility

The application should:

- Store package name, version, status, configuration, and error data.
- Download/install/uninstall package files.
- Supply `installationDirectory` when activating a worker.
- Persist activation/deactivation/update results.
- Apply artifact and package policy.

The package service expects an application-supplied worker descriptor:

```ts
await marketplace.activate({
  packageName: '@overtheairbrew/example-plugin',
  version: '1.0.0',
  installationDirectory: '/var/lib/brewery/plugins/example',
  configuration: {},
});
```
