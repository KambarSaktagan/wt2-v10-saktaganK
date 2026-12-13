'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validate } = require('../lib/validate');

test('valid input is parsed to numbers', () => {
  const r = validate(['Math', ''], ['3', '4'], ['90', '75']);
  assert.equal(r.ok, true);
  assert.deepEqual(r.errors, {});
  assert.deepEqual(r.values.courses, [
    { course: 'Math', credits: 3, percentage: 90 },
    { course: '', credits: 4, percentage: 75 },
  ]);
});

test('values are trimmed', () => {
  const r = validate(['  Math  '], [' 3 '], [' 90 ']);
  assert.equal(r.ok, true);
  assert.deepEqual(r.values.courses, [{ course: 'Math', credits: 3, percentage: 90 }]);
});

test('course list may be shorter than the others', () => {
  const r = validate([], ['3'], ['90']);
  assert.equal(r.ok, true);
  assert.equal(r.values.courses[0].course, '');
});

test('empty credits', () => {
  const r = validate(['Math'], [''], ['90']);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors), ['courses[0].credits']);
  assert.equal(r.errors['courses[0].credits'], 'Credits must be a whole number from 1 to 10');
});

test('missing percentage (shorter list)', () => {
  const r = validate(['Math'], ['3'], []);
  assert.equal(r.ok, false);
  assert.ok(r.errors.courses);
  assert.ok(r.errors['courses[0].percentage']);
});

test('mismatched lengths', () => {
  const r = validate(['A', 'B'], ['3', '4'], ['90']);
  assert.equal(r.ok, false);
  assert.ok(r.errors.courses);
  assert.ok(r.errors['courses[1].percentage']);
});

test('more course names than credits is an error', () => {
  const r = validate(['A', 'B'], ['3'], ['90']);
  assert.equal(r.ok, false);
  assert.ok(r.errors.courses);
});

test('decimals and other bad number formats are rejected', () => {
  for (const bad of ['5.5', 'abc', '1e1', '-3', '+3', 'Infinity', 'NaN', ' ', '0x5']) {
    const r = validate(['X'], [bad], ['50']);
    assert.equal(r.ok, false, `credits "${bad}"`);
    assert.ok(r.errors['courses[0].credits'], `credits "${bad}"`);
  }
  const r = validate(['X'], ['3'], ['90.5']);
  assert.ok(r.errors['courses[0].percentage']);
});

test('out-of-range numbers', () => {
  assert.ok(validate(['X'], ['0'], ['50']).errors['courses[0].credits']);
  assert.ok(validate(['X'], ['11'], ['50']).errors['courses[0].credits']);
  assert.ok(validate(['X'], ['3'], ['101']).errors['courses[0].percentage']);
  assert.equal(validate(['X'], ['1'], ['0']).ok, true);
  assert.equal(validate(['X'], ['10'], ['100']).ok, true);
});

test('more than 20 rows', () => {
  const twentyOne = Array(21).fill('3');
  const r = validate([], twentyOne, Array(21).fill('90'));
  assert.equal(r.ok, false);
  assert.equal(r.errors.courses, 'Enter at most 20 courses');
  assert.equal(validate([], Array(20).fill('3'), Array(20).fill('90')).ok, true);
});

test('blank rows are skipped and zero rows is an error', () => {
  const r = validate(['', 'Math', ''], ['', '3', ''], ['', '90', '']);
  assert.equal(r.ok, true);
  assert.deepEqual(r.values.courses, [{ course: 'Math', credits: 3, percentage: 90 }]);

  const none = validate(['', '', ''], ['', '', ''], ['', '', '']);
  assert.equal(none.ok, false);
  assert.equal(none.errors.courses, 'Enter at least one course');
  assert.equal(none.values.courses.length, 3);
});

test('partially filled row is an error on the empty fields, with original index', () => {
  const r = validate(['', 'Math'], ['', '3'], ['', '']);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors), ['courses[1].percentage']);
});

test('61-character course name', () => {
  const r = validate(['a'.repeat(61)], ['3'], ['90']);
  assert.equal(r.ok, false);
  assert.ok(r.errors['courses[0].course']);
  assert.equal(validate(['a'.repeat(60)], ['3'], ['90']).ok, true);
});

test('invalid result keeps raw trimmed rows, blank rows included', () => {
  const r = validate(['', ' X '], ['', 'abc'], ['', '50']);
  assert.equal(r.ok, false);
  assert.deepEqual(r.values.courses, [
    { course: '', credits: '', percentage: '' },
    { course: 'X', credits: 'abc', percentage: '50' },
  ]);
});

test('all errors at once', () => {
  const r = validate(['a'.repeat(61), 'B', 'C'], ['x', '5', ''], ['101', '', '50']);
  assert.equal(r.ok, false);
  assert.deepEqual(Object.keys(r.errors).sort(), [
    'courses[0].course',
    'courses[0].credits',
    'courses[0].percentage',
    'courses[1].percentage',
    'courses[2].credits',
  ]);
});
