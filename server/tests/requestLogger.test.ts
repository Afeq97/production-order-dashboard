import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db/connection.js';

describe('request logging', () => {
  it('logs method, URL, status and duration for each request', async () => {
    const lines: string[] = [];
    const app = createApp({ db: openDatabase(':memory:'), logRequest: (line) => lines.push(line) });

    await request(app).get('/api/orders?status=Pending');
    await request(app).get('/nope');

    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatch(/^\S+Z GET \/api\/orders\?status=Pending 200 \d+\.\dms$/);
    expect(lines[1]).toMatch(/ GET \/nope 404 /);
  });

  it('skips successful health checks so they do not bury real traffic', async () => {
    const lines: string[] = [];
    const app = createApp({ db: openDatabase(':memory:'), logRequest: (line) => lines.push(line) });

    await request(app).get('/health');

    expect(lines).toEqual([]);
  });
});
