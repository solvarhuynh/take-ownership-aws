# Implementation Plan: take-ownership-shop

Single source of truth for implementing the `take-ownership-shop` unit of work.

## Unit Context
- **Unit Name**: `take-ownership-shop`
- **Requirements Covered**: FR-1 through FR-9 (`agentworks-docs/define/requirements/requirements.md`)
- **Database Entities Owned**: `categories`, `grades`, `products`, `orders`, `order_lines` (SQLite via SQLAlchemy Core)
- **Interfaces Offered**: FastAPI JSON API (`/api/meta`, `/api/products`, `/api/orders`, `/api/admin/overview`, `/images/*`) and React SPA routes (`/`, `/products/:id`, `/cart`, `/checkout`, `/orders/lookup`, `/orders/:orderCode`, `/admin/products`, `/admin/orders`)

## Implementation Steps
- [x] **Step 1**: Project Structure Setup — Create root `package.json` (`frontend` workspace, `postinstall`, `dev`, `seed`, `test`) and `pyproject.toml` + `uv.lock`.
- [x] **Step 2**: Repository & Seed Layer — Implement `backend/app/models.py`, `backend/app/db.py`, and `backend/seed.py` using SQLAlchemy Core (no raw SQL) with automatic initial seeding from `seed/seed-products.json`.
- [x] **Step 3**: Business Rules & Unit Tests — Implement `backend/app/rules.py` (shipping threshold `500.000 ₫` / `30.000 ₫`, stock enforcement, battery rules by category, phone/email validation, order cancellation stock restoration) and `backend/tests/test_shop.py`.
- [x] **Step 4**: FastAPI API Layer — Implement `backend/app/schemas.py`, `backend/app/routes.py`, `backend/app/main.py`, and `backend/e2e_server.py`.
- [x] **Step 5**: Frontend Shared Components & State — Implement `frontend/src/styles.css` (`docs/BRAND.md` palette and Google Fonts), `format.ts`, `api.ts`, `CartContext.tsx` (`localStorage` persistence), `Header.tsx`, `GradeBadge.tsx`, `BatteryBar.tsx`, `Money.tsx`, `AdminOverviewStrip.tsx`, and `Footer.tsx`.
- [x] **Step 6**: Storefront & Admin Pages — Implement `Home.tsx`, `Product.tsx`, `Cart.tsx`, `Checkout.tsx`, `Confirmation.tsx`, `OrderLookup.tsx`, `AdminProducts.tsx`, and `AdminOrders.tsx`.
- [x] **Step 7**: Frontend & E2E Test Suites — Implement Vitest tests (`frontend/tests/store.test.tsx`) and Playwright Chrome E2E test (`playwright.config.ts`, `e2e/order.spec.ts`).
- [x] **Step 8**: Code Summary Documentation — Write `agentworks-docs/deliver/take-ownership-shop/code/implementation-summary.md`.

## Backend Correctness Follow-up

Authorized by the user's request to fix all confirmed backend findings, investigate related paths, and verify the result.

- [x] **Step 9**: Regression Tests — Share the isolated API fixture in `backend/tests/conftest.py`; add deterministic competing-connection tests in `backend/tests/test_concurrency.py` and strict numeric request tests in `backend/tests/test_validation.py` (FR-5, FR-6, FR-9).
- [x] **Step 10**: Transaction Safety — Add a SQLAlchemy Core write-transaction helper in `backend/app/db.py` that reserves the SQLite writer before reads; use it for product/order writes and seed writes, covering stock, cancellation, and product ID allocation without raw SQL or schema changes (FR-5, FR-6, FR-9).
- [x] **Step 11**: Request Types — Require strict integers for battery, price, stock, and order quantity in `backend/app/schemas.py`, preserving existing business-rule validation (FR-5, FR-6).
- [x] **Step 12**: Verification & Documentation — Run backend regressions, the complete `npm test` suite, and the frontend build; inspect changes and update the existing verification summary, instructions, implementation summary, state, and audit log.

## Final Backend Review

- [x] **Step 13**: Storage & Photo Boundaries — Reproduce and fix integer-overflow failures in product writes, checkout, cancellation, and revenue aggregation; reject malformed and non-image photo paths. Extend existing validation tests and verify persistence/order snapshots across restart (FR-5, FR-7, FR-8, FR-9).
- [x] **Step 14**: Final Verification — Run all 70 backend cases on Python 3.12 and the full `npm test` suite; review the diff and update the existing AgentWorks records while preserving prior audit history and concurrent frontend work.

## Interface and Language Follow-up

- [x] **Step 15**: Complete the interrupted Vietnamese/English interface, simplify header actions, refine responsive layouts, share accessible native dialogs, and correct confirmed cart/checkout/admin/lookup bugs.
- [x] **Step 16**: Verify language and draft persistence, English admin CRUD, dialog keyboard behavior, unavailable cart handling, and mobile/desktop light/dark layouts; run the full test suite and production build, update current records and submission details, and prepare the verified change for publication to `main` under the user's explicit authorization.
- [x] **Step 17**: Address the user's header screenshot feedback with compact single-row desktop navigation, lighter utility controls, and evenly spaced mobile destinations; verify narrow desktop breakpoints and dark mode, review screenshots, and rerun the affected browser suite and production build.

## Stored Product Details Follow-up

User approved the basic, locally stored catalog approach and the product details UI on 2026-12-05. Continue the existing Lean workflow; security and property-testing addons remain disabled.

- [x] **Step 18**: Add validated bilingual product details in a separate SQLite table, a curated local catalog supplement under `backend/data/`, safe backfill for existing matching sample products, and transactional CRUD/reset behavior. Keep `docs/` and `seed/` unchanged (FR-3, FR-9).
- [x] **Step 19**: Build a focused product information section using the existing brand tokens, plus an optional admin editor for overview, specification rows and source links. Reference Apple, Back Market and The Gioi Di Dong information hierarchy; keep existing shopping controls intact (FR-3, FR-9).
- [x] **Step 20**: Verify persistence, safe backfill, validation, edit/clear/delete/reset, bilingual display and narrow-screen accessibility. Review desktop/mobile screenshots, run `npm test` and the frontend production build, and update the existing audit/state records.
