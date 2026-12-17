# JobTrail – Job Application Tracker (MERN)

JobTrail helps job seekers keep track of the jobs they are applying for. People applying to many internships and jobs often lose track of where they applied, which stage each application is at and when to follow up, and end up using spreadsheets or sticky notes. JobTrail keeps it all in one place, with a status pipeline, search, and follow-up reminders.

![Dashboard](docs/screenshots/dashboard.png)

---

## Features

**Accounts**
- Sign up and log in with email and password (passwords hashed with bcrypt, sessions via JWT).
- Each user sees only their own data. Other users' records return 404.
- The session survives a page reload. An expired token logs you out. If the API is unreachable you get a "Try again" prompt and stay signed in.

**Applications**
- Create, view, edit and delete job applications: company, role, status, location, job URL, salary, applied date, follow-up date, notes.
- Status pipeline: Wishlist → Applied → Interviewing → Offer / Rejected / Withdrawn.
- Change the status straight from the list. Moving to **Applied** fills in today's date if none is set.
- Dashboard counts per status. Click a count to filter by that status.
- Search by company, role or location (debounced, case-insensitive).
- Sort by recently updated, recently added, company, or follow-up date. Results are paginated.
- Follow-up reminders: open applications with a follow-up date today or earlier are highlighted, and the dashboard shows how many are due.
- Filters live in the URL, so they survive a refresh and work with the browser's Back button.

**Quality**
- Validation on both sides: instant field errors in the browser, and Zod schemas on the API, which is the source of truth.
- Consistent JSON error format, with field-level messages shown next to the matching inputs.
- Loading, empty, "no results" and error states throughout. Responsive layout for mobile.

## Technologies used

| Layer | Tech |
|---|---|
| Frontend | React 19, React Router 7, Vite, plain CSS |
| Backend | Node.js (≥ 20), Express 5 |
| Database | MongoDB with Mongoose 9 |
| Validation | Zod (server), small mirrored validators (client) |
| Auth & security | JSON Web Tokens, bcryptjs, Helmet, CORS, express-rate-limit |
| Testing | Node's built-in test runner + Supertest + mongodb-memory-server (API); Vitest + React Testing Library (UI) |
| Tooling | oxlint, nodemon, concurrently |

## Architecture

```
┌──────────────────────────┐   fetch /api/*   ┌───────────────────────────────────────────┐   Mongoose   ┌──────────┐
│ React (Vite, port 5173)  │ ───────────────▶ │ Express API (port 5050)                    │ ───────────▶ │ MongoDB  │
│ pages → components       │  JSON + Bearer   │ routes → validate → auth → controller      │              │ users    │
│ api/ (fetch wrapper)     │ ◀─────────────── │        ↘ errors → errorHandler (one place) │ ◀─────────── │ apps     │
│ context/AuthContext      │                  │ models (schemas, indexes, hashing)         │              └──────────┘
└──────────────────────────┘                  └───────────────────────────────────────────┘
```

During development, Vite proxies `/api` to the Express server, so the browser sees one origin.

```
MERN-Proj/
├── server/
│   ├── src/
│   │   ├── app.js                 # builds the Express app (used by server.js and the tests)
│   │   ├── server.js              # connects to MongoDB, starts listening, shuts down cleanly
│   │   ├── config/                # env loading/validation, DB connection
│   │   ├── models/                # User (password hashing), Application (schema + index)
│   │   ├── validators/            # Zod schemas for bodies, query strings and URL params
│   │   ├── middleware/            # validate(), requireAuth, notFound, errorHandler
│   │   ├── controllers/           # request handlers: business logic only
│   │   ├── routes/                # URL → middleware → controller wiring
│   │   └── utils/ApiError.js      # error type that carries an HTTP status
│   ├── scripts/                   # seed.js (demo data), dev-memory.js (run without MongoDB)
│   └── tests/                     # API integration tests
├── client/
│   └── src/
│       ├── api/                   # fetch wrapper + one module per resource
│       ├── context/AuthContext.jsx
│       ├── components/            # Layout, ProtectedRoute, ApplicationForm, ApplicationRow, StatsBar, …
│       ├── pages/                 # AuthPage, DashboardPage, New/EditApplicationPage, NotFoundPage
│       ├── hooks/useDebounce.js
│       └── utils/                 # formatting and validation helpers
└── docs/                          # screenshots, code walkthrough
```

