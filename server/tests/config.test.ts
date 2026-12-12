import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config.js';

const SECRET = 'x'.repeat(32);

describe('loadConfig', () => {
  it('applies defaults when only the secret is set', () => {
    expect(loadConfig({ JWT_SECRET: SECRET, PORT: '' })).toEqual({
      port: 3000,
      databasePath: './data/orders.db',
      auth: { jwtSecret: SECRET, tokenTtlSeconds: 3600 },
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
    });

    expect(config).toEqual({
      port: 4000,
      databasePath: '/data/x.db',
      auth: { jwtSecret: SECRET, tokenTtlSeconds: 900 },
      demoUser: { username: 'demo', password: 'demo-password' },
    });
  });

  it.each([
    ['a missing JWT_SECRET', {}, /JWT_SECRET is required/],
    ['a short JWT_SECRET', { JWT_SECRET: 'too-short' }, /at least 32 characters/],
    ['an invalid PORT', { JWT_SECRET: SECRET, PORT: '99999' }, /PORT/],
    [
      'a demo username without a password',
      { JWT_SECRET: SECRET, DEMO_USERNAME: 'demo' },
      /both DEMO_USERNAME and DEMO_PASSWORD/,
    ],
  ])('refuses to start with %s', (_name, env, message) => {
    expect(() => loadConfig(env)).toThrow(message);
  });
});
