# AI Usage

This file is the honest record of how AI tools were used for Assignment 1 (Web Technologies 2, Variant 10 — University Course Platform).

## Tools used

- **Google Antigravity** (model: Claude Sonnet 5.5 Medium) scaffolded and implemented the Assignment 1 code, views, stylesheet, and unit tests from a specification prompt.
- **Gemini** drafted the initial version of that specification prompt and answered questions about the assignment requirements, screenshots, and submission workflow.
- **Claude** reviewed the specification prompt against the course documents and revised it to tighten edge cases (rounding, body-size handling, validation rules, and security checks).

## What I personally reviewed, tested, and verified

- Set up the repository workflow on branch `a1` inside `wt2-v10-saktaganK`, confirmed Node.js runs locally, and verified the folder structure matches the assignment specification.
- Ran the server locally (`npm start` at `http://localhost:3000`) and tested the main flows by hand in Brave:
  - `GET /` form page rendering, labels, and footer with my name, student ID (`253595`), and variant.
  - `POST /calculate` with valid courses (`Calculus 1`, `Linear Algebra`, `Foreign Language 2`), verifying the per-course letter grades, points, overall GPA (`3.67`), standing badge, and recent history table.
  - `POST /calculate` with invalid/incomplete row data (leaving Course 2 credits and percentage blank) to verify the server-side `400` HTML error summary, inline field errors, and preserved input values.
  - `GET /api/history` in the browser to confirm JSON output and the seed record in `data/history.json`.
- Tested `GET /api/calculate` in Postman with repeated query parameters (`course`, `credits`, `percentage` for `WT2` and `DSA`) and verified the `200 OK` JSON response.
- Captured all four required screenshots (`form.png`, `result.png`, `error-400.png`, `postman-api-calculate.png`), placed them in `screenshots/`, and embedded them cleanly in `README.md`.
- Checked that `node_modules/` is excluded via `.gitignore` and that `data/history.json` holds valid records before committing.

## Assignment 2 — Web Application Architecture with Express

### Tools used

- **Google Antigravity** (model: Claude Opus 5.5 Medium) generated most of the A2 code from my specification prompt: `app.js`/`server.js` split, routes, controllers, `courses.service.js` (search/filter/sort/pagination and the unique course code rule), `courses.repository.js` with the write queue, the custom middlewares (`logger`, `validate(schema)` + `courseSchema`, `load-item`, `not-found`, `error-handler`), the EJS views and partials, the updated stylesheet, `public/js/main.js`, the seed data in `data/courses.json`, `tests/a2.test.js` and the README/AI usage updates.
- It also ran `npm test` and a temporary smoke test against `node server.js` to check status codes, the 400/409 form flows, 404 pages and XSS escaping.

### What I still have to review and verify myself

- Read every layer (routes, controllers, services, models, middlewares) so I can explain the request flow and the middleware order in the defense.
- Check by hand in the browser: list filters and pagination, create/edit/delete with the confirm dialog, 400 and 409 form errors, the 404 page, and a course titled `<script>alert(1)</script>` rendering as text with no alert.
- Capture the five A2 screenshots listed in `README.md`.
