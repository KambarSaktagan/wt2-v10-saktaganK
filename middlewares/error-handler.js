'use strict';

// Express error handler (exactly 4 parameters). Maps domain errors to HTTP statuses
// and answers with JSON under /api and HTML everywhere else.

const { isApiRequest } = require('../lib/request-kind');
const { buildFormView } = require('../controllers/courses.controller');

const STATUS_BY_NAME = {
  ValidationError: 400,
  NotFoundError: 404,
  ConflictError: 409,
};

const API_ERROR_BY_STATUS = {
  400: 'ValidationError',
  404: 'NotFound',
  409: 'Conflict',
};

const TITLES = {
  400: 'Bad Request',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  500: 'Server Error',
};

// POST /courses and POST /courses/:id are the course form submissions.
function isCourseFormSubmit(req) {
  return req.method === 'POST' && /^\/courses(\/[^/]+)?\/?$/.test(req.path);
}

function statusFor(err) {
  if (STATUS_BY_NAME[err.name]) {
    return STATUS_BY_NAME[err.name];
  }
  // Errors raised by Express itself (e.g. malformed JSON body, body too large) carry a 4xx status.
  const status = err.status || err.statusCode;
  if (Number.isInteger(status) && status >= 400 && status < 500) {
    return status;
  }
  return 500;
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    next(err);
    return;
  }

  const status = statusFor(err);
  const isDomain = Boolean(STATUS_BY_NAME[err.name]);

  if (status === 500) {
    // Full details only on the server console.
    console.error(err.stack || err);
  }

  const message = status === 500
    ? 'Something went wrong. Please try again later.'
    : (isDomain ? err.message : TITLES[status] || 'Bad request');

  if (isApiRequest(req)) {
    const body = {
      error: status === 500 ? 'InternalServerError' : (API_ERROR_BY_STATUS[status] || 'BadRequest'),
      message,
    };
    if (isDomain && err.details) {
      body.details = err.details;
    }
    res.status(status).json(body);
    return;
  }

  // 400 / 409 on the course form: show the form again with all errors and the typed values.
  if ((status === 400 || status === 409) && isDomain && isCourseFormSubmit(req)) {
    res.status(status).render('courses/form', buildFormView({
      item: req.item,
      values: req.body,
      errors: err.details || {},
      message,
    }));
    return;
  }

  res.status(status).render('error', {
    title: `${status} ${TITLES[status] || 'Error'}`,
    status,
    heading: TITLES[status] || 'Error',
    message,
    details: isDomain && err.details ? err.details : null,
  });
}

module.exports = errorHandler;
