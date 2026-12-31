# Plugin Marketplace

The plugin marketplace installs, activates, supervises, updates, and removes
GitHub Release plugin artifacts at runtime. Plugins execute in isolated Node.js worker
processes instead of being imported into the main NestJS application process.

Artifact installation is source-neutral. The reusable marketplace package ships
a GitHub Release source and allows hosts to register additional
`PluginArtifactSource` implementations. GitHub releases must include
`plugin.tgz` and `brewery-plugin.json` assets. The manifest declares the package
identity, optional description, and keywords.

## Authentication

Marketplace endpoints require a valid bearer JWT with the `admin` role.

The existing authentication guard is:

- [apps/backend/src/auth/auth.guard.ts](./apps/backend/src/auth/auth.guard.ts)
- [apps/backend/src/auth/admin.decorator.ts](./apps/backend/src/auth/admin.decorator.ts)

## Package Policy

Before installation, package metadata is checked by:

- [apps/backend/src/api/plugins/plugin-package-policy.ts](./apps/backend/src/api/plugins/plugin-package-policy.ts)

The policy verifies:

- Package name matching the requested identity
- Required package keyword
- `breweryPlatform.apiVersion`
- Compatible `@overtheairbrew/sdk` peer range
- Compatible `@nestjs/common` peer range
- Compatible Zod peer range
- SDK, Nest, and Zod are peer dependencies rather than bundled dependencies

Policy configuration in [apps/backend/src/config/plugin-marketplace.config.ts](./apps/backend/src/config/plugin-marketplace.config.ts):

```env
PLUGIN_PACKAGE_KEYWORD=brewery-platform-plugin
PLUGIN_STARTUP_TIMEOUT_MS=15000
PLUGIN_MAX_RESTART_COUNT=3
PLUGIN_HEARTBEAT_INTERVAL_MS=15000
```

`brewery-platform-plugin` is the default keyword. Discovery accepts a public
GitHub repository through the `repository=owner/name` query parameter.

## Installation Storage

Each installed package is stored below:

```text
DATA_DIRECTORY/plugins/<encoded-package-name>/
```

The package installation directory contains:

- `package.json`
- `node_modules`
- installed package files

Persisted installation state is stored in the Sequelize
`plugin-installations` entity:

- [apps/backend/src/data/entities/plugin-installation.entity.ts](./apps/backend/src/data/entities/plugin-installation.entity.ts)
- [apps/backend/src/data/migrations/0000008.create-plugin-installations-table.ts](./apps/backend/src/data/migrations/0000008.create-plugin-installations-table.ts)

## Plugin Lifecycle

Lifecycle implementation:

- [apps/backend/src/api/plugins/plugin-marketplace.service.ts](./apps/backend/src/api/plugins/plugin-marketplace.service.ts)
- [packages/plugin-marketplace/src/runtime.registry.ts](./packages/plugin-marketplace/src/runtime.registry.ts)
- [apps/backend/src/api/plugins/plugin-worker.ts](./apps/backend/src/api/plugins/plugin-worker.ts)

Lifecycle states:

- `starting`
- `active`
- `degraded`
- `inactive`
- `error`

Activation forks a worker process and waits for a `ready` lifecycle message
or startup timeout. Worker registration messages provide package capabilities
and versions. Heartbeats update PID, uptime, and last-heartbeat status.

Unexpected worker exits mark the runtime degraded and trigger bounded
exponential-backoff restart attempts. The maximum retry count is
`PLUGIN_MAX_RESTART_COUNT`.

`PluginProcessRuntime` is available for development and lightweight hosts.
`PluginDockerRuntime` provides container resource isolation and is selected
with environment configuration:

```env
PLUGIN_RUNTIME=docker
PLUGIN_DOCKER_SOCKET=/var/run/docker.sock
PLUGIN_DOCKER_IMAGE=node:24-alpine
PLUGIN_DOCKER_MEMORY=256m
PLUGIN_DOCKER_CPUS=0.5
PLUGIN_DOCKER_PIDS_LIMIT=128
```

Set `PLUGIN_RUNTIME=process` to use Node.js child processes.

## Host Adapters

Workers receive stable SDK host tokens:

- `PluginMqttPublisherToken`
- `PluginTelemetryPublisherToken`
- `PluginContextToken`
- `PluginConfiguration`

Implementations:

- [packages/sdk/src/tokens.ts](./packages/sdk/src/tokens.ts)
- [packages/sdk/src/host.ts](./packages/sdk/src/host.ts)
- [apps/backend/src/api/plugins/plugin-worker.ts](./apps/backend/src/api/plugins/plugin-worker.ts)

Plugin runtime code must depend on SDK interfaces rather than backend source
files.

## REST API

Controller:

- [apps/backend/src/api/plugins/plugin-marketplace.controller.ts](./apps/backend/src/api/plugins/plugin-marketplace.controller.ts)

All endpoints are under `/plugins/marketplace`.

### Discover available packages

```http
GET /plugins/marketplace/available
```

