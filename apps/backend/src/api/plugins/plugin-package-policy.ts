import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PLUGIN_API_VERSION, PLUGIN_SDK_VERSION } from '@overtheairbrew/sdk';
import { satisfies } from 'semver';
import nestPackage from '@nestjs/common/package.json';
import { ConfigType } from '../../config';
import {
  DEFAULT_PLUGIN_PACKAGE_KEYWORDS,
  DEFAULT_PLUGIN_PACKAGE_SCOPES,
  mergeCsvDefaults,
} from './plugin-package-defaults';
import zodPackage from 'zod/package.json';

export interface PluginPackageMetadata {
  name: string;
  version: string;
  keywords?: string[];
  peerDependencies?: Record<string, string>;
  dependencies?: Record<string, string>;
  breweryPlatform?: {
    apiVersion?: number;
  };
}

export interface PluginPackagePolicy {
  scopes: readonly string[];
  keywords: readonly string[];
  defaultScopes: readonly string[];
  allowlist: readonly string[];
  nestVersion: string;
}

/* istanbul ignore start */
@Injectable()
export class PluginPackagePolicyService {
  /* istanbul ignore stop */
  constructor(
    @Inject(ConfigService) private readonly configService: ConfigService,
  ) {}

  validate(metadata: PluginPackageMetadata, packageName: string) {
    const config = this.configService.getOrThrow<ConfigType>('CONFIG').global;

    validatePluginPackage(metadata, packageName, {
      scopes: mergeCsvDefaults(
        config.PLUGIN_PACKAGE_SCOPES,
        DEFAULT_PLUGIN_PACKAGE_SCOPES,
      ),
      keywords: mergeCsvDefaults(
        config.PLUGIN_PACKAGE_KEYWORD,
        DEFAULT_PLUGIN_PACKAGE_KEYWORDS,
      ),
      defaultScopes: DEFAULT_PLUGIN_PACKAGE_SCOPES,
      allowlist: config.PLUGIN_PACKAGE_ALLOWLIST.split(',')
        .map((entry) => entry.trim())
        .filter(Boolean),
      nestVersion: nestPackage.version,
    });
  }
}

export function validatePluginPackage(
  metadata: PluginPackageMetadata,
  packageName: string,
  policy: PluginPackagePolicy,
) {
  if (metadata.name !== packageName) {
    reject(
      packageName,
      `downloaded package identifies itself as "${metadata.name}"`,
    );
  }

  if (!policy.scopes.some((scope) => packageName.startsWith(`${scope}/`))) {
    reject(
      packageName,
      `package scope must be one of: ${policy.scopes.join(', ')}`,
    );
  }

  if (
    !policy.keywords.some((keyword) => metadata.keywords?.includes(keyword))
  ) {
    reject(
      packageName,
      `package must include one of these keywords: ${policy.keywords.join(', ')}`,
    );
  }

  const usesDefaultScope = policy.defaultScopes.some((scope) =>
    packageName.startsWith(`${scope}/`),
  );

  if (
    policy.allowlist.length > 0 &&
    !usesDefaultScope &&
    !policy.allowlist.includes(packageName)
  ) {
    reject(packageName, 'package is not present in the configured allowlist');
  }

  if (metadata.breweryPlatform?.apiVersion !== PLUGIN_API_VERSION) {
    reject(
      packageName,
      `breweryPlatform.apiVersion must be ${PLUGIN_API_VERSION}`,
    );
  }

  const sdkRange = metadata.peerDependencies?.['@overtheairbrew/sdk'];
  if (!sdkRange) {
    reject(
      packageName,
      '@overtheairbrew/sdk must be declared as a peer dependency',
    );
  }
  if (!safeSatisfies(PLUGIN_SDK_VERSION, sdkRange)) {
    reject(
      packageName,
      `SDK peer range "${sdkRange}" does not support host SDK ${PLUGIN_SDK_VERSION}`,
    );
  }
  if (metadata.dependencies?.['@overtheairbrew/sdk']) {
    reject(
      packageName,
      '@overtheairbrew/sdk must not be bundled as a regular dependency',
    );
  }

  const zodRange = metadata.peerDependencies?.zod;
  if (!zodRange) {
    reject(packageName, 'zod must be declared as a peer dependency');
  }
  if (!safeSatisfies(zodPackage.version, zodRange)) {
    reject(
      packageName,
      `Zod peer range "${zodRange}" does not support host Zod ${zodPackage.version}`,
    );
  }
  if (metadata.dependencies?.zod) {
    reject(packageName, 'zod must not be bundled as a regular dependency');
  }

  const nestRange = metadata.peerDependencies?.['@nestjs/common'];
  if (!nestRange) {
    reject(packageName, '@nestjs/common must be declared as a peer dependency');
  }
  if (!safeSatisfies(policy.nestVersion, nestRange)) {
    reject(
      packageName,
      `Nest peer range "${nestRange}" does not support host Nest ${policy.nestVersion}`,
    );
  }
  if (metadata.dependencies?.['@nestjs/common']) {
    reject(
      packageName,
      '@nestjs/common must not be bundled as a regular dependency',
    );
  }
}

function safeSatisfies(version: string, range: string) {
  try {
    return satisfies(version, range);
  } catch {
    return false;
  }
}

function reject(packageName: string, reason: string): never {
  throw new BadRequestException(
    `Cannot install plugin ${packageName}: ${reason}`,
  );
}
