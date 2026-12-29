// An error with a status was raised on purpose, and its message is meant for the
// client. Any other error is unexpected and may describe internals, so the
// client gets the fallback and the server log gets the stack. Not the whole
// error: it can carry user data, such as row values in pg's `detail`.
function sendError(res, err, fallback) {
  if (err.status) {
    return res.status(err.status).json({ status: 'error', message: err.message });
  }
  console.error(err.stack);
  res.status(500).json({ status: 'error', message: fallback });
}

function errorHandler(err, req, res, next) {
  sendError(res, err, 'Bir hata oluştu');
}

module.exports = errorHandler;
module.exports.sendError = sendError;
