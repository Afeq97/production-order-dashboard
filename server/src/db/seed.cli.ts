import 'dotenv/config';
import { ensureDemoUser } from '../auth/demoUser.js';
import { loadConfig } from '../config.js';
import { openDatabase } from './connection.js';
import { seed } from './seed.js';

const config = loadConfig();
const db = openDatabase(config.databasePath);
const count = seed(db);
console.log(`Seeded ${count} orders into ${config.databasePath}`);
if (config.demoUser) {
  const result = await ensureDemoUser(db, config.demoUser);
  console.log(`Demo user "${config.demoUser.username}": ${result}`);
}
db.close();
