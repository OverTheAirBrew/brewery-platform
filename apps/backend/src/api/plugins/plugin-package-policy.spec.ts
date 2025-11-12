import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TestBed } from '@suites/unit';
import { describe, expect, it } from 'vitest';
import {
  PluginPackagePolicyService,
  validatePluginPackage,
} from './plugin-package-policy';

const policy = {
  scopes: ['@overtheairbrew'],
  defaultScopes: ['@overtheairbrew'],
  keywords: ['brewery-platform-plugin'],
  allowlist: [],
  nestVersion: '11.2.7',
};

const validPackage = {
  name: '@overtheairbrew/temperature',
  version: '1.0.0',
  keywords: ['brewery-platform-plugin'],
  peerDependencies: {
    '@overtheairbrew/sdk': '^0.1.0',
    '@nestjs/common': '^11.0.0',
    zod: '^4.0.0',
  },
  breweryPlatform: {
    apiVersion: 1,
  },
};

describe('plugin package policy', () => {
  it('accepts a compatible marketplace package', () => {
    expect(() =>
      validatePluginPackage(validPackage, validPackage.name, policy),
    ).not.toThrow();
  });

  it('rejects packages without the required keyword', () => {
    expect(() =>
      validatePluginPackage(
        { ...validPackage, keywords: [] },
        validPackage.name,
        policy,
      ),
    ).toThrow(BadRequestException);
  });

  it('rejects packages from an unapproved scope', () => {
    const externalPackage = {
      ...validPackage,
      name: '@example/temperature',
    };

    expect(() =>
      validatePluginPackage(externalPackage, externalPackage.name, policy),
    ).toThrow('package scope must be one of');
  });

  it('allows official packages outside a configured allowlist', () => {
    expect(() =>
      validatePluginPackage(validPackage, validPackage.name, {
        ...policy,
        allowlist: ['@overtheairbrew/humidity'],
      }),
    ).not.toThrow();
  });

  it('rejects third-party packages outside the configured allowlist', () => {
    const thirdPartyPackage = {
      ...validPackage,
      name: '@example/temperature',
    };

    expect(() =>
      validatePluginPackage(thirdPartyPackage, thirdPartyPackage.name, {
        ...policy,
        scopes: ['@overtheairbrew', '@example'],
        allowlist: ['@overtheairbrew/humidity'],
      }),
    ).toThrow('configured allowlist');
  });

  it('rejects an SDK version bundled as a dependency', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          dependencies: {
            '@overtheairbrew/sdk': '^0.1.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('regular dependency');
  });

  it('requires Zod to be supplied by the host', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            '@overtheairbrew/sdk': '^0.1.0',
            '@nestjs/common': '^11.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('zod must be declared as a peer dependency');
  });

  it('rejects unsupported compatibility ranges', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            ...validPackage.peerDependencies,
            '@overtheairbrew/sdk': '^1.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('does not support host SDK');
  });
});

describe('PluginPackagePolicyService', () => {
  it('merges configured scopes with official defaults', async () => {
    const { unit, unitRef } = await TestBed.solitary(
      PluginPackagePolicyService,
    ).compile();
    const configService = unitRef.get(ConfigService);
    configService.getOrThrow.mockReturnValue({
      global: {
        PLUGIN_PACKAGE_SCOPES: '@acme',
        PLUGIN_PACKAGE_KEYWORD: 'acme-plugin',
        PLUGIN_PACKAGE_ALLOWLIST: '',
      },
    });

    expect(() => unit.validate(validPackage, validPackage.name)).not.toThrow();
    expect(() =>
      unit.validate(
        {
          ...validPackage,
          name: '@acme/temperature',
          keywords: ['acme-plugin'],
        },
        '@acme/temperature',
      ),
    ).not.toThrow();
  });
});
