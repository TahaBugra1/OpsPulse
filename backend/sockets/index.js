const jwt = require('jsonwebtoken');
const pool = require('../services/db');
const { setIo } = require('./emitter');
const { getRequestById } = require('../services/requests.service');
const { logServerError } = require('../middleware/errorHandler');

function attachSockets(io) {
  setIo(io);

  io.use(async (socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Yetkilendirme eksik'));
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
      return next(new Error('Geçersiz veya süresi dolmuş token'));
    }

    let result;
    try {
      result = await pool.query('SELECT id, role, department_id, is_active, must_change_password FROM users WHERE id = $1', [payload.sub]);
    } catch (dbErr) {
      logServerError(dbErr);
      return next(new Error('Bir hata oluştu'));
    }
    const row = result.rows[0];

    if (!row || !row.is_active) {
      return next(new Error('Hesap aktif değil'));
    }
    if (row.must_change_password) {
      return next(new Error('Devam etmek için şifrenizi değiştirmeniz gerekiyor'));
    }

    socket.user = { id: row.id, role: row.role, department_id: row.department_id };
    next();
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    if (socket.user.role === 'DEPARTMENT_AUTHORITY') {
      socket.join(`department-queue:${socket.user.department_id}`);
    }

    socket.on('join:request', async (requestId) => {
      try {
        await getRequestById(requestId, socket.user);
        socket.join(`request:${requestId}`);
      } catch (err) {
        // Same rule as sendError: only an error with a status has a message for the client.
        logServerError(err);
        socket.emit('error', { message: err.status ? err.message : 'Bir hata oluştu' });
      }
    });
  });
}

module.exports = attachSockets;
