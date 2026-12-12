import type { RequestHandler } from 'express';

export type LogFn = (line: string) => void;

/**
 * Logs one line per request once the response is sent:
 * `2026-06-15T12:00:00.000Z GET /api/orders?page=2 200 3.1ms`
 *
 * Successful health checks are skipped: Docker and load balancers call /health
 * every few seconds, which would bury real traffic. A failing one is still logged.
 */
export function requestLogger(log: LogFn = console.log): RequestHandler {
  return (req, res, next) => {
    const start = process.hrtime.bigint();
    res.on('finish', () => {
      if (req.path === '/health' && res.statusCode < 400) return;
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      log(
        `${new Date().toISOString()} ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`,
      );
    });
    next();
  };
}
