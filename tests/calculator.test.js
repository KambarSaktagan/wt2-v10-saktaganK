'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate } = require('../lib/calculator');

// Helper: build one input course.
function c(course, credits, percentage) {
  return { course, credits, percentage };
}

// Helper: GPA of a list of courses.
function gpaOf(list) {
  return calculate(list).gpa;
}

test('all 12 letters map to the right letter and points', () => {
  const table = [
    [97, 'A', 4.0],
    [92, 'A-', 3.67],
    [87, 'B+', 3.33],
    [82, 'B', 3.0],
    [77, 'B-', 2.67],
    [72, 'C+', 2.33],
    [67, 'C', 2.0],
    [62, 'C-', 1.67],
    [57, 'D+', 1.33],
    [52, 'D', 1.0],
    [40, 'FX', 0],
    [10, 'F', 0],
  ];
  for (const [percentage, letter, points] of table) {
    const course = calculate([c('X', 1, percentage)]).courses[0];
    assert.equal(course.letter, letter, `letter for ${percentage}`);
    assert.equal(course.points, points, `points for ${percentage}`);
  }
});

test('boundaries between letters', () => {
  const boundaries = [
    [100, 'A'], [95, 'A'], [94, 'A-'], [90, 'A-'], [89, 'B+'], [85, 'B+'],
    [84, 'B'], [80, 'B'], [79, 'B-'], [75, 'B-'], [74, 'C+'], [70, 'C+'],
    [69, 'C'], [65, 'C'], [64, 'C-'], [60, 'C-'], [59, 'D+'], [55, 'D+'],
    [54, 'D'], [50, 'D'], [49, 'FX'], [25, 'FX'], [24, 'F'], [0, 'F'],
  ];
  for (const [percentage, letter] of boundaries) {
    assert.equal(calculate([c('X', 1, percentage)]).courses[0].letter, letter, `percentage ${percentage}`);
  }
});

test('per-course grade categories', () => {
  const cases = [
    [96, 'excellent'], [91, 'excellent'],
    [86, 'good'], [81, 'good'], [76, 'good'],
    [71, 'satisfactory'], [66, 'satisfactory'], [61, 'satisfactory'],
    [56, 'pass'], [51, 'pass'],
    [30, 'fail'], [5, 'fail'],
  ];
  for (const [percentage, expected] of cases) {
    assert.equal(calculate([c('X', 1, percentage)]).courses[0].gradeCategory, expected);
  }
});

test('multi-course GPA 1: 3 cr A- + 4 cr B + 2 cr C', () => {
  // 3*367 + 4*300 + 2*200 = 1101 + 1200 + 400 = 2701; 9 credits
  // 2701 / 9 = 300.11 -> 300 -> 3.0
  const result = calculate([c('Math', 3, 92), c('Physics', 4, 81), c('Art', 2, 67)]);
  assert.equal(result.totalCredits, 9);
  assert.equal(result.gpa, 3.0);
  assert.deepEqual(result.courses.map((x) => x.letter), ['A-', 'B', 'C']);
  assert.deepEqual(result.courses.map((x) => x.points), [3.67, 3.0, 2.0]);
  assert.equal(result.category.label, 'Good');
});

test('multi-course GPA 2: 5 cr A + 3 cr B- + 2 cr D+ + 1 cr FX', () => {
  // 5*400 + 3*267 + 2*133 + 1*0 = 2000 + 801 + 266 + 0 = 3067; 11 credits
  // 3067 / 11 = 278.8 -> 279 -> 2.79
  const result = calculate([c('A', 5, 97), c('B', 3, 76), c('C', 2, 58), c('D', 1, 40)]);
  assert.equal(result.totalCredits, 11);
  assert.equal(result.gpa, 2.79);
  assert.deepEqual(result.courses.map((x) => x.letter), ['A', 'B-', 'D+', 'FX']);
  assert.deepEqual(result.courses.map((x) => x.points), [4.0, 2.67, 1.33, 0]);
  assert.equal(result.category.label, 'Satisfactory');
});

