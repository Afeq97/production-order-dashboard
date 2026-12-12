import express, { type Express } from 'express';

/** Builds the Express app without listening, so tests can drive it directly. */
export function createApp(): Express {
  const app = express();

  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}
