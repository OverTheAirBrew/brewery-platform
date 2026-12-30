# Improvement Backlog

## Implementation Status

Implemented:

- Typed plugin worker lifecycle IPC messages
- Runtime status registry with PID, uptime, heartbeat, restart count, and capabilities
- Marketplace health endpoints
- Bounded worker restarts with exponential backoff
- Staged package updates with backup rollback
- Explicit host MQTT and telemetry adapter tokens
- ESM-only plugin loading and direct-package development loading
- Process/Docker runtime selection

Remaining:

- Container-level resource isolation
- Cross-process capability method invocation
- Upgrade orchestration through a dedicated capability handoff

## Plugin Runtime

- Connect isolated marketplace plugin workers to backend capability discovery.
- Register active worker device, sensor, actor, and logic capabilities with the host.
- Add a stable IPC protocol for plugin startup, health, telemetry, MQTT, and shutdown.
- Add worker restart, crash-count, and resource-limit handling.
- Add plugin activation/deactivation integration tests.
- Support plugin configuration updates without restarting the backend.

## Marketplace and Security

- Make an exact package allowlist the strongest production trust option.
- Add package provenance or signature verification.
- Store registry credentials outside package metadata and environment files.
- Disable npm lifecycle scripts unless an explicitly approved exception exists.
- Add a package integrity and audit record for installations.
- Add marketplace install, activate, deactivate, crash, and uninstall audit events.
- Validate package metadata, peer dependencies, API version, Zod, and manifest exports before activation.

## Data and Persistence

- Keep Sequelize behind the existing entity/model boundary unless the repository is formally abstracted.
- Revisit ORM abstraction only after centralizing the direct CRUD and transaction patterns.
- Prefer a migration-sized replacement over a repository rewrite with hundreds of test changes.
- Document a future Drizzle migration as entity schemas, migrations, transactions, and relation mappings.
- Keep migrations and startup migration behavior independent from plugin marketplace state.

## Plugin SDK

- Use class names as stable device, sensor, actor, and logic contribution IDs.
- Keep Zod schemas strict for configuration objects.
- Continue deriving JSON Schema and validation from Zod schemas.
- Use stable `Symbol.for()` host tokens across ESM/CJS SDK loading.
- Add an SDK conformance test package for third-party plugins.
- Publish a plugin starter/template package.
- Document supported SDK versions and breaking-change policy.

## Testing

- Keep unit and E2E suites passing in the complete workspace command.
- Add worker-process unit and integration tests.
- Add marketplace lifecycle tests for install, activate, deactivate, uninstall, startup recovery, and crash handling.
- Add plugin manifest and policy tests for invalid IDs, scripts, peer dependencies, and allowlists.
- Expand MQTT E2E coverage for publish and subscribe topics.
- Expand Zod strict-validation and JSON-Schema conversion coverage.
- Replace remaining broad mocks with focused test doubles.

## TypeScript and Build

- Keep library, plugin, and Nest application tsconfigs using shared profiles.
- Keep every emitting package config explicit about `rootDir` and `outDir`.
- Use the shared `@overtheairbrew/tsconfig/tsdown` build preset.
- Keep publishable plugins ESM-only.
- Keep the SDK dual-format until the backend CommonJS boundary is removed.
- Add a root `pnpm run typecheck` task to CI.
- Remove build-only and test-only dependencies from runtime dependency sections.

## Lint and Formatting

- Keep lint read-only in CI.
- Keep `lint:fix` as the explicit local mutation command.
- Keep backend ESLint project coverage aligned with source and test tsconfigs.
- Extend the decorator/Istanbul convention test to every decorated exported API class.
- Add formatting validation to CI with Prettier.

## CI and Releases

- Resolve PR merge conflicts before expecting Pull Request workflow runs.
- Run lint, typecheck, unit tests, E2E tests, and builds in separate visible jobs.
- Re-run only relevant tasks when possible.
- Add explicit Docker caching and push gating.
- Keep private backend and MQTT server versions and tags enabled in Changesets.
- Ignore internal-only models and tsconfig packages in Changesets.
- Add `workflow_dispatch` for manual build, test, and release runs.
- Add a merge-conflict/lockfile consistency check to pull requests.

## Docker and Operations

- Mount plugin installation and data directories as persistent volumes.
- Set resource limits for plugin workers.
- Expose worker health, state, restart count, and exit reason.
- Log plugin lifecycle events as structured application logs.
- Add marketplace activation/deactivation metrics.
- Define rollback behavior for failed plugin upgrades.

## API and Documentation

- Document marketplace install/activate/deactivate/uninstall endpoints with Swagger.
- Use Zod-backed request and response DTOs consistently.
- Define stable response shapes for device, sensor, actor, and logic type schemas.
- Add plugin-author documentation and example plugin metadata.
- Add a plugin package template and conformance script.
- Keep the Copilot onboarding guide synchronized with package scripts and workspace structure.
