# End-to-End Test Instructions

## Purpose
Verify customer purchases, admin operations, language switching, and responsive layouts in Google Chrome (`channel: 'chrome'`).

## Run E2E Tests
```bash
npm run test:e2e
```

Expected result: 6 passed. Google Fonts requests are intercepted so these checks do not depend on external font availability.

## Scenarios
- `e2e/order.spec.ts`: Vietnamese purchase, cart quantities, checkout validation, confirmation, stock deduction, admin order visibility, and zero unexpected browser console errors.
- `e2e/language.spec.ts`: English purchase; filter/cart/draft preservation during language changes; refresh persistence; photo dialog focus, Escape, and backdrop dismissal; stale lookup result clearing.
- English admin product create/edit/cancel/delete, blank numeric input validation, initial dialog focus, Tab/Shift+Tab wrapping, Escape, and focus return.
- Deleted cart entries remain visible and block checkout; failed product loading shows an error instead of an empty cart.
- Separate Vietnamese and English layout cases at 320, 375, 768, 900, 920, 960, 1024, 1080, and 1440 px. At desktop widths, assertions require navigation and utility controls on the same row and header height no greater than 72 px. Include desktop dark-mode headers and mobile dark-mode cart, checkout, and scrollable admin forms. Screenshots are written under ignored `test-results/`.

## Isolation
- Uses `backend/e2e_server.py` on port `8001` backed by `backend/test_e2e.db` and Vite on port `5174`, leaving the development database `backend/take_ownership.db` untouched.
