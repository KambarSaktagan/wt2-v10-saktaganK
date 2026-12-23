'use strict';

// True for /api and /api/... (JSON clients).
function isApiRequest(req) {
  return /^\/api(\/|\?|$)/.test(req.originalUrl);
}

module.exports = { isApiRequest };
