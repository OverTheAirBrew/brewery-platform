import { describe, expect, it } from 'vitest';
import { initLogger } from './logger';

describe('initLogger', () => {
  it('creates a logger with the default level', () => {
    const logger = initLogger({});

    expect(logger.level).toBe('warn');
  });

  it('creates a logger with a configured level', () => {
    const logger = initLogger({ level: 'debug' });

    expect(logger.level).toBe('debug');
  });
});
