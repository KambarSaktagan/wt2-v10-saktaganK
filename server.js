'use strict';

const app = require('./app');

const PORT = process.env.PORT || 3000;

app.listen(PORT, (err) => {
  if (err) {
    throw err; // e.g. EADDRINUSE
  }
  console.log(`Server listening on http://localhost:${PORT}`);
});
