'use strict';

const MAX_ROWS = 20;
const MAX_COURSE_LENGTH = 60;

// Take the i-th item of a list as a trimmed string ("" if missing).
function cell(list, i) {
  return i < list.length ? String(list[i]).trim() : '';
}

// Inputs: three arrays of strings (from URLSearchParams.getAll).
// Returns { ok, values: { courses }, errors }.
function validate(courseList, creditsList, percentageList) {
  const errors = {};
  const rowCount = Math.max(courseList.length, creditsList.length, percentageList.length);

  // 1. Trim every submitted row.
  const rawRows = [];
  for (let i = 0; i < rowCount; i++) {
    rawRows.push({
      course: cell(courseList, i),
      credits: cell(creditsList, i),
      percentage: cell(percentageList, i),
    });
  }

  // 2. List-level checks.
  if (creditsList.length !== percentageList.length) {
    errors.courses = 'Credits and percentage must be submitted for every course';
  } else if (courseList.length > creditsList.length) {
    errors.courses = 'There are more course names than credit/percentage values';
  }

  // 3. Row-level checks. Blank rows are skipped.
  const parsed = [];
  let filledRows = 0;
  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (row.course === '' && row.credits === '' && row.percentage === '') {
      continue;
    }
    filledRows++;

    let rowOk = true;

    if (row.course.length > MAX_COURSE_LENGTH) {
      errors[`courses[${i}].course`] = `Course name must be at most ${MAX_COURSE_LENGTH} characters`;
      rowOk = false;
    }

    const credits = Number(row.credits);
    if (!/^\d+$/.test(row.credits) || credits < 1 || credits > 10) {
      errors[`courses[${i}].credits`] = 'Credits must be a whole number from 1 to 10';
      rowOk = false;
    }

    const percentage = Number(row.percentage);
    if (!/^\d+$/.test(row.percentage) || percentage < 0 || percentage > 100) {
      errors[`courses[${i}].percentage`] = 'Percentage must be a whole number from 0 to 100';
      rowOk = false;
    }

    if (rowOk) {
      parsed.push({ course: row.course, credits, percentage });
    }
  }

  if (filledRows === 0) {
    errors.courses = 'Enter at least one course';
  } else if (filledRows > MAX_ROWS) {
    errors.courses = `Enter at most ${MAX_ROWS} courses`;
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, values: { courses: rawRows }, errors };
  }
  return { ok: true, values: { courses: parsed }, errors: {} };
}

module.exports = { validate };
