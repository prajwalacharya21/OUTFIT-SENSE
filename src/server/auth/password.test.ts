import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('hashes and verifies matching passwords with unique salts', async () => {
    const hashA = await hashPassword('AtelierPass!2026');
    const hashB = await hashPassword('AtelierPass!2026');

    expect(hashA).not.toBe(hashB);
    expect(await verifyPassword('AtelierPass!2026', hashA)).toBe(true);
    expect(await verifyPassword('WrongPassword', hashA)).toBe(false);
  });

  it('rejects passwords shorter than 8 characters', async () => {
    await expect(hashPassword('short')).rejects.toThrow(/at least 8 characters/i);
  });

  it('returns false on malformed stored hashes', async () => {
    expect(await verifyPassword('AtelierPass!2026', 'invalid-hash')).toBe(false);
  });
});
