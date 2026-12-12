import 'dotenv/config';
import { createApp } from './app.js';
import { config } from './config.js';
import { openDatabase } from './db/connection.js';

const db = openDatabase(config.databasePath);
const app = createApp({ db });

const server = app.listen(config.port, () => {
  console.log(`Server listening on http://localhost:${config.port}`);
});

function shutdown(signal: string): void {
  console.log(`${signal} received, shutting down`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
