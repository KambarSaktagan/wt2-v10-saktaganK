'use strict';

// One controller for both the HTML pages (/courses) and the JSON API (/api/courses).
// Same service calls; the only difference is res.render vs res.json.

const coursesService = require('../services/courses.service');

// Fixed allowlist: ?msg= is never printed as-is.
const MESSAGES = new Map([
  ['created', 'Course created successfully.'],
  ['updated', 'Course updated successfully.'],
  ['deleted', 'Course deleted.'],
]);

const LANGUAGE_NAMES = { en: 'English', ru: 'Russian', kz: 'Kazakh' };
const FORM_FIELDS = ['code', 'title', 'credits', 'trimester', 'language', 'capacity', 'description'];

function wantsJson(req) {
  return req.baseUrl === '/api';
}

function bannerFor(req) {
  return MESSAGES.get(req.query.msg) || null;
}

// Link to another page of the list while keeping every active filter.
function pageHref(filters, page) {
  const params = new URLSearchParams();
  if (filters.q) params.set('q', filters.q);
  if (filters.language) params.set('language', filters.language);
  params.set('sort', filters.sort);
  params.set('order', filters.order);
  params.set('limit', String(filters.limit));
  params.set('page', String(page));
  return `/courses?${params.toString()}`;
}

// Locals for views/courses/form.ejs. Also used by error-handler.js for 400/409 re-renders.
function buildFormView({ item = null, values = null, errors = {}, message = null } = {}) {
  const source = values || item || {};
  const shown = {};
  for (const field of FORM_FIELDS) {
    const value = source[field];
    shown[field] = value === undefined || value === null ? '' : String(value);
  }
  return {
    title: item ? `Edit ${item.code}` : 'Add course',
    isEdit: Boolean(item),
    action: item ? `/courses/${encodeURIComponent(item.id)}` : '/courses',
    cancelHref: item ? `/courses/${encodeURIComponent(item.id)}` : '/courses',
    item,
    values: shown,
    errors: errors || {},
    message,
    languages: coursesService.LANGUAGES,
    languageNames: LANGUAGE_NAMES,
  };
}

// GET /courses and GET /api/courses
async function list(req, res) {
  const api = wantsJson(req);
  const result = await coursesService.listCourses(req.query, { paginateByDefault: !api });

  if (api) {
    res.json(result.items);
    return;
  }

  const { filters, totalPages } = result;
  res.render('courses/list', {
    title: 'Courses',
    courses: result.items,
    total: result.total,
    filters,
    totalPages,
    prevHref: filters.page > 1 ? pageHref(filters, Math.min(filters.page - 1, totalPages)) : null,
    nextHref: filters.page < totalPages ? pageHref(filters, filters.page + 1) : null,
    banner: bannerFor(req),
    languages: coursesService.LANGUAGES,
    languageNames: LANGUAGE_NAMES,
    sortFields: coursesService.SORT_FIELDS,
    limits: [6, 12, 24],
  });
}

// GET /courses/:id and GET /api/courses/:id (loadItem already ran)
function show(req, res) {
  if (wantsJson(req)) {
    res.json(req.item);
    return;
  }
  res.render('courses/show', {
    title: req.item.code,
    course: req.item,
    banner: bannerFor(req),
    languageNames: LANGUAGE_NAMES,
  });
}

// GET /courses/new
function newForm(req, res) {
  res.render('courses/form', buildFormView());
}

// GET /courses/:id/edit
function editForm(req, res) {
  res.render('courses/form', buildFormView({ item: req.item }));
}

// POST /courses (validate(courseSchema) already ran)
async function create(req, res) {
  const course = await coursesService.createCourse(req.validatedBody);
  res.redirect(303, `/courses/${encodeURIComponent(course.id)}?msg=created`);
}

// POST /courses/:id
async function update(req, res) {
  const course = await coursesService.updateCourse(req.item.id, req.validatedBody);
  res.redirect(303, `/courses/${encodeURIComponent(course.id)}?msg=updated`);
}

// POST /courses/:id/delete
async function remove(req, res) {
  await coursesService.deleteCourse(req.item.id);
  res.redirect(303, '/courses?msg=deleted');
}

module.exports = { list, show, newForm, editForm, create, update, remove, buildFormView };