For a file-by-file explanation of how a request flows through the code, see [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md).

### Data model

**User**: `name`, `email` (unique, lowercased), `password` (bcrypt hash, never returned by the API), timestamps.

**Application**: `user` (ref → User), `company`*, `role`*, `status` (enum, default `wishlist`), `location`, `jobUrl` (http/https only), `salary`, `appliedDate`, `followUpDate`, `notes` (≤ 2000 chars), timestamps.
Compound index `{ user, status, updatedAt }`, matching the dashboard's main query.

### REST API

All `/api/applications` routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/api/health` | API and DB status | 200 |
| POST | `/api/auth/register` | Create an account → `{ token, user }` | 201 |
| POST | `/api/auth/login` | Log in → `{ token, user }` | 200 |
| GET | `/api/auth/me` | Current user | 200 |
| GET | `/api/applications` | List. Query: `status`, `search`, `sort` (`updated`\|`created`\|`company`\|`followUp`), `page`, `limit` (≤ 100) | 200 |
| GET | `/api/applications/stats` | `{ total, byStatus, followUpsDue }` | 200 |
| POST | `/api/applications` | Create | 201 + `Location` header |
| GET | `/api/applications/:id` | Read one | 200 |
| PATCH | `/api/applications/:id` | Partial update | 200 |
| DELETE | `/api/applications/:id` | Delete | 204 |

Errors always look like this:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "company", "message": "Company is required" }] } }
```

