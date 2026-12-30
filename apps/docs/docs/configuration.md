---
title: Configuration
---

# Configuration

Copy `apps/backend/.env.example` to `apps/backend/.env`, then provide the
required infrastructure values.

Only add optional environment variables when overriding schema defaults.

## Required values

- `DATABASE_TYPE` and `MYSQL_URL`
- `MQTT_URL`
- `REDIS_URL`
- `PRIVATE_KEY`

## Marketplace namespace

Marketplace settings are parsed into a dedicated `pluginMarketplace` config
namespace. Environment variable names retain the `PLUGIN_*` prefix.

Examples include:

```env
PLUGIN_RUNTIME=docker
PLUGIN_DOCKER_IMAGE=node:24-alpine
PLUGIN_STARTUP_TIMEOUT_MS=15000
PLUGIN_MAX_RESTART_COUNT=3
```