test('tie case: A (1 credit) + A- (1 credit) = 3.84, not 3.83', () => {
  // (400 + 367) / 2 = 383.5 -> Math.round -> 384 -> 3.84
  assert.equal(gpaOf([c('X', 1, 95), c('Y', 1, 90)]), 3.84);
});

test('no premature rounding of credits * points', () => {
  // Three 1-credit B+ courses: 3 * 333 = 999; 999 / 3 = 333 -> 3.33.
  // If each term 3.33 were rounded to 3 first, the GPA would wrongly be 3.00.
  assert.equal(gpaOf([c('X', 1, 87), c('Y', 1, 87), c('Z', 1, 87)]), 3.33);
});

test('overall category around 3.50', () => {
  // A + B: (400 + 300) / 2 = 350 -> 3.5 -> Excellent
  assert.equal(calculate([c('X', 1, 97), c('Y', 1, 82)]).category.label, 'Excellent');
  // 8 cr A- + 3 cr B: (2936 + 900) / 11 = 348.7 -> 349 -> 3.49 -> Good
  const below = calculate([c('X', 8, 92), c('Y', 3, 82)]);
  assert.equal(below.gpa, 3.49);
  assert.equal(below.category.label, 'Good');
});

test('overall category around 3.00', () => {
  // single B = 3.0 -> Good
  assert.equal(calculate([c('X', 3, 82)]).category.label, 'Good');
  // 22 cr B + 1 cr B-: (6600 + 267) / 23 = 298.57 -> 299 -> 2.99 -> Satisfactory
  const below = calculate([c('X', 10, 82), c('Y', 10, 82), c('Z', 2, 82), c('W', 1, 76)]);
  assert.equal(below.gpa, 2.99);
  assert.equal(below.category.label, 'Satisfactory');
});

test('overall category around 2.00', () => {
  // single C = 2.0 -> Satisfactory
  assert.equal(calculate([c('X', 3, 67)]).category.label, 'Satisfactory');
  // 22 cr C + 1 cr C-: (4400 + 167) / 23 = 198.57 -> 199 -> 1.99 -> At risk
  const below = calculate([c('X', 10, 67), c('Y', 10, 67), c('Z', 2, 67), c('W', 1, 62)]);
  assert.equal(below.gpa, 1.99);
  assert.equal(below.category.label, 'At risk');
});

test('category css classes and top/bottom values', () => {
  assert.deepEqual(calculate([c('X', 1, 100)]).category, { label: 'Excellent', cssClass: 'excellent' });
  assert.deepEqual(calculate([c('X', 1, 82)]).category, { label: 'Good', cssClass: 'good' });
  assert.deepEqual(calculate([c('X', 1, 67)]).category, { label: 'Satisfactory', cssClass: 'satisfactory' });
  assert.deepEqual(calculate([c('X', 1, 0)]).category, { label: 'At risk', cssClass: 'at-risk' });
  assert.equal(gpaOf([c('X', 1, 0)]), 0);
});

test('default course labels use the 1-based position', () => {
  const result = calculate([c('', 1, 90), c('Named', 1, 90), c('', 1, 90)]);
  assert.deepEqual(result.courses.map((x) => x.course), ['Course 1', 'Named', 'Course 3']);
});

test('single course', () => {
  const result = calculate([c('Only', 6, 88)]);
  assert.equal(result.totalCredits, 6);
  assert.equal(result.gpa, 3.33);
  assert.equal(result.courses.length, 1);
});

test('20 courses', () => {
  const list = [];
  for (let i = 0; i < 20; i++) {
    list.push(c(`C${i}`, 1, 80));
  }
  const result = calculate(list);
  assert.equal(result.courses.length, 20);
  assert.equal(result.totalCredits, 20);
  assert.equal(result.gpa, 3.0);
});