| Status | When |
|---|---|
| 400 | Validation failure, malformed JSON, malformed id |
| 401 | Missing, invalid or expired token; wrong email/password (same message for both, so emails can't be probed) |
| 404 | Unknown route, or an application that doesn't exist **or belongs to another user** |
| 409 | Email already registered |
| 429 | Too many login/register attempts (20 per 15 minutes per IP) |
| 500 | Unexpected error (logged on the server; generic message to the client) |

## Setup and installation

**Prerequisites:** Node.js 20 or later and npm. MongoDB is optional for a quick try-out (see option A).

```bash
git clone https://github.com/Money043/MERN-JobTrail.git jobtrail
```

```bash
cd jobtrail
```

```bash
npm run install:all
```

### Option A: run without installing MongoDB (quickest)

```bash
npm run dev:memory
```

This starts the API with a temporary in-memory MongoDB (downloaded automatically by `mongodb-memory-server` on first run) and the React app. A demo account is created for you:

- **Email:** `demo@jobtrail.test`
- **Password:** `Demo1234`

Open http://localhost:5173. Data is lost when you stop the process.

### Option B: run with a real MongoDB (local or Atlas)

1. Create the server's environment file:

   ```bash
   cp server/.env.example server/.env
   ```

2. Edit `server/.env`. Set `MONGODB_URI` (for example `mongodb://127.0.0.1:27017/jobtrail` or your Atlas connection string) and a long random `JWT_SECRET`.
3. Optionally load the demo account and sample data:

   ```bash
   npm run seed --prefix server
   ```

4. Start both servers:

   ```bash
   npm run dev
   ```

Frontend: http://localhost:5173 · API: http://localhost:5050

> The API uses port **5050** because macOS uses port 5000 for AirPlay Receiver.

### Environment variables (`server/.env`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `MONGODB_URI` | yes | – | MongoDB connection string |
| `JWT_SECRET` | yes | – | Secret used to sign tokens |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime |
| `PORT` | no | `5050` | API port |
| `CLIENT_ORIGIN` | no | `http://localhost:5173` | Allowed CORS origin |

The server refuses to start if a required variable is missing.

## Running the tests

```bash
npm test
```

This runs both suites:

- **API (27 tests):** `server/tests/`. Real HTTP requests through Supertest against a fresh in-memory MongoDB. They cover register/login/me, password hashing, duplicate emails, validation messages, malformed JSON, unknown routes, CRUD, the database state after each write, filtering, regex-safe search, pagination, sorting, stats, follow-ups due, and **isolation between users** (user B gets 404 on user A's records, and nothing is changed).
- **UI (24 tests):** `client/src/**/*.test.*`. Form validation, submitting values, showing server-side field errors, pre-filling the edit form, date helpers, the `ConfirmDialog` component, and the dashboard's delete flow (Cancel never calls the API; Delete removes the row and reloads).

Other checks:

```bash
npm run lint --prefix client
```

```bash
npm run build
```

### Manual test pass

Checked in the browser against the running app:

| Workflow | Result |
|---|---|
| Sign up with a short password → field error; valid details → dashboard | ✅ |
| Log in with a wrong password → "Invalid email or password"; correct → dashboard | ✅ |
| Search `intern (node` (contains a regex character) → matching result, no error | ✅ |
| Click a status count → list filtered, URL updated; click All → cleared | ✅ |
| Change status from the list (Wishlist → Applied) → counts update, applied date set | ✅ |
| Add with empty company/role and URL `javascript:alert(1)` → three field errors, nothing saved | ✅ |
| Add a valid application → appears at the top of the list | ✅ |
| Edit status and notes → saved (checked through the API) | ✅ |
| Delete → removed, counts update | ✅ |
| Open `/applications/<id that doesn't exist>/edit` → "This application does not exist." | ✅ |
| Unknown page → "Page not found" | ✅ |
| Stop the API and reload → "server unavailable" with Try again, still signed in | ✅ |
| Invalid token in storage → signed out and sent to login | ✅ |
| Open `/applications/new` signed out → log in → lands on `/applications/new` | ✅ |
| Mobile width (375px) → layout stacks, no overflow | ✅ |

### Bugs found and fixed during testing

1. **Signed out whenever the API was down.** Session restore cleared the token on *any* failed `/auth/me` call, so a server restart logged everyone out. Now only a 401 clears the token; other failures show a retry.
2. **Wrong server on the dev port.** The dev launcher sets `PORT` for the frontend, the API picked it up too, and `/applications/new` was served by Express. macOS also occupies port 5000. Fixed by giving the API its own default port (5050) and running the two servers separately.
3. **Clearing filters could bring the old search back.** The debounced search value was written back to the URL after "Clear filters" had emptied it. The effect now runs only when the debounced value itself changes, and the URL update is a no-op when nothing changed.
4. **Status cards overflowed on phones.** The 7-column grid didn't fit at 375px; it now wraps.
5. **Undated applications sorted first.** On the "Follow-up date" sort, applications without a follow-up date appeared above dated ones, because MongoDB orders null before any date. The list now uses an aggregation that sorts undated applications last (found with Code0; see below).
6. **Login ignored where you were going.** Opening `/applications/new` while signed out and then logging in landed on the dashboard, because the login page's redirect raced the guest-route redirect. The guest route now sends you to the page you originally asked for.

## Screenshots

| Login | Dashboard | Form validation |
|---|---|---|
| ![Login](docs/screenshots/login.png) | ![Dashboard](docs/screenshots/dashboard.png) | ![Form validation](docs/screenshots/form-validation.png) |

## Known limitations

- **Token in `localStorage`.** Simple, but readable by any script that runs on the page if there were an XSS bug. An httpOnly cookie plus CSRF protection would be safer for production.
- **No refresh tokens, password reset or email verification.** Tokens last 7 days, after which you log in again.
- **Search uses a case-insensitive regex.** Fine at one user's scale. For large data sets a MongoDB text index or Atlas Search would be better.
- **Dates are calendar dates stored as UTC midnight.** "Due today" is computed in UTC, so for users far from UTC the highlight can switch a few hours early or late.
- **Rate limiting is in-memory.** It resets on restart and isn't shared between multiple server instances.
- **Deleting can't be undone.** It asks for confirmation first, but there is no trash or undo.
- **No end-to-end browser tests in CI.** The full UI flow was tested manually (see the table above).
- **`npm run dev:memory` logs you out on every API restart.** The in-memory database is wiped, so existing tokens point to accounts that no longer exist. Use a real MongoDB with a fixed `JWT_SECRET` to keep sessions across restarts.
- **Not deployed.** It runs locally. Deploying would need a hosted MongoDB (Atlas), the API on a Node host, and the built client served from static hosting with `API_URL` / CORS configured.

## AI development experience: Code0

| # | Task | How Code0 helped | What I verified independently | Outcome |
|---|---|---|---|---|
| 1 | Understand the request flow for `PATCH /api/applications/:id` | Traced the request through the app middleware, router, auth, Zod validation, controller and error handler, with file and line references | Checked each cited file and line against the source. Two line numbers were slightly off. Its error table listed CastError and duplicate-key responses, which can't happen on this route because the id is checked before the database query and applications have no unique fields. Ran `npm test --prefix server` to confirm the update tests pass. | Confirmed my understanding of the flow. Code0 also pointed out that Zod silently strips unknown body fields, so a client can't overwrite `user` or `_id`. |
| 2 | Add an API test: `sort=followUp` returns the earliest follow-up date first | Wrote the test in `server/tests/applications.test.js`. It creates three applications with follow-up dates out of order, so the order they were added in can't make it pass by accident. It also pointed out that applications with **no** follow-up date sort *before* dated ones, because MongoDB puts null first in an ascending sort. | Read the test and confirmed the dates are inserted out of order. Checked the sort in `application.controller.js` (`{ followUpDate: 1 }`). Ran `npm test --prefix server`: 26/26 pass. | New test kept. Found a real UX issue: on the "Follow-up date" sort, undated applications appear at the top instead of the bottom. |
| 3 | Fix: put applications with no follow-up date last in the "Follow-up date" sort | Explained that a normal MongoDB ascending sort always puts empty dates first, and added a `findByFollowUp` helper in `application.controller.js`. It uses an aggregation pipeline (`$addFields` a `noFollowUp` flag → `$sort` by that flag, then the date → `$skip`/`$limit`). The results are turned back into Mongoose documents so the API still returns `id` rather than `_id`. It also added a test covering the order and page 2. | Read the diff. Checked that the other sorts still use the normal query, that `$ifNull` covers both missing and `null` dates, and that the total count is unchanged. Ran `npm test --prefix server`: 27/27 pass. Code0's first browser check hit my already-running old API and showed the old order; after restarting, the demo data shows Northwind, Acme, Contoso, then the undated Globex, Initech, Umbrella and Stark. | Bug fixed with a regression test. Lesson: the API dev server doesn't reload by itself, so restart it before checking a backend change in the browser. |
| 4 | Refactor: replace `window.confirm()` with a reusable `ConfirmDialog` | Built a controlled `ConfirmDialog` on the native `<dialog>` element. I chose the plain component over a promise-based hook because there is only one place that uses it, and the native element over a hand-written overlay because the browser handles focus trapping, Escape and the backdrop. It wired the dialog into the dashboard, added a `showModal()` stand-in for jsdom in the test setup, and wrote 15 tests. | Read the component and the dashboard change. Ran `npm test --prefix client` (24/24) and lint. Code0 had only checked against the jsdom stand-in, so I checked it in a real browser: focus starts on Cancel; Escape, a backdrop click and Cancel each close it with the row still there; focus returns to the row's Delete button; confirming removes the row and the counts update. | No `window.confirm()` left. Code0 committed the work automatically, and its first commit also took in earlier uncommitted changes, which I noted when reviewing the history. |
| 5 | Debug: why does the app log me out after restarting the API? | Traced it to the server rather than the client. In `dev:memory` mode the database is in-memory, so a restart wipes it and the seed creates the demo user with a new `_id`. The old token still verifies (same secret), but `requireAuth` can't find the user and returns 401 "Account no longer exists", and the client correctly treats a 401 as a logout. It also pointed out what does **not** cause it: the server being briefly unreachable keeps you signed in with a retry, which is the earlier bug fix. | Checked every cited line: token signing in `auth.controller.js`, the user lookup in `middleware/auth.js`, the seed, the 401 handling in `api/client.js`, and `AuthContext.jsx`. All matched. Reproduced it by restarting `npm run dev:memory` and reloading. | No code change needed: this is correct behaviour, since a token for a deleted account shouldn't keep you signed in. With a real MongoDB and a fixed `JWT_SECRET`, restarts don't log you out. Documented in Known limitations. |
