# Production Order Dashboard — project rules

## What this is
A senior-level take-home for SuDu AI (AI-driven ERP/MES). A Production Order Dashboard:
managers view, create, and update the status of production orders.
Graded on: clean code, clear architecture, scalability thinking, testing, and README quality.
Keep the domain small; keep the architecture clean and easy to extend.

## Stack (do not change)
- Monorepo with npm workspaces: `client/` and `server/`
- TypeScript everywhere (strict mode)
- Frontend: Vue 3 (Composition API, `<script setup>`), Vite, Pinia, Vue Router not needed
- Backend: Node.js 20+, Express, SQLite via `better-sqlite3`
- Validation: `zod` on the server (shared rules mirrored on the client form)
- Tests: Vitest + Supertest (server), Vitest + Vue Test Utils (client)
- Lint/format: ESLint + Prettier

## Layout
```
server/src/
  app.ts            -> builds the Express app (no listen), used by tests
  index.ts          -> starts the server
  db/               -> connection, schema/migration, seed
  orders/
    order.types.ts       -> types + status enum
    order.schema.ts      -> zod schemas
    order.repository.ts  -> SQL only (no Express here)
    order.service.ts     -> business rules (status transitions)
    order.routes.ts      -> thin Express handlers
  middleware/       -> error handler, not-found, request logging
server/tests/
client/src/
  api/ordersApi.ts  -> fetch calls only
  stores/orders.ts  -> Pinia store (state, loading, error)
  components/       -> OrderTable, OrderForm, StatusBadge
  App.vue
client/tests/
```

## Domain
- Order: id, productName, quantity, status, dueDate (ISO date), createdAt, updatedAt
- Status: "Pending" | "In Progress" | "Completed"
- Allowed transitions: Pending -> In Progress -> Completed. In Progress -> Pending allowed. Completed is final.

## API conventions
- GET /api/orders            -> 200, list (support ?status=, ?page=, ?pageSize=, default sort by dueDate)
- POST /api/orders           -> 201 + created order
- PATCH /api/orders/:id      -> 200 + updated order (body: { status })
- GET /health                -> 200
- Errors: JSON { error: { code, message, details? } }
  400 validation, 404 not found, 409 invalid status transition, 500 unexpected
- Validation: productName 1–100 chars trimmed, quantity positive integer,
  dueDate valid ISO date (not in the past on create)
- Routes are thin: validate -> call service -> respond. No SQL in routes.
- All SQL uses parameters (no string concatenation). Index on status and dueDate.

## Frontend conventions
- Components never call fetch directly; they go through the Pinia store.
- Show loading, empty, and error states.
- Accessibility: semantic table, labelled form fields, aria-live for messages,
  visible focus, all actions keyboard-usable, buttons have clear aria-labels.
- Responsive: table becomes stacked cards on small screens.

## Working rules
- Work only on the phase I give you. Don't start later phases.
- After each phase: run lint, type-check, and tests, and fix everything you introduced.
- At the end of each phase, list files created/changed and how to verify.
- If something is ambiguous, ask me instead of guessing.
- No secrets committed. Config via `.env` with a committed `.env.example`.
