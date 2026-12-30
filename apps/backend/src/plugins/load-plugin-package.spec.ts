import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const mockReadFile = vi.fn(async () => '{}');
  const mockRequireFn = vi.fn(() => ({
    default: { id: '@overtheairbrew/test' },
  }));
  const mockResolve = vi.fn(
    (specifier: string) => `/tmp/node_modules/${specifier.replace('/', '_')}`,
  );
  const mockCreateRequire = vi.fn(() =>
    Object.assign(mockRequireFn, { resolve: mockResolve }),
  );
  return {
    mockReadFile,
    mockRequireFn,
    mockResolve,
    mockCreateRequire,
  };
});

vi.mock('fs/promises', () => ({
  readFile: mocks.mockReadFile,
}));

vi.mock('module', () => ({
  createRequire: mocks.mockCreateRequire,
}));

import { loadPluginPackage } from './load-plugin-package';

describe('loadPluginPackage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('loads workspace plugin package in non-production', async () => {
    process.env.NODE_ENV = 'development';
    mocks.mockReadFile.mockResolvedValue(
      JSON.stringify({
        exports: {
          '.': {
            require: './dist/index.cjs',
          },
        },
      }),
    );

    await expect(
      loadPluginPackage('@overtheairbrew/local-device-plugin', '/tmp/install'),
    ).resolves.toEqual({ default: { id: '@overtheairbrew/test' } });

    expect(mocks.mockCreateRequire).toHaveBeenCalled();
    expect(mocks.mockRequireFn).toHaveBeenCalledWith(
      '/plugins/local-device/dist/index.cjs',
    );
  });

  it('loads installed package in production', async () => {
    process.env.NODE_ENV = 'production';
    mocks.mockReadFile.mockResolvedValue(
      JSON.stringify({
        exports: {
          '.': {
            require: './dist/index.cjs',
          },
        },
      }),
    );

    await expect(
      loadPluginPackage('@acme/plugin', '/tmp/install'),
    ).resolves.toEqual({ default: { id: '@overtheairbrew/test' } });

    expect(mocks.mockResolve).toHaveBeenCalledWith('@acme/plugin/package.json');
    expect(mocks.mockRequireFn).toHaveBeenCalledWith('@acme/plugin');
  });

  it('uses process cwd when installation directory is omitted', async () => {
    process.env.NODE_ENV = 'production';
    mocks.mockReadFile.mockResolvedValue(
      JSON.stringify({
        exports: {
          '.': {
            require: './dist/index.cjs',
          },
        },
      }),
    );

    await expect(loadPluginPackage('@acme/plugin')).resolves.toEqual({
      default: { id: '@overtheairbrew/test' },
    });
  });

  it('throws when package does not expose a require entrypoint', async () => {
    process.env.NODE_ENV = 'production';
    mocks.mockReadFile.mockResolvedValue(JSON.stringify({ exports: {} }));

    await expect(
      loadPluginPackage('@acme/plugin', '/tmp/install'),
    ).rejects.toThrow('does not expose a CommonJS entrypoint');
  });

  it('throws for workspace packages without require entrypoints', async () => {
    process.env.NODE_ENV = 'development';
    mocks.mockReadFile.mockResolvedValue(JSON.stringify({ exports: {} }));

    await expect(
      loadPluginPackage('@overtheairbrew/local-device-plugin', '/tmp/install'),
    ).rejects.toThrow('does not expose a CommonJS entrypoint');
  });

  it('throws when workspace exports is not an object', async () => {
    process.env.NODE_ENV = 'development';
    mocks.mockReadFile.mockResolvedValue(
      JSON.stringify({ exports: './dist/index.cjs' }),
    );

    await expect(
      loadPluginPackage('@overtheairbrew/local-device-plugin', '/tmp/install'),
    ).rejects.toThrow('does not expose a CommonJS entrypoint');
  });

  it('throws when installed exports is not an object', async () => {
    process.env.NODE_ENV = 'production';
    mocks.mockReadFile.mockResolvedValue(
      JSON.stringify({ exports: './dist/index.cjs' }),
    );

    await expect(
      loadPluginPackage('@acme/plugin', '/tmp/install'),
    ).rejects.toThrow('does not expose a CommonJS entrypoint');
  });
});
