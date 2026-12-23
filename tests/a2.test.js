'use strict';

// A2 tests: JSON API, HTML error flows and the validate(schema) middleware.
// The app is imported directly (no listen()). Data files point at a temporary copy,
// so data/courses.json and data/history.json are never touched.

const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wt2-a2-'));
fs.copyFileSync(path.join(__dirname, '..', 'data', 'courses.json'), path.join(tmpDir, 'courses.json'));
process.env.COURSES_DATA_FILE = path.join(tmpDir, 'courses.json');
process.env.HISTORY_FILE = path.join(tmpDir, 'history.json');

const request = require('supertest');
const app = require('../app');
const { validate, validateObject, courseSchema } = require('../middlewares/validate');

const seed = JSON.parse(fs.readFileSync(process.env.COURSES_DATA_FILE, 'utf8'));

// Silence the request logger during tests.
const originalLog = console.log;
before(() => {
  console.log = () => {};
});
after(() => {
  console.log = originalLog;
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('GET /api/courses', () => {
  test('returns 200 and a plain JSON array with all seed records', async () => {
    const res = await request(app).get('/api/courses').expect(200).expect('Content-Type', /json/);
    assert.ok(Array.isArray(res.body));
    assert.equal(res.body.length, seed.length);
    assert.ok(res.body.some((c) => c.code === 'WT1208'));
  });

  test('supports q, language, sort and order together', async () => {
    const res = await request(app)
      .get('/api/courses')
      .query({ q: 'web', language: 'en', sort: 'credits', order: 'desc' })
      .expect(200);
    assert.ok(res.body.length >= 1);
    for (const course of res.body) {
      assert.equal(course.language, 'en');
      const text = `${course.code} ${course.title} ${course.description}`.toLowerCase();
      assert.ok(text.includes('web'));
    }
    const credits = res.body.map((c) => c.credits);
    assert.deepEqual(credits, [...credits].sort((a, b) => b - a));

    const kz = await request(app).get('/api/courses?language=kz').expect(200);
    assert.ok(kz.body.length > 0 && kz.body.every((c) => c.language === 'kz'));
  });

  test('optional page/limit slicing still returns an array', async () => {
    const res = await request(app).get('/api/courses?sort=code&page=2&limit=3').expect(200);
    assert.ok(Array.isArray(res.body));
    assert.equal(res.body.length, 3);
  });

  test('rejects invalid sort, order, language, page and limit with 400 JSON', async () => {
    for (const qs of ['sort=price', 'order=up', 'language=de', 'page=0', 'limit=abc']) {
      const res = await request(app).get(`/api/courses?${qs}`).expect(400).expect('Content-Type', /json/);
      assert.equal(res.body.error, 'ValidationError', qs);
      assert.ok(res.body.details, qs);
    }
    const all = await request(app).get('/api/courses?sort=x&order=y&language=z').expect(400);
    assert.deepEqual(Object.keys(all.body.details).sort(), ['language', 'order', 'sort']);
  });
});

describe('GET /api/courses/:id', () => {
  test('returns the course for an existing id', async () => {
    const res = await request(app).get(`/api/courses/${seed[0].id}`).expect(200);
    assert.equal(res.body.id, seed[0].id);
    assert.equal(res.body.code, seed[0].code);
  });

  test('returns 404 JSON { error, message } for a missing id', async () => {
    const res = await request(app).get('/api/courses/does-not-exist').expect(404).expect('Content-Type', /json/);
    assert.equal(res.body.error, 'NotFound');
    assert.equal(typeof res.body.message, 'string');
  });
});

describe('GET /api/calculate', () => {
  test('returns the A1 result shape for valid input', async () => {
    const res = await request(app)
      .get('/api/calculate?course=WT2&credits=5&percentage=95&course=DSA&credits=4&percentage=88')
      .expect(200);
    assert.deepEqual(Object.keys(res.body).sort(), ['calculatedAt', 'input', 'result']);
    assert.equal(res.body.result.totalCredits, 9);
    assert.equal(res.body.result.gpa, 3.7);
  });

  test('returns 400 { error: "ValidationError", details } for invalid input', async () => {
    const res = await request(app).get('/api/calculate?credits=abc&percentage=101').expect(400);
    assert.equal(res.body.error, 'ValidationError');
    assert.ok(res.body.details['courses[0].credits']);
    assert.ok(res.body.details['courses[0].percentage']);
  });
});

describe('validate(schema) middleware', () => {
  function run(schema, body) {
    const req = { body };
    let error = null;
    validate(schema)(req, {}, (err) => {
      error = err || null;
    });
    return { req, error };
  }

  test('collects every field error at once', () => {
    const { error, req } = run(courseSchema, { code: 'x', title: '', credits: '11', trimester: '1.5', language: 'de', capacity: '' });
    assert.equal(error.name, 'ValidationError');
    assert.deepEqual(Object.keys(error.details).sort(), ['capacity', 'code', 'credits', 'language', 'title', 'trimester']);
    assert.equal(req.validatedBody, undefined);
  });

  test('treats empty and whitespace-only strings as missing, never as 0', () => {
    const schema = { n: { type: 'integer', required: true, min: 0, max: 5 }, opt: { type: 'number', min: 0, max: 5 } };
    const { error } = run(schema, { n: '   ', opt: '' });
    assert.equal(error.details.n, 'n is required');
    assert.equal(error.details.opt, undefined);

    const ok = run(schema, { n: '0', opt: '' });
    assert.equal(ok.error, null);
    assert.deepEqual(ok.req.validatedBody, { n: 0 });
  });

  test('accepts valid integer, number, enum, pattern and date values and trims them', () => {
    const schema = {
      code: { type: 'string', required: true, pattern: /^[A-Z]{2}\d{3}$/i, patternMessage: 'bad code' },
      level: { type: 'integer', required: true, min: 1, max: 3 },
      price: { type: 'number', required: true, min: 0, max: 100 },
      lang: { type: 'enum', required: true, values: ['en', 'ru', 'kz'] },
      starts: { type: 'date', required: true, min: '2026-01-01' },
    };
    const body = { code: ' ab123 ', level: '2', price: '9.5', lang: 'kz', starts: '2026-09-01', extra: 'ignored' };
    const { error, req } = run(schema, body);
    assert.equal(error, null);
    assert.deepEqual(req.validatedBody, { code: 'ab123', level: 2, price: 9.5, lang: 'kz', starts: '2026-09-01' });
    assert.equal(req.body, body);

    const bad = validateObject(schema, { code: 'abc', level: '2', price: '1e3', lang: 'en', starts: '2026-02-30' });
    assert.equal(bad.errors.code, 'bad code');
    assert.ok(bad.errors.price);
    assert.ok(bad.errors.starts);
  });
});

describe('HTML course flows', () => {
  const valid = {
    code: 'TST1001',
    title: 'Testing Course',
    credits: '3',
    trimester: '2',
    language: 'en',
    capacity: '30',
    description: '',
  };

  test('duplicate code (case-insensitive) returns 409 and re-renders the form', async () => {
    const res = await request(app)
      .post('/courses')
      .type('form')
      .send({ ...valid, code: 'wt1208', title: 'Kept Title' })
      .expect(409)
      .expect('Content-Type', /html/);
    assert.match(res.text, /already/);
    assert.match(res.text, /value="Kept Title"/);
  });

  test('invalid form returns 400 with errors and the typed values', async () => {
    const res = await request(app)
      .post('/courses')
      .type('form')
      .send({ ...valid, credits: '', capacity: '999', title: 'My <b>title</b>' })
      .expect(400);
    assert.match(res.text, /Credits is required/);
    assert.match(res.text, /Capacity must be from 1 to 500/);
    assert.match(res.text, /value="My &lt;b&gt;title&lt;\/b&gt;"/);
  });

  test('create -> show (escaped) -> update conflict -> delete', async () => {
    const created = await request(app)
      .post('/courses')
      .type('form')
      .send({ ...valid, title: '<script>alert(1)</script>' })
      .expect(303);
    assert.match(created.headers.location, /^\/courses\/[\w-]+\?msg=created$/);

    const page = await request(app).get(created.headers.location).expect(200);
    assert.ok(page.text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
    assert.ok(!page.text.includes('<script>alert(1)</script>'));
    assert.match(page.text, /Course created successfully/);

    const id = created.headers.location.split('/')[2].split('?')[0];
    await request(app).post(`/courses/${id}`).type('form').send({ ...valid, code: 'WT1208' }).expect(409);
    await request(app).post(`/courses/${id}`).type('form').send({ ...valid, code: 'tst1001' }).expect(303);
    await request(app).post(`/courses/${id}/delete`).expect(303).expect('Location', '/courses?msg=deleted');
    await request(app).get(`/api/courses/${id}`).expect(404);
  });

  test('unknown ?msg= values are never rendered', async () => {
    const res = await request(app).get(`/courses/${seed[0].id}?msg=<img src=x onerror=alert(1)>`).expect(200);
    assert.ok(!res.text.includes('onerror'));
  });
});

describe('404 handling', () => {
  test('unknown /api route returns 404 JSON and unknown page returns 404 HTML', async () => {
    const api = await request(app).get('/api/nope').expect(404).expect('Content-Type', /json/);
    assert.equal(api.body.error, 'NotFound');
    assert.equal(typeof api.body.message, 'string');

    const page = await request(app).get('/nope').expect(404).expect('Content-Type', /html/);
    assert.match(page.text, /Page not found/);

    await request(app).post('/courses/missing-id').type('form').send({}).expect(404).expect('Content-Type', /html/);
  });

  test('GET /courses with an invalid sort returns a 400 HTML page', async () => {
    const res = await request(app).get('/courses?sort=invalid').expect(400).expect('Content-Type', /html/);
    assert.match(res.text, /sort must be one of/);
  });
});
