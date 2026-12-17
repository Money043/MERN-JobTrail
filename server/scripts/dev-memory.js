/**
 * Starts the API against a throwaway in-memory MongoDB, for trying the app
 * without installing MongoDB. Data is lost when the process stops.
 * A demo account is seeded so there is something to look at straight away.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const mongo = await MongoMemoryServer.create();
process.env.MONGODB_URI = mongo.getUri('jobtrail');
process.env.JWT_SECRET ||= 'dev-only-secret-change-me';
process.env.NODE_ENV ||= 'development';
console.log('Using in-memory MongoDB (data is not saved between runs)');

// server.js connects mongoose; seed once that connection is open.
mongoose.connection.once('open', async () => {
  const { seedDemoData, DEMO_USER } = await import('./seed.js');
  await seedDemoData();
  console.log(`Demo login: ${DEMO_USER.email} / ${DEMO_USER.password}`);
});

// mongodb-memory-server also stops its mongod child when this process exits.
await import('../src/server.js');
