import { readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { describe, expect, it } from 'vitest';
import { EXAMPLE_JWT_SECRET, loadConfig } from '../src/config.js';

const SECRET = 'x'.repeat(32);

describe('loadConfig', () => {
  it('applies defaults when only the secret is set', () => {
    expect(loadConfig({ JWT_SECRET: SECRET, PORT: '' })).toEqual({
      port: 3000,
      databasePath: './data/orders.db',
      auth: { jwtSecret: SECRET, tokenTtlSeconds: 3600 },
      seedSampleData: true,
    });
  });

  it('reads every setting, including the demo user', () => {
    const config = loadConfig({
      JWT_SECRET: SECRET,
      PORT: '4000',
      DATABASE_PATH: '/data/x.db',
      TOKEN_TTL_MINUTES: '15',
      DEMO_USERNAME: 'demo',
      DEMO_PASSWORD: 'demo-password',
      SEED_SAMPLE_DATA: 'false',
    });

    expect(config).toEqual({
      port: 4000,
      databasePath: '/data/x.db',
      auth: { jwtSecret: SECRET, tokenTtlSeconds: 900 },
      demoUser: { username: 'demo', password: 'demo-password' },
      seedSampleData: false,
    });
  });

  it('accepts .env.example as it is, since Docker uses it as the demo defaults', () => {
    const example = parse(readFileSync(new URL('../.env.example', import.meta.url)));

    const config = loadConfig(example);

    expect(example.JWT_SECRET).toBe(EXAMPLE_JWT_SECRET); // so the server can warn about it
    expect(config.demoUser).toEqual({ username: 'demo', password: 'demo-password' });
    expect(config.seedSampleData).toBe(true);
  });

  it.each([
    ['a missing JWT_SECRET', {}, /JWT_SECRET is required/],
    ['a short JWT_SECRET', { JWT_SECRET: 'too-short' }, /at least 32 characters/],
    ['an invalid PORT', { JWT_SECRET: SECRET, PORT: '99999' }, /PORT/],
    [
      'a SEED_SAMPLE_DATA that is not true or false',
      { JWT_SECRET: SECRET, SEED_SAMPLE_DATA: 'yes' },
      /SEED_SAMPLE_DATA must be true or false/,
    ],
    [
      'a demo username without a password',
      { JWT_SECRET: SECRET, DEMO_USERNAME: 'demo' },
      /both DEMO_USERNAME and DEMO_PASSWORD/,
    ],
  ])('refuses to start with %s', (_name, env, message) => {
    expect(() => loadConfig(env)).toThrow(message);
  });
});
