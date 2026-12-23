# wt2-v10-saktaganK

**Web Technologies 2 (Back End), WT (B) 1208**

- **Variant 10 — University Course Platform**
- Author: Kambar Saktagan, Student ID 253595
- Assignment 1: GPA calculator on the AITU scale (plain Node.js) — still available at `/calculator`.
- Assignment 2: Web Application Architecture with Express — an Express 5 + EJS app for managing university **courses**, with a layered structure (routes → controllers → services → repository).

## Prerequisites

Node.js current LTS: 26.x or newer (developed on v26.15.0).

## Install, run, test

```
npm install
npm test
npm start
npm run dev
```

- `npm install` installs the dependencies.
- `npm test` runs all unit and API tests (`node --test`).
- `npm start` starts the server on http://localhost:3000.
- `npm run dev` does the same and restarts on file changes (`node --watch`).

### Dependencies

| Package | Kind | Why |
|---|---|---|
| `express` 5.x | runtime | routing, middleware, static files |
| `ejs` | runtime | server-side views |
| `supertest` | **dev only** | HTTP tests in `tests/a2.test.js`; it is **not** a runtime dependency and is not needed to run the app |

No other packages are used (no dotenv, no third-party logger, no validation library).

## Environment variables

There is no dotenv, so set variables per command. PowerShell example:

```
$env:PORT=4000; npm start
$env:COURSES_DATA_FILE="C:\temp\courses.json"; npm start
```

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `COURSES_DATA_FILE` | `data/courses.json` | Path of the courses JSON file (tests point it at a temporary copy) |
| `HISTORY_FILE` | `data/history.json` | Path of the GPA calculator history file |

## Project structure

```
app.js                 creates and configures the Express app (no listen)
server.js              imports app.js and calls app.listen(PORT)
routes/                URL -> middleware -> controller (no business logic, no fs)
controllers/           req/res handling; render (HTML) or json (API)
services/              business rules: search/filter/sort/pagination, unique course code
models/                courses.repository.js: fs/promises + write queue for data/courses.json
middlewares/           logger, validate(schema) + courseSchema, load-item, not-found, error-handler
views/                 EJS pages + partials (header, footer)
public/                css/style.css, js/main.js (confirm before delete, calculator rows)
lib/                   A1 calculator, validate, storage (unchanged) + errors, profile helpers
data/                  courses.json (10 seed courses), history.json (A1 history)
tests/                 A1 unit tests + a2.test.js (Supertest)
```

Middleware order in `app.js`: `urlencoded` → `json` → `static` → `logger` → routes (`/`, `/courses`, `/calculator`, `/api`) → `notFound` → `errorHandler(err, req, res, next)`.

## The resource: Course

| Field | Rules |
|---|---|
| `id` | UUID (`crypto.randomUUID()`) |
| `code` | required, 5-9 chars, `/^[A-Z]{2,5}\d{3,4}$/i` (e.g. `WT1208`), saved in upper case, **unique** |
| `title` | required, 2-200 chars |
| `credits` | required integer 1-10 |
| `trimester` | required integer 1-12 |
| `language` | required, one of `en`, `ru`, `kz` |
| `capacity` | required integer 1-500 |
| `description` | optional, max 500 chars |
| `createdAt`, `updatedAt` | ISO 8601 timestamps |

The same `courseSchema` (in `middlewares/validate.js`) is used for create and update; the HTML form uses matching `required`, `min`, `max`, `minlength`, `maxlength`, `pattern` and `step` attributes.

### Business rule: unique course code

A course code must be unique, case-insensitively (`wt1208` clashes with `WT1208`). On update the course's own id is skipped. The service throws a `ConflictError` (no HTTP code in the service); the check runs inside the repository write queue, so two parallel requests cannot both pass it. `error-handler.js` maps it to **409 Conflict**: the form is shown again with the message and the typed values (JSON 409 under `/api`).

