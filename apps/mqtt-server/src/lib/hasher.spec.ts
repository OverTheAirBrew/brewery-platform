import { describe, expect, it } from 'vitest';
import { generateHashPassword, verifyPassword } from './hasher';

describe('hasher', () => {
  it('generates and verifies password hashes', async () => {
    const persisted = await generateHashPassword('secret-password');

    expect(persisted.salt.length).toBeGreaterThan(0);
    expect(persisted.hash.length).toBeGreaterThan(0);
    await expect(verifyPassword(persisted, 'secret-password')).resolves.toBe(
      true,
    );
    await expect(verifyPassword(persisted, 'wrong-password')).resolves.toBe(
      false,
    );
  });
});
