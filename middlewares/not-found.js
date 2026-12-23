'use strict';

const { isApiRequest } = require('../lib/request-kind');

// Runs only when no route matched.
function notFound(req, res) {
  if (isApiRequest(req)) {
    res.status(404).json({ error: 'NotFound', message: `No API endpoint for ${req.method} ${req.path}` });
    return;
  }
  res.status(404).render('error', {
    title: '404 Not Found',
    status: 404,
    heading: 'Page not found',
    message: 'The page you requested does not exist.',
    details: null,
  });
}

module.exports = notFound;
