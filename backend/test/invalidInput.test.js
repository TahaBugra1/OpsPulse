const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const request = require('supertest');

const app = require('../server');
const pool = require('../services/db');

const DOMAIN = process.env.ALLOWED_EMAIL_DOMAIN;
const AUTHORITY_EMAIL = 'it.authority@opspulse.com';
const PASSWORD = 'sifre1234';

const tokens = {};
// Real ids, written as <name> in the cases below.
const ids = {};
let adminId;

async function login(email) {
  const res = await request(app).post('/api/auth/login').send({ email, password: PASSWORD });
  assert.equal(res.status, 200, `login failed for ${email}: ${JSON.stringify(res.body)}`);
  return res.body.token;
}

test.before(async () => {
  tokens.authority = await login(AUTHORITY_EMAIL);

  // Throwaway ADMIN, created directly via SQL (no API path can create one),
  // with the seeded authority's password.
  const adminEmail = `admin-${randomUUID()}@opspulse.com`;
  const admin = await pool.query(
    `INSERT INTO users (name, surname, email, password_hash, role)
     SELECT 'Test', 'Admin', $1, password_hash, 'ADMIN' FROM users WHERE email = $2 RETURNING id`,
    [adminEmail, AUTHORITY_EMAIL]
  );
  adminId = admin.rows[0].id;
  tokens.admin = await login(adminEmail);

  const type = await pool.query("SELECT id, department_id FROM request_types WHERE name = 'Password Reset'");
  ids.type = type.rows[0].id;
  ids.department = type.rows[0].department_id;

  const created = await request(app)
    .post('/api/requests')
    .set('Authorization', `Bearer ${tokens.authority}`)
    .send({ title: 'Test request', description: 'x', request_type_id: ids.type });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  ids.request = created.body.id;
});

test.after(async () => {
  await pool.query('DELETE FROM request_history WHERE request_id = $1', [ids.request]);
  await pool.query('DELETE FROM requests WHERE id = $1', [ids.request]);
  await pool.query('DELETE FROM users WHERE id = $1', [adminId]);
  await pool.end();
});

const newRequest = { title: 'Test', description: 'x', request_type_id: '<type>' };
const newUser = {
  name: 'Test',
  email: `test-${randomUUID()}@${DOMAIN}`,
  password: 'sifre1234test',
  role: 'EMPLOYEE',
  department_id: '<department>',
};

