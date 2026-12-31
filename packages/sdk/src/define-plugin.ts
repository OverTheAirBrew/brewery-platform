import { PLUGIN_API_VERSION } from './types.js';
import type {
  PluginCapabilities,
  PluginContribution,
  PluginManifest,
  PluginManifestInput,
} from './types.js';

const NPM_PACKAGE_PATTERN =
  /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/;
const CONTRIBUTION_ID_PATTERN =
  /^(?:[A-Za-z][A-Za-z0-9_.-]*|(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:\/[a-z0-9][a-z0-9._-]*)+)$/;
const CAPABILITY_KEYS = ['devices', 'sensors', 'actors', 'logics'] as const;

export class PluginManifestValidationError extends Error {
  constructor(message: string) {
    super(`Invalid Brewery Platform plugin manifest: ${message}`);
    this.name = PluginManifestValidationError.name;
  }
}

export function definePlugin(input: PluginManifestInput): PluginManifest {
  assertPluginManifest(input);

  const capabilities = normalizeCapabilities(input.capabilities);

  return Object.freeze({
    ...input,
    capabilities: Object.freeze(capabilities),
  });
}

export function assertPluginManifest(
  input: unknown,
): asserts input is PluginManifestInput {
  if (!isRecord(input)) {
    throw new PluginManifestValidationError('manifest must be an object');
  }

  if (input.apiVersion !== PLUGIN_API_VERSION) {
    throw new PluginManifestValidationError(
      `apiVersion must be ${PLUGIN_API_VERSION}`,
    );
  }

  assertNpmPackageName(input.id, 'id');
  assertNonEmptyString(input.name, 'name');

  if (typeof input.module !== 'function') {
    throw new PluginManifestValidationError(
      'module must be a Nest module class',
    );
  }

  if (
    input.description !== undefined &&
    typeof input.description !== 'string'
  ) {
    throw new PluginManifestValidationError(
      'description must be a string when provided',
    );
  }

  if (input.capabilities !== undefined && !isRecord(input.capabilities)) {
    throw new PluginManifestValidationError(
      'capabilities must be an object when provided',
    );
  }

  for (const key of CAPABILITY_KEYS) {
    const contributions = input.capabilities?.[key];

    if (contributions === undefined) {
      continue;
    }

    if (!Array.isArray(contributions)) {
      throw new PluginManifestValidationError(
        `capabilities.${key} must be an array`,
      );
    }

    const ids = new Set<string>();
    contributions.forEach((entry, index) => {
      validateProvider(entry, `capabilities.${key}[${index}]`);
      const id = typeof entry === 'function' ? entry.name : entry.id;

      if (ids.has(id)) {
        throw new PluginManifestValidationError(
          `capabilities.${key} contains duplicate id "${id}"`,
        );
      }
      ids.add(id);
    });
  }
}

function normalizeCapabilities(
  capabilities: PluginManifestInput['capabilities'],
): PluginCapabilities {
  return {
    devices: freezeContributions(capabilities?.devices),
    sensors: freezeContributions(capabilities?.sensors),
    actors: freezeContributions(capabilities?.actors),
    logics: freezeContributions(capabilities?.logics),
  };
}

function freezeContributions<T>(
  providers:
    | import('@nestjs/common').Type<T>[]
    | readonly PluginContribution<T>[]
    | undefined,
): readonly PluginContribution<T>[] {
  return Object.freeze(
    (providers ?? []).map((entry) =>
      Object.freeze(
        typeof entry === 'function'
          ? {
              id: entry.name,
              provider: entry,
            }
          : entry,
      ),
    ),
  );
}

function validateProvider(
  entry: unknown,
  path: string,
): asserts entry is
  import('@nestjs/common').Type<unknown> | PluginContribution<unknown> {
  if (isRecord(entry)) {
    if (
      typeof entry.id !== 'string' ||
      !CONTRIBUTION_ID_PATTERN.test(entry.id) ||
      typeof entry.provider !== 'function'
    ) {
      throw new PluginManifestValidationError(
        `${path} must contain a valid normalized contribution`,
      );
    }
    return;
  }

  const provider = entry;
  if (typeof provider !== 'function') {
    throw new PluginManifestValidationError(
      `${path} must be an injectable provider class`,
    );
  }

  if (!CONTRIBUTION_ID_PATTERN.test(provider.name)) {
    throw new PluginManifestValidationError(
      `${path}.id must resolve to a stable entity name or npm-style package subpath`,
    );
  }
}

function assertNpmPackageName(
  value: unknown,
  path: string,
): asserts value is string {
  if (typeof value !== 'string' || !NPM_PACKAGE_PATTERN.test(value)) {
    throw new PluginManifestValidationError(
      `${path} must be a lowercase npm package name`,
    );
  }
}

function assertNonEmptyString(
  value: unknown,
  path: string,
): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new PluginManifestValidationError(
      `${path} must be a non-empty string`,
    );
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
