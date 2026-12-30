---
title: Create a plugin
---

# Create your first plugin

This guide walks from an empty GitHub repository to a plugin that can be
registered, discovered, installed, and activated in Brewery Platform.

## Before you begin

You need:

- Node.js 24 or newer
- pnpm 12
- Git and a public GitHub repository
- access to a Brewery Platform admin account

## Step 1: Create the GitHub repository and package

Create a new repository and initialize a package:

```bash
mkdir temperature-plugin
cd temperature-plugin
git init
pnpm init
```

Set the GitHub repository name, for example:

```text
acme/temperature-plugin
```

Also choose a stable Node.js package identity such as:

```text
@acme/temperature-plugin
```

The package identity must match:

- the plugin manifest `id`
- `brewery-plugin.json.packageName`
- the installed `package.json` name

The GitHub repository is the distribution source. The package identity is only
the module name used after the release archive is installed.

## Step 2: Install development dependencies

```bash
pnpm add -D \
  typescript \
  tsdown \
  rimraf \
  @types/node \
  @nestjs/common@^11 \
  @overtheairbrew/sdk@^0.1.0 \
  zod@^4
```

NestJS, the SDK, and Zod are peer dependencies at runtime, so the application
host supplies them.

## Step 3: Configure the package

Update `package.json`:

```json
{
  "name": "@acme/temperature-plugin",
  "version": "0.1.0",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/index.d.mts",
      "import": "./dist/index.mjs",
      "require": "./dist/index.cjs"
    },
    "./package.json": "./package.json"
  },
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.mts",
  "files": ["dist"],
  "keywords": ["brewery-platform-plugin"],
  "breweryPlatform": {
    "apiVersion": 1
  },
  "scripts": {
    "prebuild": "rimraf dist",
    "build": "tsdown",
    "typecheck": "tsc -p tsconfig.json --noEmit"
  },
  "peerDependencies": {
    "@nestjs/common": "^11.1.24",
    "@overtheairbrew/sdk": "^0.1.0",
    "zod": "^4.4.3"
  }
}
```

Add `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2024",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "declaration": true,
    "rootDir": "./src",
    "outDir": "./dist",
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts"]
}
```

Add `tsdown.config.ts`:

```ts
import { defineConfig } from 'tsdown';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  clean: true,
});
```

## Step 4: Create the NestJS module

Create `src/module.ts`:

```ts
import { Module } from '@nestjs/common';

@Module({})
export class TemperaturePluginModule {}
```

Add providers to this module as your plugin gains devices, sensors, actors, or
logic capabilities.

## Step 5: Export the plugin manifest

Create `src/index.ts`:

```ts
import { definePlugin, PLUGIN_API_VERSION } from '@overtheairbrew/sdk';
import { TemperaturePluginModule } from './module.js';

export default definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@acme/temperature-plugin',
  name: 'Acme temperature plugin',
  module: TemperaturePluginModule,
});
```

The default export is mandatory.

When adding capabilities, list provider classes directly:

```ts
export default definePlugin({
  apiVersion: PLUGIN_API_VERSION,
  id: '@acme/temperature-plugin',
  name: 'Acme temperature plugin',
  module: TemperaturePluginModule,
  capabilities: {
    sensors: [TemperatureSensor],
  },
});
```

Provider class names become stable contribution identifiers.

## Step 6: Add the release manifest

Create `brewery-plugin.json` at the repository root:

```json
{
  "packageName": "@acme/temperature-plugin",
  "description": "Acme temperature integration",
  "keywords": ["brewery-platform-plugin"]
}
```

This file tells the marketplace which package identity the repository provides.
It is also attached to every GitHub Release.

## Step 7: Build and inspect the package

```bash
pnpm typecheck
pnpm build
pnpm pack
```

Rename the generated `.tgz` file to:

```text
plugin.tgz
```

Inspect the archive:

```bash
tar -tzf plugin.tgz
```

It must contain the built output and package metadata, and must not contain
secrets, `.env` files, source-only credentials, or private configuration.

## Step 8: Create a GitHub Release

Push the repository to GitHub and create an immutable release tag:

```text
v0.1.0
```

Attach both files:

- `plugin.tgz`
- `brewery-plugin.json`

The release tag and both assets are required by the marketplace.

## Step 9: Register the repository

Call the marketplace repository endpoint:

```http
POST /plugins/marketplace/repositories
Content-Type: application/json
```

```json
{
  "repository": "acme/temperature-plugin"
}
```

Registration fetches the latest release and validates
`brewery-plugin.json` before storing the repository.

## Step 10: Install the plugin

```http
POST /plugins/marketplace/install
Content-Type: application/json
```

```json
{
  "repository": "acme/temperature-plugin",
  "version": "v0.1.0",
  "config": {}
}
```

The package name is read from the release manifest; do not send it in the
install request.

## Step 11: Activate and verify

```http
POST /plugins/marketplace/activate
Content-Type: application/json
```

```json
{
  "packageName": "@acme/temperature-plugin"
}
```

Then check:

```http
GET /plugins/marketplace/health
```

The health response includes lifecycle state, uptime, restart count,
heartbeat, errors, and capabilities.

## Step 12: Publish an update

1. Update plugin code and package version.
2. Run `pnpm typecheck` and `pnpm build`.
3. Create a new `plugin.tgz` with `pnpm pack` and rename the resulting archive.
4. Create a new immutable GitHub Release, for example `v0.2.0`.
5. Attach the updated `plugin.tgz` and `brewery-plugin.json`.
6. Call the marketplace update endpoint.

```json
{
  "packageName": "@acme/temperature-plugin",
  "version": "v0.2.0"
}
```

Keep runtime code independent of Brewery Platform backend imports. Depend only
on `@overtheairbrew/sdk` and the documented host contracts.

No registry publication is required. GitHub repository registration and
immutable GitHub Releases are the complete distribution and update workflow.
