import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';

let mongo;

/** Starts a fresh in-memory MongoDB and returns the Express app wired to it. */
export async function setupTestApp() {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const { createApp } = await import('../src/app.js');
  return createApp();
}

export async function teardownTestApp() {
  await mongoose.disconnect();
  await mongo?.stop();
}

export async function clearDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

let counter = 0;
/** Registers a new user and returns { token, user, auth } where auth is the header value. */
export async function registerUser(app, overrides = {}) {
  counter += 1;
  const body = {
    name: 'Test User',
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
  return { ...res.body, password: body.password, auth: `Bearer ${res.body.token}` };
}
