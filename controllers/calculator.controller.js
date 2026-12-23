'use strict';

// A1 GPA calculator, now behind Express. Shared by GET/POST /calculator (HTML)
// and GET /api/calculate (JSON). Reuses the unchanged A1 modules.

const crypto = require('node:crypto');
const { calculate } = require('../lib/calculator');
const { validate } = require('../lib/validate');
const storage = require('../lib/storage');

const MIN_ROWS = 3;
const HISTORY_SHOWN = 10;

// A repeated form/query field arrives as an array, a single one as a string.
function toList(value) {
  if (value === undefined || value === null) {
    return [];
  }
  return Array.isArray(value) ? value.map(String) : [String(value)];
}

function checkInput(source) {
  return validate(toList(source.course), toList(source.credits), toList(source.percentage));
}

function hasCalculatorInput(source) {
  return ['course', 'credits', 'percentage'].some((name) => Object.hasOwn(source, name));
}

// Validate -> calculate -> save, exactly like A1.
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

async function recentHistory() {
  const all = await storage.readAll();
  return all.reverse().slice(0, HISTORY_SHOWN);
}

// "courses[1].credits" -> "Course 2: ..." for the error summary.
function errorList(errors) {
  return Object.entries(errors).map(([key, text]) => {
    const match = /^courses\[(\d+)\]\.\w+$/.exec(key);
    return match ? `Course ${Number(match[1]) + 1}: ${text}` : text;
  });
}

async function renderPage(res, status, { rows = [], errors = {}, result = null } = {}) {
  const shown = rows.map((row) => ({
    course: String(row.course ?? ''),
    credits: String(row.credits ?? ''),
    percentage: String(row.percentage ?? ''),
  }));
  while (shown.length < MIN_ROWS) {
    shown.push({ course: '', credits: '', percentage: '' });
  }
  res.status(status).render('calculator', {
    title: 'GPA Calculator',
    rows: shown,
    errors,
    errorMessages: errorList(errors),
    result,
    history: await recentHistory(),
  });
}

async function handleSubmission(res, source) {
  const checked = checkInput(source);
  if (!checked.ok) {
    await renderPage(res, 400, { rows: checked.values.courses, errors: checked.errors });
    return;
  }
  const record = await calculateAndSave(checked.values.courses);
  await renderPage(res, 200, { rows: checked.values.courses, result: record.result });
}

// GET /calculator (empty form, or calculates when the query has calculator fields)
async function showForm(req, res) {
  if (hasCalculatorInput(req.query)) {
    await handleSubmission(res, req.query);
    return;
  }
  await renderPage(res, 200);
}

// POST /calculator
async function submit(req, res) {
  await handleSubmission(res, req.body || {});
}

// GET /api/calculate — same response shape as A1.
async function apiCalculate(req, res) {
  const checked = checkInput(req.query);
  if (!checked.ok) {
    res.status(400).json({ error: 'ValidationError', details: checked.errors });
    return;
  }
  const record = await calculateAndSave(checked.values.courses);
  res.json({
    input: record.input,
    result: record.result,
    calculatedAt: record.createdAt,
  });
}

module.exports = { showForm, submit, apiCalculate };
