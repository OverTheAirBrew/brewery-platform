import { describe, expect, it } from 'vitest';
import config from './index.js';
import { FermentationPid } from './logic.js';
import { FermentationPidModule } from './module.js';

describe('plugin manifest', () => {
  it('exports expected plugin metadata and capabilities', () => {
    expect(config.apiVersion).toBe(1);
    expect(config.id).toBe('@overtheairbrew/fermentation-pid-plugin');
    expect(config.name).toBe('Fermentation PID plugin');
    expect(config.module).toBe(FermentationPidModule);
    expect(config.capabilities.logics).toEqual([
      { id: 'FermentationPid', provider: FermentationPid },
    ]);
  });
});
