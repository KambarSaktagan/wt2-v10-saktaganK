'use strict';

// Generic body validator: validate(schema) returns an Express middleware.
// Schema: { field: { type, label?, required?, min?, max?, values?, pattern?, patternMessage? } }
// Types: string (min/max = length), number, integer (min/max = value), date (YYYY-MM-DD), enum (values).

const { ValidationError } = require('../lib/errors');

const INTEGER_RE = /^[+-]?\d+$/;
const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRealDate(text) {
  const match = DATE_RE.exec(text);
  if (!match) {
    return false;
  }
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

// Checks one value. Returns { value } or { error }.
function checkField(rule, raw, label) {
  if (Array.isArray(raw) || (raw !== null && typeof raw === 'object')) {
    return { error: `${label} must be a single value` };
  }

  // Trim first. Empty / whitespace-only is treated as "missing" and is never passed to Number().
  const text = raw === undefined || raw === null ? '' : String(raw).trim();
  if (text === '') {
    if (rule.required) {
      return { error: `${label} is required` };
    }
    return { value: rule.type === 'string' ? '' : undefined };
  }

  switch (rule.type) {
    case 'string': {
      if (rule.min !== undefined && text.length < rule.min) {
        return { error: `${label} must be at least ${rule.min} characters` };
      }
      if (rule.max !== undefined && text.length > rule.max) {
        return { error: `${label} must be at most ${rule.max} characters` };
      }
      if (rule.pattern && !rule.pattern.test(text)) {
        return { error: rule.patternMessage || `${label} has an invalid format` };
      }
      return { value: text };
    }

    case 'integer':
    case 'number': {
      const isInt = rule.type === 'integer';
      if (!(isInt ? INTEGER_RE : NUMBER_RE).test(text)) {
        return { error: `${label} must be ${isInt ? 'a whole number' : 'a number'}` };
      }
      const value = Number(text);
      if (!Number.isFinite(value)) {
        return { error: `${label} must be a number` };
      }
      if ((rule.min !== undefined && value < rule.min) || (rule.max !== undefined && value > rule.max)) {
        return { error: `${label} must be from ${rule.min} to ${rule.max}` };
      }
      return { value };
    }

    case 'date': {
      if (!isRealDate(text)) {
        return { error: `${label} must be a valid date (YYYY-MM-DD)` };
      }
      if (rule.min !== undefined && text < rule.min) {
        return { error: `${label} must be on or after ${rule.min}` };
      }
      if (rule.max !== undefined && text > rule.max) {
        return { error: `${label} must be on or before ${rule.max}` };
      }
      return { value: text };
    }

    case 'enum': {
      if (!rule.values.includes(text)) {
        return { error: `${label} must be one of: ${rule.values.join(', ')}` };
      }
      return { value: text };
    }

    default:
      throw new Error(`Unknown schema type "${rule.type}"`);
  }
}

// Pure function, handy for unit tests. Returns { values, errors }.
function validateObject(schema, input) {
  const source = input || {};
  const values = {};
  const errors = {};

  for (const [field, rule] of Object.entries(schema)) {
    const label = rule.label || field;
    const raw = Object.hasOwn(source, field) ? source[field] : undefined;
    const result = checkField(rule, raw, label);
    if (result.error) {
      errors[field] = result.error;
    } else if (result.value !== undefined) {
      values[field] = result.value;
    }
  }
  return { values, errors };
}

function validate(schema) {
  return function validateMiddleware(req, res, next) {
    const { values, errors } = validateObject(schema, req.body);
    if (Object.keys(errors).length > 0) {
      next(new ValidationError('Please fix the highlighted fields', errors));
      return;
    }
    // req.body stays untouched (the form can be re-rendered with the raw input).
    req.validatedBody = values;
    next();
  };
}

// ONE schema for both create (POST /courses) and update (POST /courses/:id).
// The HTML form in views/courses/form.ejs mirrors these limits.
const courseSchema = {
  code: {
    type: 'string',
    label: 'Code',
    required: true,
    min: 5,
    max: 9,
    pattern: /^[A-Z]{2,5}\d{3,4}$/i,
    patternMessage: 'Code must be 2-5 letters followed by 3-4 digits (e.g. WT1208)',
  },
  title: { type: 'string', label: 'Title', required: true, min: 2, max: 200 },
  credits: { type: 'integer', label: 'Credits', required: true, min: 1, max: 10 },
  trimester: { type: 'integer', label: 'Trimester', required: true, min: 1, max: 12 },
  language: { type: 'enum', label: 'Language', required: true, values: ['en', 'ru', 'kz'] },
  capacity: { type: 'integer', label: 'Capacity', required: true, min: 1, max: 500 },
  description: { type: 'string', label: 'Description', required: false, max: 500 },
};

module.exports = { validate, validateObject, courseSchema };
