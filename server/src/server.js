import env, { assertEnv } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  assertEnv();
  await connectDB(env.mongoUri);

  const server = createApp().listen(env.port, () => {
    console.log(`API listening on http://localhost:${env.port}`);
  });

  // Close the HTTP server and the DB connection cleanly on Ctrl+C or a container stop.
  const shutdown = async (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
