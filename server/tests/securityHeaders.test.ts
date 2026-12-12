import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildTestApp, type TestContext } from './helpers.js';

describe('security headers', () => {
  it.each([
    ['a successful API response', ({ api }: TestContext) => api.get('/api/orders')],
    ['the health check', ({ app }: TestContext) => request(app).get('/health')],
    ['a request without a token (401)', ({ app }: TestContext) => request(app).get('/api/orders')],
    ['an unknown route (404)', ({ app }: TestContext) => request(app).get('/nope')],
    [
      'a malformed JSON body (400)',
      ({ api }: TestContext) =>
        api.post('/api/orders').set('Content-Type', 'application/json').send('{"oops'),
    ],
  ])('are set on %s', async (_case, send) => {
    const res = await send(buildTestApp());

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