## HTML pages

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/` | 200 home page | 500 |
| GET | `/about` | 200 about page | 500 |
| GET | `/courses` | 200 list. Query: `q`, `language=en\|ru\|kz`, `sort=code\|title\|credits\|trimester\|capacity\|createdAt`, `order=asc\|desc`, `page` (default 1), `limit` (default 6, max 50) | 400 page for invalid query values |
| GET | `/courses/new` | 200 empty form | |
| POST | `/courses` | 303 → `/courses/:id?msg=created` | 400 form with all errors + typed values; 409 duplicate code |
| GET | `/courses/:id` | 200 details (banner for `?msg=created\|updated`) | 404 |
| GET | `/courses/:id/edit` | 200 filled form | 404 |
| POST | `/courses/:id` | 303 → `/courses/:id?msg=updated` | 400 / 409 form; 404 |
| POST | `/courses/:id/delete` | 303 → `/courses?msg=deleted` (browser `confirm()` first) | 404 |
| GET | `/calculator` | 200 A1 GPA form + recent calculations (also calculates when the query has `course`/`credits`/`percentage`) | 400 form with errors + typed values |
| POST | `/calculator` | 200 result + recent calculations | 400 form with errors + typed values |
| any | unknown path | | 404 HTML page |

`?msg=` is only mapped through a fixed allowlist (`created`, `updated`, `deleted`); any other value is ignored.

## JSON API (read-only)

| Method | Path | Success | Errors |
|---|---|---|---|
| GET | `/api/courses` | 200 plain JSON **array**. Same `q`, `language`, `sort`, `order` as the list page; `page`/`limit` slice only when given | 400 `{ error: "ValidationError", message, details }` |
| GET | `/api/courses/:id` | 200 JSON object | 404 `{ error: "NotFound", message }` |
| GET | `/api/calculate` | 200 `{ input, result, calculatedAt }` (A1 shape, saved to history). Query: repeated `course`, `credits`, `percentage` | 400 `{ error: "ValidationError", details }` |
| any | unknown `/api/...` | | 404 `{ error: "NotFound", message }` |

Server errors return 500 with a generic message; the stack trace is only logged on the server console.

## A1 GPA calculator

Validation rules: credits are a whole number 1-10, percentage a whole number 0-100, the course name is optional (max 60 characters), 1-20 non-blank rows. Fully blank rows are ignored. `lib/calculator.js`, `lib/validate.js` and `lib/storage.js` are reused unchanged.

| Percentage | Letter | Points |
|---|---|---|
| 95-100 | A | 4.0 |
| 90-94 | A- | 3.67 |
| 85-89 | B+ | 3.33 |
| 80-84 | B | 3.0 |
| 75-79 | B- | 2.67 |
| 70-74 | C+ | 2.33 |
| 65-69 | C | 2.0 |
| 60-64 | C- | 1.67 |
| 55-59 | D+ | 1.33 |
| 50-54 | D | 1.0 |
| 25-49 | FX | 0 |
| 0-24 | F | 0 |

GPA = sum(credits × points) / total credits, rounded to 2 decimals. Overall category: 3.50+ Excellent, 3.00-3.49 Good, 2.00-2.99 Satisfactory, below 2.00 At risk.

In A2 the old A1 routes moved: the form is now `GET/POST /calculator` (was `GET /` and `POST /calculate`). The A1 history endpoints (`/api/history`, `/api/history.csv`) were not carried over; recent calculations are shown on the calculator page.

## Decisions

The app follows MVC with an extra service and repository layer: routes only wire URLs, controllers deal with HTTP, the service owns rules such as the unique code, and only the repository touches the file system. `app.js` builds the Express 5 app and `server.js` only listens, so Supertest can import the app without opening a port; Express 5 forwards rejected promises from async handlers, so there are no `try/catch` blocks just to call `next(err)`. One `validate(schema)` factory and one `courseSchema` serve both create and update, collect all errors at once, and never turn an empty string into `0`. HTML pages and the JSON API share the same controller and service, so they always agree. `supertest` is a dev dependency only.

## Bonus

- **Pagination** on `/courses` (`page`, `limit`; default 6 per page). Previous/Next links keep every active filter. The 10 seed courses give two pages straight away.
- **Automated tests** in `tests/a2.test.js` (`node:test` + `supertest`): JSON endpoints, query validation, 404s, the 409 rule, XSS escaping and `validate(schema)` unit tests. They use a temporary copy of the data, so `data/courses.json` is never changed.

## Screenshots

A1:

![GPA Calculator Form](screenshots/form.png)
![GPA Calculation Result](screenshots/result.png)
![Server-side 400 Validation Error](screenshots/error-400.png)
![Postman GET /api/calculate Response](screenshots/postman-api-calculate.png)

A2 (to be captured):

- `screenshots/a2-list-filters.png` — list page with active search/filter/sort
- `screenshots/a2-form-errors.png` — create/edit form showing 400/409 errors and preserved values
- `screenshots/a2-details.png` — course details page with success banner
- `screenshots/a2-404.png` — 404 error page
- `screenshots/a2-xss-test.png` — course titled `<script>alert(1)</script>` rendered safely with no alert
