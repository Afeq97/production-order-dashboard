import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderWithPriority as Order } from '../src/orders/order.types.js';
import { buildTestApp, createOrder, NOW, TODAY, type TestContext } from './helpers.js';

let ctx: TestContext;

beforeEach(() => {
  ctx = buildTestApp();
});

const errorCode = (res: request.Response) => (res.body as { error: { code: string } }).error.code;
const errorFields = (res: request.Response) =>
  (res.body as { error: { details: { field: string }[] } }).error.details.map((d) => d.field);

describe('POST /api/orders', () => {
  it('creates a Pending order and returns 201', async () => {
    const res = await request(ctx.app)
      .post('/api/orders')
      .send({ productName: '  Gearbox G-90  ', quantity: 40, dueDate: '2026-07-01' });

    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: 1,
      productName: 'Gearbox G-90',
      quantity: 40,
      status: 'Pending',
      dueDate: '2026-07-01',
      createdAt: NOW.toISOString(),
      updatedAt: NOW.toISOString(),
      // Due in 16 days, 40 units: 100 × (0.7 × 14/30 + 0.3 × log10(40)/4) = 44.7.
      priorityScore: 45,
      priorityLabel: 'Medium',
    });
  });

  it('accepts a due date of today', async () => {
    const res = await request(ctx.app)
      .post('/api/orders')
      .send({ productName: 'Part', quantity: 1, dueDate: TODAY });

    expect(res.status).toBe(201);
  });

  it.each([
    ['missing productName', { quantity: 1, dueDate: '2026-07-01' }, 'productName'],
    ['empty productName', { productName: '', quantity: 1, dueDate: '2026-07-01' }, 'productName'],
    [
      'blank productName',
      { productName: '   ', quantity: 1, dueDate: '2026-07-01' },
      'productName',
    ],
    [
      'productName over 100 chars',
      { productName: 'x'.repeat(101), quantity: 1, dueDate: '2026-07-01' },
      'productName',
    ],
    ['zero quantity', { productName: 'P', quantity: 0, dueDate: '2026-07-01' }, 'quantity'],
    ['negative quantity', { productName: 'P', quantity: -5, dueDate: '2026-07-01' }, 'quantity'],
    ['fractional quantity', { productName: 'P', quantity: 1.5, dueDate: '2026-07-01' }, 'quantity'],
    ['quantity as string', { productName: 'P', quantity: '5', dueDate: '2026-07-01' }, 'quantity'],
    ['malformed dueDate', { productName: 'P', quantity: 1, dueDate: '07/01/2026' }, 'dueDate'],
    ['impossible dueDate', { productName: 'P', quantity: 1, dueDate: '2026-02-30' }, 'dueDate'],
    ['dueDate in the past', { productName: 'P', quantity: 1, dueDate: '2026-06-14' }, 'dueDate'],
    [
      'client-supplied status',
      { productName: 'P', quantity: 1, dueDate: '2026-07-01', status: 'Completed' },
      '',
    ],
  ])('rejects %s with 400', async (_case, body, field) => {
    const res = await request(ctx.app).post('/api/orders').send(body);

    expect(res.status).toBe(400);
    expect(errorCode(res)).toBe('VALIDATION_ERROR');
    expect(errorFields(res)).toContain(field);
  });

  it('does not store an order that fails validation', async () => {
    await request(ctx.app)
      .post('/api/orders')
      .send({ productName: 'P', quantity: -5, dueDate: '2026-07-01' });

    const res = await request(ctx.app).get('/api/orders');

    expect(res.body.data).toEqual([]);
  });

  it('reports every invalid field at once', async () => {
    const res = await request(ctx.app).post('/api/orders').send({});

    expect(res.status).toBe(400);
    expect(errorFields(res)).toEqual(
      expect.arrayContaining(['productName', 'quantity', 'dueDate']),
    );
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(ctx.app)
      .post('/api/orders')
      .set('Content-Type', 'application/json')
      .send('{"productName": ');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: { code: 'BAD_REQUEST', message: 'Request body is not valid JSON' },
    });
  });
});

