import { z } from 'zod';

export const loginSchema = z.strictObject({
  username: z
    .string({ error: 'Username is required' })
    .trim()
    .min(1, { error: 'Username is required' })
    .max(100, { error: 'Username must be at most 100 characters' }),
  // Not trimmed: spaces are part of a password. bcrypt reads at most 72 bytes.
  password: z
    .string({ error: 'Password is required' })
    .min(1, { error: 'Password is required' })
    .max(72, { error: 'Password must be at most 72 characters' }),
});

export type LoginInput = z.infer<typeof loginSchema>;
