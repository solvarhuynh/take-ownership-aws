# Build and Verify Summary

## Build Status
- **Build Tool**: Vite + TypeScript (`frontend/`), uv + FastAPI (`backend/`)
- **Build Status**: Success

## Test Execution Summary
- **Frontend Unit Tests (`npm run test:frontend`)**: 10 passed, 0 failed
- **Backend Unit & Integration Tests (`npm run test:backend`)**: 88 passed, 0 failed (including `/api/chat` and 17 stored-product-details regressions)
- **Playwright Chrome E2E (`npm run test:e2e`)**: 8 passed, 0 failed (purchase, language persistence, admin CRUD and keyboard use, unavailable cart items, responsive layouts across 320–1440 px, and bilingual product details/editing)
- **Full Suite (`npm test`)**: Pass
- **Production Frontend Build (`npm --workspace frontend run build`)**: Pass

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
8. UI follows `docs/BRAND.md` (Instrument Sans/Serif + JetBrains Mono, palette, rounded panels, plain Vietnamese/English interface copy): **Pass**

## Interface and Language Follow-up

- Completed Vietnamese/English labels, validation, loading/empty states, accessible names, status/category/grade labels, and common API errors across the store and admin. Product names and descriptions retain their original content. Language changes preserve filters, cart contents, and checkout drafts; preferences persist across refresh and still work when storage is unavailable.
- Redesigned the header after visual feedback: a 68 px single row from 900 px upward, quiet cart/language/theme controls, one active navigation highlight, and no nested pill backgrounds. Below 900 px navigation uses a separate row; below 600 px the four destinations share equal columns. VI/EN remains immediately after the cart. Verified both languages at 320, 375, 768, 900, 920, 960, 1024, 1080, and 1440 px, plus desktop/mobile dark mode. Existing mobile cart, checkout, inspection grades, confirmation, and admin forms still fit the viewport.
- Reused one native dialog component for product forms, deletion confirmation, and enlarged photos. It locks background scrolling, focuses the intended control after opening, wraps Tab/Shift+Tab between controls, closes with Escape or backdrop click, restores trigger focus, and prevents dismissal during a save/delete request. Mobile forms scroll within the dialog.
- Fixed empty price/stock inputs being interpreted as zero, invisible deleted cart entries, direct checkout with unavailable stock, stale lookup results after editing the phone number, and errors that did not follow the selected language. Frontend phone validation explicitly uses ASCII digits.
- Expanded browser verification to six cases, including complete Vietnamese and English purchases, English admin create/edit/cancel/delete, dialog focus and photo dismissal, storage persistence, failed product loading, and responsive light/dark screenshots. Screenshots and dedicated SQLite test databases remain ignored.

## Stored Product Details Follow-up

- Added a curated local supplement for all ten sample products and a separate SQLite `product_details` table. Startup adds the missing table to an existing database without resetting products, stock, orders, or historical order lines. Backfill checks the sample name, category and description and preserves every saved details row, including intentional clears. Existing `docs/` and `seed/` files are unchanged.
- Product create/update validates and saves bilingual overview/note text, unique specification rows and HTTP(S) reference links within the existing write transaction. Omitting details on update preserves them; explicit null clears them. Delete removes associated details, reused IDs cannot inherit stale content, and the deliberate sample reset restores the local supplement.
- Added a product information section below the purchase area with overview, purchase notes, a striped specification list, a six-row preview and native keyboard expansion. It uses existing brand tokens, stacks on mobile, supports light/dark themes and both languages, and displays useful fallback text for missing information. The optional admin editor supports translations, specification/source add/remove controls, validation with error focus, and clearing all details.
- Content uses known sale configurations and manufacturer references. Unidentified model generations and variants remain unspecified; the damaged Fairphone is described as parts. Product information requires no remote API, scraper, API key, or AI generation at runtime.
- Verification on 2026-12-05: `npm test` passed with Vitest 10/10, pytest 88/88 and Playwright Chrome 8/8. The frontend production build passed. `uv run --python 3.12 --isolated --frozen pytest -q` also passed 88/88 without changing the project environment.
- Reviewed desktop/mobile screenshots in light/dark mode; browser checks assert no horizontal overflow at 320, 390, 768 and 1440 px, keyboard expansion, English fallback, reference-link attributes, and complete admin details editing/clearing. All new product-details browser checks reported no page/console errors. Generated screenshots and test databases remain ignored; the development shop database was not reset.
