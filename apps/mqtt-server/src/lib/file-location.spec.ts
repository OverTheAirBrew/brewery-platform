import { describe, expect, it, vi } from 'vitest';

describe('credentialsFile', () => {
  it('uses env override when provided', async () => {
    vi.resetModules();
    process.env.CREDENTIALS_FILE = '/tmp/custom-credentials.json';

    const module = await import('./file-location');

    expect(module.credentialsFile).toBe('/tmp/custom-credentials.json');
    delete process.env.CREDENTIALS_FILE;
  });
});
