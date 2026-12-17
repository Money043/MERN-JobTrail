# Code walkthrough

This explains how JobTrail works, following real requests through the code, and why each design choice was made. Read it next to the source.

## 1. Server start-up

`server/src/server.js`
1. `assertEnv()` (in `config/env.js`) checks that `MONGODB_URI` and `JWT_SECRET` exist. Failing at start-up beats failing on the first login.
2. `connectDB()` opens the Mongoose connection.
3. `createApp()` (in `app.js`) builds the Express app and `listen()` starts it.
4. `SIGINT`/`SIGTERM` handlers close the HTTP server, then the DB connection, so in-flight requests finish.

`app.js` only *builds* the app and never listens. That separation is what lets the tests import it and send requests with Supertest, without opening a port.

Middleware order in `app.js` matters:
`helmet` (security headers) → `cors` (only the React origin) → `express.json` (body parsing, 100 kB limit) → routes → `notFound` → `errorHandler`.
The error handler must be last, and Express recognises it by its **four** parameters.

## 2. Following one request: `PATCH /api/applications/:id`

```
routes/application.routes.js
  router.use(requireAuth)                         ← 1. who is calling?
  .route('/:id').all(validate(idParamSchema,'params'))   ← 2. is the id well-formed?
  .patch(validate(updateApplicationSchema), apps.updateApplication)  ← 3. is the body valid? → 4. do it
```

1. **`middleware/auth.js`** reads `Authorization: Bearer <token>`, verifies the JWT signature and expiry with `jwt.verify`, then loads the user from MongoDB (the account might have been deleted since the token was issued). It sets `req.user`. Any failure throws `ApiError.unauthorized` → 401.
2. **`middleware/validate.js`** runs a Zod schema on `req.params`. `idParamSchema` requires 24 hex characters, so `/applications/123` is a clean 400 instead of a Mongoose CastError.
3. The same middleware runs `updateApplicationSchema` on the body. Every field is optional (`.partial()`), but `.refine` rejects an empty object. Zod also **transforms**: it trims strings and turns `"2027-01-10"` into a `Date`, or `""` into `null` (clearing a date). The cleaned data is stored on `req.valid.body`. We don't overwrite `req.query`, because Express 5 makes it read-only and keeping raw and validated input apart is clearer anyway.
4. **`controllers/application.controller.js → updateApplication`**
   - `findOwned(req)` queries `{ _id: id, user: req.user._id }`. Including `user` in the query is the authorisation check: another user's document simply isn't found, so they get **404, not 403**, and can't even learn that the id exists.
   - If the status changes to `applied` and there's no applied date, it sets today's date.
   - `application.set(changes); await application.save()` runs Mongoose schema validation as a second safety net, then updates `updatedAt`.

**Errors.** Controllers don't need `try/catch`. Express 5 forwards rejected promises from async handlers to the error handler automatically (Express 4 needed an `asyncHandler` wrapper). `middleware/errorHandler.js` converts everything into `{ error: { message, details? } }`:
- `ApiError` → its own status
- Mongoose `ValidationError` → 400 with field details; `CastError` → 400
- Mongo duplicate key (`code 11000`) → 409
- bad JSON (`entity.parse.failed`) → 400
- anything else → 500. It is logged on the server and the client gets a generic message, so internals aren't leaked.

## 3. Auth

- **Register** (`auth.controller.js`): checks that the email is free (409 otherwise), then `User.create`. The `pre('save')` hook in `models/User.js` hashes the password with bcrypt (10 salt rounds) only when it changed.
- **Password never leaks:** the schema has `select: false` on `password`, so normal queries don't fetch it, and the `toJSON` transform deletes it anyway. Login explicitly asks for it with `.select('+password')`.
- **Login** returns the same "Invalid email or password" whether the email or the password was wrong, so attackers can't discover which emails are registered.
- **Token:** `jwt.sign({ sub: userId }, secret, { expiresIn: '7d' })`. Stateless: the server stores no sessions.
- **Rate limit:** 20 login/register attempts per 15 minutes per IP (skipped in tests).
- Password rule: 8–72 characters with a letter and a number. The 72 cap exists because bcrypt ignores bytes past 72.

## 4. Listing, search, stats

`listApplications` builds a Mongo filter step by step: always `user`, plus `status` if given, plus `$or` over company/role/location for search. The search text goes through `escapeRegex`, otherwise input like `(` would break the regex, and a crafted pattern could make it very slow (ReDoS). The list and the total count run in parallel with `Promise.all`. Pagination is `skip((page-1)*limit).limit(limit)`.