Returns packages discovered from repositories registered in the database and
annotates each package with installed state. Discovery results are cached in
Redis and concurrent requests in one backend instance share one refresh.

### Register repositories

```http
GET /plugins/marketplace/repositories
POST /plugins/marketplace/repositories
DELETE /plugins/marketplace/repositories
```

Request body:

```json
{
  "repository": "overtheairbrew/marketplace-test-plugin"
}
```

Adding a repository fetches its latest release and requires a valid
`brewery-plugin.json` configuration. The manifest supplies the plugin package
name, description, and keywords.

Cache TTL and result limit can be configured with:

```env
PLUGIN_DISCOVERY_CACHE_TTL_MS=300000
PLUGIN_DISCOVERY_LIMIT=250
```

### List installations

```http
GET /plugins/marketplace
```

Returns every persisted plugin installation and its database status.

### Install a package

```http
POST /plugins/marketplace/install
Content-Type: application/json
```

```json
{
  "repository": "overtheairbrew/marketplace-test-plugin",
  "version": "v0.1.0",
  "config": {}
}
```

The version is an immutable GitHub release tag. Package metadata is re-read from
the installed `plugin.tgz`.

### Activate a package

```http
POST /plugins/marketplace/activate
Content-Type: application/json
```

```json
{
  "packageName": "@overtheairbrew/ftss-device-plugin"
}
```

Starts the worker and persists `active` when startup succeeds.

### Deactivate a package

```http
POST /plugins/marketplace/deactivate
Content-Type: application/json
```

```json
{
  "packageName": "@overtheairbrew/ftss-device-plugin"
}
```

Stops the worker and persists `inactive`.

### Update a package

```http
POST /plugins/marketplace/update
Content-Type: application/json
```

```json
{
  "packageName": "@overtheairbrew/ftss-device-plugin",
  "version": "1.1.0"
}
```

The update flow:

1. Stops the active worker.
2. Moves the existing installation to a backup directory.
3. Installs the requested package version into a staging directory.
4. Validates package metadata and policy.
5. Starts the staged worker.
6. Activates the staged version on successful startup.
7. Removes the backup.
8. Restores the backup and marks the installation as error on failure.

### Uninstall a package

```http
DELETE /plugins/marketplace
Content-Type: application/json
```

```json
{
  "packageName": "@overtheairbrew/ftss-device-plugin"
}
```

Deactivates the worker, removes installation files, and deletes persisted
installation state.

### List runtime health

```http
GET /plugins/marketplace/health
```

Returns runtime records including state, PID, uptime, restart count,
heartbeat time, error, version, and capability names.

### Get unscoped package health

```http
GET /plugins/marketplace/health/:packageName
```

Example:

```text
/plugins/marketplace/health/local-device-plugin
```

### Get scoped package health

```http
GET /plugins/marketplace/health/:scope/:name
```

Example:

```text
/plugins/marketplace/health/@overtheairbrew/ftss-device-plugin
```

Scoped package routes require an encoded/split scope representation because `/`
is a path separator. For a package named `@overtheairbrew/ftss-device-plugin`,
the scoped example route uses `@overtheairbrew` as `:scope` and
`ftss-device-plugin` as `:name`.

## Development Plugin Loading

Core plugins are loaded into the backend host in development and production:

- [apps/backend/src/plugins/core-plugin-manifests.ts](./apps/backend/src/plugins/core-plugin-manifests.ts)
- [apps/backend/src/plugins/load-plugin-package.ts](./apps/backend/src/plugins/load-plugin-package.ts)

Every package under `plugins/` is a production core dependency of the backend.
Marketplace plugins remain separately installed runtime artifacts.

## Plugin Authoring

Plugin package implementations:

- [plugins/ftss-device](./plugins/ftss-device)
- [plugins/local-device](./plugins/local-device)
- [plugins/fermentation-pid](./plugins/fermentation-pid)

A plugin manifest uses provider class names as contribution IDs:

```ts
export default definePlugin({
  apiVersion: 1,
  id: '@overtheairbrew/example-plugin',
  name: 'Example plugin',
  module: ExamplePluginModule,
  capabilities: {
    devices: [ExampleDevice],
    sensors: [ExampleSensor],
    actors: [ExampleActor],
    logics: [ExampleLogic],
  },
});
```

Object-shaped Zod configuration schemas should use `.strict()`.

## Validation and Testing

Relevant tests:

- [apps/backend/src/api/plugins/plugin-runtime.registry.spec.ts](./apps/backend/src/api/plugins/plugin-runtime.registry.spec.ts)
- [apps/backend/src/api/plugins/plugin-package-policy.spec.ts](./apps/backend/src/api/plugins/plugin-package-policy.spec.ts)
- [apps/backend/src/plugins/plugin-host.module.spec.ts](./apps/backend/src/plugins/plugin-host.module.spec.ts)

The runtime implementation should be covered for:

- Worker registration
- Heartbeats
- Unexpected exit handling
- Restart limits
- Staged update rollback
- Npm package policy
- Health serialization
- Capability duplicate detection
