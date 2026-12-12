import 'dotenv/config';
import { config } from '../config.js';
import { openDatabase } from './connection.js';
import { seed } from './seed.js';

const db = openDatabase(config.databasePath);
const count = seed(db);
db.close();
console.log(`Seeded ${count} orders into ${config.databasePath}`);
