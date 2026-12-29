const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const util = require('node:util');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const app = require('../server');
const pool = require('../services/db');
const { suggestClassification } = require('../services/aiClassification.service');
const { deactivateDepartment } = require('../services/departments.service');
const { createRequest } = require('../services/requests.service');

const DB_ERROR = 'connect ECONNREFUSED 10.0.0.5:5432';

test.after(() => pool.end());

// Returns what console.error would have printed.
function captureLog(t) {
  const printed = [];
  t.mock.method(console, 'error', (...args) => printed.push(util.format(...args)));
  return () => printed.join('\n');
}

function failQueries(t) {
  t.mock.method(pool, 'query', async () => {
    throw new Error(DB_ERROR);
  });
}

// The connection breaks after BEGIN, so the ROLLBACK fails as well.
function breakTransactions(t) {
  t.mock.method(pool, 'connect', async () => ({
    query: async (sql) => {
      if (sql === 'BEGIN') return;
      throw new Error(sql === 'ROLLBACK' ? 'Client is not queryable' : DB_ERROR);
    },
    release() {},
  }));
}

test('login - a database error goes to the log, the client only gets the service message', async (t) => {
  const log = captureLog(t);
  failQueries(t);

  const res = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'sifre1234test' });

  assert.equal(res.status, 500);
  assert.equal(res.body.message, 'Giriş yapılamadı, lütfen tekrar deneyin');
  assert.ok(log().includes(DB_ERROR));
});

// This check runs before every protected route, so it is the first to fail.
test('protected route - a database error while checking the user goes to the log', async (t) => {
  const log = captureLog(t);
  failQueries(t);
  const token = jwt.sign({ sub: randomUUID() }, process.env.JWT_SECRET);

  const res = await request(app).get('/api/requests').set('Authorization', `Bearer ${token}`);

  assert.equal(res.status, 500);
  assert.equal(res.body.message, 'Bir hata oluştu');
  assert.ok(log().includes(DB_ERROR));
});

test('createRequest - the error that broke the transaction is kept when the rollback fails too', async (t) => {
  t.mock.method(pool, 'query', async () => ({ rows: [{ id: randomUUID(), department_id: randomUUID(), is_active: true }] }));
  breakTransactions(t);
  const body = { title: 'Test', description: 'Test', request_type_id: randomUUID(), priority: 'LOW' };

  await assert.rejects(createRequest(body, { id: randomUUID(), role: 'EMPLOYEE' }), (err) => {
    assert.equal(err.status, 500);
    assert.equal(err.cause.message, DB_ERROR);
    return true;
  });
});

test('deactivateDepartment - the error that broke the transaction is kept when the rollback fails too', async (t) => {
  breakTransactions(t);

  await assert.rejects(deactivateDepartment(randomUUID(), { role: 'ADMIN' }), (err) => {
    assert.equal(err.status, 500);
    assert.equal(err.cause.message, DB_ERROR);
    return true;
  });
});

test('suggestClassification - a database error is passed on', async (t) => {
  failQueries(t);

  await assert.rejects(suggestClassification({ title: 'Test', description: 'Test' }, { id: randomUUID() }), (err) => {
    assert.equal(err.status, 500);
    assert.equal(err.cause.message, DB_ERROR);
    return true;
  });
});

// Most of these sit behind earlier queries that would have to succeed first, so
// this reads the source: a 500 without the caught error hides the reason.
test('services - every 500 passes on the error behind it', () => {
  const dir = path.join(__dirname, '../services');
  const missing = fs.readdirSync(dir).flatMap((file) => {
    const source = fs.readFileSync(path.join(dir, file), 'utf8');
    return [...source.matchAll(/fail\(500, '[^']*'\)/g)].map(([call]) => `${file}: ${call}`);
  });

  assert.deepEqual(missing, []);
});

// pg reports a lost idle connection on the pool. An 'error' event that nobody
// listens to ends the process.
test('pool - a lost idle connection goes to the log and does not end the process', (t) => {
  const log = captureLog(t);

  assert.doesNotThrow(() => pool.emit('error', new Error('terminating connection due to administrator command')));

  assert.match(log(), /terminating connection/);
});
