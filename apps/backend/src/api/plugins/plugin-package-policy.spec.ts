import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TestBed } from '@suites/unit';
import { describe, expect, it } from 'vitest';
import {
  PluginPackagePolicyService,
  validatePluginPackage,
} from './plugin-package-policy';

const policy = {
  keywords: ['brewery-platform-plugin'],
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

  it('accepts packages from any namespace when the repository is approved', () => {
    const thirdPartyPackage = {
      ...validPackage,
      name: '@example/temperature',
    };

    expect(() =>
      validatePluginPackage(thirdPartyPackage, thirdPartyPackage.name, {
        ...policy,
      }),
    ).not.toThrow();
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

  it('rejects package name mismatch', () => {
    expect(() =>
      validatePluginPackage(
        { ...validPackage, name: '@other/plugin' },
        validPackage.name,
        policy,
      ),
    ).toThrow('identifies itself');
  });

  it('requires brewery platform api version', () => {
    expect(() =>
      validatePluginPackage(
        { ...validPackage, breweryPlatform: { apiVersion: 999 } },
        validPackage.name,
        policy,
      ),
    ).toThrow('breweryPlatform.apiVersion');
  });

  it('requires sdk as peer dependency', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            '@nestjs/common': '^11.0.0',
            zod: '^4.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('@overtheairbrew/sdk must be declared as a peer dependency');
  });

  it('requires nest peer dependency', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            '@overtheairbrew/sdk': '^0.1.0',
            zod: '^4.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('@nestjs/common must be declared as a peer dependency');
  });

  it('rejects unsupported nest range', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            ...validPackage.peerDependencies,
            '@nestjs/common': '^99.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('does not support host Nest');
  });

  it('rejects nest bundled as runtime dependency', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          dependencies: {
            '@nestjs/common': '^11.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('must not be bundled as a regular dependency');
  });

  it('rejects zod bundled as runtime dependency', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          dependencies: {
            zod: '^4.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('zod must not be bundled as a regular dependency');
  });

  it('rejects invalid semver ranges safely', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            ...validPackage.peerDependencies,
            '@overtheairbrew/sdk': '[',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('does not support host SDK');
  });

  it('rejects unsupported zod ranges', () => {
    expect(() =>
      validatePluginPackage(
        {
          ...validPackage,
          peerDependencies: {
            ...validPackage.peerDependencies,
            zod: '^999.0.0',
          },
        },
        validPackage.name,
        policy,
      ),
    ).toThrow('does not support host Zod');
  });

  it('handles invalid host version values safely', () => {
    expect(() =>
      validatePluginPackage(validPackage, validPackage.name, {
        ...policy,
        nestVersion: 'invalid-version',
      }),
    ).toThrow('does not support host Nest');
  });
});

describe('PluginPackagePolicyService', () => {
  it('uses configured package keywords', async () => {
    const { unit, unitRef } = await TestBed.solitary(
      PluginPackagePolicyService,
    ).compile();
    const configService = unitRef.get(ConfigService);
    configService.getOrThrow.mockReturnValue({
      pluginMarketplace: {
        PLUGIN_PACKAGE_KEYWORD: 'acme-plugin',
      },
    });

    await expect(
      unit.validate(validPackage, validPackage.name),
    ).resolves.toBeUndefined();
    await expect(
      unit.validate(
        {
          ...validPackage,
          name: '@acme/temperature',
          keywords: ['acme-plugin'],
        },
        '@acme/temperature',
      ),
    ).resolves.toBeUndefined();
  });
});
