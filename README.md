# Production Order Dashboard

A small, production-minded dashboard where managers **view, create, and update the status of production orders**. A Vue 3 + Pinia client talks to an Express + SQLite API, in one TypeScript monorepo (npm workspaces).

The domain is kept small on purpose. The effort goes into what makes it easy to grow:

- clear layers;
- strict validation at the edges;
- an explicit status workflow;
- tests at every level;
- a deployment that runs with one command.

- [Features](#features)
- [Getting started](#getting-started)
- [Tech choices](#tech-choices)
- [Architecture](#architecture)
- [Authentication](#authentication)
- [API reference](#api-reference)
- [Priority score (mock AI)](#priority-score-mock-ai)
- [Testing strategy](#testing-strategy)
- [Deployment](#deployment)
- [Scalability](#scalability)
- [Assumptions](#assumptions)
- [Future improvements](#future-improvements)
- [For non-technical stakeholders](#for-non-technical-stakeholders)

## Features

- **Login:** managers sign in with a username and password (a demo user is created from `.env`). The API checks a signed token (JWT) on every orders request, and the client logs out and asks to log in again when that token expires. See [Authentication](#authentication).
- **Orders table:** Order ID, Product Name, Quantity, Status, Priority and Due Date, sorted by due date or by priority, with a status filter and paging.
- **AI priority score (mock):** the server gives every order a 0–100 score and a High / Medium / Low label from its due date and quantity, shown as a coloured badge. Sorting by it puts what needs attention first at the top. See [Priority score](#priority-score-mock-ai).
- **Status workflow:** each row has a button for the next allowed step (Start → Complete). The server enforces the rules: **Pending → In Progress → Completed**, and **In Progress → Pending** is also allowed. Completed is final.
- **New order form:** validates as you type, using the same rules as the server, and shows the server's own messages under the right field if it rejects something.
- **Loading, empty and error states:** an error comes with a retry button.
- **Accessible:**
  - a real table with headers and a caption;
  - labelled fields, with errors linked to them and marked `aria-invalid`;
  - `aria-live` announcements and a visible focus outline;
  - everything works from the keyboard, and every button has a descriptive accessible name.
- **Two tabs, one page:** a sidebar switches between **Dashboard** (summary cards for total, pending, in-progress and overdue orders, plus a "Needs attention" list of the five open orders with the highest priority score) and **Orders** (the new-order form and the full table). The tab is kept in the URL (`#dashboard`, `#orders`), so Back and refresh work without a router. The header has a "New order" button and the signed-in user. The summary uses the existing list API: per-status totals, and the overdue count from each open status sorted by due date.
- **Responsive:** below 900px the sidebar becomes a top bar with a menu button; below 640px each order becomes a compact card (product and id, the status and priority badges, "Qty · Due", and the action button), the order list comes before the new-order form, which stays collapsed until you tap "New order", and the filter and sort sit side by side. The user's name and Log out move into the menu, overdue orders get a red "Overdue" label on their cards and in "Needs attention", and every button, link and field is at least 44px tall.
- **Operations:** request logging, health check, clean shutdown, security headers (helmet in the API, the same basics in nginx), Docker images for the API (Node) and the client (nginx), and CI on every push and pull request.

## Getting started

### Prerequisites

- **Node.js 22 or newer** (developed on Node 24) and npm 10 or newer. better-sqlite3 13 requires Node 22.
- For the Docker option: Docker with Compose 2.24 or newer (for optional settings files).

### Run locally

```bash
npm ci                                  # install all workspaces
cp server/.env.example server/.env      # JWT secret and demo login (required)
npm run dev                             # API on http://localhost:3000, client on http://localhost:5173
```

In Windows PowerShell, copy the settings file with:

```powershell
Copy-Item server/.env.example server/.env
```

Open **http://localhost:5173** and log in with the demo user:

| Username | Password        |
| -------- | --------------- |
| `demo`   | `demo-password` |

These come from `server/.env`. The server creates the user on start, or updates its password if you change it there.

**Sample data loads itself.** On start, if there are no orders at all, the server adds 10 sample orders with due dates relative to today: two completed, two overdue, one due today and five upcoming. If any order exists, even one, it adds nothing, so your data is never overwritten. To start empty instead, set `SEED_SAMPLE_DATA=false`. To throw away all orders and reload the samples on purpose, run `npm run seed`. In development, Vite forwards `/api` and `/health` to the API, so the browser only ever talks to one origin.

The server reads its settings from `server/.env` and refuses to start if one is invalid, naming each problem:

| Variable            | Default            | Meaning                                                                                                                         |
| ------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------- |
| `JWT_SECRET`        | (required)         | Signs login tokens. At least 32 characters. The example value is for local use only; generate a real one (command in the file). |
| `TOKEN_TTL_MINUTES` | `60`               | How long a login lasts (1–1440)                                                                                                 |
| `DEMO_USERNAME`     | (none)             | Demo login created on start. Set both or neither.                                                                               |
| `DEMO_PASSWORD`     | (none)             | At least 8 characters. Only its bcrypt hash is stored.                                                                          |
| `PORT`              | `3000`             | API port                                                                                                                        |
| `DATABASE_PATH`     | `./data/orders.db` | SQLite file, relative to `server/`. Created on first start.                                                                     |
| `SEED_SAMPLE_DATA`  | `true`             | Add the 10 sample orders on start when there are no orders. Never touches existing orders. `false` for a real deployment.       |

> **Why there's a `.npmrc` with `ignore-scripts=true`:** better-sqlite3 includes build files, so by default npm tries to compile it from C++ source. That fails on machines without a C++ toolchain, which most don't have. The package already ships prebuilt binaries for Windows, macOS and Linux, so the project skips install scripts. `npm run …` and `npm test` work as normal.

### Run with Docker

Nothing to set up first: on a fresh clone this works as it is.

```bash
docker compose up --build                            # http://localhost:8080, demo / demo-password
docker compose exec server node dist/db/seed.cli.js  # optional: replace all orders with fresh sample data
docker compose down                                  # stop (data is kept; add -v to delete it)
```

Compose runs two containers:

- **`server`:** the compiled API. It runs as a non-root user, stores its data in SQLite on the `orders-data` volume, and has a health check.
- **`client`:** the built Vue app, served by nginx. nginx also forwards `/api` to `server`, as the Vite proxy does in development, and adds security headers to every response. The client starts only once the server reports healthy.

**Settings.** The server reads the committed `server/.env.example` as its demo defaults, then `server/.env` if you've created one; values in `server/.env` win. Both are read when the container starts and are never copied into the image. To change the demo login or anything else, copy the example (`cp server/.env.example server/.env`, or `Copy-Item` in PowerShell) and edit the copy.

> **The default `JWT_SECRET` is public**, since it's in the repository: anyone who has it could create valid login tokens. That's fine for a local demo, and the server logs a warning while it's in use. Set your own in `server/.env` before putting real data in it.

On the first start the volume is empty, so the server loads the sample orders (see above). Later starts and rebuilds keep whatever is on the volume. Port 8080 already taken? `CLIENT_PORT=8081 docker compose up --build`.

### Scripts (from the repository root)

| Command             | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `npm run dev`       | API (auto-restarts on changes) and Vite dev server together          |
| `npm run seed`      | Delete all orders and reload the 10 sample orders                    |
| `npm test`          | All server and client tests                                          |
| `npm run typecheck` | Strict TypeScript check of both workspaces                           |
| `npm run lint`      | ESLint, plus a Prettier formatting check                             |
| `npm run build`     | Compile the API to `server/dist`, bundle the client to `client/dist` |
| `npm run format`    | Format everything with Prettier                                      |

Coverage report for the API: `npm run test:coverage -w server`.

## Tech choices

| Choice                                   | Why                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TypeScript, strict**                   | One language on both sides, and strict mode catches nulls and missing cases at compile time. `noUncheckedIndexedAccess` is also on, so `array[i]` must be checked before use.                                                                                                                                                         |
| **Vue 3 + `<script setup>`**             | The Composition API keeps each component's state and logic together in plain, typed functions. Single-file components keep a component's template, logic and styles in one place, which suits a small set of focused components.                                                                                                      |
| **Pinia**                                | Vue's official store, fully typed, with almost no boilerplate. All data access goes through the store, so components never call `fetch`. Loading, error and in-flight state lives in one place, and components stay simple to test.                                                                                                   |
| **Express 5**                            | Small, widely known, no magic. Version 5 passes thrown errors to the error handler automatically, so routes need no `try/catch`. Express is kept at the edge: the business rules and SQL don't depend on it.                                                                                                                          |
| **SQLite + better-sqlite3**              | Nothing to install or operate: the database is one file, which suits a take-home and a single-node deployment. better-sqlite3 is fast and synchronous, and its prepared statements make parameterised SQL the default. All SQL lives in one repository class, so moving to PostgreSQL is contained (see [Scalability](#scalability)). |
| **zod**                                  | One schema gives runtime validation and the TypeScript type at once. Per-field problems map directly to the API's `details` array, which the client shows under each field.                                                                                                                                                           |
| **jsonwebtoken + bcryptjs**              | The standard JWT library for Node, used with the algorithm pinned to HS256. `bcryptjs` is bcrypt in plain JavaScript: the same hashes as the native `bcrypt` package, without a C++ build, which this project avoids (see the `.npmrc` note).                                                                                         |
| **helmet**                               | One line that sets the standard security headers on every API response, errors included: `nosniff`, frame and referrer policies, a content security policy, HSTS, and no `X-Powered-By`. Well maintained and better than choosing headers by hand.                                                                                    |
| **Vitest** (+ Supertest, Vue Test Utils) | One fast test runner for both workspaces, sharing Vite's TypeScript setup. Supertest calls the Express app in memory without opening a port, and Vue Test Utils mounts real components with a real Pinia store.                                                                                                                       |
| **ESLint + Prettier**                    | Prettier owns formatting, and ESLint (typescript-eslint, eslint-plugin-vue) owns correctness, so the two never conflict.                                                                                                                                                                                                              |

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Client — Vue 3"]
    C["Components<br/>LoginForm · OrderTable · OrderForm"] --> S["Pinia stores<br/>auth.ts · orders.ts"]
    S --> A["API client<br/>authApi.ts · ordersApi.ts<br/>(fetch + Bearer token)"]
  end

  A -- "/api (Vite proxy in dev,<br/>nginx in Docker)" --> L

  subgraph Server["API — Express"]
    L["Request logger<br/>+ helmet headers"] --> AU["requireAuth<br/>verify JWT (orders only)"]
    AU --> R["Routes<br/>validate with zod"]
    L --> LG["POST /api/auth/login<br/>bcrypt check, sign JWT"]
    R --> SV["Service<br/>status workflow"]
    SV --> RP["Repository<br/>parameterised SQL"]
    R -. "thrown errors" .-> E["Error handler<br/>{ error: { code, message, details } }"]
  end

  RP --> DB[("SQLite<br/>orders + users")]
  LG --> DB
```

Every layer has one job, and dependencies point only downwards:

| Layer      | File(s)                                 | Responsibility                                                                                                                                                             | Knows nothing about  |
| ---------- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Routes     | `server/src/orders/order.routes.ts`     | Parse and validate input (`order.schema.ts`), call the service, pick the status code                                                                                       | SQL                  |
| Service    | `server/src/orders/order.service.ts`    | Business rules: the allowed transitions, new orders start as Pending, a repeated status changes nothing; adds the priority score (`priority.ts`) to every order it returns | HTTP, SQL            |
| Repository | `server/src/orders/order.repository.ts` | All SQL, as prepared statements; maps database rows to `Order` objects                                                                                                     | HTTP, business rules |
| Auth       | `server/src/auth/`                      | Login (bcrypt check, JWT signing), the `requireAuth` middleware, users table SQL, the demo user                                                                            | Orders               |
| Middleware | `server/src/middleware/`                | Request logging, unknown routes (404), turning errors into the JSON error format                                                                                           | Orders               |

Other points worth knowing:

- **`createApp({ db, auth, now, logRequest })`** builds the app without starting a server. The database, JWT settings, clock and logger are passed in, so tests use an in-memory database, a test secret and a fixed clock. `index.ts` is the only file that reads `.env` (`loadConfig`), opens the real database and starts listening.
- **Errors** are typed classes (`ValidationError`, `UnauthorizedError`, `InvalidCredentialsError`, `NotFoundError`, `InvalidStatusTransitionError`), each carrying its HTTP status. One error handler turns them into `{ error: { code, message, details? } }`. Unexpected errors are logged in full on the server, while the client gets a plain 500 with no internal details.
- **Security headers.** helmet adds them to every API response. In Docker, nginx also sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN` and `Referrer-Policy: no-referrer` (helmet's values) for the page and assets. These are repeated in each `location` block, because nginx drops inherited `add_header` lines once a block adds its own. On the proxied `/api/` and `/health` paths, nginx hides the API's copies first, so each header reaches the browser exactly once: browsers ignore a duplicated `X-Frame-Options`.
- **Migrations** are an ordered list (the first creates `orders`, the second `users`). SQLite's `user_version` setting records how many have been applied, so each runs exactly once when the server starts.
- **Status changes are safe under concurrent requests.** The update runs `… WHERE id = ? AND status = <the status we read>`. If two requests race, only one succeeds; the other gets a 409 instead of silently overwriting the first.
- **The client** mirrors the server in three layers: `http.ts`, `authApi.ts` and `ordersApi.ts` make the HTTP calls and turn error responses into a typed `ApiError`; the stores hold state (the token lives in the `auth` store) and ignores outdated responses; components render. The client's form rules (`domain/orderValidation.ts`) copy the server's zod rules for instant feedback, but the server's answer always wins.

```
server/src/
  app.ts, index.ts, config.ts, errors.ts
  auth/        schema · user repository (SQL) · password (bcrypt) · token service (JWT) · service · routes · requireAuth · demo user
  db/          connection, migrations, seed
  orders/      types · schema (zod) · repository (SQL) · service (rules) · priority (scoring) · routes (HTTP)
  middleware/  requestLogger · notFound · errorHandler
  lib/         validation helper, date helpers
client/src/
  views.ts             the two tabs and their URL hashes
  api/ (http, authApi, ordersApi)     stores/ (auth, orders)     domain/ (types, workflow, form rules)
  components/          AppSidebar · SummaryCards · NeedsAttention · LoginForm · OrderTable · OrderForm · StatusBadge · PriorityBadge
```

## Authentication

Everything under `/api/orders` needs a valid token. `/health` and `/api/auth/login` are open.

1. **Log in.** The client sends the username and password to `POST /api/auth/login`. The server looks the user up (usernames are case-insensitive) and checks the password against its **bcrypt** hash (cost 10). The database never holds a plain password, and request logs never include bodies.
2. **Get a token.** On success the server returns a **JWT** signed with `JWT_SECRET` (HMAC-SHA256). It holds the user's id and username, an issuer and audience, and an expiry (`TOKEN_TTL_MINUTES`, 60 by default).
3. **Send it.** The client keeps the token in its Pinia `auth` store and sends `Authorization: Bearer <token>` with every orders request.
4. **Check it.** The `requireAuth` middleware verifies the signature, the algorithm (pinned to HS256, so a token can't switch to a weaker one or to `none`), issuer, audience and expiry. Anything missing or wrong gets `401`, before any route or SQL runs.
5. **Log out.** The header has a **Log out** button. If the API ever answers `401` (the token expired or the secret changed), the client logs out, clears the loaded orders and shows the login page with "Your session has expired".

Design notes:

- **No login hints.** A wrong password and an unknown username get the same `401` and message. An unknown username is still checked against a dummy hash, so it takes as long and the response time doesn't reveal which usernames exist.
- **Stateless.** The server keeps no sessions: any API instance with the same `JWT_SECRET` can check any token, which keeps the [scale-out plan](#scalability) unchanged. The trade-off is that a token can't be revoked before it expires; changing `JWT_SECRET` logs everyone out.
- **The token is kept in `sessionStorage`** as well as the store, so a page refresh keeps you logged in and closing the tab logs you out. Any script on the page could read it, so the app relies on having no XSS: Vue escapes everything it renders, and the app never inserts raw HTML. An `HttpOnly` cookie would hide it from scripts; see [Future improvements](#future-improvements).
- **One role.** Every logged-in user can do everything. Roles are listed under [Future improvements](#future-improvements).

## API reference

The base URL is `http://localhost:3000` locally, or `http://localhost:8080` through Docker. Request and response bodies are JSON. Every `/api/orders` request needs an `Authorization: Bearer <token>` header from the login below, or it gets `401`. [`server/requests.http`](server/requests.http) has every request below, ready to send from VS Code with the REST Client extension (send "Log in" first: the rest reuse its token).

### `POST /api/auth/login`: log in

```http
POST /api/auth/login
Content-Type: application/json

{ "username": "demo", "password": "demo-password" }
```

```json
200 OK
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…",
  "tokenType": "Bearer",
  "expiresIn": 3600,
  "user": { "id": 1, "username": "demo" }
}
```

`expiresIn` is in seconds. A wrong username or password returns `401` with `{ "error": { "code": "INVALID_CREDENTIALS", "message": "Invalid username or password" } }`; a missing field returns `400`.

Use the token on every orders request:

```http
GET /api/orders
Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…
```

Without it, or with an expired or tampered token, the API returns `401` with `{ "error": { "code": "UNAUTHORIZED", "message": "Authentication required" } }` (or `"Invalid or expired token"`) and a `WWW-Authenticate: Bearer` header.

### The `Order` object

```json
{
  "id": 4,
  "productName": "Gearbox Assembly G-90",
  "quantity": 40,
  "status": "In Progress",
  "dueDate": "2026-12-15",
  "createdAt": "2026-12-12T19:10:49.588Z",
  "updatedAt": "2026-12-13T08:02:11.904Z",
  "priorityScore": 77,
  "priorityLabel": "High"
}
```

`status` is one of `"Pending"`, `"In Progress"` or `"Completed"`. `dueDate` is a calendar date (`YYYY-MM-DD`). The two timestamps are ISO 8601 in UTC. `priorityScore` (0–100) and `priorityLabel` (`High`, `Medium` or `Low`) are calculated for today's date each time the order is returned; they are not stored (see [Priority score](#priority-score-mock-ai)).

### `GET /api/orders`: list orders

Lists orders by due date, earliest first (or by priority with `sort=priority`), then by id.

| Query param | Default   | Rules                                                                                     |
| ----------- | --------- | ----------------------------------------------------------------------------------------- |
| `status`    | (all)     | `Pending`, `In Progress` or `Completed`                                                   |
| `page`      | `1`       | Integer ≥ 1                                                                               |
| `pageSize`  | `20`      | Integer from 1 to 100                                                                     |
| `sort`      | `dueDate` | `dueDate` (earliest first) or `priority` (highest score first; ties by due date, then id) |

```http
GET /api/orders?status=In%20Progress&page=1&pageSize=2
```

```json
200 OK
{
  "data": [
    { "id": 3, "productName": "Hydraulic Valve HV-3", "quantity": 80, "status": "In Progress",
      "dueDate": "2026-12-11", "createdAt": "2026-12-12T19:10:49.588Z", "updatedAt": "2026-12-12T19:10:49.588Z",
      "priorityScore": 84, "priorityLabel": "High" },
    { "id": 4, "productName": "Gearbox Assembly G-90", "quantity": 40, "status": "In Progress",
      "dueDate": "2026-12-15", "createdAt": "2026-12-12T19:10:49.588Z", "updatedAt": "2026-12-13T08:02:11.904Z",
      "priorityScore": 77, "priorityLabel": "High" }
  ],
  "pagination": { "page": 1, "pageSize": 2, "total": 3, "totalPages": 2 }
}
```

A page past the end returns an empty `data` array with the correct `total`. An unknown `status` or `sort`, or a `page`/`pageSize` out of range, returns `400`.

### `POST /api/orders`: create an order

```http
POST /api/orders
Content-Type: application/json

{ "productName": "  Turbine Blade TB-4 ", "quantity": 60, "dueDate": "2026-12-20" }
```

```json
201 Created
{
  "id": 11, "productName": "Turbine Blade TB-4", "quantity": 60, "status": "Pending",
  "dueDate": "2026-12-20", "createdAt": "2026-12-13T08:05:30.120Z", "updatedAt": "2026-12-13T08:05:30.120Z",
  "priorityScore": 67, "priorityLabel": "Medium"
}
```

| Field         | Rules                                                                                |
| ------------- | ------------------------------------------------------------------------------------ |
| `productName` | String; spaces at either end are trimmed; then 1–100 characters                      |
| `quantity`    | Whole number ≥ 1 (a number, not the string `"5"`)                                    |
| `dueDate`     | A real date as `YYYY-MM-DD`, today or later in UTC (see [Assumptions](#assumptions)) |

New orders always start as `Pending`. Any other field, `status` included, is rejected. All invalid fields are reported together:

```json
400 Bad Request
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid order",
    "details": [
      { "field": "productName", "message": "Must not be empty" },
      { "field": "quantity", "message": "Must be greater than 0" },
      { "field": "dueDate", "message": "Must not be in the past" }
    ]
  }
}
```

### `PATCH /api/orders/:id`: change an order's status

```http
PATCH /api/orders/11
Content-Type: application/json

{ "status": "In Progress" }
```

Returns `200 OK` with the updated order, including a new `updatedAt`.

- **Same status again:** returns `200` with the order unchanged. Nothing is written, so retrying a request is safe.
- **A change the workflow doesn't allow:** returns `409`. `details.allowed` lists the statuses the order can move to:

  ```json
  409 Conflict
  {
    "error": {
      "code": "INVALID_STATUS_TRANSITION",
      "message": "Cannot change status from \"Completed\" to \"Pending\"",
      "details": { "from": "Completed", "to": "Pending", "allowed": [] }
    }
  }
  ```

- **Unknown order:** returns `404` with `{ "error": { "code": "NOT_FOUND", "message": "Order 999 not found" } }`.
- **Invalid id or body:** an `id` that isn't a positive integer, a missing or unknown `status`, or any extra field returns `400`.

### `GET /health`

Returns `200 OK` with `{ "status": "ok" }`. Docker and load balancers use it to check the API is up.

### Errors

Every error has the same shape: `{ "error": { "code", "message", "details"? } }`.

| Status | `code`                      | When                                                                               |
| ------ | --------------------------- | ---------------------------------------------------------------------------------- |
| 400    | `VALIDATION_ERROR`          | Invalid body, query or id. `details` lists `{ field, message }` for each problem.  |
| 400    | `BAD_REQUEST`               | The body is not valid JSON                                                         |
| 401    | `UNAUTHORIZED`              | An orders request without a valid token (missing, malformed, tampered or expired)  |
| 401    | `INVALID_CREDENTIALS`       | Login with a wrong username or password                                            |
| 404    | `NOT_FOUND`                 | Unknown order, or unknown route                                                    |
| 409    | `INVALID_STATUS_TRANSITION` | The workflow doesn't allow the change, or another request changed the order first  |
| 500    | `INTERNAL_ERROR`            | Anything unexpected. The detail is logged on the server, never sent to the client. |

## Priority score (mock AI)

Every order the API returns carries a `priorityScore` from 0 to 100 and a `priorityLabel`. It stands in for an AI model that tells managers what to work on first. For now it's a transparent formula in one pure function, [`server/src/orders/priority.ts`](server/src/orders/priority.ts), calculated against today's UTC date each time an order is returned.

```text
urgency = clamp(1 − daysUntilDue / 30, 0, 1)            1 if due today or overdue, 0 if due in 30+ days
volume  = clamp(log10(quantity) / log10(10 000), 0, 1)  0 for 1 unit, 0.5 for 100, 1 for 10,000 or more
score   = round(100 × (0.7 × urgency + 0.3 × volume))   Completed orders always score 0
label   = High if score ≥ 70, Medium if ≥ 40, otherwise Low
```

| Rule                                          | Why                                                                                                                                   |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| **Due date weighs 0.7**                       | Deadlines drive production: a large order due next month can wait, a small one due today can't.                                       |
| **Quantity weighs 0.3**                       | Bigger orders tie up more machine time and material, so they need attention earlier.                                                  |
| **Urgency falls linearly over 30 days**       | Beyond a month out, the due date doesn't change today's decisions.                                                                    |
| **Quantity on a log scale, capped at 10,000** | Quantities range from 1 to tens of thousands. Each tenfold increase adds the same points, so one huge order can't outweigh deadlines. |
| **Overdue counts the same as due today**      | Both need action now. (A later version could rank overdue orders higher.)                                                             |
| **Completed scores 0**                        | There's nothing left to prioritise.                                                                                                   |

For example, with today as 13 December 2026:

| Order                 | Due                     | Quantity | Score     |
| --------------------- | ----------------------- | -------: | --------- |
| Hydraulic Valve HV-3  | 11 Dec (2 days overdue) |       80 | 84 High   |
| Gearbox Assembly G-90 | 15 Dec (in 2 days)      |       40 | 77 High   |
| Any order             | today                   |        1 | 70 High   |
| Turbine Blade TB-4    | 20 Dec (in 7 days)      |       60 | 67 Medium |
| Sensor Module SM-1    | 27 Dec (in 14 days)     |      750 | 59 Medium |
| Any Completed order   | any                     |      any | 0 Low     |

In the dashboard, the Priority column shows a coloured badge with the label and score. Choosing **Sort by → Priority (AI score)** puts the highest scores first (`GET /api/orders?sort=priority`).

### Replacing it with a real model

The formula sits behind one function with a small contract: an order and today's date in, `{ score, label }` out. A trained model can take its place without changing the routes, the client or the API's shape:

1. **Collect outcomes.** The audit log in [Future improvements](#future-improvements) records when each order changed status and whether it finished late. "Finished after its due date", or "days late", becomes the target to predict.
2. **Add the signals the formula ignores:** product type and routing, past cycle times per product, current machine or line load, material availability from inventory, supplier lead times, and customer importance.
3. **Train and evaluate offline**, for example with gradient-boosted trees, which suit tabular data and can explain each prediction. Use this formula as the baseline the model has to beat.
4. **Serve it** in one of two ways:
   - **Batch:** a scheduled job, or a consumer of order events, scores the open orders and writes the result to an indexed `priority_score` column. This also lets sorting by priority become a plain SQL `ORDER BY`.
   - **Online:** `priority.ts` calls a model endpoint with a short timeout, falling back to this formula if the call fails.
5. **Keep it explainable and safe.** Return the main reasons with each score ("due in 2 days, large order"), roll it out behind a feature flag, compare it with the formula on live data, and keep measuring accuracy as real outcomes come in.

## Testing strategy

```bash
npm test                          # all API and client tests
npm test -w server                # API tests only (or -w client for the client)
npm run test:coverage -w server   # API tests with a coverage report
npm run test:watch -w client      # re-run client tests on every change
```

Every test sets up its own data, so none depends on another: each API test gets a fresh in-memory SQLite database and its own adjustable clock, and mocks are reset after every test. To check this, run the tests in random order: `npx vitest run --sequence.shuffle` inside `server/` or `client/`.

| Level                       | What it covers                                                                                                                                                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Authentication**          | Login success (and the token opening the orders API), wrong password, unknown user, missing fields; every orders endpoint without a token (401, nothing written); a non-Bearer header, a malformed token, another secret, `alg: none` and an expired token all rejected; config checks (missing or short `JWT_SECRET`); the demo user stored only as a bcrypt hash. |
| **API (Supertest)**         | Every endpoint through the real Express app and a real database: 201 on create (with trimming); each validation rule giving 400; malformed JSON; listing, sorting, filtering and paging, alone and together; every allowed transition, the 409 cases, a repeated status giving 200; 404s; a 500 that leaks no detail.                                               |
| **Priority score (unit)**   | Due today, overdue, very large quantities (up to `Number.MAX_SAFE_INTEGER`), Completed orders, the label thresholds, the documented examples, the score rising with each input, and always a whole number from 0 to 100.                                                                                                                                            |
| **Business rules (unit)**   | All 9 from→to status pairs checked against the workflow, and the protection against two requests changing the same order at once.                                                                                                                                                                                                                                   |
| **Database**                | Migrations create the indexes and can be run again safely; SQLite's query plan (`EXPLAIN QUERY PLAN`) confirms the filtered list uses the status index; the seed can be run repeatedly; seeding on start fills only an empty table and never changes existing orders.                                                                                               |
| **Client (Vue Test Utils)** | The table renders the right rows, columns and next-step buttons; the form flags quantity 0 and sends nothing; the app's loading, empty and error-with-retry states; login, the Bearer header on orders requests, a wrong password, logout, and logging out on a 401; filtering and paging through the real store against a fake API; the UTC date rule.             |

Approach:

- **Mostly tests through the HTTP interface.** They check the behaviour a client sees, so refactoring the internals doesn't break them.
- **Real collaborators, not mocks.** SQLite in memory is fast enough that no test needs a fake repository. On the client, only `fetch` is replaced.
- **Tests that can fail.** New tests were checked by breaking the code they cover and confirming they fail. Coverage is a guide to find untested code, not a target: run `npm run test:coverage -w server` to see it.

Not covered yet: browser-level end-to-end tests (see [Future improvements](#future-improvements)).

### Continuous integration

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request. Each run does a clean `npm ci`, then `npm run lint`, `npm run typecheck` and `npm test`:

- **Node 22 and 24:** 22 is the oldest version `package.json` supports, and 24 is the current LTS.
- **A read-only token:** CI only reads the code, so it can't push or change anything.
- **Superseded runs are cancelled:** a new push to the same branch or pull request stops the run still in progress.

These are the same commands you run locally, so you can reproduce any CI failure on your own machine.

## Deployment

The whole app runs with one command: `docker compose up --build` (see [Run with Docker](#run-with-docker)). From there, two routes:

- **Docker containers on any cloud service.** The two images (`server/Dockerfile` and `client/Dockerfile`) run unchanged on any service that runs containers, such as AWS, Google Cloud, Azure or Fly.io. Set `JWT_SECRET` (a newly generated one) and the other settings in the platform's secret settings instead of a `.env` file, and use `/health` as the health check.
- **Free hosting: frontend on Vercel, backend on Render.**
  - **Render (API):** a web service built from `server/Dockerfile`, with the settings above as environment variables and `/health` as the health check.
  - **Vercel (client):** build command `npm run build -w client`, output folder `client/dist`. The client calls relative `/api` URLs, so add a Vercel rewrite that forwards `/api/*` to the Render URL (a small `vercel.json`, not in the repository yet). The browser then talks to one origin, so no CORS setup is needed.

**In production, SQLite would be replaced with PostgreSQL.** SQLite is a single file on one machine. Free hosts such as Render's free tier give no persistent disk, so the data would be lost on every restart or redeploy. SQLite also allows only one writer, so the API couldn't run as several instances. A managed PostgreSQL database fixes both; [Scalability](#scalability) lists what that change involves.

## Scalability

The app is sized for one site today. These are the decisions that let it grow, and the next steps in order.

**Already in place**

- **Pagination everywhere.** Lists are always paged, with a maximum `pageSize` of 100, so no request can fetch the whole table.
- **Sorting by priority happens in memory, on purpose.** The score depends on today's date, so it can't be an indexed column that stays correct. For `sort=priority`, the API loads the orders matching the filter, scores them, sorts them and returns one page. That is fast for thousands of open orders. Beyond that, store the score in an indexed column refreshed by a daily job and on every write (it only changes once a day as due dates approach), the same design a batch ML model would use.
- **Indexes that match the queries.** `(status, due_date, id)` serves "filter by status, sort by due date" directly from the index; `(due_date, id)` serves the default sort. A test checks that SQLite uses them.
- **Safe concurrent updates.** Each status change applies only if the status is still the one that was read, so two managers acting at once cannot overwrite each other. This works the same on PostgreSQL.
- **A stateless API.** No sessions or in-memory state; everything lives in the database, and login tokens are checked with the shared secret alone. A health endpoint, clean shutdown and logs written to standard output make it ready for containers and orchestrators.

**Next steps**

1. **Move to PostgreSQL.** SQLite allows only one writer and lives on a single machine. All SQL is in `OrderRepository`, so the migration means:
   - writing a PostgreSQL version of the repository (for example with `pg` or a query builder);
   - making the service `async`, because PostgreSQL drivers are asynchronous while better-sqlite3 is synchronous;
   - porting the migrations.

   Routes, validation and the client stay unchanged. For very large tables, switch from page numbers to **keyset pagination** (`WHERE (due_date, id) > (?, ?)`), so deep pages cost the same as the first.

2. **Run several API instances behind a load balancer.** Once the database is external, the API holds no state, so instances can be added behind any load balancer (nginx, a cloud load balancer, Kubernetes) using `/health` for checks. Clean shutdown means a rolling deploy doesn't cut off requests in progress.
3. **Cache reads in Redis, when measurements justify it.** The best candidate is the default first page and per-status counts, which every dashboard asks for. Cache them with a short expiry (TTL) and clear them on every create or status change. Cached data shouldn't decide anything: the database's conditional update stays the source of truth.
4. **Split order management into its own service, with events.** Once other systems such as MES, inventory or planning need to react to orders:
   - run order management as its own service;
   - publish domain events (`OrderCreated`, `OrderStatusChanged` with `from`, `to` and `at`) to a message broker: **RabbitMQ** for routing work to consumers, or **Kafka** when events must be kept and replayed (analytics, rebuilding read models);
   - let MES pick up an order when it becomes In Progress, and let inventory reserve materials on creation and consume them on completion, so the order service never calls those systems directly.

   To avoid losing events, write each event to an **outbox table** in the same transaction as the status change, and publish from there. Consumers must handle duplicate events safely; the idempotent `PATCH` already does.

## Assumptions

- **Due dates are calendar dates, compared in UTC.** A due date is a plain `YYYY-MM-DD` with no time or timezone. "Not in the past" means the due date is on or after today's date in UTC, so **today is allowed**. The server enforces this, and the client form applies the same UTC rule (including the date picker's minimum) so both always agree. Near midnight this can differ from the user's local date by one day: for example, at 07:00 in Singapore (UTC+8) on 16 June, UTC is still 15 June, so 15 June is accepted.
- **Setting an order's current status again succeeds.** `PATCH /api/orders/:id` with the status the order already has returns `200` with the order unchanged (it is idempotent, so retries are safe); nothing is written and `updatedAt` stays the same. Real changes must follow the allowed transitions, otherwise the API returns `409`. Completed is final.
- **The UI only moves orders forward.** Each row's button offers the next step (Start, Complete). The API also allows In Progress → Pending, but the UI has no button for it yet.
- **New orders always start as Pending**, and orders can't be edited or deleted. Neither was in scope.
- **One demo user and one role.** Users come from `.env` (there's no sign-up or user admin), and every logged-in user can do everything. Logins last 60 minutes by default, with no refresh: after that you log in again.
- **A filtered list doesn't reshuffle while you work.** If you filter to Pending and click Start, the order stays visible (now In Progress) until the list next reloads, so keyboard focus and position aren't lost.
- **Priority is calculated, not stored.** It uses today's UTC date each time an order is returned, so an open order's score rises day by day as its due date approaches. Overdue orders score the same as orders due today, and Completed orders always score 0.
- **Quantities are whole units** (no fractional quantities or units of measure). Ids are numbers assigned by the database.

## Future improvements

- **Stronger authentication and roles.** Sign-in through the company's identity provider (OIDC/SSO) instead of local passwords, with roles enforced by the API: for example, managers create and plan orders, operators only advance status, and viewers read. Also: short-lived tokens renewed by a refresh token in an `HttpOnly`, `SameSite` cookie (out of reach of scripts), a token denylist for instant logout, and rate limiting on login to slow password guessing.
- **Audit log.** An append-only `order_events` table (order, from, to, who, when) written in the same transaction as each change. It gives a full history of each order, cycle-time reporting ("how long do orders sit in In Progress?"), and is the natural source for the outbox events above.
- **Real-time updates.** Push changes to open dashboards with Server-Sent Events (or WebSockets), so a status changed on the shop floor appears for every manager without a refresh. Behind several instances this would go through Redis pub/sub or the message broker.
- **Shared contract.** Generate an OpenAPI spec and the client's types from the zod schemas, instead of copying the rules by hand.
- **Browser end-to-end tests.** A few Playwright tests (create → start → complete, on desktop and mobile widths) plus automated accessibility checks with axe, added as a step in the existing CI workflow.
- **Workflow and UX:** a "Send back" button (In Progress → Pending), editing and cancelling orders, search, sortable columns, an overdue marker, and filters and page kept in the URL.

## For non-technical stakeholders

SuDu AI's goal is to automate 80% of routine operations in manufacturing and enterprise systems (ERP/MES). This dashboard is one early step toward that goal. Software can only take over routine work once that work is recorded the same way every time. In many factories, the status of production orders lives in spreadsheets, phone calls and memory. This dashboard gives every order one shared, trusted record: what is being made, how many, by when, and how far along it is. It also enforces the rules, so an order can't skip a step or be reopened once it's finished. Every change goes through a single, well-defined connection point, so other systems can safely read and update orders as well as people can. That is what lets routine steps be automated in later stages: a machine reporting that an order has started, materials reserved the moment an order is created, late orders flagged before anyone has to chase them, and an AI scheduler proposing what to work on next. Managers then spend their time on the exceptions rather than on routine updates. The dashboard doesn't automate those steps yet. It lays the reliable foundation they will build on.
