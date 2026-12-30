---
title: Manual marketplace testing
---

# Manual marketplace testing

Use the Bruno collection in `brewery-platform-api-requests/`.

1. Start infrastructure with `docker-compose up -d`.
2. Start the backend with `pnpm --filter backend start:dev`.
3. Run `users/login`; it stores the bearer token for the collection.
4. Open `marketplace` and run `repository-add` for the configured fixture.
5. Run available, install, activate, health, deactivate, update, and uninstall.

The collection uses `@overtheairbrew/marketplace-test-plugin`, a
capability-free package intended only for marketplace verification. Create a
GitHub release containing `plugin.tgz` and `brewery-plugin.json` before running
the install workflow.

To inspect Docker runtimes:

```bash
docker ps --filter label=brewery-platform.plugin
```
