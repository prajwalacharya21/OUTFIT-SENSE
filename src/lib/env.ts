import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .min(1, 'DATABASE_URL is required')
    .default('postgresql://postgres:postgres@localhost:5432/outfit_sense_dev?schema=public'),
  SESSION_SECRET: z
    .string()
    .min(32, 'SESSION_SECRET must be at least 32 characters')
    .default('local-dev-only-session-secret-change-in-prod'),
  GST_INVOICING_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  PAYMENT_GATEWAY_MODE: z.enum(['sandbox', 'live']).default('sandbox'),
});

export type AppEnv = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const parsed = envSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }

  if (
    parsed.data.NODE_ENV === 'production' &&
    parsed.data.SESSION_SECRET.includes('local-dev-only')
  ) {
    throw new Error('Production SESSION_SECRET must not use the default development placeholder.');
  }

  return parsed.data;
}

export function getServerEnv(): AppEnv {
  return parseEnv(process.env);
}
