import { describe, expect, it } from 'vitest';
import {
  InstallPluginSchema,
  PluginPackageSchema,
} from './plugin-marketplace.types';

describe('plugin marketplace request schemas', () => {
  it('accepts scoped npm packages and default installation values', () => {
    expect(
      InstallPluginSchema.parse({
        packageName: '@example/temperature',
      }),
    ).toEqual({
      packageName: '@example/temperature',
      version: 'latest',
      config: {},
    });
  });

  it('rejects path-like package names', () => {
    expect(() =>
      PluginPackageSchema.parse({
        packageName: '../../temperature',
      }),
    ).toThrow();
  });
});
