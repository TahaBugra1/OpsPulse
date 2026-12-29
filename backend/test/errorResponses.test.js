const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const util = require('node:util');
const jwt = require('jsonwebtoken');

// What an unexpected error typically says: useful in the server log, but a
// description of the internals that no client should receive.
const INTERNAL = 'connect ECONNREFUSED 10.0.0.5:5432';

function loadAll(dir, suffix) {
  const root = path.join(__dirname, '..', dir);
  return fs
    .readdirSync(root)
    .filter((file) => file.endsWith(suffix))
    .map((file) => [file, require(path.join(root, file))]);
}

// Makes every service call fail unexpectedly. The controllers copy the service
// functions when they load, so this has to run before they do; that is why these
// tests have their own file (node --test runs each file in its own process).
for (const [, service] of loadAll('services', '.service.js')) {
  for (const name of Object.keys(service)) {
    service[name] = async () => {
      throw new Error(INTERNAL);
    };
  }
}

const errorHandler = require('../middleware/errorHandler');
const attachSockets = require('../sockets');
const pool = require('../services/db');

function makeRes() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

// Returns what console.error would have printed.
function captureLog(t) {
  const printed = [];
  t.mock.method(console, 'error', (...args) => printed.push(util.format(...args)));
  return () => printed.join('\n');
}

// The list comes from the exports, so a new handler is covered automatically.
// health only reports up or down and sends no message.
test('controllers - an unexpected service error is answered with a 500 that hides its text', async (t) => {
  captureLog(t);
  const controllers = loadAll('controllers', '.controller.js').filter(([file]) => file !== 'health.controller.js');
  const wrong = [];

  for (const [file, controller] of controllers) {
    for (const [name, handler] of Object.entries(controller)) {
      const res = makeRes();
      const user = { id: 'user-1', role: 'EMPLOYEE', department_id: 'dept-1' };
      await handler({ body: {}, params: {}, query: {}, user }, res);
      const { message } = res.body;
      if (res.statusCode !== 500 || !message || message.includes(INTERNAL)) {
        wrong.push(`${file} ${name}: ${res.statusCode} ${message}`);
      }
    }
  }

  assert.deepEqual(wrong, []);
});

test('errorHandler - an error without a status is answered with a 500 that hides its text, which goes to the log', (t) => {
  const log = captureLog(t);
  const res = makeRes();

  errorHandler(new Error(INTERNAL), {}, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.ok(res.body.message);
  assert.ok(!res.body.message.includes(INTERNAL), res.body.message);
  assert.ok(log().includes(INTERNAL));
});

test('join:request - an unexpected error is answered without its text, which goes to the log', async (t) => {
  const log = captureLog(t);
  const handlers = {};
  const sent = [];
  const socket = {
    user: { id: 'user-1', role: 'EMPLOYEE', department_id: 'dept-1' },
    join() {},
    on: (event, handler) => {
      handlers[event] = handler;
    },
    emit: (event, payload) => sent.push([event, payload]),
  };
  attachSockets({ use() {}, on: (event, handler) => handler(socket) });

  await handlers['join:request']('request-1');

  assert.deepEqual(sent, [['error', { message: 'Bir hata oluştu' }]]);
  assert.ok(log().includes(INTERNAL));
});

test('socket handshake - a database error is answered without its text, which goes to the log', async (t) => {
  const log = captureLog(t);
  t.mock.method(pool, 'query', async () => {
    throw new Error(INTERNAL);
  });
  let handshake;
  attachSockets({ use: (middleware) => (handshake = middleware), on() {} });
  process.env.JWT_SECRET ??= 'test-secret';
  const token = jwt.sign({ sub: 'user-1' }, process.env.JWT_SECRET);

  const err = await new Promise((resolve) => handshake({ handshake: { auth: { token } } }, resolve));

  assert.equal(err.message, 'Bir hata oluştu');
  assert.ok(log().includes(INTERNAL));
});

test('errorHandler - a 500 raised by a service sends its message and logs the error behind it', (t) => {
  const log = captureLog(t);
  const res = makeRes();
  const err = new Error('Talepler getirilemedi', { cause: new Error(INTERNAL) });

  errorHandler(Object.assign(err, { status: 500 }), {}, res, () => {});

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.message, 'Talepler getirilemedi');
  assert.ok(log().includes(INTERNAL));
});

test('errorHandler - an error the client caused is not logged', (t) => {
  const log = captureLog(t);

  errorHandler(Object.assign(new Error('Talep bulunamadı'), { status: 404 }), {}, makeRes(), () => {});

  assert.equal(log(), '');
});

// pg attaches the row's own values to an error in `detail`.
test('errorHandler - row values attached to a database error are not logged', (t) => {
  const log = captureLog(t);
  const err = Object.assign(new Error('duplicate key value violates unique constraint "users_email_key"'), {
    code: '23505',
    detail: 'Key (email)=(someone@example.com) already exists.',
  });

  errorHandler(err, {}, makeRes(), () => {});

  assert.match(log(), /users_email_key/);
  assert.doesNotMatch(log(), /someone@example\.com/);
});
