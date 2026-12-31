---
title: Introduction
sidebar_position: 1
---

# Brewery Platform

Brewery Platform is a TypeScript monorepo for operating connected brewery
equipment. It combines a NestJS backend, MQTT services, reusable plugin SDKs,
and a runtime marketplace for independently published plugins.

## Main capabilities

- Manage devices, sensors, actors, vessels, and brewing logic
- Receive telemetry over MQTT and Socket.IO
- Integrate plugins distributed through GitHub Releases
- Execute plugins in forked Node.js processes or Docker containers
- Apply package policy and compatibility checks before installation

## Repository areas

| Area | Purpose |
| --- | --- |
| `apps/backend` | NestJS API and plugin host |
| `apps/mqtt-server` | MQTT infrastructure service |
| `packages/sdk` | Public plugin authoring API |
| `packages/plugin-marketplace` | Storage-free runtime lifecycle module |
| `plugins/` | First-party plugins |
| `brewery-platform-api-requests/` | Bruno REST workflows |
