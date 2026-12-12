const DEFAULT_PORT = 3000;
const DEFAULT_DATABASE_PATH = './data/orders.db';

function parsePort(value: string | undefined): number {
  if (value === undefined || value === '') return DEFAULT_PORT;
  const port = Number(value);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: "${value}"`);
  }
  return port;
}

export const config = {
  port: parsePort(process.env.PORT),
  databasePath: process.env.DATABASE_PATH || DEFAULT_DATABASE_PATH,
} as const;
