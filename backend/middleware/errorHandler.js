// Logs what went wrong on our side: the error behind a 5xx, or an unexpected
// error itself. A 4xx is the client's mistake. Only the stack, not the whole
// error: it can carry user data, such as row values in pg's `detail`.
function logServerError(err) {
  if (!err.status || err.status >= 500) {
    console.error((err.cause ?? err).stack);
  }
}

// An error with a status was raised on purpose, and its message is meant for the
// client. Any other error is unexpected and may describe internals, so the
// client gets the fallback.
function sendError(res, err, fallback) {
  logServerError(err);
  if (err.status) {
    return res.status(err.status).json({ status: 'error', message: err.message });
  }
  res.status(500).json({ status: 'error', message: fallback });
}

function errorHandler(err, req, res, next) {
  sendError(res, err, 'Bir hata oluştu');
}

module.exports = errorHandler;
module.exports.sendError = sendError;
module.exports.logServerError = logServerError;