// [who, method, path, body, status, message]
const cases = [
  // An id that is not a UUID cannot exist, so it is answered like an unknown one.
  ['authority', 'get', '/api/requests/abc', undefined, 404, 'Talep bulunamadı'],
  ['authority', 'post', '/api/requests/abc/assign', undefined, 404, 'Talep bulunamadı'],
  ['authority', 'patch', '/api/requests/abc/status', { status: 'IN_PROGRESS' }, 404, 'Talep bulunamadı'],
  ['authority', 'patch', '/api/requests/abc/priority', { priority: 'HIGH' }, 404, 'Talep bulunamadı'],
  ['authority', 'get', '/api/requests/abc/history', undefined, 404, 'Talep bulunamadı'],
  ['authority', 'get', '/api/requests/abc/comments', undefined, 404, 'Talep bulunamadı'],
  ['authority', 'post', '/api/requests/abc/comments', { content: 'x' }, 404, 'Talep bulunamadı'],
  ['authority', 'patch', '/api/requests/<request>/comments/abc', { content: 'x' }, 404, 'Yorum bulunamadı'],
  ['authority', 'delete', '/api/requests/<request>/comments/abc', undefined, 404, 'Yorum bulunamadı'],
  ['authority', 'patch', '/api/notifications/abc/read', undefined, 404, 'Bildirim bulunamadı'],
  ['admin', 'patch', '/api/departments/abc', { name: 'Test' }, 404, 'Departman bulunamadı'],
  ['admin', 'patch', '/api/departments/abc/deactivate', undefined, 404, 'Departman bulunamadı'],
  ['admin', 'patch', '/api/departments/abc/activate', undefined, 404, 'Departman bulunamadı'],
  ['admin', 'patch', '/api/request-types/abc', { name: 'Test', department_id: '<department>' }, 404, 'Talep türü bulunamadı'],
  ['admin', 'patch', '/api/request-types/abc/deactivate', undefined, 404, 'Talep türü bulunamadı'],
  ['admin', 'patch', '/api/request-types/abc/activate', undefined, 404, 'Talep türü bulunamadı'],
  ['admin', 'patch', '/api/users/abc/deactivate', undefined, 404, 'Kullanıcı bulunamadı'],
  ['authority', 'post', '/api/requests', { ...newRequest, request_type_id: 'abc' }, 404, 'Talep türü bulunamadı'],
  ['admin', 'post', '/api/request-types', { name: 'Test', department_id: 'abc' }, 400, 'Geçersiz departman'],
  ['admin', 'patch', '/api/request-types/<type>', { name: 'Test', department_id: 'abc' }, 400, 'Geçersiz departman'],
  ['admin', 'post', '/api/users', { ...newUser, department_id: 'abc' }, 400, 'Geçersiz departman'],

  // Values of the wrong type or length.
  ['authority', 'post', '/api/requests', { ...newRequest, title: 5 }, 400, 'Başlık ve açıklama zorunlu'],
  ['authority', 'post', '/api/requests', { ...newRequest, description: {} }, 400, 'Başlık ve açıklama zorunlu'],
  ['authority', 'post', '/api/requests', { ...newRequest, title: 'a'.repeat(201) }, 400, 'Başlık en fazla 200 karakter olabilir'],
  ['authority', 'post', '/api/requests', { ...newRequest, priority: ['HIGH'] }, 400, 'Geçersiz öncelik'],
  ['authority', 'get', '/api/requests?request_type_id[]=<type>', undefined, 400, 'Geçersiz talep türü'],
  ['admin', 'post', '/api/users', { ...newUser, email: [newUser.email] }, 400, 'Geçersiz email formatı'],
  [null, 'post', '/api/auth/register', { ...newUser, email: [newUser.email] }, 400, 'Geçersiz email formatı'],
  [null, 'post', '/api/auth/register', { ...newUser, password: 12345678 }, 400, 'Şifre en az 8 karakter olmalı'],
  [null, 'post', '/api/auth/login', { email: [AUTHORITY_EMAIL], password: PASSWORD }, 400, 'Geçersiz email formatı'],
  // Same answer as for an unknown email: anything else would reveal the account.
  [null, 'post', '/api/auth/login', { email: AUTHORITY_EMAIL, password: 12345678 }, 401, 'Email veya şifre hatalı'],

  // Every object has a "constructor", so a plain lookup accepts it as a priority.
  ['authority', 'post', '/api/requests', { ...newRequest, priority: 'constructor' }, 400, 'Geçersiz öncelik'],
  ['authority', 'patch', '/api/requests/<request>/priority', { priority: 'constructor' }, 400, 'Geçersiz öncelik'],
  ['authority', 'get', '/api/requests?priority=constructor', undefined, 400, 'Geçersiz öncelik'],
];

function withRealIds(value) {
  return value && JSON.parse(JSON.stringify(value).replace(/<(\w+)>/g, (_, name) => ids[name]));
}

for (const [who, method, path, body, status, message] of cases) {
  const sent = body ? ` ${JSON.stringify(body).slice(0, 90)}` : '';
  test(`${method.toUpperCase()} ${path}${sent} -> ${status}`, async (t) => {
    t.mock.method(console, 'error', () => {});
    const req = request(app)[method](withRealIds(path));
    if (who) req.set('Authorization', `Bearer ${tokens[who]}`);

    const res = await req.send(withRealIds(body));

    assert.deepEqual({ status: res.status, message: res.body.message }, { status, message });
  });
}
