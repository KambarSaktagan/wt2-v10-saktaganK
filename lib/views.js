'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { escapeHtml } = require('./http-utils');

// Defined ONCE here and reused everywhere (footer, about page, seed record).
const STUDENT_NAME = 'Kambar Saktagan';
const STUDENT_ID = '253595';
const VARIANT = 'Variant 10';
const DOMAIN = 'University Course Platform';
const FOOTER_TEXT = `${STUDENT_NAME} | Student ID: ${STUDENT_ID} | ${VARIANT} — ${DOMAIN}`;

const TEMPLATE_FILE = path.join(__dirname, '..', 'public', 'index.html');
const MIN_ROWS = 3;

function renderFooter() {
  return `<footer class="site-footer"><p>${escapeHtml(FOOTER_TEXT)}</p></footer>`;
}

// Shell for every page except the form (the form uses public/index.html).
function renderPage(title, content) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <main>
${content}
  </main>
  ${renderFooter()}
</body>
</html>
`;
}

// ---------- form ----------

function renderField(i, name, labelText, value, error, attributes) {
  const id = `${name}-${i}`;
  const errorId = `error-${name}-${i}`;
  let described = '';
  let errorHtml = '';
  if (error) {
    described = ` aria-describedby="${errorId}" aria-invalid="true"`;
    errorHtml = `<p class="error" id="${errorId}">${escapeHtml(error)}</p>`;
  }
  return `<div class="field">
      <label for="${id}">${labelText}</label>
      <input id="${id}" name="${name}" value="${escapeHtml(value)}" ${attributes}${described}>
      ${errorHtml}
    </div>`;
}

function renderRow(i, row, errors) {
  // Only the first row is required; the server rejects half-filled extra rows.
  const required = i === 0 ? ' required' : '';
  return `<div class="course-row">
    <p class="row-title">Course ${i + 1}</p>
    ${renderField(i, 'course', 'Course name (optional)', row.course, errors[`courses[${i}].course`], 'type="text" maxlength="60"')}
    ${renderField(i, 'credits', 'Credits (1-10)', row.credits, errors[`courses[${i}].credits`], `type="number" min="1" max="10" step="1"${required}`)}
    ${renderField(i, 'percentage', 'Percentage (0-100)', row.percentage, errors[`courses[${i}].percentage`], `type="number" min="0" max="100" step="1"${required}`)}
  </div>`;
}

// One line per error for the summary at the top of the form.
function renderErrorSummary(errors) {
  const keys = Object.keys(errors);
  if (keys.length === 0) {
    return '';
  }
  const items = keys.map((key) => {
    const match = /^courses\[(\d+)\]\.(\w+)$/.exec(key);
    const prefix = match ? `Course ${Number(match[1]) + 1}: ` : '';
    return `<li>${escapeHtml(prefix + errors[key])}</li>`;
  });
  return `<div class="error-summary" role="alert">
    <p>Please fix the following:</p>
    <ul>${items.join('')}</ul>
  </div>`;
}

// rows: [{ course, credits, percentage }] as strings (typed values). errors: object from validate().
async function renderForm(rows = [], errors = {}) {
  const shown = rows.slice();
  while (shown.length < MIN_ROWS) {
    shown.push({ course: '', credits: '', percentage: '' });
  }
  const template = await fs.readFile(TEMPLATE_FILE, 'utf8');
  // Typed values go in LAST, so a value like "{{FOOTER}}" is never replaced again.
  return template
    .replace('{{FOOTER}}', () => renderFooter())
    .replace('{{ERRORS}}', () => renderErrorSummary(errors))
    .replace('{{ROWS}}', () => shown.map((row, i) => renderRow(i, row, errors)).join('\n  '));
}

// ---------- result ----------

function renderBadge(category) {
  return `<span class="badge ${escapeHtml(category.cssClass)}">${escapeHtml(category.label)}</span>`;
}

function renderHistory(records) {
  if (records.length === 0) {
    return '<p>No calculations yet.</p>';
  }
  const rows = records.map((record) => {
    const names = record.result.courses.map((c) => c.course).join(', ');
    return `<tr>
        <td>${escapeHtml(record.createdAt)}</td>
        <td>${escapeHtml(names)}</td>
        <td>${escapeHtml(record.result.totalCredits)}</td>
        <td>${escapeHtml(record.result.gpa.toFixed(2))}</td>
        <td>${renderBadge(record.result.category)}</td>
      </tr>`;
  });
  return `<div class="table-wrap">
    <table>
      <thead><tr><th>Date</th><th>Courses</th><th>Credits</th><th>GPA</th><th>Standing</th></tr></thead>
      <tbody>
      ${rows.join('\n      ')}
      </tbody>
    </table>
  </div>`;
}

function renderResult(result, recentHistory) {
  const rows = result.courses.map((c) => `<tr>
        <td>${escapeHtml(c.course)}</td>
        <td>${escapeHtml(c.credits)}</td>
        <td>${escapeHtml(c.percentage)}</td>
        <td>${escapeHtml(c.letter)}</td>
        <td>${escapeHtml(c.points.toFixed(2))}</td>
        <td>${escapeHtml(c.gradeCategory)}</td>
      </tr>`);
  const content = `    <h1>GPA result</h1>
    <div class="table-wrap">
      <table>
        <thead><tr><th>Course</th><th>Credits</th><th>Percentage</th><th>Letter</th><th>Points</th><th>Category</th></tr></thead>
        <tbody>
      ${rows.join('\n      ')}
        </tbody>
      </table>
    </div>
    <p>Total credits: <strong>${escapeHtml(result.totalCredits)}</strong></p>
    <p>GPA: <strong class="gpa">${escapeHtml(result.gpa.toFixed(2))}</strong> ${renderBadge(result.category)}</p>
    <p><a href="/">Calculate again</a></p>
    <h2>Last 10 calculations</h2>
    ${renderHistory(recentHistory)}`;
  return renderPage('GPA result', content);
}

// ---------- other pages ----------

function renderAbout() {
  const content = `    <h1>About</h1>
    <dl>
      <dt>Name</dt><dd>${escapeHtml(STUDENT_NAME)}</dd>
      <dt>Student ID</dt><dd>${escapeHtml(STUDENT_ID)}</dd>
      <dt>Variant</dt><dd>${escapeHtml(VARIANT)}</dd>
      <dt>Domain</dt><dd>${escapeHtml(DOMAIN)}</dd>
    </dl>
    <p>This is Assignment 1 for Web Technologies 2 (Back End): a GPA calculator for a university course platform, built with plain Node.js and no packages. Students enter courses with credits and percentages, and the server converts them to AITU letter grades and a credit-weighted GPA.</p>
    <p>Every calculation is saved to a JSON history file and is also available through a small JSON and CSV API.</p>
    <p><a href="/">Back to the calculator</a></p>`;
  return renderPage('About', content);
}

function renderErrorPage(status, title, message) {
  const content = `    <h1>${escapeHtml(status)} ${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
    <p><a href="/">Back to the calculator</a></p>`;
  return renderPage(`${status} ${title}`, content);
}

module.exports = {
  STUDENT_NAME,
  STUDENT_ID,
  VARIANT,
  DOMAIN,
  FOOTER_TEXT,
  renderForm,
  renderResult,
  renderAbout,
  renderErrorPage,
};