describe('GET /api/orders', () => {
  it('returns an empty page when there are no orders', async () => {
    const res = await request(ctx.app).get('/api/orders');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: [],
      pagination: { page: 1, pageSize: 20, total: 0, totalPages: 0 },
    });
  });

  it('returns created orders in full', async () => {
    const created = await createOrder(ctx.app, { productName: 'Drive Shaft', quantity: 150 });

    const res = await request(ctx.app).get('/api/orders');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      data: [created],
      pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
    });
  });

  it('sorts by due date, earliest first', async () => {
    await createOrder(ctx.app, { productName: 'C', dueDate: '2026-09-01' });
    await createOrder(ctx.app, { productName: 'A', dueDate: '2026-07-01' });
    await createOrder(ctx.app, { productName: 'B', dueDate: '2026-08-01' });

    const res = await request(ctx.app).get('/api/orders');

    expect((res.body.data as Order[]).map((o) => o.productName)).toEqual(['A', 'B', 'C']);
  });

  it('filters by status', async () => {
    const started = await createOrder(ctx.app, { productName: 'Started' });
    await createOrder(ctx.app, { productName: 'Waiting' });
    await request(ctx.app).patch(`/api/orders/${started.id}`).send({ status: 'In Progress' });

    const res = await request(ctx.app).get('/api/orders').query({ status: 'In Progress' });

    expect(res.status).toBe(200);
    expect((res.body.data as Order[]).map((o) => o.productName)).toEqual(['Started']);
    expect(res.body.pagination.total).toBe(1);
  });

  it('paginates', async () => {
    for (let day = 1; day <= 5; day++) {
      await createOrder(ctx.app, { productName: `O${day}`, dueDate: `2026-07-0${day}` });
    }

    const res = await request(ctx.app).get('/api/orders').query({ page: 2, pageSize: 2 });

    expect((res.body.data as Order[]).map((o) => o.productName)).toEqual(['O3', 'O4']);
    expect(res.body.pagination).toEqual({ page: 2, pageSize: 2, total: 5, totalPages: 3 });
  });

  it('combines a status filter with pagination', async () => {
    for (let day = 1; day <= 5; day++) {
      const order = await createOrder(ctx.app, {
        productName: `P${day}`,
        dueDate: `2026-07-0${day}`,
      });
      if (day % 2 === 1) {
        await request(ctx.app).patch(`/api/orders/${order.id}`).send({ status: 'In Progress' });
      }
    }

    // The client sends form-encoded spaces: status=In+Progress.
    const res = await request(ctx.app).get('/api/orders?status=In+Progress&page=2&pageSize=2');

    expect(res.status).toBe(200);
    expect((res.body.data as Order[]).map((o) => o.productName)).toEqual(['P5']);
    expect(res.body.pagination).toEqual({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
  });

  it('returns an empty page past the last one', async () => {
    await createOrder(ctx.app);

    const res = await request(ctx.app).get('/api/orders').query({ page: 5 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination).toMatchObject({ page: 5, total: 1, totalPages: 1 });
  });

  describe('priority', () => {
    // Due-date order is D, A, B, C; priority order is B, A, C, D.
    async function createScenario() {
      const d = await createOrder(ctx.app, { productName: 'D', quantity: 9999, dueDate: TODAY });
      await createOrder(ctx.app, { productName: 'A', quantity: 1, dueDate: '2026-06-16' });
      await createOrder(ctx.app, { productName: 'B', quantity: 5000, dueDate: '2026-06-20' });
      await createOrder(ctx.app, { productName: 'C', quantity: 40, dueDate: '2026-06-25' });
      for (const status of ['In Progress', 'Completed']) {
        await request(ctx.app).patch(`/api/orders/${d.id}`).send({ status });
      }
    }
    const summary = (res: request.Response) =>
      (res.body.data as Order[]).map(
        (o) => `${o.productName}:${o.priorityScore}:${o.priorityLabel}`,
      );

    it('includes a score and label on every order, sorted by due date by default', async () => {
      await createScenario();

      const res = await request(ctx.app).get('/api/orders');

      expect(summary(res)).toEqual(['D:0:Low', 'A:68:Medium', 'B:86:High', 'C:59:Medium']);
    });

    it('sorts by priority, highest first', async () => {
      await createScenario();

      const res = await request(ctx.app).get('/api/orders').query({ sort: 'priority' });

      expect(res.status).toBe(200);
      expect(summary(res)).toEqual(['B:86:High', 'A:68:Medium', 'C:59:Medium', 'D:0:Low']);
    });

    it('pages and filters in priority order', async () => {
      await createScenario();

      const paged = await request(ctx.app)
        .get('/api/orders')
        .query({ sort: 'priority', page: 2, pageSize: 2 });
      const pending = await request(ctx.app)
        .get('/api/orders')
        .query({ sort: 'priority', status: 'Pending' });

      expect(summary(paged)).toEqual(['C:59:Medium', 'D:0:Low']);
      expect(paged.body.pagination).toEqual({ page: 2, pageSize: 2, total: 4, totalPages: 2 });
      expect(summary(pending)).toEqual(['B:86:High', 'A:68:Medium', 'C:59:Medium']);
    });

    it('breaks ties by due date, then id', async () => {
      await createOrder(ctx.app, { productName: 'Later', quantity: 1, dueDate: '2026-08-01' });
      await createOrder(ctx.app, { productName: 'First', quantity: 1, dueDate: '2026-07-20' });
      await createOrder(ctx.app, { productName: 'Second', quantity: 1, dueDate: '2026-07-20' });

      const res = await request(ctx.app).get('/api/orders').query({ sort: 'priority' });

      // All three are 30+ days out with one unit, so all score 0.
      expect(summary(res)).toEqual(['First:0:Low', 'Second:0:Low', 'Later:0:Low']);
    });

    it('returns the priority on create and on status changes', async () => {
      const created = await createOrder(ctx.app, { quantity: 1, dueDate: TODAY });
      expect(created).toMatchObject({ priorityScore: 70, priorityLabel: 'High' });

      await request(ctx.app).patch(`/api/orders/${created.id}`).send({ status: 'In Progress' });
      const done = await request(ctx.app)
        .patch(`/api/orders/${created.id}`)
        .send({ status: 'Completed' });

      expect(done.body).toMatchObject({ priorityScore: 0, priorityLabel: 'Low' });
    });
  });

  it.each([
    ['unknown status', { status: 'Shipped' }, 'status'],
    ['unknown sort', { sort: 'name' }, 'sort'],
    ['page 0', { page: 0 }, 'page'],
    ['non-numeric page', { page: 'two' }, 'page'],
    ['pageSize over 100', { pageSize: 101 }, 'pageSize'],
  ])('rejects %s with 400', async (_case, query, field) => {
    const res = await request(ctx.app).get('/api/orders').query(query);

    expect(res.status).toBe(400);
    expect(errorFields(res)).toContain(field);
  });
});

describe('PATCH /api/orders/:id', () => {
  const patch = (id: number | string, body: unknown) =>
    request(ctx.app)
      .patch(`/api/orders/${id}`)
      .send(body as object);

  it('moves an order through Pending -> In Progress -> Completed', async () => {
    const order = await createOrder(ctx.app);
    const later = new Date('2026-06-16T08:30:00.000Z');
    ctx.clock.now = later;

    const started = await patch(order.id, { status: 'In Progress' });
    expect(started.status).toBe(200);
    expect(started.body).toMatchObject({ id: order.id, status: 'In Progress' });
    expect(started.body.updatedAt).toBe(later.toISOString());
    expect(started.body.createdAt).toBe(order.createdAt);

    const done = await patch(order.id, { status: 'Completed' });
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('Completed');
  });

  it('allows In Progress -> Pending', async () => {
    const order = await createOrder(ctx.app);
    await patch(order.id, { status: 'In Progress' });

    const res = await patch(order.id, { status: 'Pending' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Pending');
  });

  it.each([
    ['Pending', 'Completed', []],
    ['Completed', 'In Progress', ['In Progress', 'Completed']],
    ['Completed', 'Pending', ['In Progress', 'Completed']],
  ] as const)('rejects %s -> %s with 409', async (from, to, path) => {
    const order = await createOrder(ctx.app);
    for (const step of path) await patch(order.id, { status: step });

    const res = await patch(order.id, { status: to });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'INVALID_STATUS_TRANSITION',
      details: { from, to },
    });
  });

  it.each([
    ['Pending', []],
    ['In Progress', ['In Progress']],
    ['Completed', ['In Progress', 'Completed']],
  ] as const)('returns 200 and changes nothing when %s is set again', async (status, path) => {
    const order = await createOrder(ctx.app);
    let current = order;
    for (const step of path) current = (await patch(order.id, { status: step })).body as Order;
    ctx.clock.now = new Date('2026-06-20T09:00:00.000Z');

    const res = await patch(order.id, { status });

    expect(res.status).toBe(200);
    // The stored order is unchanged. Its priority is recomputed for the new day.
    expect(res.body).toEqual({
      ...current,
      priorityScore: expect.any(Number),
      priorityLabel: expect.any(String),
    });
    expect(res.body.updatedAt).not.toBe(ctx.clock.now.toISOString());
  });

  it('leaves the order unchanged after a rejected transition', async () => {
    const order = await createOrder(ctx.app);
    await patch(order.id, { status: 'Completed' });

    const res = await request(ctx.app).get('/api/orders');

    expect(res.body.data[0]).toEqual(order);
  });

  it('returns 404 for an order that does not exist', async () => {
    const res = await patch(999, { status: 'In Progress' });

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: 'Order 999 not found' } });
  });

  it.each([['abc'], ['0'], ['1.5'], ['-1']])('rejects id "%s" with 400', async (id) => {
    const res = await patch(id, { status: 'In Progress' });

    expect(res.status).toBe(400);
    expect(errorFields(res)).toContain('id');
  });

  it.each([
    ['unknown status', { status: 'Shipped' }, 'status'],
    ['missing status', {}, 'status'],
    ['other fields', { status: 'In Progress', quantity: 5 }, ''],
  ])('rejects a body with %s with 400', async (_case, body, field) => {
    const order = await createOrder(ctx.app);

    const res = await patch(order.id, body);

    expect(res.status).toBe(400);
    expect(errorFields(res)).toContain(field);
  });
});

describe('error handling', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(ctx.app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: { code: 'NOT_FOUND', message: 'Route GET /api/nope not found' },
    });
  });

  it('returns 500 without leaking internals on unexpected errors', async () => {
    const logError = vi.spyOn(console, 'error').mockImplementation(() => {});
    ctx.db.close();

    const res = await request(ctx.app).get('/api/orders');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
    });
    expect(logError).toHaveBeenCalledOnce();
  });
});
