# Integration Test Instructions

## Purpose
Verify FastAPI endpoints against SQLite via SQLAlchemy Core (`TestClient` with an isolated temporary SQLite file per test).

## Run Integration Tests
```bash
npm run test:backend
```

## Scenarios Covered
- Automatic seeding of 10 sample products on a fresh database
- Case-insensitive search, category/grade filtering, and sorting
- End-to-end order creation, stock decrement, phone lookup, admin overview revenue, and order cancellation stock restoration
- Admin product create, update, delete, and seed reset
- Two simultaneous checkouts cannot both buy the last unit
- Simultaneous cancellation requests restore stock exactly once
- Checkout and cancellation preserve both inventory changes
- A competing status update cannot reopen a cancelled order
- Simultaneous product creation receives distinct product IDs
- Failure while writing order lines rolls back the order and every stock change
- Strict integer request fields reject booleans, numeric strings, and floating-point JSON values with HTTP 422
- Product writes and checkout reject values outside SQLite's integer range with HTTP 400 and no partial mutation; values at the supported boundary still work
- Admin revenue remains exact when multiple valid order totals sum beyond SQLite's integer range
- A cancellation that would overflow stock after an admin edit rolls back all lines and can be retried after correcting stock
- Invalid, non-image, and backslash photo paths receive HTTP 400; all photos offered by metadata are selectable and served
- Product edits/deletion and order snapshots persist across application restart; historical names/prices survive later product changes

The concurrency tests start two app instances backed by the same temporary SQLite file and separate connection pools. Events control the competing operations without timing sleeps. Run the concurrency and validation regressions with `uv run pytest backend/tests/test_concurrency.py backend/tests/test_validation.py -q` (55 passed).
