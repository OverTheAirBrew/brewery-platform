import { describe, expect, it } from 'vitest';
import { initPersistence } from './persistence';

describe('initPersistence', () => {
  it('initializes default persistence and mq', async () => {
    const result = await initPersistence({});

    expect(result.persistence).toBeTruthy();
    expect(result.mq).toBeTruthy();
  });

  it('throws for unsupported persistence backend', async () => {
    await expect(
      initPersistence({
        persistence: { name: 'unsupported' },
      }),
    ).rejects.toThrow("persistence unsupported isn't supported");
  });

  it('throws for unsupported mq backend', async () => {
    await expect(
      initPersistence({
        mq: { name: 'unsupported' },
      }),
    ).rejects.toThrow("mqemitter unsupported isn't supported");
  });
});
