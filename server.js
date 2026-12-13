'use strict';

const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { performance } = require('node:perf_hooks');

const { calculate } = require('./lib/calculator');
const { validate } = require('./lib/validate');
const storage = require('./lib/storage');
const { sendHtml, sendJson, sendText, readBody, parseQuery } = require('./lib/http-utils');
const views = require('./lib/views');

const PORT = process.env.PORT || 3000;
const CSS_FILE = path.join(__dirname, 'public', 'style.css');

// ---------- helpers ----------

// Validate, calculate, save. Used by POST /calculate and GET /api/calculate.
async function calculateAndSave(courses) {
  const result = calculate(courses);
  const record = {
    id: crypto.randomUUID(),
    input: { courses },
    result,
    createdAt: new Date().toISOString(),
  };
  await storage.append(record);
  return record;
}

function validateParams(params) {
  return validate(params.getAll('course'), params.getAll('credits'), params.getAll('percentage'));
}

function validationErrorJson(res, errors) {
  sendJson(res, 400, { error: 'ValidationError', details: errors });
}

// One CSV cell: neutralise formulas, then quote if needed (RFC 4180).
function csvCell(value, isText) {
  let text = String(value);
  if (isText && /^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function historyToCsv(records) {
  const lines = ['id,createdAt,courses,totalCredits,gpa,category'];
  for (const record of records) {
    const names = record.result.courses.map((c) => c.course).join('; ');
    lines.push([
      csvCell(record.id, true),
      csvCell(record.createdAt, true),
      csvCell(names, true),
      csvCell(record.result.totalCredits, false),
      csvCell(record.result.gpa, false),
      csvCell(record.result.category.label, true),
    ].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}

// ---------- handlers ----------

async function showForm(req, res) {
  sendHtml(res, 200, await views.renderForm());
}

async function showCss(req, res) {
  sendText(res, 200, 'text/css', await fs.readFile(CSS_FILE, 'utf8'));
}

async function postCalculate(req, res) {
  const body = await readBody(req);
  const checked = validateParams(new URLSearchParams(body));

  if (!checked.ok) {
    sendHtml(res, 400, await views.renderForm(checked.values.courses, checked.errors));
    return;
  }

  const record = await calculateAndSave(checked.values.courses);
  const all = await storage.readAll();
  const recent = all.reverse().slice(0, 10);
  sendHtml(res, 200, views.renderResult(record.result, recent));
}

async function apiCalculate(req, res, url) {
  const checked = validateParams(parseQuery(url));
  if (!checked.ok) {
    validationErrorJson(res, checked.errors);
    return;
  }
  const record = await calculateAndSave(checked.values.courses);
  sendJson(res, 200, {
    input: record.input,
    result: record.result,
    calculatedAt: record.createdAt,
  });
}

async function apiHistory(req, res, url) {
  const params = parseQuery(url);
  let limit = 20;
  if (params.has('limit')) {
    const text = params.get('limit');
    limit = Number(text);
    if (!/^\d+$/.test(text) || limit < 1 || limit > 100) {
      validationErrorJson(res, { limit: 'limit must be a whole number from 1 to 100' });
      return;
    }
  }
  const all = await storage.readAll();
  sendJson(res, 200, all.reverse().slice(0, limit));
}

async function apiClearHistory(req, res) {
  await storage.clear();
  sendText(res, 204, '', '');
}

async function apiHistoryCsv(req, res) {
  const all = await storage.readAll();
  sendText(res, 200, 'text/csv', historyToCsv(all.reverse()), {
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
}

async function showAbout(req, res) {
  sendHtml(res, 200, views.renderAbout());
}

// ---------- route table ----------

const routes = new Map();
routes.set('GET /', showForm);
routes.set('GET /style.css', showCss);
routes.set('POST /calculate', postCalculate);
routes.set('GET /api/calculate', apiCalculate);
routes.set('GET /api/history', apiHistory);
routes.set('DELETE /api/history', apiClearHistory);
routes.set('GET /api/history.csv', apiHistoryCsv);
routes.set('GET /about', showAbout);

// All methods registered for a path, e.g. "GET, DELETE".
function allowedMethods(pathname) {
  const methods = [];
  for (const key of routes.keys()) {
    const [method, routePath] = key.split(' ');
    if (routePath === pathname) {
      methods.push(method);
    }
  }
  return methods;
}

// ---------- error responses ----------

function sendNotFound(res, pathname) {
  if (pathname.startsWith('/api/')) {
    sendJson(res, 404, { error: 'NotFound' });
  } else {
    sendHtml(res, 404, views.renderErrorPage(404, 'Not Found', 'This page does not exist.'));
  }
}

function sendMethodNotAllowed(res, pathname, methods) {
  const headers = { Allow: methods.join(', ') };
  if (pathname.startsWith('/api/')) {
    sendJson(res, 405, { error: 'MethodNotAllowed' }, headers);
  } else {
    sendHtml(res, 405, views.renderErrorPage(405, 'Method Not Allowed', 'This method is not allowed here.'), headers);
  }
}

function sendServerError(res, err, pathname) {
  if (res.headersSent || res.writableEnded) {
    return;
  }
  const headers = {};
  const api = pathname.startsWith('/api/');

  if (err.code === 'BODY_TOO_LARGE') {
    headers.Connection = 'close';
    if (api) {
      sendJson(res, 413, { error: 'PayloadTooLarge' }, headers);
    } else {
      sendHtml(res, 413, views.renderErrorPage(413, 'Payload Too Large', 'The request body is too large.'), headers);
    }
    return;
  }

  console.error(err); // the real error goes only to the console
  if (api) {
    sendJson(res, 500, { error: 'InternalServerError' });
  } else {
    sendHtml(res, 500, views.renderErrorPage(500, 'Server Error', 'Something went wrong. Please try again later.'));
  }
}

// ---------- the one dispatcher ----------

async function dispatch(req, res) {
  const start = performance.now();
  let pathname = req.url;

  res.on('finish', () => {
    const ms = (performance.now() - start).toFixed(1);
    console.log(`${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${ms}ms`);
  });

  let url;
  try {
    url = new URL(req.url, 'http://localhost');
  } catch (err) {
    sendHtml(res, 400, views.renderErrorPage(400, 'Bad Request', 'The request URL is not valid.'));
    return;
  }
  pathname = url.pathname;

  try {
    const handler = routes.get(`${req.method} ${pathname}`);
    if (handler) {
      await handler(req, res, url);
      return;
    }
    const methods = allowedMethods(pathname);
    if (methods.length > 0) {
      sendMethodNotAllowed(res, pathname, methods);
    } else {
      sendNotFound(res, pathname);
    }
  } catch (err) {
    sendServerError(res, err, pathname);
  }
}

const server = http.createServer(dispatch);

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
