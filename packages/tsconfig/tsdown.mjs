import { defineConfig } from 'tsdown';

export function defineWorkspaceLibrary(overrides = {}) {
  return defineConfig({
    entry: ['src/index.ts'],
    format: ['esm'],
    sourcemap: true,
    clean: true,
    dts: true,
    minify: false,
    target: false,
    ...overrides,
  });
}
