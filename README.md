# Production Order Dashboard

A dashboard where managers view, create, and update the status of production orders.
Vue 3 + Pinia client, Express + SQLite API, in an npm workspaces monorepo.

## Assumptions

- **Due dates are calendar dates, compared in UTC.** A due date is a plain `YYYY-MM-DD`
  with no time or timezone. "Not in the past" means the due date is on or after
  today's date in UTC, so **today is allowed**. The server enforces this, and the
  client form applies the same UTC rule (including the date picker's minimum) so both
  always agree. Near midnight this can differ from the user's local date by one day:
  for example, at 07:00 in Singapore (UTC+8) on 16 June, UTC is still 15 June, so
  15 June is accepted.
- **Setting an order's current status again succeeds.** `PATCH /api/orders/:id` with
  the status the order already has returns `200` with the order unchanged (it is
  idempotent, so retries are safe); nothing is written and `updatedAt` stays the same.
  Real changes must follow the allowed transitions (Pending → In Progress → Completed,
  In Progress → Pending), otherwise the API returns `409`. Completed is final.
