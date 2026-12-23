'use strict';

// Business rules for courses. Uses the repository; knows nothing about HTTP
// (no req, no res, no status codes). Problems are reported with domain errors.

const repository = require('../models/courses.repository');
const { ValidationError, NotFoundError, ConflictError } = require('../lib/errors');

const LANGUAGES = ['en', 'ru', 'kz'];
const SORT_FIELDS = ['code', 'title', 'credits', 'trimester', 'capacity', 'createdAt'];
const NUMERIC_FIELDS = new Set(['credits', 'trimester', 'capacity']);
const ORDERS = ['asc', 'desc'];
const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 100;

// ---------- query parsing ----------

function single(query, name, details) {
  const value = query[name];
  if (value === undefined) {
    return '';
  }
  if (typeof value !== 'string') {
    details[name] = `${name} must be a single value`;
    return '';
  }
  return value.trim();
}

function positiveInt(text, name, max, details) {
  if (!/^\d+$/.test(text) || Number(text) < 1 || (max && Number(text) > max)) {
    details[name] = max ? `${name} must be a whole number from 1 to ${max}` : `${name} must be a whole number of at least 1`;
    return undefined;
  }
  return Number(text);
}

// Turns raw query values into clean options, or throws ValidationError with ALL problems.
// paginateByDefault: HTML list pages always paginate; the JSON API only slices when asked.
function parseListQuery(query = {}, { paginateByDefault = true } = {}) {
  const details = {};

  const q = single(query, 'q', details);
  if (q.length > MAX_QUERY_LENGTH) {
    details.q = `q must be at most ${MAX_QUERY_LENGTH} characters`;
  }

  const language = single(query, 'language', details);
  if (language !== '' && !LANGUAGES.includes(language)) {
    details.language = `language must be one of: ${LANGUAGES.join(', ')}`;
  }

  const sort = single(query, 'sort', details) || 'code';
  if (!SORT_FIELDS.includes(sort)) {
    details.sort = `sort must be one of: ${SORT_FIELDS.join(', ')}`;
  }

  const order = single(query, 'order', details) || 'asc';
  if (!ORDERS.includes(order)) {
    details.order = 'order must be asc or desc';
  }

  const pageText = single(query, 'page', details);
  const limitText = single(query, 'limit', details);
  const paginate = paginateByDefault || pageText !== '' || limitText !== '';
  const page = pageText === '' ? 1 : positiveInt(pageText, 'page', 0, details);
  const limit = limitText === '' ? DEFAULT_LIMIT : positiveInt(limitText, 'limit', MAX_LIMIT, details);

  if (Object.keys(details).length > 0) {
    throw new ValidationError('Invalid list query', details);
  }
  return { q, language, sort, order, page, limit, paginate };
}

// ---------- filtering / sorting ----------

function matchesSearch(course, needle) {
  if (needle === '') {
    return true;
  }
  return [course.code, course.title, course.description || '']
    .some((text) => String(text).toLowerCase().includes(needle));
}

function compareBy(field) {
  if (NUMERIC_FIELDS.has(field)) {
    return (a, b) => a[field] - b[field];
  }
  return (a, b) => String(a[field]).localeCompare(String(b[field]), 'en', { sensitivity: 'base' });
}

async function listCourses(query, options) {
  const opts = parseListQuery(query, options);
  const all = await repository.findAll();
  const needle = opts.q.toLowerCase();

  const filtered = all.filter((course) =>
    matchesSearch(course, needle) && (opts.language === '' || course.language === opts.language));

  const byField = compareBy(opts.sort);
  const byCode = compareBy('code');
  const direction = opts.order === 'desc' ? -1 : 1;
  filtered.sort((a, b) => direction * byField(a, b) || byCode(a, b));

  const total = filtered.length;
  let items = filtered;
  let totalPages = 1;
  if (opts.paginate) {
    totalPages = Math.max(1, Math.ceil(total / opts.limit));
    const start = (opts.page - 1) * opts.limit;
    items = filtered.slice(start, start + opts.limit);
  }

  return { items, total, totalPages, filters: opts };
}

// ---------- single course ----------

async function getCourseById(id) {
  const course = await repository.findById(id);
  if (!course) {
    throw new NotFoundError('Course not found');
  }
  return course;
}

// Business rule: course codes are unique, case-insensitively. `ownId` is skipped on update.
function assertUniqueCode(records, code, ownId) {
  const wanted = code.toUpperCase();
  const clash = records.find((record) => record.id !== ownId && String(record.code).toUpperCase() === wanted);
  if (clash) {
    throw new ConflictError(`A course with code ${wanted} already exists`, {
      code: `Code ${wanted} is already used by "${clash.title}"`,
    });
  }
}

// Keep only known fields and normalise the code to upper case.
function toRecord(data) {
  return {
    code: String(data.code).toUpperCase(),
    title: data.title,
    credits: data.credits,
    trimester: data.trimester,
    language: data.language,
    capacity: data.capacity,
    description: data.description || '',
  };
}

async function createCourse(data) {
  const record = toRecord(data);
  // The check runs inside the repository write queue, so two parallel requests
  // with the same code cannot both pass it.
  return repository.create(record, {
    beforeWrite: (records) => assertUniqueCode(records, record.code),
  });
}

async function updateCourse(id, data) {
  const record = toRecord(data);
  const updated = await repository.update(id, record, {
    beforeWrite: (records) => assertUniqueCode(records, record.code, id),
  });
  if (!updated) {
    throw new NotFoundError('Course not found');
  }
  return updated;
}

async function deleteCourse(id) {
  const removed = await repository.remove(id);
  if (!removed) {
    throw new NotFoundError('Course not found');
  }
  return removed;
}

module.exports = {
  LANGUAGES,
  SORT_FIELDS,
  ORDERS,
  DEFAULT_LIMIT,
  parseListQuery,
  listCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
