import { z } from 'zod';

/**
 * The JWT_SECRET in the committed .env.example. Public, so the server warns
 * when it is used: fine for a demo, never for real data.
 */
export const EXAMPLE_JWT_SECRET = 'example-only-replace-me-with-a-long-random-secret';

/** Treats `VAR=` (set but empty) as not set, so defaults apply. */
const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());

const envSchema = z
  .object({
    PORT: optional(z.coerce.number().int().min(1).max(65535)),
    DATABASE_PATH: optional(z.string()),
    JWT_SECRET: z
      .string({ error: 'JWT_SECRET is required (see server/.env.example)' })
      .min(32, { error: 'JWT_SECRET must be at least 32 characters' }),
    TOKEN_TTL_MINUTES: optional(
      z.coerce
        .number()
        .int()
        .min(1)
        .max(24 * 60),
    ),
    DEMO_USERNAME: optional(z.string().trim().min(1).max(100)),
    DEMO_PASSWORD: optional(z.string().min(8).max(72)),
    SEED_SAMPLE_DATA: optional(
      z.enum(['true', 'false'], { error: 'SEED_SAMPLE_DATA must be true or false' }),
    ),
  })
  .refine((env) => (env.DEMO_USERNAME === undefined) === (env.DEMO_PASSWORD === undefined), {
    error: 'Set both DEMO_USERNAME and DEMO_PASSWORD, or neither',
    path: ['DEMO_PASSWORD'],
  });

export interface Config {
  port: number;
  databasePath: string;
  auth: { jwtSecret: string; tokenTtlSeconds: number };
  /** The demo login to create on start, if `.env` sets one. */
  demoUser?: { username: string; password: string };
  /** Load the sample orders on start when there are no orders yet. */
  seedSampleData: boolean;
}

/** Reads and checks the environment. Throws one error listing every problem. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }

  const e = result.data;
  return {
    port: e.PORT ?? 3000,
    databasePath: e.DATABASE_PATH ?? './data/orders.db',
    auth: { jwtSecret: e.JWT_SECRET, tokenTtlSeconds: (e.TOKEN_TTL_MINUTES ?? 60) * 60 },
    seedSampleData: e.SEED_SAMPLE_DATA !== 'false',
    ...(e.DEMO_USERNAME && e.DEMO_PASSWORD
      ? { demoUser: { username: e.DEMO_USERNAME, password: e.DEMO_PASSWORD } }
      : {}),
  };
}
