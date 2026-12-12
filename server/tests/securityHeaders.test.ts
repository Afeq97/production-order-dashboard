import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { buildTestApp } from './helpers.js';

describe('security headers', () => {
  it.each([
    ['a successful API response', (r: request.Agent) => r.get('/api/orders')],
    ['the health check', (r: request.Agent) => r.get('/health')],
    ['an unknown route (404)', (r: request.Agent) => r.get('/nope')],
    [
      'a malformed JSON body (400)',
      (r: request.Agent) =>
        r.post('/api/orders').set('Content-Type', 'application/json').send('{"oops'),
    ],
  ])('are set on %s', async (_case, send) => {
    const { app } = buildTestApp();

    const res = await send(request.agent(app));

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});
