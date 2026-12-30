---
title: Getting started
sidebar_position: 2
---

# Getting started

## Prerequisites

- Node.js 24 or newer
- pnpm 12
- Docker with Docker Compose

## Install

```bash
pnpm install
docker-compose up -d
```

## Run the backend

```bash
pnpm --filter backend start:dev
```

The API listens on `http://localhost:5000` by default. Swagger UI is available
at `http://localhost:5000/docs`.

## Validate the workspace

```bash
pnpm typecheck
pnpm lint
pnpm --filter backend test:unit
pnpm --filter backend test:e2e
```
