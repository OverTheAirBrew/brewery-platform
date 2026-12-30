import { describe, expect, it, vi } from 'vitest';

vi.mock('semver', () => ({
  satisfies: vi.fn(() => {
    throw new Error('semver failed');
  }),
}));

import { validatePluginPackage } from './plugin-package-policy';

describe('plugin package policy safe satisfies', () => {
  it('handles semver parser failures explicitly', () => {
    expect(() =>
      validatePluginPackage(
        {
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
        },
        '@overtheairbrew/temperature',
        {
          keywords: ['brewery-platform-plugin'],
          nestVersion: '11.2.7',
        },
      ),
    ).toThrow('does not support host SDK');
  });
});
