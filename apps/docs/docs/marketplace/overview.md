---
title: Marketplace overview
---

# Plugin marketplace

The marketplace owns plugin runtime interaction while the backend retains:

- installation records
- artifact download, installation, and removal
- package policy
- plugin configuration
- REST endpoints

`@overtheairbrew/plugin-marketplace` manages process or Docker runtimes,
lifecycle state, health, heartbeats, and bounded restart behavior.

## Package discovery

Repositories are registered with `POST /plugins/marketplace/repositories`.
Registration validates the latest release manifest before storing the
`owner/name` repository value.

`GET /plugins/marketplace/available` reads releases from registered
repositories. The response includes installed state from backend storage.
Results are cached in Redis for five minutes by default, so multiple backend
instances share the cache.

Override `PLUGIN_DISCOVERY_CACHE_TTL_MS` or `PLUGIN_DISCOVERY_LIMIT` when a
host needs different discovery behavior.

## Runtime modes

The default runtime is Docker. Set `PLUGIN_RUNTIME=process` to use forked Node.js
processes for development or hosts without Docker.

## Artifact sources

Marketplace installation is source-neutral. The reusable
`@overtheairbrew/plugin-marketplace` package accepts registered artifact
providers. The included GitHub Releases provider:

- installs a release asset named `plugin.tgz` and discovers package
  identity from a `brewery-plugin.json` release asset.

Use the registered repository in installation requests:

Install requests identify their source:

```json
{
  "repository": "acme/temperature-plugin",
  "version": "v1.2.0",
  "config": {}
}
```

Host applications remain responsible for source approval, storage, and REST
policy. Other source providers can implement the exported
`PluginArtifactSource` interface.

## Lifecycle

Plugins progress through:

1. installation
2. activation
3. ready state and heartbeats
4. deactivation or supervised restart
5. update or uninstall
