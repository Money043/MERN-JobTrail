import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import User from '../src/models/User.js';
import { clearDatabase, registerUser, setupTestApp, teardownTestApp } from './helpers.js';

let app;
before(async () => { app = await setupTestApp(); });
after(teardownTestApp);
beforeEach(clearDatabase);

describe('POST /api/auth/register', () => {
  it('creates a user, returns a token and never returns the password', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Asha', email: 'Asha@Example.com', password: 'secret123' });

    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'asha@example.com');
    assert.equal(res.body.user.password, undefined);

    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    assert.notEqual(stored.password, 'secret123', 'password must be hashed in the database');
  });

  it('rejects a duplicate email with 409', async () => {
    await registerUser(app, { email: 'dup@example.com' });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Again', email: 'dup@example.com', password: 'secret123' });
    assert.equal(res.status, 409);
  });

  it('returns field-level validation errors', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field);
    assert.ok(fields.includes('name'));
    assert.ok(fields.includes('email'));
    assert.ok(fields.includes('password'));
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { user, password } = await registerUser(app);
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const { user } = await registerUser(app);
    const wrongPw = await request(app).post('/api/auth/login').send({ email: user.email, password: 'nope12345' });
    const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope12345' });
    assert.equal(wrongPw.status, 401);
    assert.equal(noUser.status, 401);
    assert.equal(wrongPw.body.error.message, noUser.body.error.message);
  });
});

describe('GET /api/auth/me', () => {
  it('returns the current user for a valid token', async () => {
    const { auth, user } = await registerUser(app);
    const res = await request(app).get('/api/auth/me').set('Authorization', auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.id, user.id);
  });

  it('rejects missing and malformed tokens', async () => {
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    const bad = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');
    assert.equal(bad.status, 401);
  });
});

describe('general error handling', () => {
  it('returns 404 JSON for unknown routes', async () => {
    const res = await request(app).get('/api/nope');
    assert.equal(res.status, 404);
    assert.match(res.body.error.message, /Route not found/);
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":');
    assert.equal(res.status, 400);
    assert.equal(res.body.error.message, 'Request body is not valid JSON');
  });
});
