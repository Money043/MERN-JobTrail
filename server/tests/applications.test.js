import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import Application from '../src/models/Application.js';
import { clearDatabase, registerUser, setupTestApp, teardownTestApp } from './helpers.js';

let app;
let alice;

before(async () => { app = await setupTestApp(); });
after(teardownTestApp);
beforeEach(async () => {
  await clearDatabase();
  alice = await registerUser(app, { name: 'Alice' });
});

const create = (user, body) =>
  request(app).post('/api/applications').set('Authorization', user.auth).send(body);

describe('creating applications', () => {
  it('saves a valid application to the database', async () => {
    const res = await create(alice, {
      company: 'Acme',
      role: 'Frontend Intern',
      status: 'wishlist',
      jobUrl: 'https://acme.example/jobs/1',
      followUpDate: '2027-01-10',
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.company, 'Acme');
    assert.equal(res.headers.location, `/api/applications/${res.body.id}`);

    const saved = await Application.findById(res.body.id);
    assert.equal(saved.user.toString(), alice.user.id);
    assert.equal(saved.followUpDate.toISOString().slice(0, 10), '2027-01-10');
  });

  it('fills in appliedDate when created with status "applied"', async () => {
    const res = await create(alice, { company: 'Acme', role: 'Dev', status: 'applied' });
    assert.ok(res.body.appliedDate);
  });

  it('rejects missing fields, bad status and non-http URLs', async () => {
    const res = await create(alice, { role: '', status: 'hired', jobUrl: 'javascript:alert(1)' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field);
    for (const f of ['company', 'role', 'status', 'jobUrl']) assert.ok(fields.includes(f), f);
    assert.equal(await Application.countDocuments(), 0);
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/applications').send({ company: 'A', role: 'B' });
    assert.equal(res.status, 401);
  });
});

describe('listing, filtering and searching', () => {
  beforeEach(async () => {
    await create(alice, { company: 'Acme', role: 'Backend Intern', status: 'applied' });
    await create(alice, { company: 'Globex', role: 'Frontend Intern', status: 'interviewing' });
    await create(alice, { company: 'Initech (Remote)', role: 'QA', status: 'rejected' });
  });

  it('lists only the signed-in user\'s applications', async () => {
    const bob = await registerUser(app, { name: 'Bob' });
    await create(bob, { company: 'BobCo', role: 'Dev' });

    const res = await request(app).get('/api/applications').set('Authorization', alice.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.items.length, 3);
    assert.ok(res.body.items.every((a) => a.company !== 'BobCo'));
  });

  it('filters by status', async () => {
    const res = await request(app).get('/api/applications?status=interviewing').set('Authorization', alice.auth);
    assert.deepEqual(res.body.items.map((a) => a.company), ['Globex']);
  });

  it('searches case-insensitively and treats regex characters literally', async () => {
    const intern = await request(app).get('/api/applications?search=INTERN').set('Authorization', alice.auth);
    assert.equal(intern.body.items.length, 2);

    const paren = await request(app).get('/api/applications?search=(Remote').set('Authorization', alice.auth);
    assert.equal(paren.status, 200);
    assert.deepEqual(paren.body.items.map((a) => a.company), ['Initech (Remote)']);
  });

  it('paginates and sorts', async () => {
    const res = await request(app)
      .get('/api/applications?sort=company&limit=2&page=2')
      .set('Authorization', alice.auth);
    assert.deepEqual(res.body.items.map((a) => a.company), ['Initech (Remote)']);
    assert.deepEqual(res.body.pagination, { page: 2, limit: 2, total: 3, pages: 2 });
  });

  it('sorts by follow-up date, earliest first', async () => {
    // Created out of order so insertion order can't make the test pass by accident.
    await create(alice, { company: 'FollowUp March', role: 'Dev', followUpDate: '2027-03-01' });
    await create(alice, { company: 'FollowUp January', role: 'Dev', followUpDate: '2027-01-01' });
    await create(alice, { company: 'FollowUp February', role: 'Dev', followUpDate: '2027-02-01' });

    // Searching keeps out the beforeEach rows, which have no follow-up date.
    const res = await request(app)
      .get('/api/applications?sort=followUp&search=FollowUp')
      .set('Authorization', alice.auth);
    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.items.map((a) => a.company),
      ['FollowUp January', 'FollowUp February', 'FollowUp March'],
    );
  });

  it('puts applications without a follow-up date last when sorting by follow-up', async () => {
    // beforeEach created Acme, Globex and Initech with no follow-up date.
    await create(alice, { company: 'Later', role: 'Dev', followUpDate: '2027-05-01' });
    await create(alice, { company: 'Sooner', role: 'Dev', followUpDate: '2027-04-01' });

    const res = await request(app).get('/api/applications?sort=followUp').set('Authorization', alice.auth);
    assert.equal(res.status, 200);
    const companies = res.body.items.map((a) => a.company);
    assert.deepEqual(companies.slice(0, 2), ['Sooner', 'Later']);
    assert.ok(res.body.items.slice(2).every((a) => a.followUpDate === null));
    assert.ok(res.body.items.every((a) => typeof a.id === 'string' && !('_id' in a)));

    // The order also holds across pages.
    const page2 = await request(app)
      .get('/api/applications?sort=followUp&limit=1&page=2')
      .set('Authorization', alice.auth);
    assert.deepEqual(page2.body.items.map((a) => a.company), ['Later']);
    assert.equal(page2.body.pagination.total, 5);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request(app).get('/api/applications?status=nope&limit=500').set('Authorization', alice.auth);
    assert.equal(res.status, 400);
  });

  it('returns counts per status', async () => {
    await create(alice, { company: 'Due', role: 'Dev', status: 'applied', followUpDate: '2020-01-01' });
    const res = await request(app).get('/api/applications/stats').set('Authorization', alice.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 4);
    assert.equal(res.body.byStatus.applied, 2);
    assert.equal(res.body.byStatus.offer, 0);
    assert.equal(res.body.followUpsDue, 1);
  });
});

describe('reading, updating and deleting one application', () => {
  let appId;
  beforeEach(async () => {
    appId = (await create(alice, { company: 'Acme', role: 'Dev' })).body.id;
  });

  it('updates fields and persists them', async () => {
    const res = await request(app)
      .patch(`/api/applications/${appId}`)
      .set('Authorization', alice.auth)
      .send({ status: 'applied', notes: 'Referred by a friend' });

    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'applied');
    assert.ok(res.body.appliedDate, 'appliedDate is set when moving to applied');

    const saved = await Application.findById(appId);
    assert.equal(saved.notes, 'Referred by a friend');
  });

  it('clears a date when sent an empty string', async () => {
    await request(app).patch(`/api/applications/${appId}`).set('Authorization', alice.auth).send({ followUpDate: '2027-02-01' });
    const res = await request(app).patch(`/api/applications/${appId}`).set('Authorization', alice.auth).send({ followUpDate: '' });
    assert.equal(res.body.followUpDate, null);
  });

  it('rejects an empty update', async () => {
    const res = await request(app).patch(`/api/applications/${appId}`).set('Authorization', alice.auth).send({});
    assert.equal(res.status, 400);
  });

  it('hides other users\' applications behind 404', async () => {
    const bob = await registerUser(app, { name: 'Bob' });
    for (const method of ['get', 'patch', 'delete']) {
      const res = await request(app)[method](`/api/applications/${appId}`).set('Authorization', bob.auth).send({ notes: 'x' });
      assert.equal(res.status, 404, method);
    }
    assert.equal(await Application.countDocuments({ _id: appId }), 1);
  });

  it('returns 400 for a malformed id and 404 for a missing one', async () => {
    const bad = await request(app).get('/api/applications/123').set('Authorization', alice.auth);
    assert.equal(bad.status, 400);
    const missing = await request(app).get('/api/applications/507f1f77bcf86cd799439011').set('Authorization', alice.auth);
    assert.equal(missing.status, 404);
  });

  it('deletes the application from the database', async () => {
    const res = await request(app).delete(`/api/applications/${appId}`).set('Authorization', alice.auth);
    assert.equal(res.status, 204);
    assert.equal(await Application.countDocuments({ _id: appId }), 0);
  });
});
