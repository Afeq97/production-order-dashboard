import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildTestApp, NOW, TEST_AUTH, TEST_USER, type TestContext } from './helpers.js';

let ctx: TestContext;

beforeEach(() => {
  ctx = buildTestApp();
});

const errorCode = (res: request.Response) => (res.body as { error: { code: string } }).error.code;

const login = (body: object) => request(ctx.app).post('/api/auth/login').send(body);

describe('POST /api/auth/login', () => {
  it('returns a bearer token that opens the orders API', async () => {
    const res = await login(TEST_USER);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      token: expect.stringMatching(/^[\w-]+\.[\w-]+\.[\w-]+$/),
      tokenType: 'Bearer',
      expiresIn: TEST_AUTH.tokenTtlSeconds,
      user: { id: 1, username: 'tester' },
    });

    const { token } = res.body as { token: string };
    const orders = await request(ctx.app).get('/api/orders').auth(token, { type: 'bearer' });
    expect(orders.status).toBe(200);
  });

  it('matches the username case-insensitively', async () => {
    const res = await login({ username: 'TESTER', password: TEST_USER.password });

    expect(res.status).toBe(200);
  });

  it('rejects a wrong password with 401 and no token', async () => {
    const res = await login({ username: TEST_USER.username, password: 'wrong-password' });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: 'INVALID_CREDENTIALS', message: 'Invalid username or password' },
    });
    expect(res.headers['www-authenticate']).toBe('Bearer');
  });

  it('gives an unknown username the same answer as a wrong password', async () => {
    const res = await login({ username: 'nobody', password: TEST_USER.password });

    expect(res.status).toBe(401);
    expect(errorCode(res)).toBe('INVALID_CREDENTIALS');
    expect((res.body as { error: { message: string } }).error.message).toBe(
      'Invalid username or password',
    );
  });

  it('rejects a missing username or password with 400', async () => {
    const res = await login({ username: '   ' });

    expect(res.status).toBe(400);
    expect(errorCode(res)).toBe('VALIDATION_ERROR');
    expect(
      (res.body as { error: { details: { field: string }[] } }).error.details.map((d) => d.field),
    ).toEqual(['username', 'password']);
  });
});

describe('/api/orders without a valid token', () => {
  it.each([
    ['GET /api/orders', (r: request.Agent) => r.get('/api/orders')],
    [
      'POST /api/orders',
      (r: request.Agent) =>
        r.post('/api/orders').send({ productName: 'Part', quantity: 1, dueDate: '2026-07-01' }),
    ],
    [
      'PATCH /api/orders/1',
      (r: request.Agent) => r.patch('/api/orders/1').send({ status: 'In Progress' }),
    ],
  ])('%s returns 401 when no token is sent', async (_name, send) => {
    const res = await send(request.agent(ctx.app));

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required' },
    });
    expect(res.headers['www-authenticate']).toBe('Bearer');
  });

  it('does not create an order when the request has no token', async () => {
    await request(ctx.app)
      .post('/api/orders')
      .send({ productName: 'Part', quantity: 1, dueDate: '2026-07-01' });

    expect(ctx.db.prepare('SELECT COUNT(*) FROM orders').pluck().get()).toBe(0);
  });

  const unsigned = (payload: object) =>
    [{ alg: 'none', typ: 'JWT' }, payload]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.') + '.';

  it.each([
    ['a non-Bearer scheme', () => `Basic ${Buffer.from('tester:pw').toString('base64')}`],
    ['a malformed token', () => 'Bearer not-a-jwt'],
    [
      'a token signed with another secret',
      () =>
        `Bearer ${jwt.sign({ username: 'tester' }, 'some-other-secret-of-32-characters!!', { subject: '1' })}`,
    ],
    [
      'an unsigned token (alg "none")',
      () => `Bearer ${unsigned({ sub: '1', username: 'tester', iat: NOW.getTime() / 1000 })}`,
    ],
  ])('returns 401 for %s', async (_name, header) => {
    const res = await request(ctx.app).get('/api/orders').set('Authorization', header());

    expect(res.status).toBe(401);
    expect(errorCode(res)).toBe('UNAUTHORIZED');
  });

  it('returns 401 once the token has expired', async () => {
    expect((await ctx.api.get('/api/orders')).status).toBe(200);

    ctx.clock.now = new Date(NOW.getTime() + (TEST_AUTH.tokenTtlSeconds + 1) * 1000);
    const res = await ctx.api.get('/api/orders');

    expect(res.status).toBe(401);
    expect(errorCode(res)).toBe('UNAUTHORIZED');
  });
});
