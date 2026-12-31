import { describe, expect, it } from 'vitest';
import {
  InstallPluginSchema,
  PluginPackageSchema,
} from './plugin-marketplace.types';

describe('plugin marketplace request schemas', () => {
  it('requires a GitHub repository with default installation values', () => {
    expect(
      InstallPluginSchema.parse({
        repository: 'example/temperature-plugin',
      }),
    ).toEqual({
      version: 'latest',
      config: {},
      repository: 'example/temperature-plugin',
    });
  });

  it('rejects path-like package names', () => {
    expect(() =>
      PluginPackageSchema.parse({
        packageName: '../../temperature',
      }),
    ).toThrow();
  });

  it('requires a repository for GitHub releases', () => {
    expect(() =>
      InstallPluginSchema.parse({
        repository: 'invalid',
      }),
    ).toThrow();
  });

  it('accepts a GitHub release reference', () => {
    expect(
      InstallPluginSchema.parse({
        repository: 'example/temperature-plugin',
        version: 'v1.0.0',
      }),
    ).toEqual({
      repository: 'example/temperature-plugin',
      version: 'v1.0.0',
      config: {},
    });
  });
});
