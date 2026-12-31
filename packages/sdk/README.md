# `@overtheairbrew/sdk`

The public API for developing Brewery Platform plugins.

## Plugin shape

Plugin packages should:

- use an approved npm scope, for example `@overtheairbrew/temperature`;
- include the `brewery-platform-plugin` npm keyword;
- declare `@overtheairbrew/sdk` and `@nestjs/common` as peer dependencies;
- include the supported SDK API version in `package.json`.

Example package metadata:

```json
{
  "name": "@overtheairbrew/temperature",
  "version": "1.0.0",
  "keywords": ["brewery-platform-plugin"],
  "peerDependencies": {
    "@nestjs/common": "^11.1.24",
    "@overtheairbrew/sdk": "^0.1.0",
    "zod": "^4.4.3"
  },
  "breweryPlatform": {
    "apiVersion": 1
  }
}
```

```ts
import { definePlugin, Device } from '@overtheairbrew/sdk';
import { Module } from '@nestjs/common';

type ExampleConfiguration = {
  address: string;
};

class ExampleDevice extends Device<ExampleConfiguration> {
  actors = [];
  sensors = [];

  constructor() {
    super({});
  }

  async validateConfiguration() {
    return true;
  }
}

@Module({
  providers: [ExampleDevice],
  exports: [ExampleDevice],
})
class ExamplePluginModule {}

export default definePlugin({
  apiVersion: 1,
  id: '@overtheairbrew/temperature',
  name: 'Example temperature plugin',
  module: ExamplePluginModule,
  capabilities: {
    devices: [
      {
        id: '@overtheairbrew/temperature/device',
        provider: ExampleDevice,
      },
    ],
  },
});
```

The plugin ID is its npm package name. Contribution IDs are stable subpaths of
that package, such as `@overtheairbrew/temperature/device`.

Plugins are trusted code and execute with the permissions of the Brewery
Platform backend process. The SDK does not provide runtime sandboxing.

`@nestjs/common` must be provided by the plugin or host and is declared as a
peer dependency. Plugins should not import source files from the backend.

When a plugin needs host configuration, inject `PluginContextToken` with the
`@nestjs/common` `@Inject` decorator. The exported `PluginContext` abstract
class is its TypeScript shape. This symbol token remains stable when the host
and isolated plugin process have separate SDK installations.
