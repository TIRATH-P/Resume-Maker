import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MongoMemoryServer } from 'mongodb-memory-server';

// A local MongoDB for development. Data stays in .data/ between runs.
const dbPath = fileURLToPath(new URL('../../.data/mongo', import.meta.url));
mkdirSync(dbPath, { recursive: true });
const db = await MongoMemoryServer.create({ instance: { port: 27017, dbPath, storageEngine: 'wiredTiger' } });
console.log(`MongoDB on ${db.getUri()} (Ctrl+C to stop)`);
const stop = async () => {
  await db.stop({ doCleanup: false });
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
