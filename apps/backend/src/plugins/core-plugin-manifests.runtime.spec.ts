import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Logger } from '@nestjs/common';

const mocks = vi.hoisted(() => ({
  loadPluginPackage: vi.fn(async () => ({
    default: { id: '@overtheairbrew/plugin', capabilities: {} },
  })),
  assertPluginManifest: vi.fn(),
}));

vi.mock('./load-plugin-package', () => ({
  loadPluginPackage: mocks.loadPluginPackage,
}));

vi.mock('@overtheairbrew/sdk', async () => {
  const actual = await vi.importActual('@overtheairbrew/sdk');
  return {
    ...actual,
    assertPluginManifest: mocks.assertPluginManifest,
  };
});

import { PluginManifestValidationError } from '@overtheairbrew/sdk';
import {
  CORE_PLUGIN_PACKAGES,
  loadCorePluginManifests,
} from './core-plugin-manifests';

describe('loadCorePluginManifests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads all core plugin manifests', async () => {
    await expect(loadCorePluginManifests()).resolves.toHaveLength(
      CORE_PLUGIN_PACKAGES.length,
    );
    expect(mocks.loadPluginPackage).toHaveBeenCalledTimes(
      CORE_PLUGIN_PACKAGES.length,
    );
    expect(mocks.assertPluginManifest).toHaveBeenCalledTimes(
      CORE_PLUGIN_PACKAGES.length,
    );
  });

  it('accepts package exports without a default field', async () => {
    mocks.loadPluginPackage.mockResolvedValue({
      id: '@overtheairbrew/plugin',
      capabilities: {},
    });

    await expect(loadCorePluginManifests()).resolves.toHaveLength(
      CORE_PLUGIN_PACKAGES.length,
    );
  });

  it('rethrows validation errors with explicit logging', async () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    mocks.assertPluginManifest.mockImplementationOnce(() => {
      throw new PluginManifestValidationError('invalid');
    });

    await expect(loadCorePluginManifests()).rejects.toBeInstanceOf(
      PluginManifestValidationError,
    );
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('invalid manifest'),
    );
  });

  it('rethrows load failures with explicit logging', async () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    mocks.loadPluginPackage.mockRejectedValueOnce(new Error('missing module'));

    await expect(loadCorePluginManifests()).rejects.toThrow('missing module');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('could not be loaded'),
    );
  });

  it('logs non-error load failures explicitly', async () => {
    const errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    mocks.loadPluginPackage.mockRejectedValueOnce('missing module');

    await expect(loadCorePluginManifests()).rejects.toBe('missing module');
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('missing module'),
    );
  });
});
