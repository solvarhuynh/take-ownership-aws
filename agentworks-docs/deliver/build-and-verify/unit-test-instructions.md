# Unit Test Execution

## Run All Unit Tests
- Frontend (Vitest): `npm run test:frontend`
- Backend (pytest): `npm run test:backend`
- Combined suite (Vitest + pytest + Playwright Chrome E2E): `npm test`
- Expected results: Vitest 10 passed, pytest 88 passed, Playwright Chrome 8 passed.
- Verify the required Python runtime without replacing the project environment: `uv run --python 3.12 --isolated --frozen pytest -q` (88 passed).

## Coverage Scope
- **Backend (`backend/tests/test_shop.py`)**: Shipping fee threshold (`500.000 ₫` / `30.000 ₫`), stock validation, sold-out rejection, battery-by-category rules, customer phone/email validation, order cancellation stock restoration, `reset_and_seed()`, and persistence of product changes and historical order snapshots across application restart.
- **Backend concurrency (`backend/tests/test_concurrency.py`)**: Five competing-request scenarios across independent SQLite connection pools, plus atomic rollback after an order-line write failure.
- **Backend validation (`backend/tests/test_validation.py`)**: 49 cases: 28 strict JSON numeric-type cases plus 21 storage-boundary/photo cases. Covers SQLite integer limits, order-total overflow, exact aggregate revenue, atomic rejection of stock-restoration overflow, invalid photo paths, and every offered seed photo.
- **Product details (`backend/tests/test_catalog.py`)**: 17 cases covering unchanged sample data, curated supplement import, upgrading an existing database without resetting orders/stock, restart persistence, preserving omitted fields, explicit clearing, identity checks before backfill, delete/ID reuse, reset, and atomic rejection of invalid specifications/source links.
- **Shared API fixture (`backend/tests/conftest.py`)**: A fresh temporary SQLite database for every test.
- **Frontend (`frontend/tests/store.test.tsx`)**: VND money formatting, shipping calculation, Vietnamese/English checkout validation including non-ASCII phone digit rejection, grade badge and battery bar rendering, cart unit counting, stock clamping, saved language/document language, and behavior when browser storage is unavailable.
