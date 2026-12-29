const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Emitted when an idle connection is lost, for example when the database
// restarts. The pool opens a new one by itself; without a listener Node would
// end the process.
pool.on('error', (err) => console.error(err.stack));

module.exports = pool;