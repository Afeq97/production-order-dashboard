import 'dotenv/config';
import { createApp } from './app.js';
import { ensureDemoUser } from './auth/demoUser.js';
import { EXAMPLE_JWT_SECRET, loadConfig } from './config.js';
import { openDatabase } from './db/connection.js';
import { seedIfEmpty } from './db/seed.js';

const config = loadConfig();
if (config.auth.jwtSecret === EXAMPLE_JWT_SECRET) {
  console.warn(
    'WARNING: JWT_SECRET is the public example value from .env.example. Fine for a demo; ' +
      'set your own secret before using real data, or anyone could create valid login tokens.',
  );
}
const db = openDatabase(config.databasePath);

if (config.demoUser) {
  const result = await ensureDemoUser(db, config.demoUser);
  console.log(`Demo user "${config.demoUser.username}": ${result}`);
} else {
  console.log('DEMO_USERNAME/DEMO_PASSWORD not set: no demo user created');
}

if (config.seedSampleData) {
  const added = seedIfEmpty(db);
  console.log(
    added > 0
      ? `No orders yet: added ${added} sample orders`
      : 'Orders already exist: sample data not added',
  );
}

const app = createApp({ db, auth: config.auth });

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
