'use strict';

// Pure module: no I/O, no console, no dates, no other project files.

// AITU scale, highest first. Points are stored as integer hundredths (367 = 3.67).
const SCALE = [
  { min: 95, letter: 'A', hundredths: 400 },
  { min: 90, letter: 'A-', hundredths: 367 },
  { min: 85, letter: 'B+', hundredths: 333 },
  { min: 80, letter: 'B', hundredths: 300 },
  { min: 75, letter: 'B-', hundredths: 267 },
  { min: 70, letter: 'C+', hundredths: 233 },
  { min: 65, letter: 'C', hundredths: 200 },
  { min: 60, letter: 'C-', hundredths: 167 },
  { min: 55, letter: 'D+', hundredths: 133 },
  { min: 50, letter: 'D', hundredths: 100 },
  { min: 25, letter: 'FX', hundredths: 0 },
  { min: 0, letter: 'F', hundredths: 0 },
];

// Letter -> per-course category text.
const GRADE_CATEGORIES = {
  A: 'excellent',
  'A-': 'excellent',
  'B+': 'good',
  B: 'good',
  'B-': 'good',
  'C+': 'satisfactory',
  C: 'satisfactory',
  'C-': 'satisfactory',
  'D+': 'pass',
  D: 'pass',
  FX: 'fail',
  F: 'fail',
};

// Overall categories, highest first (checked against the rounded GPA).
const CATEGORIES = [
  { min: 3.5, label: 'Excellent', cssClass: 'excellent' },
  { min: 3.0, label: 'Good', cssClass: 'good' },
  { min: 2.0, label: 'Satisfactory', cssClass: 'satisfactory' },
  { min: 0, label: 'At risk', cssClass: 'at-risk' },
];

function lookupGrade(percentage) {
  return SCALE.find((row) => percentage >= row.min);
}

function categoryFor(gpa) {
  return CATEGORIES.find((c) => gpa >= c.min);
}

function calculate(inputCourses) {
  let totalCredits = 0;
  let weightedSum = 0; // integer: credits * hundredths

  const courses = inputCourses.map((item, index) => {
    const grade = lookupGrade(item.percentage);
    totalCredits += item.credits;
    weightedSum += item.credits * grade.hundredths;
    return {
      course: item.course === '' || item.course === undefined ? `Course ${index + 1}` : item.course,
      credits: item.credits,
      percentage: item.percentage,
      letter: grade.letter,
      points: grade.hundredths / 100,
      gradeCategory: GRADE_CATEGORIES[grade.letter],
    };
  });

  // Round only once, at the end.
  const gpa = Math.round(weightedSum / totalCredits) / 100;
  const category = categoryFor(gpa);

  return {
    courses,
    totalCredits,
    gpa,
    category: { label: category.label, cssClass: category.cssClass },
  };
}

module.exports = { calculate };
