# Implementation Summary: take-ownership-shop

## Created Application Files
- **Root Config**: `package.json`, `pyproject.toml`, `uv.lock`, `playwright.config.ts`, `.env.example`
- **Backend (`backend/`)**:
  - `backend/app/models.py` — SQLAlchemy Core tables (`categories`, `grades`, `products`, `orders`, `order_lines`)
  - `backend/app/rules.py` — Centralized business rules for shipping, stock validation, category/battery rules, checkout phone/email validation, and status transitions
  - `backend/app/db.py` — SQLite engine factory, automatic seeding on empty DB, and `reset_and_seed()`
  - `backend/app/schemas.py` — Pydantic request/response contracts
  - `backend/app/chat.py` — Gemini API storefront shopping assistant with live `.env` key pickup and SQLite catalog fallback
  - `backend/app/routes.py` — Store, Admin, and `/api/chat` JSON API endpoints
  - `backend/app/main.py` — FastAPI app factory with CORS and static `/images` mount from `seed/images/`
  - `backend/seed.py` — `npm run seed` entry point
  - `backend/e2e_server.py` — Isolated test server (`test_e2e.db` on port `8001`) for Playwright
  - `backend/tests/test_shop.py` — Pytest unit and integration tests
  - `backend/tests/conftest.py` — Shared API fixture with an isolated temporary SQLite database
  - `backend/tests/test_concurrency.py` — Deterministic competing-request and transaction rollback regressions
  - `backend/tests/test_validation.py` — Strict numeric request, storage-boundary, and product-photo regressions
- **Frontend (`frontend/`)**:
  - `frontend/src/types.ts`, `frontend/src/format.ts`, `frontend/src/api.ts`
  - `frontend/src/context/CartContext.tsx` — Cart unit tracking and `localStorage` persistence
  - `frontend/src/context/LanguageContext.tsx` — Vietnamese/English preference, translated interface strings, and document language
  - `frontend/src/components/Modal.tsx` — Shared native modal with initial focus, keyboard wrapping, focus return, scroll locking, and busy-state dismissal guards
  - `frontend/src/components/` — `Header.tsx`, `ChatWidget.tsx`, `InteractiveBackground.tsx`, `GradeBadge.tsx`, `BatteryBar.tsx`, `BatteryRing.tsx`, `Money.tsx`, `AdminOverviewStrip.tsx`
  - `frontend/src/pages/` — `Home.tsx`, `Product.tsx`, `Cart.tsx`, `Checkout.tsx`, `Confirmation.tsx`, `OrderLookup.tsx`, `AdminProducts.tsx`, `AdminOrders.tsx`
  - `frontend/tests/store.test.tsx` — Vitest unit and component tests
- **End-to-End (`e2e/`)**:
  - `e2e/order.spec.ts` — Full Playwright Chrome test verifying catalog, cart, checkout validation, order confirmation, stock deduction, admin visibility, and zero console errors
  - `e2e/language.spec.ts` — English purchase, language persistence/draft preservation, admin CRUD and dialog keyboard behavior, unavailable cart handling, and responsive light/dark layouts

## Backend Correctness Follow-up

- `backend/app/db.py` now provides `write_transaction()`, reserving SQLite's writer with a no-row Core update before reading mutable state. Product CRUD, order creation/status updates, automatic seeding, and seed reset use the same transaction boundary. No raw SQL, schema changes, migrations, or reseeding are needed.
- `backend/app/schemas.py` now requires `StrictInt` for product battery/price/stock and order quantity, preventing Pydantic from silently converting booleans or other JSON types into integers.
- Product price/stock, checkout amounts, and cancellation stock restoration are checked against SQLite's signed 64-bit storage limit. Admin revenue uses exact Python integer addition over SQLAlchemy Core results to avoid SQLite aggregate overflow. Invalid values receive HTTP 400 without partial writes.
- Product photos must be existing supported image files under `seed/images/`; malformed filesystem paths, non-image files, and backslash paths are rejected. Metadata uses the same supported extension set.
- Backend verification increased from 14 to 70 passing cases, including competing operations through independent app engines, rollback after a write failure, numeric storage limits, photo validation, and persistence of product changes/order snapshots across restart. The backend suite passes on Python 3.12 and Python 3.14.

## Interface and Language Follow-up

- Completed Vietnamese/English interface labels and errors across all store/admin pages while preserving product content, VND formatting, cart state, URL filters, and checkout drafts. Language choice is stored locally and applied to the document.
- Header actions are cart, VI/EN, then theme; the visible admin group label is removed. Following visual feedback, the header uses one 68 px row at widths of 900 px and above, simple text navigation with one active highlight, lighter utility controls, and four equal navigation columns on mobile. Responsive layouts retain the existing brand fonts, colors, and condition/battery indicators.
- Shared native dialogs handle product forms, delete confirmation, and photo enlargement, including keyboard focus, Escape/backdrop dismissal, trigger focus return, mobile scrolling, and pending-request guards.
- Fixed blank admin numeric inputs being saved as zero, deleted products silently disappearing from the cart, unavailable cart items reaching checkout, stale phone lookup results, and untranslated common request errors.
- Final verification: Vitest 10/10, pytest 70/70, Playwright Chrome 6/6 via `npm test`; production frontend build passes. No backend or dependency changes were needed for this follow-up.