`getStats` uses an aggregation pipeline: `$match` this user → `$group` by status with `$sum: 1`. Statuses with no documents don't appear in the result, so we start from all statuses at 0 and fill in. "Follow-ups due" counts open applications with `followUpDate ≤ end of today (UTC)`.

Index `{ user: 1, status: 1, updatedAt: -1 }` matches the most common query (this user, maybe one status, newest first).

Route order: `/stats` is registered **before** `/:id`, otherwise Express would treat "stats" as an id.

## 5. Frontend

**`api/client.js`**: the only place that calls `fetch`. It adds JSON headers and the token, parses the response, and turns any non-2xx into an `ApiError` with `status`, `message` and `details`. `fieldErrors()` converts server details into `{ field: message }` for forms. A network failure becomes status 0 with a friendly message. A 401 while holding a token fires a window event, `auth:expired`, which `AuthContext` listens for to log out. This avoids a circular import between the API layer and React.

**`context/AuthContext.jsx`**: holds `user` and session status. On load, if a token exists it calls `/auth/me`: success → signed in; **401** → token cleared; any other error → keep the token and show "Try again". (Clearing it on any error was a bug found during testing: restarting the API logged everyone out.)

**Routing (`App.jsx`, `components/ProtectedRoute.jsx`)**: `ProtectedRoute` sends signed-out users to `/login` and remembers where they were going (`state.from`), so after login they land back there. `GuestRoute` does the opposite for `/login` and `/register`. Both wait for the session check (`SessionGate`) so the login page doesn't flash on refresh.

**`pages/DashboardPage.jsx`**
- Filters (`status`, `search`, `sort`, `page`) are stored in the **URL** with `useSearchParams`. Refresh, share and the Back button all work. Changing any filter resets `page`.
- The search box is local state, debounced 300 ms by `hooks/useDebounce.js` before it reaches the URL and triggers a request.
- Fetching: one effect depends on the filters. It creates an `AbortController` and cancels the previous request when filters change again, so a slow old response can't overwrite a newer one.
- `loading` isn't separate state. It is derived: each response is stored with the filter key it answers, and we're loading whenever the current key differs. Fewer states to keep in sync, and the linter's "setState in effect" warning goes away.
- After changing a status or deleting, it re-fetches (`reload()`) instead of patching local state, so counts and ordering always match the server. If you delete the last item on a page, it steps back a page.

**`components/ApplicationForm.jsx`**: shared by the New and Edit pages. Validates in the browser first (`utils/validation.js`) for instant feedback, then calls `onSubmit`. If the server rejects the data, the server's field errors appear under the matching inputs. Dates are converted between ISO strings and `YYYY-MM-DD` for `<input type="date">`.

**`components/FormField.jsx`**: connects label, input and error for accessibility (`htmlFor`/`id` via `useId`, `aria-invalid`, `aria-describedby`).

**Security in the UI:** React escapes text by default, and `jobUrl` is limited to http/https by both validators, so a `javascript:` link can't be stored and rendered as a clickable `href`. External links use `rel="noopener noreferrer"`.

## 6. Tests

- `server/tests/helpers.js` starts a fresh **in-memory MongoDB** per test file, and `clearDatabase()` runs before each test, so tests don't depend on each other or on a local MongoDB.
- Tests hit real HTTP endpoints and then also query the database directly (for example, that the password stored in the DB is not the plain text, or that a deleted document is really gone).
- Client tests render `ApplicationForm` in a `MemoryRouter` and drive it with `user-event` like a real user would.

## 7. Questions you might be asked, with short answers

- **Why return 404 instead of 403 for someone else's record?** A 403 would confirm the record exists. Scoping the query by `user` gives authorisation and privacy in one step.
- **Why validate on both client and server?** Client checks are for user experience only and can be bypassed. The server is the source of truth.
- **Why Zod and Mongoose validation both?** Zod validates and reshapes the *HTTP input* (trimming, coercing query strings to numbers, date parsing, rejecting unknown values). Mongoose enforces the *stored shape* even if some future code path skips the route validation.
- **Where's the JWT stored and what's the risk?** In `localStorage`. An XSS bug could read it. An httpOnly cookie plus CSRF protection would be safer. This is listed in the README's known limitations.
- **How would you scale search?** Use a MongoDB text index or Atlas Search instead of a regex scan.
- **Why `app.js` separate from `server.js`?** So tests can use the app without starting a server or connecting to the real DB.
- **What happens if two filters change quickly?** The earlier request is aborted by its effect's cleanup, so only the latest result is shown.
