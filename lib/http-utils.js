'use strict';

// Every response goes through send(), so a header for all responses can be added here.
function send(res, status, headers, body) {
  if (res.headersSent) {
    return;
  }
  const data = body === undefined ? '' : body;
  const allHeaders = { ...headers, 'X-Content-Type-Options': 'nosniff' };
  if (status !== 204) {
    allHeaders['Content-Length'] = Buffer.byteLength(data);
  }
  res.writeHead(status, allHeaders);
  res.end(data);
}

function sendHtml(res, status, html, extraHeaders = {}) {
  send(res, status, { 'Content-Type': 'text/html; charset=utf-8', ...extraHeaders }, html);
}

function sendJson(res, status, data, extraHeaders = {}) {
  send(res, status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders }, JSON.stringify(data));
}

// Plain text, CSS, CSV, or an empty 204 (body = '').
function sendText(res, status, contentType, body, extraHeaders = {}) {
  const headers = { ...extraHeaders };
  if (status !== 204) {
    headers['Content-Type'] = `${contentType}; charset=utf-8`;
  }
  send(res, status, headers, body);
}

// Read the request body as a string. Rejects with code BODY_TOO_LARGE above `limit` bytes.
function readBody(req, limit = 10 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;

    req.on('data', (chunk) => {
      if (tooLarge) {
        return;
      }
      size += chunk.length;
      if (size > limit) {
        tooLarge = true;
        chunks.length = 0;
        req.resume(); // discard the rest of the body, keep the socket open for our 413
        const err = new Error('Request body too large');
        err.code = 'BODY_TOO_LARGE';
        reject(err);
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (!tooLarge) {
        resolve(Buffer.concat(chunks).toString('utf8'));
      }
    });

    req.on('error', (err) => {
      reject(err);
    });
  });
}

function parseQuery(url) {
  return url.searchParams;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

module.exports = { send, sendHtml, sendJson, sendText, readBody, parseQuery, escapeHtml };
