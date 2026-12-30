---
title: Deployment
---

# Documentation deployment

The docs site is a static Docusaurus build hosted with GitHub Pages.

## Local preview

```bash
pnpm --filter @overtheairbrew/docs start:dev
```

## Production build

```bash
pnpm --filter @overtheairbrew/docs build
```

The Pages workflow builds this application whenever documentation or related
product sources change on `main`.
