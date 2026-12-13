# wt2-v10-saktaganK

Assignment 1 for **Web Technologies 2 (Back End), WT (B) 1208** — Server-Side Programming Fundamentals with Node.js.

- **Variant 10 — University Course Platform**
- Author: Kambar Saktagan, Student ID 253595
- Calculator: GPA on the AITU scale. Built with Node.js built-in modules only (no npm packages).

## Prerequisites

Node.js current LTS: 26.x or newer (developed on v26.15.0).

## Run

```
npm install
npm test
npm start
npm run dev
```

- `npm install` creates `node_modules` (there are no dependencies, so it only checks `package.json`).
- `npm test` runs the unit tests (`node --test`).
- `npm start` starts the server on http://localhost:3000.
- `npm run dev` does the same and restarts on file changes.

## Environment variables

There is no dotenv, so set variables per command. PowerShell example:

```
$env:PORT=4000; npm start
$env:HISTORY_FILE="C:\temp\history.json"; npm start
```

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | Port the server listens on |
| `HISTORY_FILE` | `data/history.json` (inside the project) | Path of the JSON history file |

## Endpoints

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` | none | 200 HTML form (3 rows) | 500 |
| GET | `/style.css` | none | 200 `text/css` | 500 |
| GET | `/about` | none | 200 HTML about page | 500 |
| POST | `/calculate` | urlencoded body: repeated `course`, `credits`, `percentage` (max 10 KB) | 200 HTML result + last 10 history records | 400 HTML form with all errors and typed values; 413 body too large; 500 |
| GET | `/api/calculate` | query: repeated `course`, `credits`, `percentage` | 200 JSON `{ input, result, calculatedAt }` (saved to history) | 400 `{ error: "ValidationError", details }`; 500 |
| GET | `/api/history` | optional `?limit=` whole number 1-100 (default 20) | 200 JSON array, newest first | 400 `ValidationError`; 500 |
| DELETE | `/api/history` | none | 204, empty body (also repairs a corrupted file) | 500 |
| GET | `/api/history.csv` | none | 200 `text/csv` attachment `history.csv` | 500 |
| any other | known path | | | 405 + `Allow` header |
| any | unknown path | | | 404 (JSON under `/api/`, HTML elsewhere) |

Validation rules: credits are a whole number 1-10, percentage a whole number 0-100, the course name is optional (max 60 characters), 1-20 non-blank rows. Fully blank rows are ignored. Error JSON shapes: `ValidationError`, `NotFound`, `MethodNotAllowed`, `PayloadTooLarge`, `InternalServerError`.

## AITU grade scale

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

GPA = sum(credits × points) / total credits, rounded to 2 decimals.

## Overall category (from the rounded GPA)

| GPA | Category | Colour |
|---|---|---|
| 3.50 and above | Excellent | green |
| 3.00 - 3.49 | Good | teal |
| 2.00 - 2.99 | Satisfactory | amber |
| below 2.00 | At risk | red |

## Screenshots

![GPA Calculator Form](screenshots/form.png)
![GPA Calculation Result](screenshots/result.png)
![Server-side 400 Validation Error](screenshots/error-400.png)
![Postman GET /api/calculate Response](screenshots/postman-api-calculate.png)

## Decisions

The project uses CommonJS (`require` / `module.exports`) and only Node built-in modules. Percentages are whole numbers, so there is no gap between 94 and 95 and every value falls in exactly one grade band. Repeated form and query parameters (`course`, `credits`, `percentage`) are read with `getAll`. Grade points are kept as integer hundredths so the weighted sum is exact and rounding happens once at the end (A + A- gives 3.84, which `toFixed` would get wrong). One promise queue serializes every history operation, and a `Map` route table with a central dispatcher gives uniform 404 and 405 handling.
