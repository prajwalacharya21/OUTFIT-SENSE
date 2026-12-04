import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

describe('parseEnv', () => {
  it('applies safe development defaults when optional env vars are omitted', () => {
    const env = parseEnv({ NODE_ENV: 'development' });
    expect(env.APP_URL).toBe('http://localhost:3000');
    expect(env.GST_INVOICING_ENABLED).toBe(false);
    expect(env.PAYMENT_GATEWAY_MODE).toBe('sandbox');
  });

  it('rejects default placeholder SESSION_SECRET in production', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://user:pass@db.example.com:5432/prod',
      }),
    ).toThrow(/SESSION_SECRET/i);
  });

  it('rejects short SESSION_SECRET values', () => {
    expect(() =>
      parseEnv({
        NODE_ENV: 'development',
        SESSION_SECRET: 'too-short',
      }),
    ).toThrow(/SESSION_SECRET/i);
  });
});
