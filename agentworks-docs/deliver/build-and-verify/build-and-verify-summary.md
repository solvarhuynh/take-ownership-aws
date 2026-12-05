# Build and Verify Summary

## Build Status
- **Build Tool**: Vite + TypeScript (`frontend/`), uv + FastAPI (`backend/`)
- **Build Status**: Success

## Test Execution Summary
- **Frontend Unit Tests (`npm run test:frontend`)**: 7 passed, 0 failed
- **Backend Unit & Integration Tests (`npm run test:backend`)**: 70 passed, 0 failed (14 original, 6 transaction/concurrency regressions, 28 strict numeric request cases, 22 final-review cases)
- **Playwright Chrome E2E (`npm run test:e2e`)**: 1 passed, 0 failed (0 browser console errors, offline-safe)
- **Full Suite (`npm test`)**: Pass
- **Production Frontend Build (`npm --workspace frontend run build`)**: Pass in the preceding verification; not rerun during the final backend review
- **Python 3.12 Compatibility (`uv run --python 3.12 --isolated --frozen pytest -q`)**: 70 passed, 0 failed; the normal Python 3.14 environment also passed all 70 tests

## Backend Correctness Follow-up

- Every product/order write and seed write now reserves SQLite's writer before reading data used for a mutation. A no-row SQLAlchemy Core update starts the database write transaction without modifying records; the reservation is released on commit or rollback. This also coordinates independent engines using the same SQLite file, without raw SQL or a database migration.
- Deterministic regressions use two app instances with separate connection pools and event coordination rather than sleeps. They cover competing purchases of the last unit, duplicate cancellation, purchase versus cancellation, cancellation versus another status change, and concurrent product ID allocation. An injected order-line write failure also verifies that all stock changes and the order roll back together.
- Product create/update fields `battery`, `price`, and `stock`, plus order `quantity`, now use `StrictInt`. Boolean values, numeric strings, and floating-point JSON values receive HTTP 422 before domain validation and leave data unchanged. Valid integer requests and accessory `battery: null` retain their existing behavior.
- Before the source fix, the new regressions produced 33 failures and 1 pass; after the fix, all 34 new cases and all 14 existing cases pass.
- Test databases remain isolated. Verification did not reset the user's shop database. Existing SQLite data requires no migration or reseeding.
- A pre-existing Starlette warning about TestClient's `httpx` integration remains; it does not fail the tests.

## Final Backend Review

- Reproduced HTTP 500 responses for product price/stock outside SQLite's signed 64-bit range, overflowing order amounts, stock restoration beyond that range after an admin edit, and SQLite `SUM` overflow across individually valid orders. Product writes, checkout, and cancellation now reject unrepresentable stored values with HTTP 400 and preserve transaction atomicity. Revenue is summed using exact Python integers after a SQLAlchemy Core query, without floating-point conversion.
- Reproduced acceptance of `images/CREDITS.md` as a product photo and HTTP 500 for a photo path containing NUL. Photo validation and metadata now share supported image extensions; invalid filesystem paths, non-image files, and backslash paths receive HTTP 400 without changing products. All 10 offered photos remain selectable and are served successfully.
- Added 22 cases: 21 storage-boundary/photo cases in `test_validation.py`, plus a restart test in `test_shop.py` verifying saved product changes, deletion, historical order name/price snapshots, and cancellation after restart. Before the final source fixes, these 22 cases produced 14 failures and 8 passes; after the fixes, all 70 backend cases pass.

## Success Criteria Verification (`docs/requirements.md`)
1. `npm install` + `npm run dev` starts backend & frontend and shows all 10 sample devices with photo, price, grade, and battery: **Pass**
2. Case-insensitive search by name, category filter, and grade filter return accurate results: **Pass**
3. End-to-end purchase (add to cart, change quantity, checkout, order code confirmation, stock decrement, order visible in admin): **Pass**
4. Shipping (`>= 500.000 ₫` free, else `30.000 ₫`) and stock limits enforced: **Pass**
5. Admin add/edit product updates store immediately: **Pass**
6. Changes persist in SQLite across restarts; `npm run seed` restores the 10 sample devices: **Pass**
7. `npm test` passes (Vitest, pytest, Playwright Chrome) with zero console errors: **Pass**
8. UI follows `docs/BRAND.md` (Instrument Sans/Serif + JetBrains Mono, palette, rounded panels, no single-edge borders or gradients, plain Vietnamese copy): **Pass**
